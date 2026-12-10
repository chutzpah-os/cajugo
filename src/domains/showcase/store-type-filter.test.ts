import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import { showsTypeFilter } from "./filters";
import { facets } from "./service";
import { car, liveStore } from "./testing/fixtures";

describe("filtro Tipo no catálogo do anunciante (014, TIP-FR-011)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[TIP-FR-011] aparece só com veículos publicados de mais de um tipo, contando só os da loja", async () => {
    // Arrange
    const a = await liveStore(t.db, "loja-a");
    const b = await liveStore(t.db, "loja-b");
    await car(t.db, a.storeId);
    await car(t.db, a.storeId);
    await car(t.db, b.storeId, { type: "moto" });

    // Act
    const onlyCars = await facets(t.db, { storeId: a.storeId });
    await car(t.db, a.storeId, { type: "moto" });
    const mixed = await facets(t.db, { storeId: a.storeId });

    // Assert
    expect(onlyCars.types).toEqual({ carro: 2 });
    expect(showsTypeFilter(onlyCars.types)).toBe(false);
    expect(mixed.types).toEqual({ carro: 2, moto: 1 });
    expect(showsTypeFilter(mixed.types)).toBe(true);
  });
});
