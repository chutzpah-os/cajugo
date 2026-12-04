import { describe, expect, it } from "vitest";
import { VEHICLE_TYPES } from "@/domains/showcase/vehicle-types";
import {
  hasFipe,
  REQUIRED_MESSAGE,
  TYPE_SPECS,
  usesHours,
  usesKm,
} from "./type-specs";

describe("ficha por tipo (014)", () => {
  it("[TIP-FR-001] [TIP-FR-022] todo tipo da vitrine tem ficha", () => {
    for (const t of VEHICLE_TYPES)
      expect(TYPE_SPECS[t.slug], t.slug).toBeDefined();
  });

  it("[TIP-FR-004] cada tipo mostra só os seus campos", () => {
    expect(TYPE_SPECS.carro.fields).toEqual([
      "mileageKm",
      "transmission",
      "fuel",
      "body",
    ]);
    expect(TYPE_SPECS.moto.fields).toContain("displacementCc");
    expect(TYPE_SPECS.moto.fields).not.toContain("body");
    expect(TYPE_SPECS.onibus.fields).toEqual(
      expect.arrayContaining(["axles", "traction", "passengers", "bodyMake"]),
    );
    expect(TYPE_SPECS.maquinas.fields).toEqual(
      expect.arrayContaining(["hoursUsed", "powerHp", "machineCategory"]),
    );
    expect(TYPE_SPECS.motorhome.fields).toEqual(
      expect.arrayContaining(["seats", "beds"]),
    );
    expect(TYPE_SPECS["bicicleta-eletrica"].fields).toEqual([
      "rangeKm",
      "motorW",
      "wheelSize",
    ]);
  });

  it("[TIP-FR-005] marca da FIPE do tipo ou da lista CajuGo", () => {
    expect(TYPE_SPECS.picape.brandSource).toBe("fipe:cars");
    expect(TYPE_SPECS.van.brandSource).toBe("fipe:cars");
    expect(TYPE_SPECS.scooter.brandSource).toBe("fipe:motorcycles");
    expect(TYPE_SPECS.triciclo.brandSource).toBe("fipe:motorcycles");
    expect(TYPE_SPECS.onibus.brandSource).toBe("fipe:trucks");
    for (const t of [
      "maquinas",
      "quadriciclo",
      "motorhome",
      "carretas",
      "bicicleta-eletrica",
    ] as const) {
      expect(TYPE_SPECS[t].brandSource, t).toBe("catalog");
      expect(hasFipe(t), t).toBe(false);
    }
  });

  it("[TIP-FR-015] campo principal de cada tipo, com a mensagem", () => {
    const required = Object.fromEntries(
      Object.entries(TYPE_SPECS).map(([k, v]) => [k, v.required]),
    );
    expect(required).toMatchObject({
      moto: "displacementCc",
      scooter: "displacementCc",
      quadriciclo: "displacementCc",
      triciclo: "displacementCc",
      caminhao: "axles",
      onibus: "axles",
      carretas: "axles",
      maquinas: "hoursUsed",
      van: "seats",
      motorhome: "seats",
      carro: null,
    });
    for (const spec of Object.values(TYPE_SPECS))
      if (spec.required) {
        expect(spec.fields).toContain(spec.required);
        expect(REQUIRED_MESSAGE[spec.required]).toMatch(/^Informe /);
      }
  });

  it("[TIP-FR-006] máquinas usam horas no lugar de km; carreta e bicicleta sem km", () => {
    expect(usesHours("maquinas")).toBe(true);
    expect(usesKm("maquinas")).toBe(false);
    expect(usesKm("carretas")).toBe(false);
    expect(usesKm("bicicleta-eletrica")).toBe(false);
    expect(usesKm("moto")).toBe(true);
    expect(usesHours("carro")).toBe(false);
  });

  it("[TIP-FR-007] filtros do tipo: km e câmbio no carro, cilindrada na moto, horas e tração nas máquinas", () => {
    expect(TYPE_SPECS.carro.filters).toEqual(["km", "cambio"]);
    expect(TYPE_SPECS.moto.filters).toEqual(["km", "cilindrada"]);
    expect(TYPE_SPECS.maquinas.filters).toEqual(["horas", "tracao"]);
  });
});
