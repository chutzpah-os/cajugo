import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import { filtersToQuery, parseFilters } from "./filters";
import { searchLabel } from "./saved-search";
import { searchShowcase } from "./service";
import { car, liveStore } from "./testing/fixtures";

const CLEAN = {
  origin: "private",
  damage: "none",
  gnv: "none",
  remarked: false,
  lien: false,
  judicialRestriction: false,
  theft: false,
};

describe("filtro Procedência da vitrine [1a] (019)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[PRO-FR-006] ?procedencia= na URL, valor inválido ignorado, ida e volta", () => {
    const f = parseFilters({ procedencia: "limpo,leilao,foguete" });

    expect(f.provenances).toEqual(["limpo", "leilao"]);
    expect(filtersToQuery(f)).toBe("procedencia=limpo,leilao");
    expect(parseFilters({}).provenances).toBeUndefined();
    expect(
      searchLabel({ query: "procedencia=enchente", discoveryPath: null }),
    ).toBe("Enchente (recuperado)");
  });

  it("[PRO-FR-006] Histórico limpo mostra só o limpo; Leilão, Média monta e Enchente, cada um o seu", async () => {
    const a = await liveStore(t.db, "loja-a");
    const clean = await car(t.db, a.storeId, CLEAN);
    const fleetSmall = await car(t.db, a.storeId, {
      ...CLEAN,
      origin: "fleet",
      damage: "small",
    });
    const auction = await car(t.db, a.storeId, {
      ...CLEAN,
      origin: "auction_bank",
    });
    const flood = await car(t.db, a.storeId, {
      ...CLEAN,
      damage: "flood_recovered",
    });
    const medium = await car(t.db, a.storeId, {
      ...CLEAN,
      damage: "medium_recovered",
    });
    await car(t.db, a.storeId, { ...CLEAN, lien: true });
    await car(t.db, a.storeId); // não informado: fora de todos
    const ids = async (procedencia: string) =>
      (
        await searchShowcase(t.db, {
          scope: "showcase",
          filters: parseFilters({ procedencia }),
        })
      ).items
        .map((i) => i.vehicleId)
        .sort();

    expect(await ids("limpo")).toEqual([clean.id, fleetSmall.id].sort());
    expect(await ids("leilao")).toEqual([auction.id]);
    expect(await ids("enchente")).toEqual([flood.id]);
    expect(await ids("media-monta")).toEqual([medium.id]);
    expect(await ids("leilao,enchente")).toEqual([auction.id, flood.id].sort());
  });
});
