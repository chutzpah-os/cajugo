import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { personWith, storeOwner } from "@/domains/billing/testing/fixtures";
import {
  attachDocument,
  documentFile,
  documentUpload,
} from "@/domains/stores/documents";
import { FakeCloudinary } from "@/platform/cloudinary/fake-cloudinary";
import { activityLog, stores } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import type { Session } from "@/platform/http/session";
import {
  acceptContract,
  approvalQueue,
  approveStore,
  rejectStore,
} from "./service";

const NOW = new Date("2026-12-11T12:00:00Z");

describe("verificação da pessoa física na aprovação (023)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let cloudinary: FakeCloudinary;
  const deps = () => ({ db: t.db, now: () => NOW, cloudinary });

  beforeEach(async () => {
    t = await createTestDb();
    cloudinary = new FakeCloudinary();
  });
  afterEach(() => t.close());

  async function individual(slug: string, cpf: string, manager?: string) {
    const s = await storeOwner(t.db, slug, `${slug}@x.com`);
    await t.db
      .update(stores)
      .set({ taxIdType: "cpf", taxId: cpf, accountManagerId: manager })
      .where(eq(stores.id, s.storeId));
    await acceptContract(deps(), s, { accept: true });
    return s;
  }

  async function sendDocument(s: Session) {
    const ids: string[] = [];
    for (const side of ["front", "back"] as const) {
      const signed = await documentUpload(deps(), s, { side });
      cloudinary.simulateUpload(signed, { format: "jpg", bytes: 1000 });
      const publicId = `${signed.fields.folder}/${signed.fields.public_id}`;
      await attachDocument(deps(), s, { side, publicId });
      ids.push(publicId);
    }
    return ids;
  }

  const row = async (id: string) =>
    (await t.db.select().from(stores).where(eq(stores.id, id)))[0];

  it("[PFA-FR-003] pessoa física sem as duas fotos não é aprovada (409); com elas, entra no ar", async () => {
    // Arrange
    const admin = await personWith(t.db, "admin");
    const a = await individual("ana", "52998224725");
    const [queued] = (await approvalQueue(deps(), admin)).stores;
    expect(queued).toMatchObject({
      kind: "cpf",
      document: { front: false, back: false },
    });

    // Act + Assert
    await expect(
      approveStore(deps(), admin, { storeId: a.storeId }),
    ).rejects.toMatchObject({ status: 409 });
    await sendDocument(a);
    expect((await approvalQueue(deps(), admin)).stores[0].document).toEqual({
      front: true,
      back: true,
    });
    await approveStore(deps(), admin, { storeId: a.storeId });
    expect(await row(a.storeId)).toMatchObject({
      status: "active",
      approvedAt: NOW,
    });
  });

  it("[PFA-FR-003] recusada, o anunciante vê o motivo e as fotos são apagadas para o reenvio", async () => {
    const admin = await personWith(t.db, "admin");
    const a = await individual("ana", "52998224725");
    const ids = await sendDocument(a);

    await rejectStore(deps(), admin, {
      id: a.storeId,
      reason: "Foto ilegível",
    });

    expect(await row(a.storeId)).toMatchObject({
      rejectedReason: "Foto ilegível",
      contractAcceptedAt: null,
      documentFrontPublicId: null,
      documentBackPublicId: null,
    });
    expect(cloudinary.destroyed).toEqual(expect.arrayContaining(ids));
  });

  it("[PFA-FR-003] o vendedor interno aprova os anunciantes da carteira dele; os de outra carteira, 404", async () => {
    const vera = await personWith(t.db, "sales");
    const caio = await personWith(t.db, "sales");
    const a = await individual("ana", "52998224725", vera.userId);
    const b = await individual("bia", "11144477735", caio.userId);
    await sendDocument(a);
    await sendDocument(b);

    expect(
      (await approvalQueue(deps(), vera)).stores.map((s) => s.storeId),
    ).toEqual([a.storeId]);
    await expect(
      approveStore(deps(), vera, { storeId: b.storeId }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      rejectStore(deps(), vera, { id: b.storeId, reason: "Não é meu" }),
    ).rejects.toMatchObject({ status: 404 });
    await approveStore(deps(), vera, { storeId: a.storeId });
    expect((await row(a.storeId)).approvedBy).toBe(vera.userId);
  });

  it("[PFA-SEC-001] a foto só abre para o admin e o vendedor da carteira; o anunciante e outros, 404", async () => {
    const admin = await personWith(t.db, "admin");
    const vera = await personWith(t.db, "sales");
    const caio = await personWith(t.db, "sales");
    const support = await personWith(t.db, "support");
    const a = await individual("ana", "52998224725", vera.userId);
    await sendDocument(a);
    const open = (s: Session, side: unknown = "front", id = a.storeId) =>
      documentFile(deps(), s, id, side);

    expect((await open(admin)).filename).toBe("documento-front.jpg");
    expect((await open(vera, "back")).contentType).toBe("image/jpeg");
    await expect(open(caio)).rejects.toMatchObject({ status: 404 });
    // 403 do anunciante e do suporte vira 404 na rota (privateFileResponse).
    await expect(open(a)).rejects.toMatchObject({ status: 403 });
    await expect(open(support)).rejects.toMatchObject({ status: 403 });
    await expect(open(admin, "lado")).rejects.toMatchObject({ status: 404 });
    await expect(open(admin, "front", "x")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("[PFA-SEC-001] quem abre a foto do documento fica no log; tentativa negada, não", async () => {
    // Arrange
    const admin = await personWith(t.db, "admin");
    const caio = await personWith(t.db, "sales");
    const a = await individual("ana", "52998224725");
    await sendDocument(a);

    // Act
    await documentFile(deps(), admin, a.storeId, "back");
    await documentFile(deps(), caio, a.storeId, "front").catch(() => {});

    // Assert
    const views = await t.db
      .select()
      .from(activityLog)
      .where(eq(activityLog.action, "store.document_viewed"));
    expect(views).toEqual([
      expect.objectContaining({
        userId: admin.userId,
        entity: "store",
        entityId: a.storeId,
        data: { side: "back" },
      }),
    ]);
  });
});
