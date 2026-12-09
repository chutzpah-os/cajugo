import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import {
  activeFilters,
  filtersToQuery,
  parseFilters,
  typeFilterSections,
} from "./filters";
import { searchShowcase } from "./service";
import { car, liveStore } from "./testing/fixtures";

describe("filtros de cada tipo (014, TIP-FR-007)", () => {
  it("[TIP-FR-007] cilindrada, horas e tração na URL; valor inválido é ignorado", () => {
    const f = parseFilters({
      tipo: "moto",
      cc_de: "150",
      cc_ate: "300",
      horas_ate: "5000",
      tracao: "4x4,6x4,9x9",
    });

    expect(f).toMatchObject({
      ccFrom: 150,
      ccTo: 300,
      hoursTo: 5000,
      tractions: ["4x4", "6x4"],
    });
    expect(filtersToQuery(f)).toBe(
      "tipo=moto&cc_de=150&cc_ate=300&horas_ate=5000&tracao=4x4,6x4",
    );
    expect(activeFilters(f)).toBe(3);
    expect(parseFilters({ cc_de: "abc" }).ccFrom).toBeUndefined();
  });

  it("[TIP-FR-007] seções por tipo: km e câmbio no carro (e sem tipo), cilindrada na moto, horas e tração nas máquinas", () => {
    expect(typeFilterSections(undefined)).toEqual(["km", "cambio"]);
    expect(typeFilterSections("carro")).toEqual(["km", "cambio"]);
    expect(typeFilterSections("moto")).toEqual(["km", "cilindrada"]);
    expect(typeFilterSections("maquinas")).toEqual(["horas", "tracao"]);
  });

  describe("na consulta", () => {
    let t: Awaited<ReturnType<typeof createTestDb>>;

    beforeEach(async () => {
      vi.stubEnv("HASH_SECRET", "segredo-de-teste");
      t = await createTestDb();
      const { storeId } = await liveStore(t.db, "loja-a");
      await car(t.db, storeId, {
        type: "moto",
        model: "CG",
        displacementCc: 160,
      });
      await car(t.db, storeId, {
        type: "moto",
        model: "MT-07",
        displacementCc: 689,
      });
      await car(t.db, storeId, {
        type: "maquinas",
        model: "3CX",
        hoursUsed: 3000,
        traction: "4x4",
      });
      await car(t.db, storeId, {
        type: "maquinas",
        model: "PC200",
        hoursUsed: 9000,
        traction: "4x2",
      });
    });
    afterEach(async () => {
      vi.unstubAllEnvs();
      await t.close();
    });

    const models = async (params: Record<string, string>) =>
      (
        await searchShowcase(t.db, {
          scope: "showcase",
          filters: parseFilters(params),
        })
      ).items
        .map((i) => i.model)
        .sort();

    it("[TIP-FR-007] filtra por cilindrada, horas de uso e tração", async () => {
      expect(await models({ tipo: "moto", cc_ate: "300" })).toEqual(["CG"]);
      expect(await models({ tipo: "moto", cc_de: "300" })).toEqual(["MT-07"]);
      expect(await models({ tipo: "maquinas", horas_ate: "5000" })).toEqual([
        "3CX",
      ]);
      expect(await models({ tipo: "maquinas", tracao: "4x2" })).toEqual([
        "PC200",
      ]);
    });
  });
});
