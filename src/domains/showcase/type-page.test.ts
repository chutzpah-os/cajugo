import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import { parseFilters } from "./filters";
import { searchShowcase, vehiclePage } from "./service";
import { car, liveStore } from "./testing/fixtures";

describe("ficha do tipo na página e no card (014, TIP-FR-006)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let storeId: string;

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
    storeId = (await liveStore(t.db, "loja-a")).storeId;
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[TIP-FR-006] moto mostra cilindrada e partida na ficha", async () => {
    const { id } = await car(t.db, storeId, {
      type: "moto",
      make: "Honda",
      model: "CG",
      displacementCc: 160,
      starter: "electric",
      transmission: null,
    });

    const page = await vehiclePage(t.db, id);

    expect(page).toMatchObject({
      kind: "vehicle",
      type: "moto",
      typeSpecs: [
        ["Cilindrada", "160 cc"],
        ["Partida", "Elétrica"],
      ],
    });
  });

  it("[TIP-FR-006] máquina: horas de uso no lugar da km, na ficha e no card", async () => {
    const { id } = await car(t.db, storeId, {
      type: "maquinas",
      make: "JCB",
      model: "3CX",
      mileageKm: null,
      hoursUsed: 3200,
      powerHp: 92,
      traction: "4x4",
      machineCategory: "retroescavadeira",
    });

    const page = await vehiclePage(t.db, id);
    const [card] = (
      await searchShowcase(t.db, {
        scope: "showcase",
        filters: parseFilters({ tipo: "maquinas" }),
      })
    ).items;

    expect(page).toMatchObject({
      typeSpecs: expect.arrayContaining([
        ["Horas de uso", "3.200 h"],
        ["Potência", "92 cv"],
        ["Tração", "4x4"],
        ["Categoria", "Retroescavadeira"],
      ]),
    });
    expect(card).toMatchObject({ mileageKm: null, hoursUsed: 3200 });
  });
});
