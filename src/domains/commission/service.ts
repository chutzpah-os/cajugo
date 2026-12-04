import { and, asc, eq, isNull, or } from "drizzle-orm";
import { authorizeTo, can } from "@/domains/auth/service";
import { commissionRules, sales, stores, vehicles } from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { logActivity } from "@/platform/http/activity-log";
import { AppError, fieldErrorsFromZod } from "@/platform/http/errors";
import type { Session } from "@/platform/http/session";
import { pickRule, termsText, type Rule, type Terms } from "./rules";
import {
  contestSchema,
  deleteRuleSchema,
  ruleSchema,
  saleIdSchema,
} from "./schemas";

/**
 * Regras da comissão da CajuGo (spec 022). Quem muda é só o admin (COM-SEC-001); o
 * anunciante vê a regra do próprio veículo (COM-FR-004).
 */
export type CommissionDeps = { db: Db; now?: () => Date };

const ruleColumns = {
  id: commissionRules.id,
  scope: commissionRules.scope,
  storeId: commissionRules.storeId,
  vehicleId: commissionRules.vehicleId,
  fromPriceCents: commissionRules.fromPriceCents,
  toPriceCents: commissionRules.toPriceCents,
  pctBps: commissionRules.pctBps,
  minCents: commissionRules.minCents,
  maxCents: commissionRules.maxCents,
};

/** A regra que vale para o veículo agora (COM-FR-002). Sem nenhuma regra: 2%, R$ 300. */
export async function termsForVehicle(
  db: Db,
  v: { id: string; storeId: string; priceCents: number | null },
): Promise<Terms> {
  const rules: Rule[] = await db
    .select(ruleColumns)
    .from(commissionRules)
    .where(
      or(
        eq(commissionRules.scope, "default"),
        eq(commissionRules.scope, "price_band"),
        eq(commissionRules.storeId, v.storeId),
        eq(commissionRules.vehicleId, v.id),
      ),
    );
  return (
    pickRule(rules, v) ?? { pctBps: 200, minCents: 30_000, maxCents: null }
  );
}

/**
 * Regra do veículo para o anunciante (COM-FR-004): a aceita, se já publicou; senão, a
 * que vale agora. Veículo de outra loja: 404 (COM-SEC-002).
 */
export async function vehicleCommission(
  deps: CommissionDeps,
  session: Session | null,
  vehicleId: string,
): Promise<{ terms: Terms; text: string; accepted: boolean }> {
  const s = authorizeTo(session, "vehicles.manage");
  if (!s.storeId) throw AppError.forbidden();
  const [v] = await deps.db
    .select({
      id: vehicles.id,
      storeId: vehicles.storeId,
      priceCents: vehicles.priceCents,
      acceptedAt: vehicles.commissionAcceptedAt,
      accepted: vehicles.commissionTerms,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, s.storeId)));
  if (!v) throw AppError.notFound();
  const terms = v.acceptedAt
    ? (v.accepted as Terms)
    : await termsForVehicle(deps.db, v);
  return { terms, text: termsText(terms), accepted: !!v.acceptedAt };
}

/**
 * Texto da regra no cadastro [2a] (COM-FR-004): do veículo, se já existe; senão, a do
 * anunciante sem preço (padrão ou a própria dele).
 */
export async function draftCommission(
  deps: CommissionDeps,
  session: Session | null,
  vehicleId: string | null,
): Promise<{ text: string; accepted: boolean }> {
  if (vehicleId) {
    const v = await vehicleCommission(deps, session, vehicleId);
    return { text: v.text, accepted: v.accepted };
  }
  const s = authorizeTo(session, "vehicles.manage");
  if (!s.storeId) throw AppError.forbidden();
  const terms = await termsForVehicle(deps.db, {
    id: "00000000-0000-0000-0000-000000000000",
    storeId: s.storeId,
    priceCents: null,
  });
  return { text: termsText(terms), accepted: false };
}

export type RulesView = {
  canEdit: boolean;
  default: Terms & { id: string };
  bands: (Terms & {
    id: string;
    fromPriceCents: number;
    toPriceCents: number | null;
  })[];
  stores: (Terms & { id: string; storeId: string; storeName: string })[];
  vehicles: (Terms & { id: string; vehicleId: string; title: string })[];
  storeOptions: { id: string; name: string }[];
};

/** Tela **Comissão** do admin [Comissão] (COM-FR-001, 002). */
export async function rulesView(
  deps: CommissionDeps,
  session: Session | null,
): Promise<RulesView> {
  const s = authorizeTo(session, "admin.read");
  const rows = await deps.db
    .select({
      ...ruleColumns,
      storeName: stores.name,
      make: vehicles.make,
      model: vehicles.model,
    })
    .from(commissionRules)
    .leftJoin(stores, eq(stores.id, commissionRules.storeId))
    .leftJoin(vehicles, eq(vehicles.id, commissionRules.vehicleId))
    .orderBy(asc(commissionRules.fromPriceCents), asc(stores.name));
  const terms = (r: (typeof rows)[number]) => ({
    id: r.id,
    pctBps: r.pctBps,
    minCents: r.minCents,
    maxCents: r.maxCents,
  });
  const def = rows.find((r) => r.scope === "default");
  const storeOptions = await deps.db
    .select({ id: stores.id, name: stores.name })
    .from(stores)
    .orderBy(asc(stores.name));
  return {
    canEdit: can(s, "commission.rules"),
    default: def
      ? terms(def)
      : { id: "", pctBps: 200, minCents: 30_000, maxCents: null },
    bands: rows
      .filter((r) => r.scope === "price_band")
      .map((r) => ({
        ...terms(r),
        fromPriceCents: r.fromPriceCents ?? 0,
        toPriceCents: r.toPriceCents,
      })),
    stores: rows
      .filter((r) => r.scope === "store")
      .map((r) => ({
        ...terms(r),
        storeId: r.storeId!,
        storeName: r.storeName ?? "",
      })),
    vehicles: rows
      .filter((r) => r.scope === "vehicle")
      .map((r) => ({
        ...terms(r),
        vehicleId: r.vehicleId!,
        title: [r.make, r.model].filter(Boolean).join(" ") || "Veículo",
      })),
    storeOptions,
  };
}

type RuleInput = {
  scope: Rule["scope"];
  storeId?: string;
  vehicleId?: string;
  fromPriceCents?: number;
  toPriceCents?: number | null;
  pctBps: number;
  minCents: number;
  maxCents: number | null;
};

/**
 * Criar ou trocar uma regra (COM-FR-001, 002, COM-SEC-001): a padrão, uma por
 * anunciante e uma por veículo são trocadas no lugar; faixas novas somam. O registro
 * guarda o antes e o depois.
 */
export async function saveRule(
  deps: CommissionDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "commission.rules");
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success)
    throw AppError.validation(fieldErrorsFromZod(parsed.error));
  const r: RuleInput = parsed.data;
  await deps.db.transaction(async (tx) => {
    const key =
      r.scope === "default"
        ? eq(commissionRules.scope, "default")
        : r.scope === "store"
          ? and(
              eq(commissionRules.scope, "store"),
              eq(commissionRules.storeId, r.storeId!),
            )
          : r.scope === "vehicle"
            ? and(
                eq(commissionRules.scope, "vehicle"),
                eq(commissionRules.vehicleId, r.vehicleId!),
              )
            : undefined;
    const [before] = key
      ? await tx.select(ruleColumns).from(commissionRules).where(key)
      : [];
    if (r.scope === "store") {
      const [st] = await tx
        .select({ id: stores.id })
        .from(stores)
        .where(eq(stores.id, r.storeId!));
      if (!st) throw AppError.notFound();
    }
    if (r.scope === "vehicle") {
      const [v] = await tx
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(eq(vehicles.id, r.vehicleId!));
      if (!v) throw AppError.notFound();
    }
    const values = {
      scope: r.scope,
      storeId: r.scope === "store" ? r.storeId! : null,
      vehicleId: r.scope === "vehicle" ? r.vehicleId! : null,
      fromPriceCents: r.scope === "price_band" ? (r.fromPriceCents ?? 0) : null,
      toPriceCents: r.scope === "price_band" ? (r.toPriceCents ?? null) : null,
      pctBps: r.pctBps,
      minCents: r.minCents,
      maxCents: r.maxCents,
      updatedBy: s.userId,
    };
    const [saved] = before
      ? await tx
          .update(commissionRules)
          .set(values)
          .where(eq(commissionRules.id, before.id))
          .returning({ id: commissionRules.id })
      : await tx
          .insert(commissionRules)
          .values(values)
          .returning({ id: commissionRules.id });
    await logActivity(tx, {
      userId: s.userId,
      action: "commission.rule_saved",
      entity: "commission_rule",
      entityId: saved.id,
      data: { before: before ?? null, after: values },
    });
  });
}

/** Tirar uma regra (a padrão fica sempre). */
export async function deleteRule(
  deps: CommissionDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "commission.rules");
  const parsed = deleteRuleSchema.safeParse(input);
  if (!parsed.success) throw AppError.notFound();
  await deps.db.transaction(async (tx) => {
    const [before] = await tx
      .select(ruleColumns)
      .from(commissionRules)
      .where(eq(commissionRules.id, parsed.data.ruleId));
    if (!before) throw AppError.notFound();
    if (before.scope === "default")
      throw AppError.conflict("A regra padrão não sai: troque os valores.");
    await tx.delete(commissionRules).where(eq(commissionRules.id, before.id));
    await logActivity(tx, {
      userId: s.userId,
      action: "commission.rule_deleted",
      entity: "commission_rule",
      entityId: before.id,
      data: { before, after: null },
    });
  });
}

export type CajugoSale = {
  saleId: string;
  finalPriceCents: number;
  commissionCents: number;
  termsText: string;
  status: "to_confirm" | "contested" | "to_pay" | "paid" | "canceled";
  createdAt: Date;
};

/** Venda da equipe CajuGo deste veículo, como o anunciante vê (COM-FR-004). */
export async function cajugoSaleOf(
  deps: CommissionDeps,
  session: Session | null,
  vehicleId: string,
): Promise<CajugoSale | null> {
  const s = authorizeTo(session, "vehicles.manage");
  if (!s.storeId) throw AppError.forbidden();
  const [row] = await deps.db
    .select({
      saleId: sales.id,
      finalPriceCents: sales.finalPriceCents,
      commissionCents: sales.feeCents,
      terms: sales.cajugoTerms,
      status: sales.cajugoStatus,
      createdAt: sales.createdAt,
    })
    .from(sales)
    .where(
      and(
        eq(sales.vehicleId, vehicleId),
        eq(sales.storeId, s.storeId),
        eq(sales.attribution, "cajugo"),
        isNull(sales.canceledAt),
      ),
    );
  if (!row || !row.status) return null;
  return {
    saleId: row.saleId,
    finalPriceCents: row.finalPriceCents,
    commissionCents: row.commissionCents ?? 0,
    termsText: termsText(row.terms as Terms),
    status: row.status,
    createdAt: row.createdAt,
  };
}

/** A venda da CajuGo da loja da sessão, ainda a confirmar ou contestada. */
async function ownOpenSale(tx: Db, storeId: string, saleId: string) {
  const [sale] = await tx
    .select({
      id: sales.id,
      status: sales.cajugoStatus,
      vehicleId: sales.vehicleId,
    })
    .from(sales)
    .where(
      and(
        eq(sales.id, saleId),
        eq(sales.storeId, storeId),
        eq(sales.attribution, "cajugo"),
        isNull(sales.canceledAt),
      ),
    )
    .for("update");
  if (!sale) throw AppError.notFound();
  return sale;
}

/**
 * **Confirmar** a venda e a comissão (COM-FR-004): a comissão fica **a pagar**. Só o
 * lojista dono da loja da venda; de outra loja, 404 (COM-SEC-002).
 */
export async function confirmCajugoSale(
  deps: CommissionDeps,
  session: Session | null,
  input: unknown,
): Promise<{ saleId: string; storeId: string }> {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  const parsed = saleIdSchema.safeParse(input);
  if (!parsed.success) throw AppError.notFound();
  const now = deps.now?.() ?? new Date();
  const storeId = s.storeId;
  return deps.db.transaction(async (tx) => {
    const sale = await ownOpenSale(tx, storeId, parsed.data.saleId);
    if (sale.status !== "to_confirm" && sale.status !== "contested")
      throw AppError.conflict("Esta venda já foi confirmada.");
    await tx
      .update(sales)
      .set({ cajugoStatus: "to_pay", cajugoConfirmedAt: now })
      .where(eq(sales.id, sale.id));
    await logActivity(tx, {
      userId: s.userId,
      action: "commission.sale_confirmed",
      entity: "sale",
      entityId: sale.id,
    });
    return { saleId: sale.id, storeId };
  });
}

/** **Contestar** a venda ou o valor (COM-FR-004): o admin vê na lista de Comissões. */
export async function contestCajugoSale(
  deps: CommissionDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  const parsed = contestSchema.safeParse(input);
  if (!parsed.success)
    throw AppError.validation(fieldErrorsFromZod(parsed.error));
  const storeId = s.storeId;
  await deps.db.transaction(async (tx) => {
    const sale = await ownOpenSale(tx, storeId, parsed.data.saleId);
    if (sale.status !== "to_confirm")
      throw AppError.conflict("Esta venda não pode mais ser contestada.");
    await tx
      .update(sales)
      .set({ cajugoStatus: "contested", cajugoContestNote: parsed.data.note })
      .where(eq(sales.id, sale.id));
    await logActivity(tx, {
      userId: s.userId,
      action: "commission.sale_contested",
      entity: "sale",
      entityId: sale.id,
    });
  });
}
