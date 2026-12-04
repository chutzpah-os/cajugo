import {
  and,
  arrayOverlaps,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
} from "drizzle-orm";
import type { z } from "zod";
import { authorizeTo, can } from "@/domains/auth/service";
import { brandName } from "@/domains/fipe/service";
import { reopenInTx } from "@/domains/vehicles/service";
import { commissionCents, type Terms } from "@/domains/commission/rules";
import { termsForVehicle } from "@/domains/commission/service";
import { UNDO_SALE_DAYS } from "@/domains/vehicles/lists";
import {
  leadEvents,
  leads,
  profiles,
  sales,
  stores,
  vehicles,
} from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { logActivity } from "@/platform/http/activity-log";
import { AppError, fieldErrorsFromZod } from "@/platform/http/errors";
import type { Session } from "@/platform/http/session";
import { whatsappLink } from "@/platform/whatsapp/link";
import type { LeadStatus } from "@/domains/leads/status";
import {
  claimSchema,
  managerSchema,
  moveSchema,
  noteSchema,
  queueSchema,
  saleSchema,
  transferSchema,
} from "./schemas";
import {
  isOpenStage,
  LOST_REASONS,
  OPEN_STAGES,
  STAGE_LABEL,
  stagesFrom,
  type DeskView,
  type LostReason,
  type OpenStage,
} from "./stages";

/**
 * Atendimento CajuGo (spec 021): a fila dos interessados, as etapas, as anotações, a
 * transferência e a venda fechada pela equipe. Quem atende é o vendedor interno
 * (`sales`) ou o admin; o contato do interessado só sai para o responsável e para o
 * admin (ATD-SEC-001).
 */
export type DeskDeps = { db: Db; now?: () => Date };

const clock = (deps: DeskDeps) => deps.now?.() ?? new Date();
const DAY_MS = 86_400_000;

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw AppError.validation(fieldErrorsFromZod(r.error));
  return r.data;
}

const titleOf = (v: { make: string | null; model: string | null }) =>
  [v.make && brandName(v.make), v.model].filter(Boolean).join(" ") || "Veículo";

const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] ?? "";

/** `55` + DDD + 9 + 8 dígitos: só celular abre WhatsApp. */
const mobileLink = (phone: string | null, text: string) =>
  phone && /^55[1-9]{2}9\d{8}$/.test(phone) ? whatsappLink(phone, text) : null;

export type DeskCard = {
  id: string;
  stage: LeadStatus;
  stageLabel: string;
  buyerName: string | null;
  vehicleTitle: string;
  advertiserName: string;
  assignedName: string | null;
  createdAt: Date;
  /** Novo há mais de 24 h. */
  late: boolean;
};

export type DeskQueue = {
  view: DeskView;
  stage: LeadStatus | null;
  cards: DeskCard[];
  counts: { mine: number; queue: number };
  canSeeAll: boolean;
};

const QUEUE_LIMIT = 100;

/**
 * Fila [Atendimento] (ATD-FR-003, ATD-FR-008): **Meus** (do vendedor), **Fila geral**
 * (sem responsável, abertos) e **Todos** (admin), do mais antigo aberto para o mais novo.
 */
export async function deskQueue(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<DeskQueue> {
  const s = authorizeTo(session, "leads.handle");
  const { view, stage } = parse(queueSchema, input);
  const canSeeAll = can(s, "leads.assign");
  if (view === "all" && !canSeeAll) throw AppError.forbidden();
  const open = inArray(leads.status, [...OPEN_STAGES]);
  const byView =
    view === "mine"
      ? eq(leads.assignedTo, s.userId)
      : view === "queue"
        ? and(isNull(leads.assignedTo), open)
        : undefined;
  const byStage = stage
    ? eq(leads.status, stage)
    : view === "all"
      ? undefined
      : open;
  const assigned = profiles;
  const rows = await deps.db
    .select({
      id: leads.id,
      status: leads.status,
      name: leads.name,
      createdAt: leads.createdAt,
      make: vehicles.make,
      model: vehicles.model,
      storeName: stores.name,
      assignedName: assigned.name,
    })
    .from(leads)
    .innerJoin(vehicles, eq(vehicles.id, leads.vehicleId))
    .innerJoin(stores, eq(stores.id, leads.storeId))
    .leftJoin(assigned, eq(assigned.id, leads.assignedTo))
    .where(and(byView, byStage))
    .orderBy(view === "all" ? desc(leads.createdAt) : asc(leads.createdAt))
    .limit(QUEUE_LIMIT);
  const [[mine], [queue]] = await Promise.all([
    deps.db
      .select({ n: count() })
      .from(leads)
      .where(and(eq(leads.assignedTo, s.userId), open)),
    deps.db
      .select({ n: count() })
      .from(leads)
      .where(and(isNull(leads.assignedTo), open)),
  ]);
  const now = clock(deps);
  return {
    view,
    stage,
    canSeeAll,
    counts: { mine: mine.n, queue: queue.n },
    cards: rows.map((r) => ({
      id: r.id,
      stage: r.status,
      stageLabel: STAGE_LABEL[r.status],
      buyerName: r.name,
      vehicleTitle: titleOf(r),
      advertiserName: r.storeName,
      assignedName: r.assignedName,
      createdAt: r.createdAt,
      late:
        r.status === "new" && now.getTime() - r.createdAt.getTime() > DAY_MS,
    })),
  };
}

/** Contador do menu: os meus abertos mais a fila geral. */
export async function deskCount(
  db: Db,
  session: Session | null,
): Promise<number> {
  if (!session || !can(session, "leads.handle")) return 0;
  const open = inArray(leads.status, [...OPEN_STAGES]);
  const [row] = await db
    .select({ n: count() })
    .from(leads)
    .where(
      and(
        open,
        session.roles.includes("admin")
          ? isNull(leads.assignedTo)
          : eq(leads.assignedTo, session.userId),
      ),
    );
  return row.n;
}

type LeadRow = typeof leads.$inferSelect;

/**
 * O lead que a sessão pode ver: admin vê todos; o vendedor interno vê os dele e os da
 * fila geral; de outro vendedor, 404 (ATD-SEC-001).
 */
async function visibleLead(
  db: Db,
  s: Session,
  leadId: string,
): Promise<LeadRow> {
  const [lead] = await db.select().from(leads).where(eq(leads.id, leadId));
  if (!lead) throw AppError.notFound();
  if (can(s, "leads.assign")) return lead;
  if (lead.assignedTo === null || lead.assignedTo === s.userId) return lead;
  throw AppError.notFound();
}

/** Só o responsável (ou o admin) mexe no atendimento. */
function assertHandler(s: Session, lead: LeadRow) {
  if (can(s, "leads.assign")) return;
  if (lead.assignedTo !== s.userId)
    throw AppError.conflict("Assuma o atendimento antes.");
}

export type DeskLead = {
  id: string;
  stage: LeadStatus;
  stageLabel: string;
  lostReason: string | null;
  createdAt: Date;
  /** Nulo até alguém assumir (fila geral) ou depois da retenção. */
  buyer: {
    name: string | null;
    phone: string | null;
    email: string | null;
    message: string | null;
    whatsappUrl: string | null;
  } | null;
  advertiser: {
    storeId: string;
    name: string;
    ownerName: string;
    whatsappUrl: string | null;
  };
  vehicle: {
    id: string;
    title: string;
    priceCents: number | null;
    status: string;
    /** Previsão de venda e fim da exclusividade (025, EXC-FR-010). */
    forecastAt: Date | null;
    exclusiveUntil: Date | null;
  };
  assigned: { id: string; name: string } | null;
  events: {
    id: string;
    kind: "stage" | "note" | "assign";
    text: string;
    /** Mostrada ao anunciante no andamento da venda (025). */
    forAdvertiser: boolean;
    authorName: string | null;
    createdAt: Date;
  }[];
  sale: { finalPriceCents: number; canUndo: boolean } | null;
  can: {
    claim: boolean;
    move: OpenStage[];
    lose: boolean;
    note: boolean;
    sell: boolean;
    transfer: boolean;
  };
  /** Para quem transfere (admin): os vendedores internos. */
  team: { id: string; name: string }[];
};

/** Atendimento [Atendimento › lead] (ATD-FR-004, 005, 006, 008). */
export async function deskLead(
  deps: DeskDeps,
  session: Session | null,
  leadId: string,
): Promise<DeskLead> {
  const s = authorizeTo(session, "leads.handle");
  const { leadId: id } = parse(claimSchema, { leadId });
  const lead = await visibleLead(deps.db, s, id);
  const isAdmin = can(s, "leads.assign");
  const handler = isAdmin || lead.assignedTo === s.userId;
  const [ctx] = await deps.db
    .select({
      make: vehicles.make,
      model: vehicles.model,
      priceCents: vehicles.priceCents,
      vehicleStatus: vehicles.status,
      saleId: vehicles.saleId,
      forecastAt: vehicles.saleForecastAt,
      exclusiveUntil: vehicles.exclusiveUntil,
      storeName: stores.name,
      storeWhatsapp: stores.whatsapp,
      ownerName: profiles.name,
    })
    .from(vehicles)
    .innerJoin(stores, eq(stores.id, vehicles.storeId))
    .innerJoin(profiles, eq(profiles.id, stores.ownerId))
    .where(eq(vehicles.id, lead.vehicleId));
  const title = titleOf(ctx);
  const author = profiles;
  const events = await deps.db
    .select({
      id: leadEvents.id,
      kind: leadEvents.kind,
      stage: leadEvents.stage,
      body: leadEvents.body,
      forAdvertiser: leadEvents.forAdvertiser,
      authorName: author.name,
      createdAt: leadEvents.createdAt,
    })
    .from(leadEvents)
    .leftJoin(author, eq(author.id, leadEvents.authorId))
    .where(eq(leadEvents.leadId, lead.id))
    .orderBy(desc(leadEvents.createdAt), desc(leadEvents.id));
  const [assignee] = lead.assignedTo
    ? await deps.db
        .select({ id: profiles.id, name: profiles.name })
        .from(profiles)
        .where(eq(profiles.id, lead.assignedTo))
    : [];
  const sale =
    lead.status === "sold" && ctx.saleId
      ? await cajugoSale(deps.db, ctx.saleId)
      : null;
  const now = clock(deps);
  const open = isOpenStage(lead.status);
  return {
    id: lead.id,
    stage: lead.status,
    stageLabel: STAGE_LABEL[lead.status],
    lostReason: lead.lostReason
      ? (LOST_REASONS[lead.lostReason as LostReason] ?? lead.lostReason)
      : null,
    createdAt: lead.createdAt,
    buyer: handler
      ? {
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          message: lead.message,
          whatsappUrl: mobileLink(
            lead.phone,
            `Olá${lead.name ? `, ${firstName(lead.name)}` : ""}! Aqui é da CajuGo, sobre o ${title}.`,
          ),
        }
      : null,
    advertiser: {
      storeId: lead.storeId,
      name: ctx.storeName,
      ownerName: ctx.ownerName,
      whatsappUrl: handler
        ? mobileLink(
            ctx.storeWhatsapp,
            `Olá! Aqui é da CajuGo, sobre o ${title} anunciado na CajuGo.`,
          )
        : null,
    },
    vehicle: {
      id: lead.vehicleId,
      title,
      priceCents: ctx.priceCents,
      status: ctx.vehicleStatus,
      forecastAt: ctx.forecastAt,
      exclusiveUntil: ctx.exclusiveUntil,
    },
    assigned: assignee ?? null,
    events: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      text:
        e.kind === "stage" && e.stage
          ? `${STAGE_LABEL[e.stage]}${e.body ? `: ${e.body}` : ""}`
          : (e.body ?? ""),
      authorName: e.authorName,
      forAdvertiser: e.forAdvertiser,
      createdAt: e.createdAt,
    })),
    sale: sale
      ? {
          finalPriceCents: sale.finalPriceCents,
          canUndo:
            handler &&
            now.getTime() - sale.createdAt.getTime() <= UNDO_SALE_DAYS * DAY_MS,
        }
      : null,
    can: {
      claim: open && lead.assignedTo === null,
      move: handler && open ? stagesFrom(lead.status) : [],
      lose: handler && open,
      note: handler,
      sell:
        handler &&
        open &&
        (ctx.vehicleStatus === "published" || ctx.vehicleStatus === "hidden"),
      transfer: isAdmin,
    },
    team: isAdmin ? await salesTeam(deps.db) : [],
  };
}

async function cajugoSale(db: Db, saleId: string) {
  const [sale] = await db
    .select({
      id: sales.id,
      finalPriceCents: sales.finalPriceCents,
      createdAt: sales.createdAt,
      canceledAt: sales.canceledAt,
      attribution: sales.attribution,
      cajugoStatus: sales.cajugoStatus,
    })
    .from(sales)
    .where(eq(sales.id, saleId));
  return sale && sale.attribution === "cajugo" && !sale.canceledAt
    ? sale
    : null;
}

/** Vendedores internos ativos, para transferir atendimento e carteira. */
export async function salesTeam(
  db: Db,
): Promise<{ id: string; name: string }[]> {
  return db
    .select({ id: profiles.id, name: profiles.name })
    .from(profiles)
    .where(arrayOverlaps(profiles.roles, ["sales"]))
    .orderBy(asc(profiles.name));
}

async function addEvent(
  tx: Db,
  e: {
    leadId: string;
    authorId: string;
    kind: "stage" | "note" | "assign";
    stage?: LeadStatus;
    body?: string | null;
    forAdvertiser?: boolean;
  },
  now: Date,
) {
  await tx.insert(leadEvents).values({
    leadId: e.leadId,
    authorId: e.authorId,
    kind: e.kind,
    stage: e.stage ?? null,
    body: e.body ?? null,
    forAdvertiser: e.forAdvertiser ?? false,
    createdAt: now,
  });
}

/** **Assumir** um atendimento da fila geral (ATD-FR-003). Dois ao mesmo tempo: 409. */
export async function claimLead(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "leads.handle");
  const { leadId } = parse(claimSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const [taken] = await tx
      .update(leads)
      .set({ assignedTo: s.userId, assignedAt: now, updatedAt: now })
      .where(
        and(
          eq(leads.id, leadId),
          isNull(leads.assignedTo),
          inArray(leads.status, [...OPEN_STAGES]),
        ),
      )
      .returning({ id: leads.id });
    if (!taken) {
      const [exists] = await tx
        .select({ id: leads.id })
        .from(leads)
        .where(eq(leads.id, leadId));
      if (!exists) throw AppError.notFound();
      throw AppError.conflict("Outra pessoa já assumiu este atendimento.");
    }
    await addEvent(
      tx,
      {
        leadId,
        authorId: s.userId,
        kind: "assign",
        body: "Assumiu o atendimento",
      },
      now,
    );
    await logActivity(tx, {
      userId: s.userId,
      action: "lead.claimed",
      entity: "lead",
      entityId: leadId,
    });
  });
}

/**
 * Mudar a etapa (ATD-FR-004): só o responsável ou o admin, só de etapa aberta; Perdido
 * pede o motivo. A troca confere a etapa lida: dois toques não pulam duas.
 */
export async function moveDeskLead(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<LeadStatus> {
  const s = authorizeTo(session, "leads.handle");
  const data = parse(moveSchema, input);
  const now = clock(deps);
  return deps.db.transaction(async (tx) => {
    const lead = await visibleLead(tx, s, data.leadId);
    assertHandler(s, lead);
    if (!isOpenStage(lead.status))
      throw AppError.conflict("Este atendimento já foi encerrado.");
    if (data.to === lead.status) return lead.status;
    const [moved] = await tx
      .update(leads)
      .set({
        status: data.to,
        lostReason: data.to === "lost" ? data.reason! : null,
        updatedAt: now,
      })
      .where(and(eq(leads.id, lead.id), eq(leads.status, lead.status)))
      .returning({ status: leads.status });
    if (!moved)
      throw AppError.conflict("O atendimento mudou. Atualize a página.");
    await addEvent(
      tx,
      {
        leadId: lead.id,
        authorId: s.userId,
        kind: "stage",
        stage: data.to,
        body:
          data.to === "lost"
            ? [LOST_REASONS[data.reason!], data.note]
                .filter(Boolean)
                .join(" · ")
            : (data.note ?? null),
      },
      now,
    );
    await logActivity(tx, {
      userId: s.userId,
      action: "lead.stage",
      entity: "lead",
      entityId: lead.id,
      data: { from: lead.status, to: data.to },
    });
    return moved.status;
  });
}

/** Anotação no atendimento (ATD-FR-004). */
export async function addDeskNote(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "leads.handle");
  const { leadId, body, forAdvertiser } = parse(noteSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const lead = await visibleLead(tx, s, leadId);
    assertHandler(s, lead);
    await addEvent(
      tx,
      { leadId, authorId: s.userId, kind: "note", body, forAdvertiser },
      now,
    );
  });
}

async function assertSalesProfile(db: Db, id: string) {
  const [p] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, id), arrayOverlaps(profiles.roles, ["sales"])));
  if (!p)
    throw AppError.validation([
      { field: "to", code: "invalid", message: "Escolha um vendedor interno." },
    ]);
}

/** Transferir o atendimento para outro vendedor ou para a fila geral (ATD-FR-008). */
export async function transferLead(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "leads.assign");
  const { leadId, to } = parse(transferSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const [lead] = await tx
      .select({ id: leads.id })
      .from(leads)
      .where(eq(leads.id, leadId));
    if (!lead) throw AppError.notFound();
    if (to) await assertSalesProfile(tx, to);
    const [target] = to
      ? await tx
          .select({ name: profiles.name })
          .from(profiles)
          .where(eq(profiles.id, to))
      : [];
    await tx
      .update(leads)
      .set({ assignedTo: to, assignedAt: to ? now : null, updatedAt: now })
      .where(eq(leads.id, leadId));
    await addEvent(
      tx,
      {
        leadId,
        authorId: s.userId,
        kind: "assign",
        body: target
          ? `Transferido para ${target.name}`
          : "Devolvido à fila geral",
      },
      now,
    );
    await logActivity(tx, {
      userId: s.userId,
      action: "lead.transferred",
      entity: "lead",
      entityId: leadId,
      data: { to },
    });
  });
}

/** Vendedor responsável pelo anunciante: a carteira (ATD-FR-003, ATD-FR-008). */
export async function setAccountManager(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "leads.assign");
  const { storeId, to } = parse(managerSchema, input);
  await deps.db.transaction(async (tx) => {
    if (to) await assertSalesProfile(tx, to);
    const [store] = await tx
      .update(stores)
      .set({ accountManagerId: to })
      .where(eq(stores.id, storeId))
      .returning({ id: stores.id });
    if (!store) throw AppError.notFound();
    await logActivity(tx, {
      userId: s.userId,
      action: "store.account_manager",
      entity: "store",
      entityId: storeId,
      data: { to },
    });
  });
}

/**
 * **Registrar venda** (ATD-FR-006): o responsável informa o valor final; o veículo sai
 * do ar na hora (vendido), a venda fica registrada como da CajuGo e o atendimento vai
 * para Vendido. A comissão e a confirmação do anunciante são da 022.
 */
export async function registerDeskSale(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "leads.handle");
  const { leadId, finalPriceCents } = parse(saleSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const lead = await visibleLead(tx, s, leadId);
    assertHandler(s, lead);
    if (!isOpenStage(lead.status))
      throw AppError.conflict("Este atendimento já foi encerrado.");
    const [v] = await tx
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, lead.vehicleId))
      .for("update");
    if (!v || (v.status !== "published" && v.status !== "hidden"))
      throw AppError.conflict("Este veículo não está mais no ar.");
    // Comissão CajuGo (022, COM-FR-003): a regra aceita ao publicar, ou a que vale.
    const terms =
      (v.commissionTerms as Terms | null) ?? (await termsForVehicle(tx, v));
    const [sale] = await tx
      .insert(sales)
      .values({
        vehicleId: v.id,
        storeId: v.storeId,
        finalPriceCents,
        attribution: "cajugo",
        confirmedBy: s.userId,
        feeBps: terms.pctBps,
        feeCents: commissionCents(terms, finalPriceCents),
        cajugoStatus: "to_confirm",
        cajugoTerms: terms,
        createdAt: now,
      })
      .returning({ id: sales.id });
    await tx
      .update(vehicles)
      .set({
        status: "sold",
        soldAt: now,
        saleId: sale.id,
        shareBeforeSale: v.shareOnCajugo,
        shareOnCajugo: false,
        updatedAt: now,
      })
      .where(eq(vehicles.id, v.id));
    await tx
      .update(leads)
      .set({ status: "sold", updatedAt: now })
      .where(eq(leads.id, lead.id));
    await addEvent(
      tx,
      {
        leadId: lead.id,
        authorId: s.userId,
        kind: "stage",
        stage: "sold",
        body: `Venda registrada: ${(finalPriceCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`,
      },
      now,
    );
    await logActivity(tx, {
      userId: s.userId,
      action: "sale.registered_by_cajugo",
      entity: "vehicle",
      entityId: v.id,
      data: { leadId: lead.id, finalPriceCents },
    });
  });
}

/** Desfazer a venda em até 7 dias (ATD-FR-006): o veículo volta como estava. */
export async function undoDeskSale(
  deps: DeskDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const s = authorizeTo(session, "leads.handle");
  const { leadId } = parse(claimSchema, input);
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const lead = await visibleLead(tx, s, leadId);
    assertHandler(s, lead);
    const [v] = await tx
      .select({ saleId: vehicles.saleId, storeId: vehicles.storeId })
      .from(vehicles)
      .where(eq(vehicles.id, lead.vehicleId));
    const sale =
      lead.status === "sold" && v?.saleId
        ? await cajugoSale(tx, v.saleId)
        : null;
    if (!sale) throw AppError.conflict("Não há venda da CajuGo para desfazer.");
    // Comissão já paga não desfaz (COM-FR-007).
    if (sale.cajugoStatus === "paid")
      throw AppError.conflict(
        "A comissão desta venda já foi paga. Fale com o admin.",
      );
    await reopenInTx(
      tx,
      { storeId: v.storeId, vehicleId: lead.vehicleId, userId: s.userId },
      now,
    );
    await tx
      .update(sales)
      .set({ canceledAt: now, cajugoStatus: "canceled" })
      .where(eq(sales.id, sale.id));
    await tx
      .update(leads)
      .set({ status: "negotiating", updatedAt: now })
      .where(eq(leads.id, lead.id));
    await addEvent(
      tx,
      {
        leadId: lead.id,
        authorId: s.userId,
        kind: "stage",
        stage: "negotiating",
        body: "Venda desfeita",
      },
      now,
    );
  });
}
