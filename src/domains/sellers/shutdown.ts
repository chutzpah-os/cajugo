import { and, eq, isNotNull, or, sql } from "drizzle-orm";
import type { Cloudinary } from "@/platform/cloudinary/cloudinary";
import { profiles, sales, sellers } from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { logActivity } from "@/platform/http/activity-log";

/**
 * Fim da Rede Caju externa (spec 024): sem cadastro novo desde 2026-12-01. O painel do
 * vendedor ia ficar aberto até 31/12 para as comissões já confirmadas; sem nenhuma a
 * receber, o dono antecipou o fim para 04/12/2026 (D4).
 */
export const NETWORK_ENDS_AT = new Date("2026-12-04T03:00:00Z"); // 04/12/2026, 00h de São Paulo

/** Painel do vendedor ainda aberto (END-FR-002, END-FR-003). */
export const networkPanelOpen = (now: Date = new Date()) =>
  now.getTime() < NETWORK_ENDS_AT.getTime();

/** "A Rede Caju encerra em 31/12/2026" (END-FR-002). */
export const NETWORK_ENDS_LABEL = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
}).format(NETWORK_ENDS_AT);

/**
 * Depois do fim, apaga documento e chave Pix de quem não tem comissão a receber
 * (END-SEC-001). Idempotente: roda no job diário; quem ainda tem comissão pendente
 * fica para a próxima execução.
 */
export async function purgeClosedNetwork(
  db: Db,
  now: Date,
  cloudinary: Pick<Cloudinary, "destroy">,
): Promise<number> {
  if (networkPanelOpen(now)) return 0;
  const rows = await db
    .select({
      id: sellers.profileId,
      front: sellers.documentFrontPublicId,
      back: sellers.documentBackPublicId,
      pixKey: profiles.pixKey,
      roles: profiles.roles,
    })
    .from(sellers)
    .innerJoin(profiles, eq(profiles.id, sellers.profileId))
    .where(
      or(
        isNotNull(sellers.documentFrontPublicId),
        isNotNull(sellers.documentBackPublicId),
        and(
          isNotNull(profiles.pixKey),
          sql`not (${profiles.roles}::text[] && array['referrer'])`,
        ),
      ),
    );
  let purged = 0;
  for (const r of rows) {
    const [pending] = await db
      .select({ id: sales.id })
      .from(sales)
      .where(
        and(eq(sales.sellerId, r.id), eq(sales.commissionStatus, "to_receive")),
      )
      .limit(1);
    if (pending) continue;
    for (const publicId of [r.front, r.back])
      if (publicId) await cloudinary.destroy(publicId, "authenticated");
    await db.transaction(async (tx) => {
      await tx
        .update(sellers)
        .set({
          documentFrontPublicId: null,
          documentFrontFormat: null,
          documentBackPublicId: null,
          documentBackFormat: null,
        })
        .where(eq(sellers.profileId, r.id));
      // A chave Pix também paga o Caju Indica: fica para quem é indicador.
      if (!r.roles.includes("referrer"))
        await tx
          .update(profiles)
          .set({ pixKey: null, pixKeyType: null })
          .where(eq(profiles.id, r.id));
      await logActivity(tx, {
        userId: null,
        action: "seller.network_closed",
        entity: "seller",
        entityId: r.id,
      });
    });
    purged++;
  }
  return purged;
}
