import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stores } from "@/platform/db/schema";
import { FakeCloudinary } from "@/platform/cloudinary/fake-cloudinary";
import { createTestDb } from "@/platform/db/testing/test-db";
import { models } from "@/domains/fipe/service";
import {
  INDIVIDUAL_LIMIT_MESSAGE,
  addPhoto,
  listVehicles,
  markSold,
  photoUpload,
  publish,
  saveProvenance,
  saveDraft,
  undoSold,
  unpublish,
  vehicleSummary,
} from "./service";
import {
  randomCpf,
  storeOwner,
  vehicleRow,
  CLEAN_PROVENANCE,
} from "./testing/fixtures";
import { fakeFipe } from "./testing/fipe";

describe("limite de anúncios da pessoa física", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let cloudinary: FakeCloudinary;
  const now = new Date("2026-11-29T12:00:00Z");
  const deps = () => ({
    db: t.db,
    cloudinary,
    fipe: fakeFipe(),
    now: () => now,
  });
  const COMPLETE = {
    fipeBrandId: "23",
    fipeModelId: "1",
    fipeYearId: "1:2020-1",
    yearManufacture: 2020,
    mileageKm: 42000,
    transmission: "manual",
    fuel: "flex",
    priceCents: 7632000,
  };

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
    cloudinary = new FakeCloudinary();
    await models(deps(), "23");
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  type Owner = Awaited<ReturnType<typeof storeOwner>>;

  async function ready(s: Owner) {
    const { vehicleId } = await saveDraft(deps(), s, COMPLETE);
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

  async function asDocument(s: Owner, type: "cpf" | "cnpj") {
    await t.db
      .update(stores)
      .set({
        taxIdType: type,
        taxId: type === "cpf" ? randomCpf() : "11222333000181",
      })
      .where(eq(stores.id, s.storeId!));
  }

  it("[ADV-FR-001] pessoa física: o 2º veículo não publica (409) e fica rascunho", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    await asDocument(a, "cpf");
    await publish(deps(), a, await ready(a), { acceptCommission: true });
    const second = await ready(a);

    await saveProvenance(deps(), a, second, CLEAN_PROVENANCE);
    const error = await publish(deps(), a, second, {
      acceptCommission: true,
    }).catch((e) => e);

    expect(error).toMatchObject({
      status: 409,
      detail: INDIVIDUAL_LIMIT_MESSAGE,
    });
    expect((await vehicleRow(t.db, second)).status).toBe("draft");
  });

  it("[ADV-FR-001] pessoa física: despublicou ou vendeu o atual, publica outro", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    await asDocument(a, "cpf");
    const first = await ready(a);
    await saveProvenance(deps(), a, first, CLEAN_PROVENANCE);
    await publish(deps(), a, first, { acceptCommission: true });
    await unpublish(deps(), a, first);
    const second = await ready(a);
    await saveProvenance(deps(), a, second, CLEAN_PROVENANCE);
    await publish(deps(), a, second, { acceptCommission: true });
    await markSold(deps(), a, second);
    const third = await ready(a);

    await saveProvenance(deps(), a, third, CLEAN_PROVENANCE);
    await publish(deps(), a, third, { acceptCommission: true });

    expect((await vehicleRow(t.db, third)).status).toBe("published");
  });

  it("[ADV-FR-001] pessoa física: desfazer a venda com outro no ar é recusado", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    await asDocument(a, "cpf");
    const first = await ready(a);
    await saveProvenance(deps(), a, first, CLEAN_PROVENANCE);
    await publish(deps(), a, first, { acceptCommission: true });
    await markSold(deps(), a, first);
    await publish(deps(), a, await ready(a), { acceptCommission: true });

    const error = await undoSold(deps(), a, first).catch((e) => e);

    expect(error).toMatchObject({ status: 409 });
    expect((await vehicleRow(t.db, first)).status).toBe("sold");
  });

  it("[ADV-FR-002] empresa (CNPJ) publica sem limite", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    await asDocument(a, "cnpj");
    for (let i = 0; i < 2; i++)
      await publish(deps(), a, await ready(a), { acceptCommission: true });
    const third = await ready(a);

    await saveProvenance(deps(), a, third, CLEAN_PROVENANCE);
    await publish(deps(), a, third, { acceptCommission: true });

    expect((await vehicleRow(t.db, third)).status).toBe("published");
  });

  it("[ADV-FR-001] o limite conta só os veículos da própria loja", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const b = await storeOwner(t.db, "loja-b", "b@x.com");
    await asDocument(a, "cpf");
    await asDocument(b, "cpf");
    await publish(deps(), b, await ready(b), { acceptCommission: true });
    const mine = await ready(a);

    await saveProvenance(deps(), a, mine, CLEAN_PROVENANCE);
    await publish(deps(), a, mine, { acceptCommission: true });

    expect((await vehicleRow(t.db, mine)).status).toBe("published");
  });

  it("[PFA-FR-003] pessoa física com documento pendente publica, e o veículo fica Aguardando verificação", async () => {
    // Arrange
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    await asDocument(a, "cpf");
    const id = await ready(a);

    // Act
    await publish(deps(), a, id, { acceptCommission: true });
    const before = await vehicleSummary(deps(), a, id);
    await t.db
      .update(stores)
      .set({ approvedAt: now })
      .where(eq(stores.id, a.storeId!));
    const [after] = (await listVehicles(deps(), a, {})).items;

    // Assert
    expect((await vehicleRow(t.db, id)).status).toBe("published");
    expect(before.statusLabel).toBe("Aguardando verificação");
    expect(before.shareCaption).toBe(
      "Entra na vitrine depois da verificação do seu documento",
    );
    expect(after.statusLabel).toBe("Aguardando aprovação");
  });
});
