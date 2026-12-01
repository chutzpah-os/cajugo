import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { profiles, sales } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { storeOwner } from "@/domains/billing/testing/fixtures";
import { vehicleRow } from "@/domains/vehicles/testing/fixtures";
import { saveDraft } from "@/domains/vehicles/service";
import { fakeFipe } from "@/domains/vehicles/testing/fipe";
import {
  NETWORK_ENDS_AT,
  NETWORK_ENDS_LABEL,
  networkPanelOpen,
  purgeClosedNetwork,
} from "./shutdown";
import { activeSeller, sellerRow } from "./testing/fixtures";

const AFTER = new Date(NETWORK_ENDS_AT.getTime() + 1000);
const BEFORE = new Date(NETWORK_ENDS_AT.getTime() - 1000);

describe("fim da Rede Caju", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const destroyed: string[] = [];
  const cloudinary = {
    destroy: async (id: string) => {
      destroyed.push(id);
    },
  };
  beforeEach(async () => {
    t = await createTestDb();
    destroyed.length = 0;
  });
  afterEach(async () => {
    await t.close();
  });

  it("[END-FR-002] [END-FR-003] o painel fica aberto até 31/12/2026 e fecha depois", () => {
    expect(NETWORK_ENDS_LABEL).toBe("31/12/2026");
    expect(networkPanelOpen(BEFORE)).toBe(true);
    expect(networkPanelOpen(AFTER)).toBe(false);
  });

  it("[END-SEC-001] antes do fim, nada é apagado", async () => {
    await activeSeller(t.db, "ANA1", { documentFrontPublicId: "docs/a" });

    expect(await purgeClosedNetwork(t.db, BEFORE, cloudinary)).toBe(0);
    expect(destroyed).toEqual([]);
  });

  it("[END-SEC-001] depois do fim, apaga documento e Pix de quem não tem comissão a receber", async () => {
    const s = await activeSeller(t.db, "ANA1", {
      documentFrontPublicId: "docs/a",
      documentBackPublicId: "docs/b",
    });

    const n = await purgeClosedNetwork(t.db, AFTER, cloudinary);

    expect(n).toBe(1);
    expect(destroyed).toEqual(["docs/a", "docs/b"]);
    const row = await sellerRow(t.db, s.userId);
    expect(row.documentFrontPublicId).toBeNull();
    const [p] = await t.db
      .select({ pixKey: profiles.pixKey })
      .from(profiles)
      .where(eq(profiles.id, s.userId));
    expect(p.pixKey).toBeNull();
  });

  it("[END-SEC-001] com comissão a receber, mantém para pagar; indicador mantém a chave Pix", async () => {
    const owed = await activeSeller(t.db, "ANA1", {
      documentFrontPublicId: "docs/a",
    });
    const referrer = await activeSeller(t.db, "BIA2", {
      documentFrontPublicId: "docs/r",
    });
    await t.db
      .update(profiles)
      .set({ roles: ["seller", "referrer"] })
      .where(eq(profiles.id, referrer.userId));
    const store = await storeOwner(t.db, "loja-a", "a@x.com");
    const { vehicleId } = await saveDraft(
      { db: t.db, fipe: fakeFipe() },
      store,
      { priceCents: 1000000 },
    );
    await t.db.insert(sales).values({
      vehicleId: (await vehicleRow(t.db, vehicleId)).id,
      storeId: store.storeId!,
      finalPriceCents: 1000000,
      attribution: "link",
      sellerId: owed.userId,
      commissionCents: 50000,
      commissionStatus: "to_receive",
      confirmedBy: store.userId,
    });

    await purgeClosedNetwork(t.db, AFTER, cloudinary);

    expect(destroyed).toEqual(["docs/r"]);
    expect((await sellerRow(t.db, owed.userId)).documentFrontPublicId).toBe(
      "docs/a",
    );
    const [p] = await t.db
      .select({ pixKey: profiles.pixKey })
      .from(profiles)
      .where(eq(profiles.id, referrer.userId));
    expect(p.pixKey).not.toBeNull();
  });
});
