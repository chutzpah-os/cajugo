import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { storeOwner } from "@/domains/billing/testing/fixtures";
import { FakeCloudinary } from "@/platform/cloudinary/fake-cloudinary";
import { stores } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import type { Session } from "@/platform/http/session";
import {
  attachDocument,
  documentStatus,
  documentUpload,
  type DocumentSide,
} from "./documents";

const JPG = { format: "jpg", bytes: 200_000 };

describe("documento da pessoa física (023)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let cloudinary: FakeCloudinary;
  const deps = () => ({ db: t.db, cloudinary });

  beforeEach(async () => {
    t = await createTestDb();
    cloudinary = new FakeCloudinary();
  });
  afterEach(() => t.close());

  async function individual(slug: string, cpf: string) {
    const s = await storeOwner(t.db, slug, `${slug}@x.com`);
    await t.db
      .update(stores)
      .set({ taxIdType: "cpf", taxId: cpf })
      .where(eq(stores.id, s.storeId));
    return s;
  }

  async function send(s: Session, side: DocumentSide, file = JPG) {
    const signed = await documentUpload(deps(), s, { side });
    cloudinary.simulateUpload(signed, file);
    const publicId = `${signed.fields.folder}/${signed.fields.public_id}`;
    await attachDocument(deps(), s, { side, publicId });
    return publicId;
  }

  it("[PFA-FR-002] [PFA-SEC-001] pessoa física envia frente e verso, privados, na pasta da loja", async () => {
    // Arrange
    const a = await individual("ana", "52998224725");
    expect(await documentStatus(t.db, a)).toEqual({
      required: true,
      front: false,
      back: false,
    });

    // Act
    const signed = await documentUpload(deps(), a, { side: "front" });
    await send(a, "front");
    await send(a, "back");

    // Assert
    expect(signed.fields.type).toBe("authenticated");
    expect(signed.fields.folder).toContain(`stores/${a.storeId}`);
    expect(await documentStatus(t.db, a)).toEqual({
      required: true,
      front: true,
      back: true,
    });
  });

  it("[PFA-FR-002] trocar a foto apaga a anterior; arquivo fora do formato é recusado e apagado", async () => {
    const a = await individual("ana", "52998224725");
    const first = await send(a, "front");
    await send(a, "front");
    expect(cloudinary.destroyed).toContain(first);

    await expect(
      send(a, "back", { format: "gif", bytes: 1000 }),
    ).rejects.toMatchObject({
      errors: [expect.objectContaining({ field: "back", code: "format" })],
    });
  });

  it("[PFA-SEC-001] a loja B não anexa a foto da pasta da loja A", async () => {
    const a = await individual("ana", "52998224725");
    const b = await individual("bia", "11144477735");
    const signed = await documentUpload(deps(), a, { side: "front" });
    cloudinary.simulateUpload(signed, JPG);

    await expect(
      attachDocument(deps(), b, {
        side: "front",
        publicId: `${signed.fields.folder}/${signed.fields.public_id}`,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("[PFA-FR-002] lojista e pessoa física já aprovada não enviam documento", async () => {
    const lojista = await storeOwner(t.db, "loja", "loja@x.com");
    await t.db
      .update(stores)
      .set({ taxIdType: "cnpj", taxId: "11222333000181" })
      .where(eq(stores.id, lojista.storeId));
    expect((await documentStatus(t.db, lojista)).required).toBe(false);
    await expect(
      documentUpload(deps(), lojista, { side: "front" }),
    ).rejects.toMatchObject({ status: 409 });

    const a = await individual("ana", "52998224725");
    await t.db
      .update(stores)
      .set({ approvedAt: new Date() })
      .where(eq(stores.id, a.storeId));
    expect((await documentStatus(t.db, a)).required).toBe(false);
    await expect(
      documentUpload(deps(), a, { side: "front" }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
