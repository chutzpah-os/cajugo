import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { personWith } from "@/domains/billing/testing/fixtures";
import { car, liveStore } from "@/domains/showcase/testing/fixtures";
import { activityLog, commissionRules } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import {
  deleteRule,
  rulesView,
  saveRule,
  termsForVehicle,
  vehicleCommission,
} from "./service";

describe("regras da comissão CajuGo (022)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({ db: t.db });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  it("[COM-FR-001] a regra padrão nasce com 2%, mínimo R$ 300 e sem teto; o admin troca e o registro guarda antes e depois", async () => {
    const admin = await personWith(t.db, "admin");
    expect((await rulesView(deps(), admin)).default).toMatchObject({
      pctBps: 200,
      minCents: 30_000,
      maxCents: null,
    });

    await saveRule(deps(), admin, {
      scope: "default",
      pctBps: 350,
      minCents: 50_000,
      maxCents: null,
    });

    expect((await rulesView(deps(), admin)).default.pctBps).toBe(350);
    const [log] = await t.db
      .select()
      .from(activityLog)
      .where(eq(activityLog.action, "commission.rule_saved"));
    expect(log.data).toMatchObject({
      before: { pctBps: 200 },
      after: { pctBps: 350 },
    });
    const rows = await t.db.select().from(commissionRules);
    expect(rows.filter((r) => r.scope === "default")).toHaveLength(1);
  });

  it("[COM-FR-002] faixa de preço, anunciante e veículo vencem a padrão, nessa ordem", async () => {
    const admin = await personWith(t.db, "admin");
    const store = await liveStore(t.db, "loja-a");
    const v = await car(t.db, store.storeId, { priceCents: 5_000_000 });

    await saveRule(deps(), admin, {
      scope: "price_band",
      fromPriceCents: 0,
      toPriceCents: 10_000_000,
      pctBps: 300,
      minCents: 0,
      maxCents: null,
    });
    expect((await termsForVehicle(t.db, v)).pctBps).toBe(300);
    await saveRule(deps(), admin, {
      scope: "store",
      storeId: store.storeId,
      pctBps: 400,
      minCents: 0,
      maxCents: null,
    });
    expect((await termsForVehicle(t.db, v)).pctBps).toBe(400);
    await saveRule(deps(), admin, {
      scope: "vehicle",
      vehicleId: v.id,
      pctBps: 500,
      minCents: 0,
      maxCents: 1_000_000,
    });
    expect(await termsForVehicle(t.db, v)).toEqual({
      pctBps: 500,
      minCents: 0,
      maxCents: 1_000_000,
    });

    const view = await rulesView(deps(), admin);
    await deleteRule(deps(), admin, { ruleId: view.vehicles[0].id });
    expect((await termsForVehicle(t.db, v)).pctBps).toBe(400);
    await expect(
      deleteRule(deps(), admin, { ruleId: view.default.id }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("[COM-SEC-001] suporte vê as regras sem poder mudar; lojista e vendedor interno não mudam", async () => {
    const support = await personWith(t.db, "support");
    const sales = await personWith(t.db, "sales");
    const rule = { scope: "default", pctBps: 100, minCents: 0, maxCents: null };

    expect((await rulesView(deps(), support)).canEdit).toBe(false);
    for (const who of [support, sales])
      await expect(saveRule(deps(), who, rule)).rejects.toMatchObject({
        status: 403,
      });
  });

  it("[COM-FR-004] [COM-SEC-002] o anunciante vê a regra do próprio veículo; de outra loja, 404", async () => {
    const a = await liveStore(t.db, "loja-a");
    const b = await liveStore(t.db, "loja-b");
    const v = await car(t.db, a.storeId);

    const mine = await vehicleCommission(deps(), a, v.id);

    expect(mine.text).toBe("2% do valor da venda, mínimo R$ 300, sem teto");
    await expect(vehicleCommission(deps(), b, v.id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("[COM-FR-001] máximo menor que o mínimo é recusado no campo", async () => {
    const admin = await personWith(t.db, "admin");

    const error = await saveRule(deps(), admin, {
      scope: "default",
      pctBps: 200,
      minCents: 50_000,
      maxCents: 10_000,
    }).catch((e) => e);

    expect(error).toMatchObject({ status: 422 });
    expect(error.errors[0].field).toBe("maxCents");
  });
});
