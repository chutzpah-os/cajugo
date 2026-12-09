import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { vehicles } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { saveDraft } from "./service";
import { fakeFipe } from "./testing/fipe";
import { goLive, storeOwner, vehicleRow } from "./testing/fixtures";

describe("tipo do veículo no rascunho [2a] (014)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({
    db: t.db,
    fipe: fakeFipe(),
    now: () => new Date("2026-12-04T12:00:00Z"),
  });

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[TIP-FR-003] sem tipo vira Carro; moto guarda a ficha dela", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    // Act
    const carro = await saveDraft(deps(), a, { mileageKm: 1000 });
    const moto = await saveDraft(deps(), a, {
      type: "moto",
      displacementCc: 160,
      starter: "electric",
    });

    // Assert
    expect((await vehicleRow(t.db, carro.vehicleId)).type).toBe("carro");
    expect(await vehicleRow(t.db, moto.vehicleId)).toMatchObject({
      type: "moto",
      displacementCc: 160,
      starter: "electric",
    });
  });

  it("[TIP-FR-003] trocar o tipo do rascunho limpa marca, modelo, versão e a ficha que não é do tipo novo", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const { vehicleId } = await saveDraft(deps(), a, {
      type: "maquinas",
      make: "JCB",
      model: "3CX",
      hoursUsed: 3200,
      fuel: "diesel",
    });

    // Act
    await saveDraft(deps(), a, { vehicleId, type: "carretas", axles: 3 });

    // Assert
    expect(await vehicleRow(t.db, vehicleId)).toMatchObject({
      type: "carretas",
      make: null,
      model: null,
      version: null,
      hoursUsed: null,
      fuel: null,
      axles: 3,
    });
  });

  it("[TIP-FR-003] o tipo não muda depois de publicado", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    await goLive(t.db, a.storeId);
    const { vehicleId } = await saveDraft(deps(), a, { mileageKm: 1000 });
    await t.db.update(vehicles).set({ status: "published" });

    // Act / Assert
    await expect(
      saveDraft(deps(), a, { vehicleId, type: "moto" }),
    ).rejects.toMatchObject({
      status: 422,
      errors: [expect.objectContaining({ field: "type" })],
    });
    expect((await vehicleRow(t.db, vehicleId)).type).toBe("carro");
  });

  it("[TIP-SEC-003] recusa tipo inexistente e campo que não é do tipo, mesmo por fora da tela; nada é salvo", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const { vehicleId } = await saveDraft(deps(), a, { mileageKm: 1000 });

    // Act / Assert
    await expect(
      saveDraft(deps(), a, { type: "trator" }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      saveDraft(deps(), a, { vehicleId, hoursUsed: 100, mileageKm: 5 }),
    ).rejects.toMatchObject({
      status: 422,
      errors: [expect.objectContaining({ field: "hoursUsed" })],
    });
    // Marca escrita só nos tipos sem FIPE; FIPE só nos tipos com FIPE.
    await expect(
      saveDraft(deps(), a, { vehicleId, make: "Gurgel" }),
    ).rejects.toMatchObject({
      errors: [expect.objectContaining({ field: "make" })],
    });
    await expect(
      saveDraft(deps(), a, { type: "maquinas", fipeBrandId: "21" }),
    ).rejects.toMatchObject({
      errors: [expect.objectContaining({ field: "fipeBrandId" })],
    });
    expect((await vehicleRow(t.db, vehicleId)).mileageKm).toBe(1000);
    expect(await t.db.select().from(vehicles)).toHaveLength(1);
  });

  it("[TIP-FR-005] a marca vem da tabela FIPE do tipo: moto pela de motos", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    // Act
    const moto = await saveDraft(deps(), a, {
      type: "moto",
      fipeBrandId: "m:23",
    });

    // Assert
    expect(await vehicleRow(t.db, moto.vehicleId)).toMatchObject({
      type: "moto",
      fipeBrandId: "m:23",
      make: "GM - Chevrolet",
    });
    await expect(
      saveDraft(deps(), a, { type: "carro", fipeBrandId: "m:23" }),
    ).rejects.toMatchObject({
      errors: [expect.objectContaining({ field: "fipeBrandId" })],
    });
  });

  it("[TIP-FR-017] o histórico do veículo fica salvo com o rascunho", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    const { vehicleId } = await saveDraft(deps(), a, {
      conditions: { financeRecovered: true, spareKey: false, exTaxi: true },
    });

    expect((await vehicleRow(t.db, vehicleId)).conditions).toEqual({
      financeRecovered: true,
      spareKey: false,
      exTaxi: true,
    });
  });

  it("[TIP-SEC-001] a loja B não troca o tipo do veículo da loja A", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const b = await storeOwner(t.db, "loja-b", "b@x.com");
    const { vehicleId } = await saveDraft(deps(), a, {});

    await expect(
      saveDraft(deps(), b, { vehicleId, type: "moto" }),
    ).rejects.toMatchObject({ status: 404 });
    expect((await vehicleRow(t.db, vehicleId)).type).toBe("carro");
  });
});
