import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { personWith } from "@/domains/billing/testing/fixtures";
import { car, liveStore } from "@/domains/showcase/testing/fixtures";
import { parseFilters } from "@/domains/showcase/filters";
import { searchShowcase } from "@/domains/showcase/service";
import { sales } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import {
  commissionsAdmin,
  markCommissionPaid,
  storeCommissions,
} from "./charges";

const NOW = new Date("2026-12-04T12:00:00Z");
const DAY = 86_400_000;

describe("cobrança da comissão (022)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({ db: t.db, now: () => NOW });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  /** `base`: a regra da vitrine usa o relógio do banco, então os testes dela usam o real. */
  async function toPay(confirmedDaysAgo: number, base: Date = NOW) {
    const a = await liveStore(t.db, "loja-a");
    const sold = await car(t.db, a.storeId, { status: "sold" });
    const onAir = await car(t.db, a.storeId);
    const [sale] = await t.db
      .insert(sales)
      .values({
        vehicleId: sold.id,
        storeId: a.storeId,
        finalPriceCents: 5_000_000,
        attribution: "cajugo",
        confirmedBy: a.userId,
        feeCents: 100_000,
        cajugoStatus: "to_pay",
        cajugoConfirmedAt: new Date(base.getTime() - confirmedDaysAgo * DAY),
      })
      .returning();
    return { a, sale, onAir };
  }

  it("[COM-FR-005] o anunciante vê a comissão a pagar com o vencimento; o admin marca como paga", async () => {
    const { a, sale } = await toPay(1);
    const admin = await personWith(t.db, "admin");

    const mine = await storeCommissions(deps(), a);
    expect(mine.items).toEqual([
      expect.objectContaining({
        commissionCents: 100_000,
        dueAt: new Date(NOW.getTime() + 4 * DAY),
        overdue: false,
      }),
    ]);
    const before = await commissionsAdmin(deps(), admin, "to_pay");
    expect(before.toReceiveCents).toBe(100_000);

    await markCommissionPaid(deps(), admin, { saleId: sale.id });

    const [row] = await t.db.select().from(sales).where(eq(sales.id, sale.id));
    expect(row.cajugoStatus).toBe("paid");
    await expect(
      markCommissionPaid(deps(), admin, { saleId: sale.id }),
    ).rejects.toMatchObject({ status: 409 });
    const support = await personWith(t.db, "support");
    await expect(
      markCommissionPaid(deps(), support, { saleId: sale.id }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("[COM-FR-006] comissão vencida há mais de 15 dias tira os veículos do anunciante da vitrine", async () => {
    const { onAir } = await toPay(21, new Date());

    const list = await searchShowcase(t.db, {
      scope: "showcase",
      filters: parseFilters({}),
    });

    expect(list.items.map((i) => i.vehicleId)).not.toContain(onAir.id);
  });

  it("[COM-FR-006] vencida há menos de 15 dias, os veículos continuam na vitrine", async () => {
    const { onAir } = await toPay(10, new Date());

    const list = await searchShowcase(t.db, {
      scope: "showcase",
      filters: parseFilters({}),
    });

    expect(list.items.map((i) => i.vehicleId)).toContain(onAir.id);
  });
});
