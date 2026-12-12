import { and, eq, isNotNull, lte, or } from "drizzle-orm";
import { z } from "zod";
import { authorizeTo, can } from "@/domains/auth/service";
import type {
  Cloudinary,
  SignedUpload,
} from "@/platform/cloudinary/cloudinary";
import {
  checkPrivateUpload,
  PRIVATE_FORMATS,
  privateExtension,
} from "@/platform/cloudinary/private-files";
import { stores } from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { logActivity } from "@/platform/http/activity-log";
import { AppError } from "@/platform/http/errors";
import type { PrivateFile } from "@/platform/http/private-file";
import type { Session } from "@/platform/http/session";

/**
 * Documento com foto da pessoa física (spec 023): frente e verso, privados
 * (`authenticated`, ADR 0011), na pasta da loja. A CajuGo confere ao aprovar a loja.
 */
export type DocumentDeps = { db: Db; cloudinary: Cloudinary; now?: () => Date };
export type DocumentSide = "front" | "back";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const folderOf = (storeId: string) => `stores/${storeId}`;
const nameOf = (side: DocumentSide) => `document-${side}-`;

const sideSchema = z.object({ side: z.enum(["front", "back"]) }).strict();
const attachSchema = z
  .object({ side: z.enum(["front", "back"]), publicId: z.string().max(300) })
  .strict();

/** Colunas de cada lado (frente e verso andam juntas). */
const COLUMNS = {
  front: { publicId: "documentFrontPublicId", format: "documentFrontFormat" },
  back: { publicId: "documentBackPublicId", format: "documentBackFormat" },
} as const;

type StoreRow = typeof stores.$inferSelect;

/** Loja da sessão que ainda precisa do documento: pessoa física sem aprovação. */
async function ownPendingStore(db: Db, session: Session | null) {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, s.storeId));
  if (!store) throw AppError.notFound();
  if (store.taxIdType !== "cpf")
    throw AppError.conflict("O documento com foto é só para pessoa física.");
  if (store.approvedAt)
    throw AppError.conflict("Seu documento já foi verificado.");
  return { userId: s.userId, store };
}

export type DocumentStatus = {
  /** Pessoa física ainda não aprovada: o painel pede o documento (PFA-FR-002). */
  required: boolean;
  front: boolean;
  back: boolean;
};

/** Situação do documento da loja da sessão, para o passo do painel. */
export async function documentStatus(
  db: Db,
  session: Session | null,
): Promise<DocumentStatus> {
  const s = authorizeTo(session, "billing.manage");
  if (!s.storeId) throw AppError.forbidden();
  const [store] = await db
    .select({
      type: stores.taxIdType,
      approvedAt: stores.approvedAt,
      front: stores.documentFrontPublicId,
      back: stores.documentBackPublicId,
    })
    .from(stores)
    .where(eq(stores.id, s.storeId));
  if (!store) throw AppError.notFound();
  return {
    required: store.type === "cpf" && !store.approvedAt,
    front: !!store.front,
    back: !!store.back,
  };
}

/**
 * Assinatura para o navegador enviar a foto direto ao Cloudinary, privada, na pasta da
 * loja da sessão e com o nome gerado aqui (PFA-FR-002, PFA-SEC-001).
 */
export async function documentUpload(
  deps: DocumentDeps,
  session: Session | null,
  raw: unknown,
): Promise<SignedUpload> {
  const parsed = sideSchema.safeParse(raw);
  if (!parsed.success) throw AppError.notFound();
  const { store } = await ownPendingStore(deps.db, session);
  return deps.cloudinary.signUpload({
    folder: folderOf(store.id),
    publicId: `${nameOf(parsed.data.side)}${crypto.randomUUID()}`,
    allowedFormats: PRIVATE_FORMATS,
    type: "authenticated",
  });
}

/**
 * Guarda a foto enviada: tem que ser o nome assinado para a loja e o lado (senão 404),
 * foto ou PDF de até 10 MB (recusada é apagada). A anterior do mesmo lado é apagada.
 */
export async function attachDocument(
  deps: DocumentDeps,
  session: Session | null,
  raw: unknown,
): Promise<void> {
  const { userId, store } = await ownPendingStore(deps.db, session);
  const parsed = attachSchema.safeParse(raw);
  if (!parsed.success) throw AppError.notFound();
  const { side, publicId } = parsed.data;
  const prefix = deps.cloudinary.fullPublicId(folderOf(store.id), nameOf(side));
  if (!publicId.startsWith(prefix) || !UUID.test(publicId.slice(prefix.length)))
    throw AppError.notFound();
  const { format } = await checkPrivateUpload(
    deps.cloudinary,
    publicId,
    side,
    "Não encontramos a foto enviada. Tente de novo.",
  );
  const cols = COLUMNS[side];
  const previous = store[cols.publicId];
  await deps.db.transaction(async (tx) => {
    await tx
      .update(stores)
      .set({ [cols.publicId]: publicId, [cols.format]: format })
      .where(eq(stores.id, store.id));
    await logActivity(tx, {
      userId,
      action: "store.document_sent",
      entity: "store",
      entityId: store.id,
      data: { side },
    });
  });
  if (previous && previous !== publicId)
    await deps.cloudinary.destroy(previous, "authenticated");
}

/** As duas fotos estão na loja? (a aprovação da pessoa física exige, PFA-FR-003) */
export const hasDocument = (
  s: Pick<StoreRow, "documentFrontPublicId" | "documentBackPublicId">,
) => !!s.documentFrontPublicId && !!s.documentBackPublicId;

/**
 * Foto do documento para quem aprova (PFA-SEC-001, ADR 0011, `contract.md`): o admin
 * vê qualquer uma; o vendedor interno, só as da carteira dele. O próprio anunciante,
 * outra pessoa, id ou lado inválido ou sem a foto → 404. Cada abertura vai para o log.
 */
export async function documentFile(
  deps: DocumentDeps,
  session: Session | null,
  storeId: string,
  side: unknown,
): Promise<PrivateFile> {
  const s = authorizeTo(session, "approvals.manage");
  const parsed = sideSchema.safeParse({ side });
  if (!parsed.success || !UUID.test(storeId)) throw AppError.notFound();
  const which = parsed.data.side;
  const [store] = await deps.db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId));
  if (
    !store ||
    (!can(s, "stores.approve") && store.accountManagerId !== s.userId)
  )
    throw AppError.notFound();
  const publicId = store[COLUMNS[which].publicId];
  const format = store[COLUMNS[which].format];
  if (!publicId || !format) throw AppError.notFound();
  const file = await deps.cloudinary.fetchPrivate(publicId, format);
  if (!file) throw AppError.notFound();
  // Documento de identidade: fica registrado quem abriu e quando (LGPD).
  await logActivity(deps.db, {
    userId: s.userId,
    action: "store.document_viewed",
    entity: "store",
    entityId: store.id,
    data: { side: which },
  });
  return {
    ...file,
    filename: `documento-${which}.${privateExtension(format)}`,
  };
}

/** Dias depois da aprovação em que as fotos do documento são apagadas (PFA-SEC-001). */
export const DOCUMENT_RETENTION_DAYS = 30;

/**
 * Job diário (PFA-SEC-001): apaga no Cloudinary e na loja as fotos do documento das
 * lojas aprovadas há mais de 30 dias. Idempotente; devolve quantas lojas limpou.
 */
export async function purgeApprovedDocuments(
  db: Db,
  now: Date,
  cloudinary: Cloudinary,
): Promise<number> {
  const before = new Date(now.getTime() - DOCUMENT_RETENTION_DAYS * 86_400_000);
  const due = await db
    .select({
      id: stores.id,
      front: stores.documentFrontPublicId,
      back: stores.documentBackPublicId,
    })
    .from(stores)
    .where(
      and(
        lte(stores.approvedAt, before),
        or(
          isNotNull(stores.documentFrontPublicId),
          isNotNull(stores.documentBackPublicId),
        ),
      ),
    );
  for (const store of due) {
    for (const publicId of [store.front, store.back])
      if (publicId) await cloudinary.destroy(publicId, "authenticated");
    await db.transaction(async (tx) => {
      await tx
        .update(stores)
        .set({
          documentFrontPublicId: null,
          documentFrontFormat: null,
          documentBackPublicId: null,
          documentBackFormat: null,
        })
        .where(eq(stores.id, store.id));
      await logActivity(tx, {
        userId: null,
        action: "store.document_purged",
        entity: "store",
        entityId: store.id,
      });
    });
  }
  return due.length;
}
