import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { z } from "zod";
import { authorizeTo, can } from "@/domains/auth/service";
import { brandName } from "@/domains/fipe/service";
import { getSettings } from "@/domains/settings/service";
import { LIVE_STATUSES } from "@/domains/stores/service";
import {
  leadEvents,
  leads,
  profiles,
  stores,
  vehicleForecasts,
  vehiclePhotos,
  vehicles,
} from "@/platform/db/schema";
import { STATUS_LABEL } from "@/domains/leads/status";
import type { Cloudinary } from "@/platform/cloudinary/cloudinary";
import type { Db } from "@/platform/db/types";
import { logActivity } from "@/platform/http/activity-log";
import { AppError, fieldErrorsFromZod } from "@/platform/http/errors";
import type { Session } from "@/platform/http/session";
import { rewardSuccessfulReferral } from "@/domains/referrals/rewards";
import { CONTRACT_VERSION, EXCLUSIVE_DAYS, FORECAST_DAYS } from "./contract";
import {
  acceptSchema,
  approveVehiclesSchema,
  forecastSchema,
  rejectSchema,
  storeIdSchema,
} from "./schemas";

/**
 * Anúncio com exclusividade (spec 025): o contrato, a aprovação da loja e dos veículos
 * pela CajuGo e a previsão de venda. Aprovado é o que aparece na vitrine.
 */
export type ListingDeps = { db: Db; now?: () => Date };

const clock = (deps: ListingDeps) => deps.now?.() ?? new Date();
const DAY_MS = 86_400_000;

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw AppError.validation(fieldErrorsFromZod(r.error));
  return r.data;
}

/** Situação do contrato da loja da sessão (para o cadastro e o painel). */
export async function contractStatus(
  deps: ListingDeps,
  session: Session | null,
): Promise<{
  accepted: boolean;
  approved: boolean;
  rejectedReason: string | null;
  membershipRequired: boolean;
}> {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  const [store] = await deps.db
    .select({
      acceptedAt: stores.contractAcceptedAt,
      approvedAt: stores.approvedAt,
      rejectedReason: stores.rejectedReason,
    })
    .from(stores)
    .where(eq(stores.id, s.storeId));
  if (!store) throw AppError.notFound();
  const settings = await getSettings(deps.db, clock(deps));
  return {
    accepted: !!store.acceptedAt,
    approved: !!store.approvedAt,
    rejectedReason: store.rejectedReason,
    membershipRequired: settings.membership_required,
  };
}

/**
 * **Aceitar o contrato** (EXC-FR-001, 003, EXC-SEC-001): guarda versão, data e conta.
 * Sem mensalidade, a loja cadastrada vai para **em análise** e espera a aprovação.
 */
export async function acceptContract(
  deps: ListingDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  parse(acceptSchema, input);
  const now = clock(deps);
  const settings = await getSettings(deps.db, now);
  const storeId = s.storeId;
  await deps.db.transaction(async (tx) => {
    const [store] = await tx
      .select({ status: stores.status, acceptedAt: stores.contractAcceptedAt })
      .from(stores)
      .where(eq(stores.id, storeId))
      .for("update");
    if (!store) throw AppError.notFound();
    if (store.acceptedAt) return;
    await tx
      .update(stores)
      .set({
        contractVersion: CONTRACT_VERSION,
        contractAcceptedAt: now,
        contractAcceptedBy: s.userId,
        ...(store.status === "registered" && !settings.membership_required
          ? { status: "payment_review" as const }
          : {}),
      })
      .where(eq(stores.id, storeId));
    await logActivity(tx, {
      userId: s.userId,
      action: "store.contract_accepted",
      entity: "store",
      entityId: storeId,
      data: { version: CONTRACT_VERSION },
    });
  });
}

export type ApprovalQueue = {
  stores: {
    storeId: string;
    name: string;
    city: string;
    ownerName: string;
    acceptedAt: Date;
    /** Pessoa física ou lojista (023); `null` nas contas de antes do cadastro com documento. */
    kind: "cpf" | "cnpj" | null;
    /** Fotos do documento da pessoa física (PFA-FR-003). */
    document: { front: boolean; back: boolean };
  }[];
  vehicles: {
    vehicleId: string;
    title: string;
    priceCents: number | null;
    storeName: string;
    publishedAt: Date | null;
    /** Capa e número de fotos, para conferir [14c]. */
    coverPublicId: string | null;
    photos: number;
    /** Preço da FIPE no cadastro, para a comparação do checklist. */
    fipePriceCents: number | null;
    /** Placa e chassi informados (o anunciante preenche; a CajuGo confere). */
    plateAndChassis: boolean;
  }[];
  canApproveStores: boolean;
};

const titleOf = (v: { make: string | null; model: string | null }) =>
  [v.make && brandName(v.make), v.model].filter(Boolean).join(" ") || "Veículo";

/**
 * Fila **Aprovações** (EXC-FR-012, 013): lojas com contrato aceito esperando a CajuGo
 * e veículos publicados de lojas no ar que ainda não foram aprovados. O vendedor
 * interno vê só os veículos da carteira dele.
 */
export async function approvalQueue(
  deps: ListingDeps,
  session: Session | null,
): Promise<ApprovalQueue> {
  const s = authorizeTo(session, "approvals.manage");
  const admin = can(s, "stores.approve");
  // O vendedor interno vê e aprova os anunciantes da carteira dele (PFA-FR-003).
  const pendingStores = await deps.db
    .select({
      storeId: stores.id,
      name: stores.name,
      city: stores.city,
      ownerName: profiles.name,
      acceptedAt: stores.contractAcceptedAt,
      kind: stores.taxIdType,
      front: stores.documentFrontPublicId,
      back: stores.documentBackPublicId,
    })
    .from(stores)
    .innerJoin(profiles, eq(profiles.id, stores.ownerId))
    .where(
      and(
        isNotNull(stores.contractAcceptedAt),
        isNull(stores.approvedAt),
        inArray(stores.status, ["registered", "payment_review", "active"]),
        admin ? undefined : eq(stores.accountManagerId, s.userId),
      ),
    )
    .orderBy(asc(stores.contractAcceptedAt));
  const pendingVehicles = await deps.db
    .select({
      vehicleId: vehicles.id,
      make: vehicles.make,
      model: vehicles.model,
      priceCents: vehicles.priceCents,
      storeName: stores.name,
      publishedAt: vehicles.publishedAt,
      fipePriceCents: vehicles.fipePriceCents,
      plate: vehicles.plate,
      chassis: vehicles.chassis,
    })
    .from(vehicles)
    .innerJoin(stores, eq(stores.id, vehicles.storeId))
    .where(
      and(
        eq(vehicles.status, "published"),
        isNull(vehicles.approvedAt),
        isNotNull(stores.approvedAt),
        inArray(stores.status, [...LIVE_STATUSES]),
        admin ? undefined : eq(stores.accountManagerId, s.userId),
      ),
    )
    .orderBy(asc(vehicles.publishedAt));
  const photoRows = pendingVehicles.length
    ? await deps.db
        .select({
          vehicleId: vehiclePhotos.vehicleId,
          publicId: vehiclePhotos.publicId,
          position: vehiclePhotos.position,
        })
        .from(vehiclePhotos)
        .where(
          inArray(
            vehiclePhotos.vehicleId,
            pendingVehicles.map((v) => v.vehicleId),
          ),
        )
    : [];
  const photoStats = new Map<string, { cover: string | null; count: number }>();
  for (const p of photoRows) {
    const stat = photoStats.get(p.vehicleId) ?? { cover: null, count: 0 };
    stat.count += 1;
    if (p.position === 0) stat.cover = p.publicId;
    photoStats.set(p.vehicleId, stat);
  }
  return {
    canApproveStores: admin || pendingStores.length > 0,
    stores: pendingStores.map(({ front, back, ...r }) => ({
      ...r,
      acceptedAt: r.acceptedAt!,
      document: { front: !!front, back: !!back },
    })),
    vehicles: pendingVehicles.map((r) => ({
      vehicleId: r.vehicleId,
      title: titleOf(r),
      priceCents: r.priceCents,
      storeName: r.storeName,
      publishedAt: r.publishedAt,
      coverPublicId: photoStats.get(r.vehicleId)?.cover ?? null,
      photos: photoStats.get(r.vehicleId)?.count ?? 0,
      fipePriceCents: r.fipePriceCents,
      plateAndChassis: !!r.plate?.trim() && !!r.chassis?.trim(),
    })),
  };
}

/** Loja que a sessão pode aprovar ou recusar: admin, qualquer uma; vendedor, a carteira. */
async function decidableStore(tx: Db, s: Session, storeId: string) {
  const [store] = await tx
    .select({
      acceptedAt: stores.contractAcceptedAt,
      activatedAt: stores.activatedAt,
      manager: stores.accountManagerId,
      kind: stores.taxIdType,
      front: stores.documentFrontPublicId,
      back: stores.documentBackPublicId,
    })
    .from(stores)
    .where(eq(stores.id, storeId))
    .for("update");
  if (!store || (!can(s, "stores.approve") && store.manager !== s.userId))
    throw AppError.notFound();
  return store;
}

/**
 * Aprovar a loja (EXC-FR-012, PFA-FR-003): o admin ou o vendedor interno da carteira,
 * com o contrato aceito; pessoa física, só com as duas fotos do documento (aprovar a
 * loja é aprovar o documento). A loja entra no ar.
 */
export async function approveStore(
  deps: ListingDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "approvals.manage");
  const { storeId } = parse(storeIdSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const store = await decidableStore(tx, s, storeId);
    if (!store.acceptedAt)
      throw AppError.conflict("O anunciante ainda não aceitou o contrato.");
    if (store.kind === "cpf" && (!store.front || !store.back))
      throw AppError.conflict("Falta a foto do documento.");
    await tx
      .update(stores)
      .set({
        status: "active",
        approvedAt: now,
        approvedBy: s.userId,
        rejectedReason: null,
        activatedAt: store.activatedAt ?? now,
      })
      .where(eq(stores.id, storeId));
    await logActivity(tx, {
      userId: s.userId,
      action: "store.approved",
      entity: "store",
      entityId: storeId,
    });
  });
}

/**
 * Recusar a loja com o motivo (EXC-FR-012, PFA-FR-003): o anunciante vê e pode pedir
 * de novo. As fotos do documento são apagadas: a pessoa física envia outras.
 */
export async function rejectStore(
  deps: ListingDeps & { cloudinary: Cloudinary },
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "approvals.manage");
  const { id, reason } = parse(rejectSchema, input);
  const removed = await deps.db.transaction(async (tx) => {
    const current = await decidableStore(tx, s, id);
    const [store] = await tx
      .update(stores)
      .set({
        rejectedReason: reason,
        contractAcceptedAt: null,
        documentFrontPublicId: null,
        documentFrontFormat: null,
        documentBackPublicId: null,
        documentBackFormat: null,
      })
      .where(and(eq(stores.id, id), isNull(stores.approvedAt)))
      .returning({ id: stores.id });
    if (!store) throw AppError.notFound();
    await logActivity(tx, {
      userId: s.userId,
      action: "store.rejected",
      entity: "store",
      entityId: id,
      data: { reason },
    });
    return [current.front, current.back].filter((x): x is string => !!x);
  });
  for (const publicId of removed)
    await deps.cloudinary.destroy(publicId, "authenticated");
}

/** Os veículos que a sessão pode aprovar (admin: todos; vendedor: a carteira). */
async function approvable(tx: Db, s: Session, ids: string[]) {
  const rows = await tx
    .select({ id: vehicles.id })
    .from(vehicles)
    .innerJoin(stores, eq(stores.id, vehicles.storeId))
    .where(
      and(
        inArray(vehicles.id, ids),
        eq(vehicles.status, "published"),
        isNull(vehicles.approvedAt),
        isNotNull(stores.approvedAt),
        can(s, "stores.approve")
          ? undefined
          : eq(stores.accountManagerId, s.userId),
      ),
    )
    .for("update");
  return rows.map((r) => r.id);
}

/**
 * **Aprovar** um ou vários veículos (EXC-FR-013): entram na vitrine; a exclusividade
 * conta 30 dias a partir de agora e a previsão de venda começa no fim dela (EXC-FR-015).
 * Os que não podem ser aprovados (de outra carteira, já aprovados) ficam de fora.
 */
export async function approveVehicles(
  deps: ListingDeps,
  session: Session | null,
  input: unknown,
): Promise<{ approved: number }> {
  const s = authorizeTo(session, "approvals.manage");
  const { vehicleIds } = parse(approveVehiclesSchema, input);
  const now = clock(deps);
  return deps.db.transaction(async (tx) => {
    const ids = await approvable(tx, s, vehicleIds);
    if (!ids.length) return { approved: 0 };
    const forecast = new Date(now.getTime() + FORECAST_DAYS * DAY_MS);
    await tx
      .update(vehicles)
      .set({
        approvedAt: now,
        approvedBy: s.userId,
        rejectedReason: null,
        exclusiveUntil: new Date(now.getTime() + EXCLUSIVE_DAYS * DAY_MS),
        saleForecastAt: forecast,
        updatedAt: now,
      })
      .where(inArray(vehicles.id, ids));
    await tx.insert(vehicleForecasts).values(
      ids.map((vehicleId) => ({
        vehicleId,
        forecastAt: forecast,
        reason: "Fim da exclusividade (meta de 15 dias, pode levar até 30)",
        authorId: s.userId,
        createdAt: now,
      })),
    );
    for (const id of ids)
      await logActivity(tx, {
        userId: s.userId,
        action: "vehicle.approved",
        entity: "vehicle",
        entityId: id,
      });
    // Caju Indica (026): o 1º veículo aprovado da loja indicada paga o prêmio, uma vez.
    const storeIds = await tx
      .selectDistinct({ storeId: vehicles.storeId })
      .from(vehicles)
      .where(inArray(vehicles.id, ids));
    for (const { storeId } of storeIds)
      await rewardSuccessfulReferral(tx, storeId, now);
    return { approved: ids.length };
  });
}

/** **Recusar** o veículo com o motivo (EXC-FR-013): volta a rascunho, com o motivo. */
export async function rejectVehicle(
  deps: ListingDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "approvals.manage");
  const { id, reason } = parse(rejectSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const [ok] = await approvable(tx, s, [id]);
    if (!ok) throw AppError.notFound();
    await tx
      .update(vehicles)
      .set({ status: "draft", rejectedReason: reason, updatedAt: now })
      .where(eq(vehicles.id, id));
    await logActivity(tx, {
      userId: s.userId,
      action: "vehicle.rejected",
      entity: "vehicle",
      entityId: id,
      data: { reason },
    });
  });
}

/**
 * Mudar a previsão de venda (EXC-FR-010): o responsável pelo anunciante ou o admin,
 * com o motivo; o histórico guarda cada mudança.
 */
export async function setForecast(
  deps: ListingDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "approvals.manage");
  const { vehicleId, forecastAt, reason } = parse(forecastSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const [v] = await tx
      .select({ id: vehicles.id, manager: stores.accountManagerId })
      .from(vehicles)
      .innerJoin(stores, eq(stores.id, vehicles.storeId))
      .where(and(eq(vehicles.id, vehicleId), isNotNull(vehicles.approvedAt)));
    if (!v || (!can(s, "stores.approve") && v.manager !== s.userId))
      throw AppError.notFound();
    await tx
      .update(vehicles)
      .set({ saleForecastAt: forecastAt, updatedAt: now })
      .where(eq(vehicles.id, vehicleId));
    await tx.insert(vehicleForecasts).values({
      vehicleId,
      forecastAt,
      reason,
      authorId: s.userId,
      createdAt: now,
    });
    await logActivity(tx, {
      userId: s.userId,
      action: "vehicle.forecast",
      entity: "vehicle",
      entityId: vehicleId,
      data: { forecastAt: forecastAt.toISOString(), reason },
    });
  });
}

export type ListingAlert = {
  vehicleId: string;
  title: string;
  storeName: string;
  kind: "no_forecast" | "forecast_overdue" | "exclusive_ending";
  date: Date | null;
};

const ALERT_LABEL: Record<ListingAlert["kind"], string> = {
  no_forecast: "Definir previsão",
  forecast_overdue: "Previsão vencida",
  exclusive_ending: "Exclusividade vencendo",
};
export { ALERT_LABEL };

/**
 * Avisos da equipe na fila (EXC-FR-011, 017): veículo aprovado sem previsão, previsão
 * vencida sem venda e exclusividade que acaba em até 5 dias. Admin vê todos; o
 * vendedor interno, os da carteira dele.
 */
export async function listingAlerts(
  deps: ListingDeps,
  session: Session | null,
): Promise<ListingAlert[]> {
  const s = authorizeTo(session, "approvals.manage");
  const now = clock(deps);
  const rows = await deps.db
    .select({
      vehicleId: vehicles.id,
      make: vehicles.make,
      model: vehicles.model,
      storeName: stores.name,
      forecastAt: vehicles.saleForecastAt,
      exclusiveUntil: vehicles.exclusiveUntil,
    })
    .from(vehicles)
    .innerJoin(stores, eq(stores.id, vehicles.storeId))
    .where(
      and(
        eq(vehicles.status, "published"),
        isNotNull(vehicles.approvedAt),
        can(s, "stores.approve")
          ? undefined
          : eq(stores.accountManagerId, s.userId),
      ),
    )
    .orderBy(asc(vehicles.exclusiveUntil));
  const soon = now.getTime() + 5 * DAY_MS;
  const alerts: ListingAlert[] = [];
  for (const r of rows) {
    const base = {
      vehicleId: r.vehicleId,
      title: titleOf(r),
      storeName: r.storeName,
    };
    if (!r.forecastAt)
      alerts.push({ ...base, kind: "no_forecast", date: null });
    else if (r.forecastAt.getTime() < now.getTime())
      alerts.push({ ...base, kind: "forecast_overdue", date: r.forecastAt });
    if (r.exclusiveUntil && r.exclusiveUntil.getTime() <= soon)
      alerts.push({
        ...base,
        kind: "exclusive_ending",
        date: r.exclusiveUntil,
      });
  }
  return alerts;
}

/** Previsão e exclusividade de um veículo, com o histórico (EXC-FR-008, 010). */
export async function vehicleForecast(
  db: Db,
  vehicleId: string,
): Promise<{
  forecastAt: Date | null;
  exclusiveUntil: Date | null;
  history: { forecastAt: Date; reason: string | null; createdAt: Date }[];
}> {
  const [v] = await db
    .select({
      forecastAt: vehicles.saleForecastAt,
      exclusiveUntil: vehicles.exclusiveUntil,
    })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId));
  const history = await db
    .select({
      forecastAt: vehicleForecasts.forecastAt,
      reason: vehicleForecasts.reason,
      createdAt: vehicleForecasts.createdAt,
    })
    .from(vehicleForecasts)
    .where(eq(vehicleForecasts.vehicleId, vehicleId))
    .orderBy(asc(vehicleForecasts.createdAt));
  return {
    forecastAt: v?.forecastAt ?? null,
    exclusiveUntil: v?.exclusiveUntil ?? null,
    history,
  };
}

export type SaleProgress = {
  forecastAt: Date | null;
  exclusiveUntil: Date | null;
  approved: boolean;
  forecastHistory: {
    forecastAt: Date;
    reason: string | null;
    createdAt: Date;
  }[];
  interested: {
    number: number;
    stageLabel: string;
    updatedAt: Date;
    updates: { body: string; createdAt: Date }[];
  }[];
};

/**
 * Andamento da venda para o anunciante (025, EXC-FR-008, EXC-SEC-003): previsão,
 * exclusividade, os interessados numerados com a etapa e as atualizações que a equipe
 * escolheu mostrar. Nunca o nome nem o contato do interessado. Veículo de outra loja: 404.
 */
export async function saleProgress(
  deps: ListingDeps,
  session: Session | null,
  vehicleId: string,
): Promise<SaleProgress> {
  const s = authorizeTo(session, "vehicles.manage");
  if (!s.storeId) throw AppError.forbidden();
  const [v] = await deps.db
    .select({
      id: vehicles.id,
      approvedAt: vehicles.approvedAt,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, s.storeId)));
  if (!v) throw AppError.notFound();
  const forecast = await vehicleForecast(deps.db, v.id);
  const rows = await deps.db
    .select({
      id: leads.id,
      status: leads.status,
      updatedAt: leads.updatedAt,
    })
    .from(leads)
    .where(and(eq(leads.vehicleId, v.id), eq(leads.storeId, s.storeId)))
    .orderBy(asc(leads.createdAt));
  const updates = rows.length
    ? await deps.db
        .select({
          leadId: leadEvents.leadId,
          body: leadEvents.body,
          createdAt: leadEvents.createdAt,
        })
        .from(leadEvents)
        .where(
          and(
            inArray(
              leadEvents.leadId,
              rows.map((r) => r.id),
            ),
            eq(leadEvents.forAdvertiser, true),
          ),
        )
        .orderBy(asc(leadEvents.createdAt))
    : [];
  return {
    forecastAt: forecast.forecastAt,
    exclusiveUntil: forecast.exclusiveUntil,
    approved: !!v.approvedAt,
    forecastHistory: forecast.history,
    interested: rows.map((r, i) => ({
      number: i + 1,
      stageLabel: STATUS_LABEL[r.status],
      updatedAt: r.updatedAt,
      updates: updates
        .filter((u) => u.leadId === r.id && u.body)
        .map((u) => ({ body: u.body!, createdAt: u.createdAt })),
    })),
  };
}
