import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import { parseFilters } from "./filters";
import { countMatches, facets, searchShowcase } from "./service";
import { car, liveStore } from "./testing/fixtures";

describe("filtro por tipo na vitrine (014)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
    const { storeId } = await liveStore(t.db, "loja-a");
    await car(t.db, storeId, { make: "Fiat", model: "Argo" });
    await car(t.db, storeId, { make: "Fiat", model: "Mobi" });
    await car(t.db, storeId, { type: "moto", make: "Honda", model: "CG" });
    await car(t.db, storeId, { type: "moto", make: "Yamaha", model: "Fazer" });
    await car(t.db, storeId, {
      type: "caminhao",
      make: "Scania",
      model: "R450",
    });
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[TIP-FR-007] marcar Moto mostra só motos, e a árvore só as marcas de moto, com a contagem", async () => {
    // Act
    const motos = await searchShowcase(t.db, {
      scope: "showcase",
      filters: parseFilters({ tipo: "moto" }),
    });
    const f = await facets(t.db, "showcase", "moto");

    // Assert
    expect(motos.items.map((i) => i.model).sort()).toEqual(["CG", "Fazer"]);
    expect(
      await countMatches(t.db, "showcase", parseFilters({ tipo: "moto" })),
    ).toBe(2);
    expect(f.makes.map((m) => [m.name, m.count])).toEqual([
      ["Honda", 1],
      ["Yamaha", 1],
    ]);
  });

  it("[TIP-FR-007] [TIP-FR-008] sem tipo, todos os tipos; a lista Tipo traz a contagem de cada um", async () => {
    const all = await searchShowcase(t.db, {
      scope: "showcase",
      filters: parseFilters({}),
    });
    const f = await facets(t.db, "showcase");

    expect(all.total).toBe(5);
    expect(f.types).toEqual({ carro: 2, moto: 2, caminhao: 1 });
    expect(f.makes.map((m) => m.name)).toEqual(
      expect.arrayContaining(["Fiat", "Honda", "Scania"]),
    );
  });
});
