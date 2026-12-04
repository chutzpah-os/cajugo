import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { personWith } from "@/domains/billing/testing/fixtures";
import { car, liveStore } from "@/domains/showcase/testing/fixtures";
import { registerDeskSale, undoDeskSale } from "@/domains/desk/service";
import { leads, sales } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { cajugoSaleOf, confirmCajugoSale, contestCajugoSale } from "./service";

const NOW = new Date("2026-12-03T12:00:00Z");

describe("comissão na venda da equipe CajuGo (022)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({ db: t.db, now: () => NOW });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  async function sold(terms?: object, price = 10_000_000) {
    const vera = await personWith(t.db, "sales");
    const store = await liveStore(t.db, "loja-a");
    const v = await car(t.db, store.storeId, {
      ...(terms ? { commissionTerms: terms, commissionAcceptedAt: NOW } : {}),
    });
    const [lead] = await t.db
      .insert(leads)
      .values({
        storeId: store.storeId,
        vehicleId: v.id,
        channel: "form",
        origin: "cajugo",
        status: "qualified",
        assignedTo: vera.userId,
      })
      .returning();
    await registerDeskSale(deps(), vera, {
      leadId: lead.id,
      finalPriceCents: price,
    });
    return { vera, store, v, lead };
  }

  it("[COM-FR-003] calcula pela regra aceita ao publicar e guarda a regra na venda", async () => {
    const { store, v } = await sold({
      pctBps: 300,
      minCents: 0,
      maxCents: 200_000,
    });

    const view = await cajugoSaleOf(deps(), store, v.id);

    expect(view).toMatchObject({
      finalPriceCents: 10_000_000,
      commissionCents: 200_000,
      termsText: "3% do valor da venda, máximo R$ 2.000",
      status: "to_confirm",
    });
  });

  it("[COM-FR-003] sem aceite guardado, usa a regra que vale (2%, mínimo R$ 300)", async () => {
    const { store, v } = await sold(undefined, 1_000_000);

    expect((await cajugoSaleOf(deps(), store, v.id))?.commissionCents).toBe(
      30_000,
    );
  });

  it("[COM-FR-004] [COM-SEC-002] o lojista confirma (a pagar) ou contesta; loja B recebe 404", async () => {
    const { store, v } = await sold();
    const b = await liveStore(t.db, "loja-b");
    const sale = (await cajugoSaleOf(deps(), store, v.id))!;

    await expect(
      confirmCajugoSale(deps(), b, { saleId: sale.saleId }),
    ).rejects.toMatchObject({ status: 404 });
    await contestCajugoSale(deps(), store, {
      saleId: sale.saleId,
      note: "O valor foi R$ 95 mil",
    });
    expect((await cajugoSaleOf(deps(), store, v.id))?.status).toBe("contested");
    await confirmCajugoSale(deps(), store, { saleId: sale.saleId });

    const [row] = await t.db
      .select()
      .from(sales)
      .where(eq(sales.id, sale.saleId));
    expect(row).toMatchObject({
      cajugoStatus: "to_pay",
      cajugoConfirmedAt: NOW,
    });
    await expect(
      confirmCajugoSale(deps(), store, { saleId: sale.saleId }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("[COM-FR-007] desfazer cancela a comissão; já paga, não desfaz", async () => {
    const first = await sold();
    await undoDeskSale(deps(), first.vera, { leadId: first.lead.id });
    const [canceled] = await t.db.select().from(sales);
    expect(canceled.cajugoStatus).toBe("canceled");

    await t.close();
    t = await createTestDb();
    const second = await sold();
    await t.db.update(sales).set({ cajugoStatus: "paid" });
    await expect(
      undoDeskSale(deps(), second.vera, { leadId: second.lead.id }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
