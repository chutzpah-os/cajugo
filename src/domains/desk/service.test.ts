import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { personWith } from "@/domains/billing/testing/fixtures";
import { car, liveStore } from "@/domains/showcase/testing/fixtures";
import { contactStore } from "@/domains/leads/service";
import {
  activityLog,
  leads,
  sales,
  stores,
  vehicles,
} from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { uuidv7 } from "@/platform/db/uuid";
import {
  addDeskNote,
  claimLead,
  deskLead,
  deskQueue,
  moveDeskLead,
  registerDeskSale,
  setAccountManager,
  transferLead,
  undoDeskSale,
} from "./service";

const NOW = new Date("2026-12-01T12:00:00Z");

describe("Atendimento CajuGo (021)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = (now = NOW) => ({ db: t.db, now: () => now });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  /** Anunciante no ar, um veículo e um interessado pelo formulário. */
  async function interest(storeSet: Partial<typeof stores.$inferInsert> = {}) {
    const store = await liveStore(t.db, `loja-${uuidv7().slice(-6)}`, storeSet);
    const v = await car(t.db, store.storeId!);
    const r = await contactStore(
      t.db,
      {
        requestId: uuidv7(),
        vehicleId: v.id,
        origin: "cajugo",
        name: "Carla Souza",
        email: "carla@x.com",
        phone: "(79) 99876-5432",
      },
      { ipHash: uuidv7(), now: NOW },
    );
    expect(r).toEqual({ ok: true });
    const [lead] = await t.db
      .select()
      .from(leads)
      .where(eq(leads.vehicleId, v.id));
    return { store, vehicle: v, lead };
  }

  it("[ATD-FR-003] sem carteira, o pedido cai na fila geral; com carteira, já nasce do responsável", async () => {
    const vera = await personWith(t.db, "sales");
    const free = await interest();
    const owned = await interest({ accountManagerId: vera.userId });

    expect(free.lead.assignedTo).toBeNull();
    expect(owned.lead.assignedTo).toBe(vera.userId);
    const queue = await deskQueue(deps(), vera, { view: "queue" });
    expect(queue.cards.map((c) => c.id)).toEqual([free.lead.id]);
    const mine = await deskQueue(deps(), vera, { view: "mine" });
    expect(mine.cards.map((c) => c.id)).toEqual([owned.lead.id]);
    expect(mine.counts).toEqual({ mine: 1, queue: 1 });
  });

  it("[ATD-FR-003] [ATD-SEC-003] Assumir: o primeiro leva; o segundo recebe 409; fica no histórico e no registro", async () => {
    const vera = await personWith(t.db, "sales");
    const davi = await personWith(t.db, "sales");
    const { lead } = await interest();

    await claimLead(deps(), vera, { leadId: lead.id });
    const second = await claimLead(deps(), davi, { leadId: lead.id }).catch(
      (e) => e,
    );

    expect(second).toMatchObject({ status: 409 });
    const view = await deskLead(deps(), vera, lead.id);
    expect(view.assigned?.id).toBe(vera.userId);
    expect(view.events[0].text).toBe("Assumiu o atendimento");
    const log = await t.db.select().from(activityLog);
    expect(log.map((l) => l.action)).toContain("lead.claimed");
  });

  it("[ATD-SEC-001] [ATD-FR-005] contato do interessado e do anunciante só para o responsável e o admin; de outro vendedor, 404", async () => {
    const vera = await personWith(t.db, "sales");
    const davi = await personWith(t.db, "sales");
    const admin = await personWith(t.db, "admin");
    const { lead } = await interest({ accountManagerId: vera.userId });
    const queued = await interest();

    const own = await deskLead(deps(), vera, lead.id);
    const asAdmin = await deskLead(deps(), admin, lead.id);
    const before = await deskLead(deps(), davi, queued.lead.id);

    expect(own.buyer).toMatchObject({
      name: "Carla Souza",
      phone: "5579998765432",
    });
    expect(own.buyer?.whatsappUrl).toMatch(/^https:\/\/wa\.me\/5579998765432/);
    expect(own.advertiser.whatsappUrl).toMatch(/^https:\/\/wa\.me\//);
    expect(asAdmin.buyer?.name).toBe("Carla Souza");
    expect(before.buyer).toBeNull();
    expect(before.can.claim).toBe(true);
    await expect(deskLead(deps(), davi, lead.id)).rejects.toMatchObject({
      status: 404,
    });
    const owner = await personWith(t.db, "store_owner");
    await expect(deskLead(deps(), owner, lead.id)).rejects.toMatchObject({
      status: 403,
    });
  });

  it("[ATD-FR-004] etapas com histórico; Perdido sem motivo é recusado; encerrado não muda", async () => {
    const vera = await personWith(t.db, "sales");
    const { lead } = await interest({ accountManagerId: vera.userId });

    await moveDeskLead(deps(), vera, { leadId: lead.id, to: "contacting" });
    await moveDeskLead(deps(), vera, {
      leadId: lead.id,
      to: "qualified",
      note: "Tem entrada de 30%",
    });
    const noReason = await moveDeskLead(deps(), vera, {
      leadId: lead.id,
      to: "lost",
    }).catch((e) => e);
    await addDeskNote(deps(), vera, { leadId: lead.id, body: "Liga à tarde" });
    await moveDeskLead(deps(), vera, {
      leadId: lead.id,
      to: "lost",
      reason: "no_credit",
    });
    const closed = await moveDeskLead(deps(), vera, {
      leadId: lead.id,
      to: "contacting",
    }).catch((e) => e);

    expect(noReason).toMatchObject({ status: 422 });
    expect(closed).toMatchObject({ status: 409 });
    const view = await deskLead(deps(), vera, lead.id);
    expect(view.stageLabel).toBe("Perdido");
    expect(view.lostReason).toBe("Sem crédito");
    expect(view.events.map((e) => e.text)).toEqual([
      "Perdido: Sem crédito",
      "Liga à tarde",
      "Qualificado: Tem entrada de 30%",
      "Em contato",
    ]);
  });

  it("[ATD-FR-008] admin transfere o atendimento e a carteira e vê Todos; vendedor não", async () => {
    const vera = await personWith(t.db, "sales");
    const davi = await personWith(t.db, "sales");
    const admin = await personWith(t.db, "admin");
    const { lead, store } = await interest({ accountManagerId: vera.userId });

    await transferLead(deps(), admin, { leadId: lead.id, to: davi.userId });
    await setAccountManager(deps(), admin, {
      storeId: store.storeId,
      to: davi.userId,
    });

    expect((await deskLead(deps(), davi, lead.id)).buyer?.name).toBe(
      "Carla Souza",
    );
    const [s] = await t.db
      .select({ m: stores.accountManagerId })
      .from(stores)
      .where(eq(stores.id, store.storeId!));
    expect(s.m).toBe(davi.userId);
    expect(
      (await deskQueue(deps(), admin, { view: "all" })).cards,
    ).toHaveLength(1);
    await expect(
      deskQueue(deps(), vera, { view: "all" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      transferLead(deps(), vera, { leadId: lead.id, to: null }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      transferLead(deps(), admin, { leadId: lead.id, to: admin.userId }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("[ATD-FR-006] venda pela equipe: veículo vendido, venda da CajuGo e atendimento Vendido; desfazer em até 7 dias", async () => {
    const vera = await personWith(t.db, "sales");
    const { lead, vehicle } = await interest({ accountManagerId: vera.userId });

    await registerDeskSale(deps(), vera, {
      leadId: lead.id,
      finalPriceCents: 4_800_000,
    });

    const [v] = await t.db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, vehicle.id));
    expect(v.status).toBe("sold");
    const [sale] = await t.db.select().from(sales);
    expect(sale).toMatchObject({
      attribution: "cajugo",
      finalPriceCents: 4_800_000,
      confirmedBy: vera.userId,
    });
    const view = await deskLead(deps(), vera, lead.id);
    expect(view).toMatchObject({
      stage: "sold",
      sale: { finalPriceCents: 4_800_000, canUndo: true },
    });

    const late = new Date(NOW.getTime() + 8 * 86_400_000);
    await expect(
      undoDeskSale(deps(late), vera, { leadId: lead.id }),
    ).rejects.toMatchObject({ status: 409 });
    await undoDeskSale(deps(), vera, { leadId: lead.id });
    const [back] = await t.db
      .select({ status: vehicles.status })
      .from(vehicles)
      .where(eq(vehicles.id, vehicle.id));
    expect(back.status).toBe("published");
    expect((await deskLead(deps(), vera, lead.id)).stage).toBe("negotiating");
  });

  it("[ATD-FR-006] sem assumir, não registra venda (409)", async () => {
    const vera = await personWith(t.db, "sales");
    const { lead } = await interest();

    await expect(
      registerDeskSale(deps(), vera, {
        leadId: lead.id,
        finalPriceCents: 4_800_000,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
