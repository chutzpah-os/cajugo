import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeCloudinary } from "@/platform/cloudinary/fake-cloudinary";
import { createTestDb } from "@/platform/db/testing/test-db";
import { brands, models } from "@/domains/fipe/service";
import {
  addPhoto,
  photoUpload,
  publish,
  saveDraft,
  saveProvenance,
} from "./service";
import { publishRequired } from "./publish-rules";
import { fakeFipe } from "./testing/fipe";
import { CLEAN_PROVENANCE, storeOwner, vehicleRow } from "./testing/fixtures";

describe("publicar por tipo (014)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let cloudinary: FakeCloudinary;
  const deps = () => ({
    db: t.db,
    cloudinary,
    fipe: fakeFipe(),
    now: () => new Date("2026-12-04T12:00:00Z"),
  });

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
    cloudinary = new FakeCloudinary();
    await brands(deps(), "motorcycles");
    await models(deps(), "m:23");
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  async function ready(
    s: Awaited<ReturnType<typeof storeOwner>>,
    input: Record<string, unknown>,
  ) {
    const { vehicleId } = await saveDraft(deps(), s, input);
    const signed = await photoUpload(deps(), s, vehicleId);
    cloudinary.simulateUpload(signed, { format: "jpg", bytes: 1000 });
    await addPhoto(
      deps(),
      s,
      vehicleId,
      `${signed.fields.folder}/${signed.fields.public_id}`,
    );
    await saveProvenance(deps(), s, vehicleId, CLEAN_PROVENANCE);
    return vehicleId;
  }

  const MOTO = {
    type: "moto",
    fipeBrandId: "m:23",
    fipeModelId: "m:1",
    fipeYearId: "m:1:2020-1",
    yearManufacture: 2020,
    mileageKm: 12000,
    fuel: "flex",
    priceCents: 1500000,
  };

  it("[TIP-FR-015] moto sem cilindrada não publica, com a mensagem no campo", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const vehicleId = await ready(a, MOTO);

    // Act
    const error = await publish(deps(), a, vehicleId, {
      acceptCommission: true,
    }).catch((e) => e);

    // Assert
    expect(error).toMatchObject({
      status: 422,
      errors: [
        expect.objectContaining({
          field: "displacementCc",
          message: "Informe a cilindrada.",
        }),
      ],
    });
    expect((await vehicleRow(t.db, vehicleId)).status).toBe("draft");
  });

  it("[TIP-FR-016] moto com cilindrada publica com as mesmas fotos, procedência e aprovação; sem câmbio", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const vehicleId = await ready(a, { ...MOTO, displacementCc: 160 });

    // Act
    await publish(deps(), a, vehicleId, { acceptCommission: true });

    // Assert
    expect(await vehicleRow(t.db, vehicleId)).toMatchObject({
      type: "moto",
      transmission: null,
    });
    expect((await vehicleRow(t.db, vehicleId)).status).not.toBe("draft");
  });

  it("[TIP-FR-015] máquina sem FIPE: marca e modelo escritos, horas de uso, sem km", () => {
    const fields = publishRequired("maquinas").map(([f]) => f);

    expect(fields).toEqual([
      "make",
      "model",
      "yearManufacture",
      "fuel",
      "hoursUsed",
      "priceCents",
    ]);
    expect(publishRequired("carro").map(([f]) => f)).toContain("transmission");
    expect(publishRequired("bicicleta-eletrica").map(([f]) => f)).toEqual([
      "make",
      "model",
      "yearManufacture",
      "priceCents",
    ]);
  });
});
