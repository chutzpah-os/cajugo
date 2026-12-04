import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { authorizeTo, can } from "@/domains/auth/service";
import { brandName } from "@/domains/fipe/service";
import { getSettings } from "@/domains/settings/service";
import { profiles, sales, stores, vehicles } from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { logActivity } from "@/platform/http/activity-log";
import { AppError } from "@/platform/http/errors";
import type { Session } from "@/platform/http/session";
import { saleIdSchema } from "./schemas";

/**
 * Cobrança da comissão da CajuGo (022, COM-FR-005, 006, 008): o anunciante paga por
 * Pix na chave da CajuGo e o admin marca como paga ao conferir o extrato. Vence 5 dias
 * depois da confirmação; vencida há mais de 15 dias, os veículos saem da vitrine.
 */
export type ChargeDeps = { db: Db; now?: () => Date };

const DAY_MS = 86_400_000;
export const DUE_DAYS = 5;
export const OVERDUE_GRACE_DAYS = 15;

export type CommissionStatus =
  "to_confirm" | "contested" | "to_pay" | "paid" | "canceled";

export const COMMISSION_STATUS_LABEL: Record<CommissionStatus, string> = {
  to_confirm: "A confirmar",
  contested: "Contestada",
  to_pay: "A pagar",
  paid: "Paga",
  canceled: "Cancelada",
};

const titleOf = (v: { make: string | null; model: string | null }) =>
  [v.make && brandName(v.make), v.model].filter(Boolean).join(" ") || "Veículo";

const dueOf = (confirmedAt: Date | null) =>
  confirmedAt ? new Date(confirmedAt.getTime() + DUE_DAYS * DAY_MS) : null;

/**
 * Condição SQL: a loja tem comissão vencida há mais de 15 dias (COM-FR-006). Usada pela
 * regra pública da vitrine para tirar os veículos até o pagamento.
 */
export const hasOverdueCommission = sql`exists (select 1 from ${sales} where ${sales.storeId} = ${stores.id} and ${sales.cajugoStatus} = 'to_pay' and ${sales.cajugoConfirmedAt} < now() - interval '${sql.raw(String(DUE_DAYS + OVERDUE_GRACE_DAYS))} days')`;

export type StoreCommission = {
  saleId: string;
  vehicleTitle: string;
  finalPriceCents: number;
  commissionCents: number;
  dueAt: Date | null;
  overdue: boolean;
};

/** "Comissões a pagar" no painel do anunciante (COM-FR-005), com a chave Pix. */
export async function storeCommissions(
  deps: ChargeDeps,
  session: Session | null,
): Promise<{
  items: StoreCommission[];
  pix: { key: string; type: string; beneficiary: string } | null;
}> {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  const now = deps.now?.() ?? new Date();
  const rows = await deps.db
    .select({
      saleId: sales.id,
      finalPriceCents: sales.finalPriceCents,
      commissionCents: sales.feeCents,
      confirmedAt: sales.cajugoConfirmedAt,
      make: vehicles.make,
      model: vehicles.model,
    })
    .from(sales)
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .where(
      and(
        eq(sales.storeId, s.storeId),
        eq(sales.cajugoStatus, "to_pay"),
        isNull(sales.canceledAt),
      ),
    )
    .orderBy(sales.cajugoConfirmedAt);
  const settings = await getSettings(deps.db, now);
  return {
    pix: settings.pix
      ? {
          key: settings.pix.key,
          type: settings.pix.type,
          beneficiary: settings.pix.beneficiary,
        }
      : null,
    items: rows.map((r) => {
      const dueAt = dueOf(r.confirmedAt);
      return {
        saleId: r.saleId,
        vehicleTitle: titleOf(r),
        finalPriceCents: r.finalPriceCents,
        commissionCents: r.commissionCents ?? 0,
        dueAt,
        overdue: !!dueAt && dueAt.getTime() < now.getTime(),
      };
    }),
  };
}

export type AdminCommission = StoreCommission & {
  status: CommissionStatus;
  statusLabel: string;
  storeName: string;
  soldBy: string;
  contestNote: string | null;
  createdAt: Date;
};

const FILTERS = ["to_confirm", "contested", "to_pay", "paid"] as const;
export type CommissionFilter = (typeof FILTERS)[number] | "all";

/** Lista **Comissões** do admin (COM-FR-008): por situação, com o total a receber. */
export async function commissionsAdmin(
  deps: ChargeDeps,
  session: Session | null,
  filter: string,
): Promise<{
  filter: CommissionFilter;
  items: AdminCommission[];
  toReceiveCents: number;
  canMarkPaid: boolean;
}> {
  const s = authorizeTo(session, "admin.read");
  const f: CommissionFilter = (FILTERS as readonly string[]).includes(filter)
    ? (filter as CommissionFilter)
    : "all";
  const now = deps.now?.() ?? new Date();
  const seller = profiles;
  const rows = await deps.db
    .select({
      saleId: sales.id,
      status: sales.cajugoStatus,
      finalPriceCents: sales.finalPriceCents,
      commissionCents: sales.feeCents,
      confirmedAt: sales.cajugoConfirmedAt,
      contestNote: sales.cajugoContestNote,
      attribution: sales.attribution,
      createdAt: sales.createdAt,
      make: vehicles.make,
      model: vehicles.model,
      storeName: stores.name,
      soldByName: seller.name,
    })
    .from(sales)
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .innerJoin(stores, eq(stores.id, sales.storeId))
    .leftJoin(seller, eq(seller.id, sales.confirmedBy))
    .where(
      f === "all"
        ? inArray(sales.cajugoStatus, [...FILTERS])
        : eq(sales.cajugoStatus, f),
    )
    .orderBy(desc(sales.createdAt))
    .limit(200);
  const items = rows.map((r) => {
    const dueAt = r.status === "to_pay" ? dueOf(r.confirmedAt) : null;
    const status = r.status as CommissionStatus;
    return {
      saleId: r.saleId,
      vehicleTitle: titleOf(r),
      finalPriceCents: r.finalPriceCents,
      commissionCents: r.commissionCents ?? 0,
      dueAt,
      overdue: !!dueAt && dueAt.getTime() < now.getTime(),
      status,
      statusLabel: COMMISSION_STATUS_LABEL[status],
      storeName: r.storeName,
      soldBy:
        r.attribution === "store"
          ? "O anunciante (exclusividade)"
          : (r.soldByName ?? "Equipe CajuGo"),
      contestNote: r.contestNote,
      createdAt: r.createdAt,
    };
  });
  return {
    filter: f,
    items,
    toReceiveCents: items
      .filter((i) => i.status === "to_pay")
      .reduce((sum, i) => sum + i.commissionCents, 0),
    canMarkPaid: can(s, "payments.review"),
  };
}

/** **Marcar como paga** (COM-FR-005): só o admin, depois de conferir o Pix no extrato. */
export async function markCommissionPaid(
  deps: ChargeDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "payments.review");
  const parsed = saleIdSchema.safeParse(input);
  if (!parsed.success) throw AppError.notFound();
  await deps.db.transaction(async (tx) => {
    const [sale] = await tx
      .update(sales)
      .set({ cajugoStatus: "paid" })
      .where(
        and(eq(sales.id, parsed.data.saleId), eq(sales.cajugoStatus, "to_pay")),
      )
      .returning({ id: sales.id });
    if (!sale) throw AppError.conflict("Esta comissão não está a pagar.");
    await logActivity(tx, {
      userId: s.userId,
      action: "commission.paid",
      entity: "sale",
      entityId: sale.id,
    });
  });
}

/** Comissões vencidas de uma loja (para avisar no painel). */
export async function overdueCount(db: Db, storeId: string, now: Date) {
  const limit = new Date(now.getTime() - DUE_DAYS * DAY_MS);
  const rows = await db
    .select({ id: sales.id })
    .from(sales)
    .where(
      and(
        eq(sales.storeId, storeId),
        eq(sales.cajugoStatus, "to_pay"),
        lt(sales.cajugoConfirmedAt, limit),
      ),
    );
  return rows.length;
}
