import { revalidateTag } from "next/cache";
import { runBillingCycle } from "@/domains/billing/service";
import { purgeExpired } from "@/domains/buyers/service";
import { getSettings } from "@/domains/settings/service";
import { ALERTS_TAG } from "@/domains/buyers/tags";
import { purgeExpiredContacts } from "@/domains/contacts/service";
import { purgeOldLeads } from "@/domains/leads/service";
import { purgeClosedNetwork } from "@/domains/sellers/shutdown";
import { purgeApprovedDocuments } from "@/domains/stores/documents";
import { STORES_TAG } from "@/domains/stores/tags";
import { VEHICLES_TAG } from "@/domains/vehicles/tags";
import { getCloudinary } from "@/platform/cloudinary/cloudinary";
import { getDb } from "@/platform/db/client";
import { isCronRequest } from "@/platform/http/cron";
import { errorMessage, logger } from "@/platform/http/logger";
import { purgeRateLimits } from "@/platform/http/rate-limit";
import { adminAccounts } from "@/platform/supabase/server";

const DAY_MS = 86_400_000;
const NO_STORE = { "cache-control": "no-store" };

/** Job diário (ARCHITECTURE §6, contract.md da 006d): cada etapa é idempotente. */
export async function GET(request: Request) {
  if (!isCronRequest(request))
    return Response.json(
      { error: { code: "unauthorized", message: "Não autorizado." } },
      { status: 401, headers: NO_STORE },
    );
  const db = getDb();
  const now = new Date();
  try {
    const expiredAlerts = await purgeExpired(db, now);
    // A lista em cache do admin não guarda mais nome e celular dos vencidos (ALR-SEC-004).
    if (expiredAlerts) revalidateTag(ALERTS_TAG, { expire: 0 });
    // Pedidos de contato não atendidos em 90 dias perdem os dados pessoais.
    await purgeExpiredContacts(db, now);
    // Janelas de rate limit vão até 1 dia; 2 dias de folga.
    const rateLimitsBefore = new Date(now.getTime() - 2 * DAY_MS);
    await purgeRateLimits(db, rateLimitsBefore);
    // Leads com mais de 2 anos perdem os dados pessoais (LED-SEC-006).
    const purgedLeads = await purgeOldLeads(db, now);
    // Fim da Rede Caju (024, END-SEC-001): documento e Pix de quem não tem a receber.
    const closedSellers = await purgeClosedNetwork(db, now, getCloudinary());
    // Documento da pessoa física, 30 dias depois da aprovação (023, PFA-SEC-001).
    const purgedDocuments = await purgeApprovedDocuments(
      db,
      now,
      getCloudinary(),
    );
    // Ciclo de cobrança (011): fatura, atraso e suspensão; fim do período e
    // arquivamento das canceladas (011b), que apaga a conta de login e os arquivos.
    // Sem mensalidade (025, EXC-FR-004): a regra decide se o ciclo cobra.
    const { membership_required: membership } = await getSettings(db, now);
    const billing = await runBillingCycle(
      db,
      now,
      {},
      { auth: adminAccounts(), cloudinary: getCloudinary() },
      { membership },
    );
    // A loja suspensa, cancelada ou arquivada sai do ar já na próxima visita
    // (SUB-NFR-003, CAN-NFR-002).
    if (billing.suspended || billing.ended || billing.archived) {
      revalidateTag(STORES_TAG, { expire: 0 });
      revalidateTag(VEHICLES_TAG, { expire: 0 });
    }
    // OBSERVABILITY.md: cada execução deixa rastro, mesmo sem nada a fazer.
    logger.info("cron.daily", {
      expiredAlerts,
      purgedLeads,
      closedSellers,
      purgedDocuments,
      ...billing,
      durationMs: Date.now() - now.getTime(),
    });
    return Response.json(
      {
        data: {
          expiredAlerts,
          purgedLeads,
          rateLimitsBefore: rateLimitsBefore.toISOString(),
          ...billing,
        },
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    logger.error("cron.daily_failed", { error: errorMessage(error) });
    return Response.json(
      { error: { code: "internal", message: "Falha no job diário." } },
      { status: 500, headers: NO_STORE },
    );
  }
}
