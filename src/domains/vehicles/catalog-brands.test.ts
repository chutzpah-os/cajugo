import { describe, expect, it } from "vitest";
import {
  BUS_BODIES,
  catalogBrands,
  catalogModels,
  POPULAR_BRANDS,
  sortByPopularity,
} from "./catalog-brands";

describe("marcas sem FIPE e mais procuradas (014)", () => {
  it("[TIP-FR-005] máquinas pela lista CajuGo, na ordem do anexo, com modelos", () => {
    expect(catalogBrands("maquinas").slice(0, 3)).toEqual([
      "Caterpillar",
      "JCB",
      "Case Construction",
    ]);
    expect(catalogModels("maquinas", "JCB")).toEqual([
      "3CX",
      "4CX",
      "422ZX",
      "JS200",
    ]);
    // Empilhadeiras: modelo escrito.
    expect(catalogModels("maquinas", "Hyster")).toEqual([]);
  });

  it("[TIP-FR-005] quadriciclo, motorhome, carretas e bicicleta: marca e modelo escritos", () => {
    for (const t of [
      "quadriciclo",
      "motorhome",
      "carretas",
      "bicicleta-eletrica",
    ] as const)
      expect(catalogBrands(t), t).toEqual([]);
  });

  it("[TIP-FR-019] carroceria do ônibus pela lista CajuGo", () => {
    expect(Object.keys(BUS_BODIES)[0]).toBe("Marcopolo");
    expect(BUS_BODIES.Caio).toContain("Apache Vip");
  });

  it("[TIP-FR-019] marcas mais procuradas primeiro, na ordem do anexo; scooter e triciclo como moto", () => {
    const fipe = [
      { name: "Ducati" },
      { name: "AMAZONAS" },
      { name: "YAMAHA" },
      { name: "Honda" },
    ];

    expect(sortByPopularity("moto", fipe).map((b) => b.name)).toEqual([
      "Honda",
      "YAMAHA",
      "Ducati",
      "AMAZONAS",
    ]);
    expect(POPULAR_BRANDS.scooter).toBe(POPULAR_BRANDS.moto);
    expect(POPULAR_BRANDS.triciclo).toBe(POPULAR_BRANDS.moto);
    expect(POPULAR_BRANDS.caminhao?.[0]).toBe("Mercedes-Benz");
  });
});
