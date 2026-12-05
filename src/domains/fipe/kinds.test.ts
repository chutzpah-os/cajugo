import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import type { FipeClient, FipeKind } from "@/platform/fipe/client";
import { brands, identify, kindOfId, models, years } from "./service";

/** Cliente falso por tipo de tabela: registra o `kind` e os ids que recebe. */
function fakeByKind() {
  const calls: string[] = [];
  const BRANDS: Record<FipeKind, { id: string; name: string }[]> = {
    cars: [{ id: "23", name: "GM - Chevrolet" }],
    motorcycles: [
      { id: "77", name: "YAMAHA" },
      { id: "80", name: "HONDA" },
    ],
    trucks: [{ id: "109", name: "Mercedes-Benz" }],
  };
  const client: FipeClient = {
    async brands(kind = "cars") {
      calls.push(`${kind}/brands`);
      return BRANDS[kind];
    },
    async models(brandId, kind = "cars") {
      calls.push(`${kind}/${brandId}/models`);
      return [{ id: "5001", name: "CG 160 FAN Flex" }];
    },
    async years(brandId, modelId, kind = "cars") {
      calls.push(`${kind}/${brandId}/${modelId}/years`);
      return [{ code: "2024-1", label: "2024 Gasolina" }];
    },
    async price(brandId, modelId, yearCode, kind = "cars") {
      calls.push(`${kind}/${brandId}/${modelId}/${yearCode}`);
      return {
        fipeCode: "827001-1",
        priceCents: 1650000,
        month: "dezembro de 2026",
      };
    },
  };
  return { client, calls };
}

describe("FIPE de motos e caminhões (014, TIP-FR-005)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let fake: ReturnType<typeof fakeByKind>;
  const deps = () => ({
    db: t.db,
    fipe: fake.client,
    now: () => new Date("2026-12-04T12:00:00Z"),
  });

  beforeEach(async () => {
    t = await createTestDb();
    fake = fakeByKind();
  });
  afterEach(() => t.close());

  it("[TIP-FR-005] cada tabela guarda as suas marcas, com o id prefixado; a de carros não mistura", async () => {
    // Act
    const motos = await brands(deps(), "motorcycles");
    const trucks = await brands(deps(), "trucks");
    const cars = await brands(deps());

    // Assert
    expect(motos.map((b) => b.id).sort()).toEqual(["m:77", "m:80"]);
    expect(trucks).toEqual([{ id: "t:109", name: "Mercedes-Benz" }]);
    expect(cars).toEqual([{ id: "23", name: "GM - Chevrolet" }]);
    expect(kindOfId("m:77")).toBe("motorcycles");
    expect(kindOfId("t:109")).toBe("trucks");
    expect(kindOfId("23")).toBe("cars");
  });

  it("[TIP-FR-005] modelo, ano e referência da moto pela tabela de motos, com o id da API sem prefixo", async () => {
    // Arrange
    await brands(deps(), "motorcycles");

    // Act
    const [family] = await models(deps(), "m:80");
    const [year] = await years(deps(), "m:80", "m:5001");
    const id = await identify(deps(), {
      brandId: "m:80",
      modelId: "m:5001",
      yearId: year.id,
    });

    // Assert
    expect(family).toEqual({
      family: "CG",
      versions: [{ id: "m:5001", name: "CG 160 FAN Flex" }],
    });
    expect(year.id).toBe("m:5001:2024-1");
    expect(id).toMatchObject({
      make: "HONDA",
      model: "CG",
      version: "CG 160 FAN Flex",
      yearModel: 2024,
      reference: { fipeCode: "827001-1", priceCents: 1650000 },
    });
    expect(fake.calls).toEqual(
      expect.arrayContaining([
        "motorcycles/80/models",
        "motorcycles/80/5001/years",
        "motorcycles/80/5001/2024-1",
      ]),
    );
  });
});
