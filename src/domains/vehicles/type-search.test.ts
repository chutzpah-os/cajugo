import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import { saveDraft } from "./service";
import { fakeFipe } from "./testing/fipe";
import { storeOwner, vehicleRow } from "./testing/fixtures";

describe("busca por tipo e pela ficha (014, TIP-FR-009)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({
    db: t.db,
    fipe: fakeFipe(),
    now: () => new Date("2026-12-09T12:00:00Z"),
  });

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[TIP-FR-009] o texto da busca tem o tipo, no singular e no plural, e a cilindrada", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    const { vehicleId } = await saveDraft(deps(), a, {
      type: "moto",
      displacementCc: 160,
    });

    const text = (await vehicleRow(t.db, vehicleId)).searchText;
    expect(text).toContain("moto");
    expect(text).toContain("motos");
    expect(text).toContain("160 cc");
  });

  it("[TIP-FR-009] máquina acha pela categoria e pela marca escrita; caminhão sem acento", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    const maquina = await saveDraft(deps(), a, {
      type: "maquinas",
      make: "Caterpillar",
      model: "320 GC",
      machineCategory: "escavadeira",
    });
    const caminhao = await saveDraft(deps(), a, { type: "caminhao" });

    const text = (await vehicleRow(t.db, maquina.vehicleId)).searchText;
    expect(text).toContain("caterpillar 320 gc");
    expect(text).toContain("escavadeira");
    expect((await vehicleRow(t.db, caminhao.vehicleId)).searchText).toContain(
      "caminhao",
    );
  });

  it("[TIP-FR-009] carro continua com marca, modelo e versão, sem o tipo atrapalhar", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    const { vehicleId } = await saveDraft(deps(), a, {});

    expect((await vehicleRow(t.db, vehicleId)).searchText).toBe("carro carros");
  });
});
