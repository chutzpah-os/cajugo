import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  payingStore,
  personWith,
  storeOwner,
} from "@/domains/billing/testing/fixtures";
import { car } from "@/domains/showcase/testing/fixtures";
import {
  acceptContract,
  approveStore,
  approveVehicles,
} from "@/domains/listing/service";
import {
  referralCodes,
  referralRewards,
  referrals,
} from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";

const NOW = new Date("2026-12-04T12:00:00Z");

describe("Caju Indica com prêmio fixo (026)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({ db: t.db, now: () => NOW });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  /** Ricardo indica a Loja Nova, que aceita o contrato e é aprovada. */
  async function referred() {
    const ricardo = await payingStore(t.db, "loja-ricardo", {
      billingDay: 10,
      nextDueAt: new Date("2026-12-10T03:00:00Z"),
    });
    const [{ code }] = await t.db
      .select({ code: referralCodes.code })
      .from(referralCodes)
      .where(eq(referralCodes.profileId, ricardo.userId));
    const nova = await storeOwner(t.db, "loja-nova", "n@x.com", {
      referralCode: code,
    });
    const admin = await personWith(t.db, "admin");
    await acceptContract(deps(), nova, { accept: true });
    await approveStore(deps(), admin, { storeId: nova.storeId });
    return { ricardo, nova, admin };
  }

  it("[REF-FR-101] o 1º veículo aprovado da loja indicada paga R$ 50 uma vez, no saldo", async () => {
    const { ricardo, nova, admin } = await referred();
    const v1 = await car(t.db, nova.storeId!, { approvedAt: null });
    const v2 = await car(t.db, nova.storeId!, { approvedAt: null });

    await approveVehicles(deps(), admin, { vehicleIds: [v1.id] });
    await approveVehicles(deps(), admin, { vehicleIds: [v2.id] });

    const rewards = await t.db.select().from(referralRewards);
    expect(rewards).toEqual([
      expect.objectContaining({
        beneficiaryId: ricardo.userId,
        amountCents: 5_000,
        target: "balance",
        invoiceId: null,
      }),
    ]);
    const [ref] = await t.db.select().from(referrals);
    expect(ref.status).toBe("ended");
  });

  it("[REF-SEC-101] sem indicação, aprovar não paga nada", async () => {
    const admin = await personWith(t.db, "admin");
    const loja = await storeOwner(t.db, "loja-sozinha", "s@x.com");
    await acceptContract(deps(), loja, { accept: true });
    await approveStore(deps(), admin, { storeId: loja.storeId });
    const v = await car(t.db, loja.storeId!, { approvedAt: null });

    await approveVehicles(deps(), admin, { vehicleIds: [v.id] });

    expect(await t.db.select().from(referralRewards)).toEqual([]);
  });
});
