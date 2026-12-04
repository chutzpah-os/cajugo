import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { car, liveStore } from "@/domains/showcase/testing/fixtures";
import { sales } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { markSold, undoSold } from "./service";

const NOW = new Date("2026-12-04T12:00:00Z");
const DAY = 86_400_000;

describe("venda pelo anunciante durante a exclusividade (025, D3)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({ db: t.db, now: () => NOW });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  it("[EXC-FR-005] marcar vendido no prazo da exclusividade gera a comissão a pagar, na regra aceita", async () => {
    const a = await liveStore(t.db, "loja-a");
    const v = await car(t.db, a.storeId, {
      priceCents: 6_000_000,
      exclusiveUntil: new Date(NOW.getTime() + 10 * DAY),
      commissionTerms: { pctBps: 300, minCents: 0, maxCents: null },
    });

    await markSold(deps(), a, v.id);

    const [sale] = await t.db.select().from(sales);
    expect(sale).toMatchObject({
      attribution: "store",
      finalPriceCents: 6_000_000,
      feeCents: 180_000,
      cajugoStatus: "to_pay",
    });
  });

  it("[EXC-FR-005] fora da exclusividade, vender por conta própria não gera comissão; desfazer cancela a que gerou", async () => {
    const a = await liveStore(t.db, "loja-a");
    const free = await car(t.db, a.storeId, {
      exclusiveUntil: new Date(NOW.getTime() - DAY),
    });
    const held = await car(t.db, a.storeId, {
      exclusiveUntil: new Date(NOW.getTime() + DAY),
    });

    await markSold(deps(), a, free.id);
    await markSold(deps(), a, held.id);
    await undoSold(deps(), a, held.id);

    const rows = await t.db.select().from(sales);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      vehicleId: held.id,
      cajugoStatus: "canceled",
    });
  });
});
