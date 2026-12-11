import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
import type { z } from "zod";
import { authorizeTo } from "@/domains/auth/service";
import { saoPauloMonthStart } from "@/domains/billing/service";
import {
  brandName,
  identify,
  kindOfId,
  reference,
} from "@/domains/fipe/service";
import { storeIsLive, vehicleDefaults } from "@/domains/stores/service";
import { parsePlate } from "@/platform/br/plate";
import { plainText, slugify } from "@/platform/br/slug";
import type { FipeClient } from "@/platform/fipe/client";
import {
  sales,
  stores,
  vehicleHistory,
  vehiclePhotos,
  vehicles,
} from "@/platform/db/schema";
import type {
  Cloudinary,
  SignedUpload,
} from "@/platform/cloudinary/cloudinary";
import type { Db } from "@/platform/db/types";
import {
  AppError,
  fieldErrorsFromZod,
  type FieldError,
} from "@/platform/http/errors";
import type { Session } from "@/platform/http/session";
import { MAX_PHOTOS, UNDO_SALE_DAYS } from "./lists";
import { shareCaption, statusLabelOf, vehicleName } from "./captions";
import { logActivity } from "@/platform/http/activity-log";
import { PHOTO_REQUIRED, publishRequired } from "./publish-rules";
import { draftSchema, provenanceSchema, typeFields } from "./schemas";
import {
  hasFipe,
  MACHINE_CATEGORIES,
  TYPE_SPECS,
  type SpecField,
} from "./type-specs";
import {
  vehicleType,
  type VehicleTypeSlug,
} from "@/domains/showcase/vehicle-types";
import { classify, type Classification, type Provenance } from "./provenance";
import { termsForVehicle } from "@/domains/commission/service";
import {
  commissionCents,
  termsText,
  type Terms,
} from "@/domains/commission/rules";

/**
 * Veículos da loja (spec 005). `storeId` sempre da sessão; veículo de outra loja
 * responde 404 (a posse vai no `where`, SECURITY.md §4).
 */
export type VehicleDeps = { db: Db; fipe?: FipeClient; now?: () => Date };

const clock = (deps: VehicleDeps) => deps.now?.() ?? new Date();

/** Loja da sessão de quem pode cuidar de veículos (lojista e usuário da loja). */
function storeOf(session: Session | null): { userId: string; storeId: string } {
  const s = authorizeTo(session, "vehicles.manage");
  if (!s.storeId) throw AppError.forbidden();
  return { userId: s.userId, storeId: s.storeId };
}

/** Status em que o veículo ainda pode ser editado pela tela [2a]/[6e]. */
const EDITABLE = ["draft", "pending_approval", "published"] as const;
const NOT_EDITABLE = "Este veículo não pode mais ser editado.";
const isEditable = (status: string) =>
  (EDITABLE as readonly string[]).includes(status);

/**
 * No ar para a loja: publicado ou oculto pela CajuGo (007b). Vender, despublicar e
 * excluir valem para os dois; a marca de moderação decide para onde ele volta.
 */
const ON_AIR: (typeof vehicles.$inferSelect.status)[] = ["published", "hidden"];
const HIDDEN_LOCKED =
  "Este veículo foi ocultado pela CajuGo. Para revisar, fale com a CajuGo.";

/** A marca de moderação como a loja vê: motivo e nota da CajuGo, sem quem ocultou. */
const moderationOf = (v: {
  hiddenReason: ModerationMark["reason"] | null;
  hiddenNote: string | null;
}): ModerationMark | null =>
  v.hiddenReason ? { reason: v.hiddenReason, note: v.hiddenNote } : null;

/** Publicar ou desfazer a venda volta a oculto enquanto houver a marca (RPT-FR-009). */
const onAirStatus = (v: { hiddenReason: string | null }) =>
  v.hiddenReason ? ("hidden" as const) : ("published" as const);

/** Pessoa física com o documento ainda não aprovado pela CajuGo (023, PFA-FR-003). */
async function storeVerifying(db: Db, storeId: string): Promise<boolean> {
  const [store] = await db
    .select({ type: stores.taxIdType, approvedAt: stores.approvedAt })
    .from(stores)
    .where(eq(stores.id, storeId));
  return store?.type === "cpf" && !store.approvedAt;
}

/**
 * Anunciante pessoa física (CPF) tem 1 veículo no ar por vez; lojista (CNPJ), sem
 * limite (ADV-FR-001). O documento vem do pagamento; antes dele não há limite, porque o
 * veículo só aparece com a loja ativada.
 */
export const INDIVIDUAL_AD_LIMIT = 1;
export const INDIVIDUAL_LIMIT_MESSAGE =
  "Pessoa física anuncia 1 veículo por vez. Para anunciar outro, marque o atual como vendido ou despublique. Com CNPJ, os anúncios são ilimitados.";

/** Trava a loja (dois publicar ao mesmo tempo não passam juntos) e confere o limite. */
async function assertAdLimit(tx: Db, storeId: string, vehicleId: string) {
  const [store] = await tx
    .select({ taxIdType: stores.taxIdType })
    .from(stores)
    .where(eq(stores.id, storeId))
    .for("update");
  if (store?.taxIdType !== "cpf") return;
  const [{ onAir }] = await tx
    .select({ onAir: count() })
    .from(vehicles)
    .where(
      and(
        eq(vehicles.storeId, storeId),
        inArray(vehicles.status, ON_AIR),
        ne(vehicles.id, vehicleId),
      ),
    );
  if (onAir >= INDIVIDUAL_AD_LIMIT)
    throw AppError.conflict(INDIVIDUAL_LIMIT_MESSAGE);
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    throw AppError.validation(fieldErrorsFromZod(parsed.error));
  return parsed.data;
}

/**
 * Autosave do formulário [2a] (VEH-FR-003): o 1º salvamento cria o rascunho com a
 * divulgação e o WhatsApp da loja (VEH-FR-008); os seguintes gravam só os campos
 * enviados. Veículo vendido ou excluído não é editado (409).
 */
export async function saveDraft(
  deps: VehicleDeps,
  session: Session | null,
  input: unknown,
): Promise<{ vehicleId: string; savedAt: Date }> {
  const { userId, storeId } = storeOf(session);
  const { vehicleId, ...parsed } = parse(draftSchema, input);
  const now = clock(deps);

  if (!vehicleId) {
    checkTypeFields(parsed.type ?? "carro", parsed);
    const fields = await resolveFields(deps, parsed);
    const defaults = await vehicleDefaults(deps.db, storeId);
    const created = await deps.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(vehicles)
        .values({ storeId, ...defaults, ...fields, updatedAt: now })
        .returning({ id: vehicles.id });
      await syncSearchFields(tx, row.id);
      return row;
    });
    return { vehicleId: created.id, savedAt: now };
  }

  const mine = and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, storeId));
  const [existing] = await deps.db
    .select({
      status: vehicles.status,
      type: vehicles.type,
      yearModel: vehicles.yearModel,
      yearManufacture: vehicles.yearManufacture,
    })
    .from(vehicles)
    .where(mine);
  if (!existing || existing.status === "deleted") throw AppError.notFound();
  if (!isEditable(existing.status)) throw AppError.conflict(NOT_EDITABLE);
  const typeChanged =
    parsed.type !== undefined && parsed.type !== existing.type;
  if (typeChanged && existing.status !== "draft")
    throw fieldError("type", "O tipo não muda depois de publicado.");
  checkTypeFields(parsed.type ?? existing.type, parsed);
  // Fora da transação: pode consultar a FIPE, e a linha não fica travada na rede.
  const fields = {
    ...(typeChanged ? clearedForType(parsed.type!) : {}),
    ...(await resolveFields(
      deps,
      parsed,
      typeChanged ? { ...existing, yearModel: null } : existing,
    )),
  };

  await deps.db.transaction(async (tx) => {
    const [row] = await tx
      .select({ status: vehicles.status, priceCents: vehicles.priceCents })
      .from(vehicles)
      .where(mine)
      .for("update");
    if (!row || !isEditable(row.status)) throw AppError.conflict(NOT_EDITABLE);
    await tx
      .update(vehicles)
      .set({ ...fields, updatedAt: now })
      .where(mine);
    await syncSearchFields(tx, vehicleId);
    const newPrice = fields.priceCents as number | null | undefined;
    if (row.status !== "published" || typeof newPrice !== "number") return;
    if (newPrice === row.priceCents) return;
    // Histórico de preço do publicado (VEH-FR-012), base do "Baixou R$ X" (006).
    await tx.insert(vehicleHistory).values({
      vehicleId,
      field: "price",
      oldValue: row.priceCents === null ? null : String(row.priceCents),
      newValue: String(newPrice),
      userId,
      createdAt: now,
    });
    await logActivity(tx, {
      userId,
      action: "vehicle.price_changed",
      entity: "vehicle",
      entityId: vehicleId,
      data: { oldCents: row.priceCents, newCents: newPrice },
    });
  });
  return { vehicleId, savedAt: now };
}

type DraftInput = ReturnType<typeof draftSchema.parse>;

const fieldError = (field: string, message: string) =>
  AppError.validation([{ field, code: "invalid", message }]);

const SPEC_FIELDS = Object.keys(typeFields) as SpecField[];
const OTHER_TYPE = "Este campo não é do tipo escolhido.";

/**
 * Schema estrito por tipo (TIP-SEC-003): campo da ficha de outro tipo, marca escrita
 * em tipo com FIPE ou FIPE em tipo sem tabela são recusados, mesmo por fora da tela.
 */
function checkTypeFields(
  type: VehicleTypeSlug,
  input: Omit<DraftInput, "vehicleId">,
) {
  const given = (k: keyof typeof input) =>
    input[k] !== undefined && input[k] !== null;
  const spec = TYPE_SPECS[type];
  for (const f of [...SPEC_FIELDS, "transmission", "fuel", "body"] as const)
    if (given(f) && !spec.fields.includes(f)) throw fieldError(f, OTHER_TYPE);
  if (hasFipe(type)) {
    for (const f of ["make", "model"] as const)
      if (given(f))
        throw fieldError(f, "A marca e o modelo deste tipo vêm da FIPE.");
    // Marca da tabela do tipo: moto da de motos, caminhão da de caminhões.
    if (
      input.fipeBrandId &&
      `fipe:${kindOfId(input.fipeBrandId)}` !== spec.brandSource
    )
      throw fieldError("fipeBrandId", "Escolha a marca da lista.");
  } else if (given("fipeBrandId"))
    throw fieldError("fipeBrandId", "Este tipo não tem tabela FIPE.");
}

/**
 * Troca de tipo no rascunho (TIP-FR-003): marca, modelo, versão, FIPE e a ficha que
 * não é do tipo novo voltam a vazio.
 */
function clearedForType(type: VehicleTypeSlug): Record<string, null> {
  const keep = new Set<string>(TYPE_SPECS[type].fields);
  return Object.fromEntries(
    [
      "make",
      "model",
      "version",
      "fipeBrandId",
      "fipeModelId",
      "fipeYearId",
      "yearModel",
      "fipeCode",
      "fipePriceCents",
      "fipeMonth",
      ...[...SPEC_FIELDS, "transmission", "fuel", "body"].filter(
        (f) => !keep.has(f),
      ),
    ].map((k) => [k, null]),
  );
}

/**
 * Converte a entrada da tela nas colunas: identificação pela FIPE guardada (nomes,
 * ano modelo, referência), regra dos anos e placa com final (VEH-FR-005, VEH-FR-007).
 */
async function resolveFields(
  deps: VehicleDeps,
  input: Omit<DraftInput, "vehicleId">,
  existing?: {
    status: string;
    type: VehicleTypeSlug;
    yearModel: number | null;
    yearManufacture: number | null;
  },
) {
  const { fipeBrandId, fipeModelId, fipeYearId, plate, ...rest } = input;
  const out: Record<string, unknown> = { ...rest };

  let yearModel = existing?.yearModel ?? null;
  if (fipeBrandId !== undefined) {
    const id = fipeBrandId
      ? await identify(deps, {
          brandId: fipeBrandId,
          modelId: fipeModelId,
          yearId: fipeYearId,
        })
      : null;
    yearModel = id?.yearModel ?? null;
    Object.assign(out, {
      fipeBrandId: fipeBrandId ?? null,
      fipeModelId: id?.version ? fipeModelId : null,
      fipeYearId: id?.yearModel ? fipeYearId : null,
      make: id?.make ?? null,
      model: id?.model || null,
      version: id?.version ?? null,
      yearModel,
      fipeCode: id?.reference?.fipeCode ?? null,
      fipePriceCents: id?.reference?.priceCents ?? null,
      fipeMonth: id?.reference?.month ?? null,
    });
  }

  const yearManufacture =
    input.yearManufacture !== undefined
      ? input.yearManufacture
      : (existing?.yearManufacture ?? null);
  if (
    yearModel &&
    yearManufacture &&
    (yearModel < yearManufacture || yearModel > yearManufacture + 1)
  )
    throw fieldError(
      "yearManufacture",
      "O ano modelo deve ser o de fabricação ou o seguinte.",
    );

  if (plate !== undefined) {
    if (!plate.trim()) Object.assign(out, { plate: null, plateEnd: null });
    else {
      const p = parsePlate(plate);
      if (!p)
        throw fieldError("plate", "Placa inválida (ex.: ABC1D23 ou ABC1234).");
      Object.assign(out, { plate: p.plate, plateEnd: p.end });
    }
  }

  // Publicado não perde o que é obrigatório (VEH-FR-009).
  if (existing?.status === "published") {
    const missing = publishRequired(existing.type).filter(
      ([field]) => field in out && (out[field] === null || out[field] === ""),
    );
    if (missing.length)
      throw AppError.validation(
        missing.map(([field, message]) => ({
          field,
          code: "required",
          message,
        })),
      );
  }
  return out;
}

export type VehicleFormView = {
  vehicleId: string;
  status: string;
  /** Tipo (014): o 1º campo; a ficha mostra só os campos dele. */
  type: VehicleTypeSlug;
  /** Ficha de cada tipo (014, TIP-FR-004): anuláveis. */
  spec: Partial<Record<SpecField, string | number | null>>;
  make: string | null;
  model: string | null;
  version: string | null;
  fipeBrandId: string | null;
  fipeModelId: string | null;
  fipeYearId: string | null;
  yearManufacture: number | null;
  yearModel: number | null;
  plate: string | null;
  mileageKm: number | null;
  transmission: string | null;
  fuel: string | null;
  body: string | null;
  color: string | null;
  doors: number | null;
  engine: string | null;
  priceCents: number | null;
  fipePriceCents: number | null;
  fipeMonth: string | null;
  conditions: Record<string, boolean>;
  features: string[];
  description: string | null;
  contactWhatsapp: string | null;
  shareOnCajugo: boolean;
  photos: PhotoView[];
  updatedAt: Date;
  /** Procedência e situação (019): as respostas e se já foi declarada. */
  provenance: Provenance & { declared: boolean };
};

export type PhotoView = {
  id: string;
  publicId: string;
  position: number;
  width: number | null;
  height: number | null;
};

/** Formulário [2a] preenchido, só da loja da sessão (VEH-SEC-001). */
export async function vehicleForm(
  db: Db,
  session: Session | null,
  vehicleId: string,
): Promise<VehicleFormView> {
  const { storeId } = storeOf(session);
  if (!UUID.test(vehicleId)) throw AppError.notFound();
  const [v] = await db
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, storeId)));
  if (!v || v.status === "deleted") throw AppError.notFound();
  const photos = await photosOf(db, v.id);
  return {
    vehicleId: v.id,
    photos,
    status: v.status,
    type: v.type,
    spec: Object.fromEntries(SPEC_FIELDS.map((f) => [f, v[f]])),
    make: v.make,
    model: v.model,
    version: v.version,
    fipeBrandId: v.fipeBrandId,
    fipeModelId: v.fipeModelId,
    fipeYearId: v.fipeYearId,
    yearManufacture: v.yearManufacture,
    yearModel: v.yearModel,
    plate: v.plate,
    mileageKm: v.mileageKm,
    transmission: v.transmission,
    fuel: v.fuel,
    body: v.body,
    color: v.color,
    doors: v.doors,
    engine: v.engine,
    priceCents: v.priceCents,
    fipePriceCents: v.fipePriceCents,
    fipeMonth: v.fipeMonth,
    conditions: v.conditions as Record<string, boolean>,
    features: v.features,
    description: v.description,
    contactWhatsapp: v.contactWhatsapp,
    shareOnCajugo: v.shareOnCajugo,
    updatedAt: v.updatedAt,
    provenance: {
      origin: v.origin as Provenance["origin"],
      damage: v.damage as Provenance["damage"],
      gnv: v.gnv as Provenance["gnv"],
      remarked: v.remarked,
      lien: v.lien,
      judicialRestriction: v.judicialRestriction,
      theft: v.theft,
      declared: !!v.provenanceDeclaredAt,
    },
  };
}

async function photosOf(db: Db, vehicleId: string): Promise<PhotoView[]> {
  return db
    .select({
      id: vehiclePhotos.id,
      publicId: vehiclePhotos.publicId,
      position: vehiclePhotos.position,
      width: vehiclePhotos.width,
      height: vehiclePhotos.height,
    })
    .from(vehiclePhotos)
    .where(eq(vehiclePhotos.vehicleId, vehicleId))
    .orderBy(asc(vehiclePhotos.position));
}

export type PhotoDeps = VehicleDeps & { cloudinary: Cloudinary };

/** Fotos públicas: formatos e tamanho (VEH-SEC-003, SECURITY.md §5). */
const PHOTO_FORMATS = ["jpg", "png", "webp", "heic"];
const PHOTO_MAX_BYTES = 15 * 1024 * 1024;
/** Reduz e regrava sem metadados ao guardar (VEH-SEC-003, VEH-NFR-002). */
const PHOTO_TRANSFORMATION = "c_limit,w_1600,h_1600";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Veículo editável da loja da sessão; de outra loja ou excluído → 404. */
async function ownVehicle(db: Db, session: Session | null, vehicleId: string) {
  const { userId, storeId } = storeOf(session);
  if (!UUID.test(vehicleId)) throw AppError.notFound();
  const [v] = await db
    .select({ id: vehicles.id, status: vehicles.status })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, storeId)));
  if (!v || v.status === "deleted") throw AppError.notFound();
  return { userId, storeId, vehicle: v };
}

/** Veículo da loja que ainda pode mudar (vendido ou oculto: 409). */
async function editableVehicle(
  db: Db,
  session: Session | null,
  vehicleId: string,
) {
  const own = await ownVehicle(db, session, vehicleId);
  if (!isEditable(own.vehicle.status)) throw AppError.conflict(NOT_EDITABLE);
  return own;
}

/** Trava o veículo na transação: fotos e publicar não correm em paralelo. */
async function lockVehicle(tx: Db, vehicleId: string) {
  const [v] = await tx
    .select({ status: vehicles.status })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .for("update");
  if (!v || !isEditable(v.status)) throw AppError.conflict(NOT_EDITABLE);
  return v;
}

const photoFolder = (vehicleId: string) => `vehicles/${vehicleId}`;
const LIMIT = `Limite de ${MAX_PHOTOS} fotos por veículo.`;

async function photoCount(db: Db, vehicleId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(vehiclePhotos)
    .where(eq(vehiclePhotos.vehicleId, vehicleId));
  return n;
}

/** Assinatura do envio de foto (VEH-FR-004): pasta do veículo, nome gerado aqui. */
export async function photoUpload(
  deps: PhotoDeps,
  session: Session | null,
  vehicleId: string,
): Promise<SignedUpload> {
  const { vehicle } = await editableVehicle(deps.db, session, vehicleId);
  if ((await photoCount(deps.db, vehicle.id)) >= MAX_PHOTOS)
    throw AppError.conflict(LIMIT);
  return deps.cloudinary.signUpload({
    folder: photoFolder(vehicle.id),
    publicId: `photo-${crypto.randomUUID()}`,
    allowedFormats: PHOTO_FORMATS,
    transformation: PHOTO_TRANSFORMATION,
  });
}

/**
 * Grava a foto enviada (VEH-FR-004): nome exatamente o assinado para este veículo
 * (outro → 404), arquivo conferido no Cloudinary (formato, 15 MB; recusado é
 * apagado, VEH-SEC-003) e posição no fim da lista.
 */
export async function addPhoto(
  deps: PhotoDeps,
  session: Session | null,
  vehicleId: string,
  publicId: unknown,
): Promise<PhotoView> {
  const { vehicle } = await editableVehicle(deps.db, session, vehicleId);
  const prefix = deps.cloudinary.fullPublicId(
    photoFolder(vehicle.id),
    "photo-",
  );
  if (
    typeof publicId !== "string" ||
    !publicId.startsWith(prefix) ||
    !UUID.test(publicId.slice(prefix.length))
  )
    throw AppError.notFound();

  const file = await deps.cloudinary.verifyUpload(publicId);
  if (!file)
    throw fieldError(
      "photos",
      "Não encontramos a foto enviada. Tente de novo.",
    );
  const refusal = !PHOTO_FORMATS.includes(file.format)
    ? fieldError("photos", "Use fotos JPG, PNG, WEBP ou HEIC.")
    : file.bytes > PHOTO_MAX_BYTES
      ? fieldError("photos", "Cada foto pode ter no máximo 15 MB.")
      : null;
  if (refusal) {
    await deps.cloudinary.destroy(publicId);
    throw refusal;
  }

  return deps.db.transaction(async (tx) => {
    await lockVehicle(tx, vehicle.id);
    const [already] = (await photosOf(tx, vehicle.id)).filter(
      (p) => p.publicId === publicId,
    );
    if (already) return already;
    const n = await photoCount(tx, vehicle.id);
    if (n >= MAX_PHOTOS) {
      await deps.cloudinary.destroy(publicId);
      throw AppError.conflict(LIMIT);
    }
    const [row] = await tx
      .insert(vehiclePhotos)
      .values({
        vehicleId: vehicle.id,
        publicId,
        position: n,
        width: file.width ?? null,
        height: file.height ?? null,
      })
      .returning();
    await syncSearchFields(tx, vehicle.id);
    return {
      id: row.id,
      publicId: row.publicId,
      position: row.position,
      width: row.width,
      height: row.height,
    };
  });
}

/** Renumera as posições 0..n-1 na ordem dada (sem colidir no índice único). */
async function renumber(db: Db, vehicleId: string, ids: string[]) {
  for (const [i, id] of ids.entries())
    await db
      .update(vehiclePhotos)
      .set({ position: 1000 + i })
      .where(
        and(eq(vehiclePhotos.id, id), eq(vehiclePhotos.vehicleId, vehicleId)),
      );
  for (const [i, id] of ids.entries())
    await db
      .update(vehiclePhotos)
      .set({ position: i })
      .where(
        and(eq(vehiclePhotos.id, id), eq(vehiclePhotos.vehicleId, vehicleId)),
      );
}

/** Remove a foto e fecha o buraco nas posições (VEH-FR-004). */
export async function removePhoto(
  deps: PhotoDeps,
  session: Session | null,
  vehicleId: string,
  photoId: string,
): Promise<void> {
  const { vehicle } = await editableVehicle(deps.db, session, vehicleId);
  if (!UUID.test(photoId)) throw AppError.notFound();
  const removed = await deps.db.transaction(async (tx) => {
    const { status } = await lockVehicle(tx, vehicle.id);
    const [row] = await tx
      .delete(vehiclePhotos)
      .where(
        and(
          eq(vehiclePhotos.id, photoId),
          eq(vehiclePhotos.vehicleId, vehicle.id),
        ),
      )
      .returning({ publicId: vehiclePhotos.publicId });
    if (!row) throw AppError.notFound();
    const rest = await photosOf(tx, vehicle.id);
    if (status === "published" && rest.length === 0)
      throw AppError.conflict(
        "O veículo publicado precisa de pelo menos 1 foto.",
      );
    await renumber(
      tx,
      vehicle.id,
      rest.map((p) => p.id),
    );
    await syncSearchFields(tx, vehicle.id);
    return row.publicId;
  });
  await deps.cloudinary.destroy(removed);
}

/** Nova ordem das fotos; a primeira é a capa (VEH-FR-004). Tem que ser a lista inteira. */
export async function reorderPhotos(
  deps: PhotoDeps,
  session: Session | null,
  vehicleId: string,
  photoIds: unknown,
): Promise<void> {
  const { vehicle } = await editableVehicle(deps.db, session, vehicleId);
  const ids = Array.isArray(photoIds) ? photoIds.map(String) : [];
  await deps.db.transaction(async (tx) => {
    await lockVehicle(tx, vehicle.id);
    const current = (await photosOf(tx, vehicle.id)).map((p) => p.id);
    if (
      ids.length !== current.length ||
      new Set(ids).size !== ids.length ||
      !ids.every((id) => current.includes(id))
    )
      throw fieldError("photos", "Envie a ordem de todas as fotos do veículo.");
    await renumber(tx, vehicle.id, ids);
  });
}

/**
 * Publicar (VEH-FR-009, VEH-FR-010): pelo menos 1 foto e os campos obrigatórios; o
 * que faltar volta como erro em cada campo e o veículo continua rascunho. Loja ainda
 * não ativada também publica: o veículo aparece quando ela for ativada. Repetir não
 * faz nada.
 */
export async function publish(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
  /** Aceite da comissão CajuGo marcado na tela (022, COM-FR-004). */
  opts: { acceptCommission?: boolean } = {},
): Promise<void> {
  const { userId, storeId, vehicle } = await ownVehicle(
    deps.db,
    session,
    vehicleId,
  );
  if (ON_AIR.includes(vehicle.status)) return;
  if (vehicle.status !== "draft")
    throw AppError.conflict("Este veículo não pode ser publicado agora.");
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    // Travado: uma foto removida em paralelo não passa por esta conferência.
    const [v] = await tx
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicle.id), eq(vehicles.storeId, storeId)))
      .for("update");
    if (!v || ON_AIR.includes(v.status)) return;
    if (v.status !== "draft")
      throw AppError.conflict("Este veículo não pode ser publicado agora.");
    const errors: FieldError[] = publishRequired(v.type)
      .filter(([field]) => {
        const value = v[field as keyof typeof v];
        return value === null || value === "";
      })
      .map(([field, message]) => ({ field, code: "required", message }));
    if ((await photoCount(tx, v.id)) === 0)
      errors.unshift({
        field: "photos",
        code: "required",
        message: PHOTO_REQUIRED,
      });
    // Procedência (019, PRO-FR-004, 007, PRO-SEC-001): sem responder ou com item
    // bloqueado, não publica — vale no servidor, mesmo com a tela burlada.
    const provenance = classify(v as Provenance);
    if (provenance.kind === "unanswered" || !v.provenanceDeclaredAt)
      errors.push({
        field: "provenance",
        code: "required",
        message: "Responda a Procedência e situação e marque a declaração.",
      });
    else if (provenance.kind === "blocked")
      errors.push({
        field: "provenance",
        code: "blocked",
        message: `Não pode ser anunciado: ${provenance.reasons.map((r) => r.message).join(" ")}`,
      });
    // Comissão CajuGo (022, COM-FR-004): sem o aceite, não publica; o aceite guarda a
    // regra daquele momento, e republicar não pede de novo.
    const terms = v.commissionAcceptedAt ? null : await termsForVehicle(tx, v);
    if (terms && !opts.acceptCommission)
      errors.push({
        field: "commission",
        code: "required",
        message: `Aceite a comissão CajuGo para publicar: ${termsText(terms)}.`,
      });
    if (errors.length) throw AppError.validation(errors);
    await assertAdLimit(tx, storeId, v.id);
    await tx
      .update(vehicles)
      .set({
        status: onAirStatus(v),
        publishedAt: now,
        updatedAt: now,
        ...(terms ? { commissionAcceptedAt: now, commissionTerms: terms } : {}),
      })
      .where(eq(vehicles.id, v.id));
    await syncSearchFields(tx, v.id);
    await logActivity(tx, {
      userId,
      action: "vehicle.published",
      entity: "vehicle",
      entityId: v.id,
    });
  });
}

/** "Divulgar na CajuGo" no card (VEH-FR-010): só em veículo publicado. */
export async function setShare(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
  on: boolean,
): Promise<void> {
  const { storeId, vehicle } = await ownVehicle(deps.db, session, vehicleId);
  if (typeof on !== "boolean")
    throw fieldError("shareOnCajugo", "Valor inválido.");
  if (vehicle.status === "hidden") throw AppError.conflict(HIDDEN_LOCKED);
  const done = await deps.db
    .update(vehicles)
    .set({ shareOnCajugo: on, updatedAt: clock(deps) })
    .where(
      and(
        eq(vehicles.id, vehicle.id),
        eq(vehicles.storeId, storeId),
        eq(vehicles.status, "published"),
      ),
    )
    .returning({ id: vehicles.id });
  if (!done.length) throw AppError.conflict("Publique para liberar.");
}

const DAY_MS = 86_400_000;

export type VehicleSummary = {
  vehicleId: string;
  name: string;
  status: string;
  statusLabel: string;
  yearModel: number | null;
  mileageKm: number | null;
  priceCents: number | null;
  coverPublicId: string | null;
  shareOnCajugo: boolean;
  shareCaption: string;
  /** Dias desde a publicação (VEH-FR-011); `null` se não publicado. */
  daysOnAir: number | null;
  /** "Desfazer venda" ainda vale (VEH-FR-013)? */
  canUndoSale: boolean;
  /** Vender e despublicar: publicado ou oculto pela CajuGo (RPT-FR-009). */
  canSell: boolean;
  /** Marca do Ocultar da CajuGo (RPT-FR-006); nada das denúncias (RPT-SEC-001). */
  moderation: ModerationMark | null;
};

/** Resumo do veículo [6e] (VEH-FR-011), só da loja da sessão. */
export async function vehicleSummary(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
): Promise<VehicleSummary> {
  const { storeId, vehicle } = await ownVehicle(deps.db, session, vehicleId);
  const [v] = await deps.db
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicle.id), eq(vehicles.storeId, storeId)));
  const [cover] = await photosOf(deps.db, v.id);
  const now = clock(deps);
  const verifying = await storeVerifying(deps.db, storeId);
  return {
    vehicleId: v.id,
    // A versão da FIPE já traz o modelo ("ONIX HATCH LT 1.0…").
    name: vehicleName(v),
    status: v.status,
    statusLabel: statusLabelOf(v, verifying),
    yearModel: v.yearModel,
    mileageKm: v.mileageKm,
    priceCents: v.priceCents,
    coverPublicId: cover?.publicId ?? null,
    shareOnCajugo: v.shareOnCajugo,
    shareCaption: shareCaption({
      status: v.status,
      share: v.shareOnCajugo,
      storeLive: await storeIsLive(deps.db, storeId),
      approved: !!v.approvedAt,
      rejectedReason: v.rejectedReason,
      verifying,
    }),
    daysOnAir:
      v.status === "published" && v.publishedAt
        ? Math.floor((now.getTime() - v.publishedAt.getTime()) / DAY_MS)
        : null,
    // Venda da equipe CajuGo (saleId) se desfaz no Atendimento, não no painel.
    canUndoSale:
      v.status === "sold" &&
      !v.saleId &&
      !!v.soldAt &&
      now.getTime() - v.soldAt.getTime() <= UNDO_SALE_DAYS * DAY_MS,
    canSell: ON_AIR.includes(v.status),
    moderation: moderationOf(v),
  };
}

/**
 * Muda o status só a partir do esperado (repetição ou corrida não estraga), grava o
 * log e diz se mudou.
 */
async function transition(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
  rule: {
    from: (typeof vehicles.$inferSelect.status)[];
    set: (
      v: typeof vehicles.$inferSelect,
      now: Date,
    ) => Partial<typeof vehicles.$inferInsert>;
    action: string;
    conflict: string;
    allowed?: (v: typeof vehicles.$inferSelect, now: Date) => boolean;
    /** Motivo próprio para recusar antes da regra geral (409). */
    blocked?: (v: typeof vehicles.$inferSelect) => string | null;
    /** Volta o veículo ao ar: confere o limite da pessoa física (ADV-FR-001). */
    backOnAir?: boolean;
    /** Passo extra na mesma transação, depois da troca (ex.: comissão, 025). */
    after?: (
      tx: Db,
      v: typeof vehicles.$inferSelect,
      now: Date,
      userId: string,
    ) => Promise<void>;
  },
): Promise<void> {
  const { userId, storeId, vehicle } = await ownVehicle(
    deps.db,
    session,
    vehicleId,
  );
  const now = clock(deps);
  await deps.db.transaction(async (tx) => {
    const [v] = await tx
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicle.id), eq(vehicles.storeId, storeId)))
      .for("update");
    const blocked = rule.blocked?.(v);
    if (blocked) throw AppError.conflict(blocked);
    if (
      !rule.from.includes(v.status) ||
      (rule.allowed && !rule.allowed(v, now))
    )
      throw AppError.conflict(rule.conflict);
    if (rule.backOnAir) await assertAdLimit(tx, storeId, v.id);
    await tx
      .update(vehicles)
      .set({ ...rule.set(v, now), updatedAt: now })
      .where(eq(vehicles.id, v.id));
    if (rule.after) await rule.after(tx, v, now, userId);
    await logActivity(tx, {
      userId,
      action: rule.action,
      entity: "vehicle",
      entityId: v.id,
    });
  });
}

/** Vendido (VEH-FR-013): sai de todos os lugares; a divulgação é guardada e desligada. */
export async function markSold(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
) {
  return transition(deps, session, vehicleId, {
    from: ON_AIR,
    set: (v, now) => ({
      status: "sold",
      soldAt: now,
      shareBeforeSale: v.shareOnCajugo,
      shareOnCajugo: false,
    }),
    // Vendido pelo anunciante durante a exclusividade (025, D3, EXC-FR-005): a
    // comissão da CajuGo é devida, sobre o preço anunciado e na regra aceita.
    after: async (tx, v, now, userId) => {
      if (!v.approvedAt || !v.exclusiveUntil || v.exclusiveUntil <= now) return;
      const terms =
        (v.commissionTerms as Terms | null) ?? (await termsForVehicle(tx, v));
      const price = v.priceCents ?? 0;
      await tx.insert(sales).values({
        vehicleId: v.id,
        storeId: v.storeId,
        finalPriceCents: price,
        attribution: "store",
        confirmedBy: userId,
        feeBps: terms.pctBps,
        feeCents: commissionCents(terms, price),
        cajugoStatus: "to_pay",
        cajugoTerms: terms,
        cajugoConfirmedAt: now,
        createdAt: now,
      });
    },
    action: "vehicle.sold",
    conflict: "Só um veículo publicado pode ser marcado como vendido.",
  });
}

/** Desfazer venda em até 7 dias: volta publicado, com a divulgação de antes. */
export const undoSold = (
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
) =>
  transition(deps, session, vehicleId, {
    from: ["sold"],
    allowed: withinUndo,
    // Venda registrada pela equipe CajuGo (021): quem desfaz é o Atendimento.
    blocked: (v) =>
      v.saleId ? "Venda registrada pela CajuGo: fale com a equipe." : null,
    set: reopened,
    backOnAir: true,
    // Desfazer cancela a comissão da venda por conta própria, se ainda não foi paga.
    after: async (tx, v, now) => {
      const [own] = await tx
        .select({ id: sales.id, status: sales.cajugoStatus })
        .from(sales)
        .where(
          and(
            eq(sales.vehicleId, v.id),
            eq(sales.attribution, "store"),
            isNull(sales.canceledAt),
          ),
        );
      if (!own) return;
      if (own.status === "paid")
        throw AppError.conflict(
          "A comissão desta venda já foi paga. Fale com a CajuGo.",
        );
      await tx
        .update(sales)
        .set({ canceledAt: now, cajugoStatus: "canceled" })
        .where(eq(sales.id, own.id));
    },
    action: "vehicle.sale_undone",
    conflict: UNDO_TOO_LATE,
  });

const UNDO_TOO_LATE = `A venda só pode ser desfeita em até ${UNDO_SALE_DAYS} dias.`;

function withinUndo(v: typeof vehicles.$inferSelect, now: Date) {
  return (
    !!v.soldAt && now.getTime() - v.soldAt.getTime() <= UNDO_SALE_DAYS * DAY_MS
  );
}

/** Volta como estava antes da venda (VEH-FR-013): divulgação de antes; oculto, se marcado. */
function reopened(v: typeof vehicles.$inferSelect) {
  return {
    status: onAirStatus(v),
    soldAt: null,
    shareOnCajugo: v.shareBeforeSale ?? v.shareOnCajugo,
    shareBeforeSale: null,
  };
}

/** Despublicar (VEH-FR-014): volta a rascunho e sai do catálogo. */
export const unpublish = (
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
) =>
  transition(deps, session, vehicleId, {
    from: ON_AIR,
    set: () => ({ status: "draft" }),
    action: "vehicle.unpublished",
    conflict: "Só um veículo publicado pode ser despublicado.",
  });

/** Excluir (VEH-FR-014): definitivo para a loja; guardado 90 dias para o admin. */
export const remove = (
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
) =>
  transition(deps, session, vehicleId, {
    from: ["draft", "pending_approval", "published", "hidden", "sold"],
    set: (_, now) => ({ status: "deleted", deletedAt: now }),
    action: "vehicle.deleted",
    conflict: "Este veículo já foi excluído.",
  });

export type VehicleCard = {
  vehicleId: string;
  name: string;
  status: string;
  statusLabel: string;
  yearModel: number | null;
  yearManufacture: number | null;
  mileageKm: number | null;
  priceCents: number | null;
  coverPublicId: string | null;
  shareOnCajugo: boolean;
  shareCaption: string;
  canShare: boolean;
  canSell: boolean;
  /** Marca do Ocultar da CajuGo (RPT-FR-006); nada das denúncias (RPT-SEC-001). */
  moderation: ModerationMark | null;
};

export type VehicleList = {
  items: VehicleCard[];
  counts: { all: number; published: number; draft: number; sold: number };
  kpis: { published: number; onCajugo: number; soldThisMonth: number };
  nextCursor: string | null;
};

const FILTERS = ["all", "published", "draft", "sold"] as const;
const LIST_PAGE = 20;

/**
 * Meus veículos [1c] (VEH-FR-001, 002): indicadores, contagem por filtro, busca por
 * modelo ou placa (só a loja vê a placa) e cards. Excluído não aparece nem conta.
 */
export async function listVehicles(
  deps: VehicleDeps,
  session: Session | null,
  input: { status?: string; q?: string; cursor?: string | null },
): Promise<VehicleList> {
  const { storeId } = storeOf(session);
  const status = (FILTERS as readonly string[]).includes(input.status ?? "")
    ? (input.status as (typeof FILTERS)[number])
    : "all";
  const now = clock(deps);
  const mine = and(
    eq(vehicles.storeId, storeId),
    ne(vehicles.status, "deleted"),
  );

  const [c] = await deps.db
    .select({
      all: count(),
      // No ar para a loja: publicados e ocultos pela CajuGo (RPT-FR-006).
      published:
        sql<number>`count(*) filter (where ${vehicles.status} in ('published', 'hidden'))`.mapWith(
          Number,
        ),
      draft:
        sql<number>`count(*) filter (where ${vehicles.status} = 'draft')`.mapWith(
          Number,
        ),
      sold: sql<number>`count(*) filter (where ${vehicles.status} = 'sold')`.mapWith(
        Number,
      ),
      onCajugo:
        sql<number>`count(*) filter (where ${vehicles.status} = 'published' and ${vehicles.shareOnCajugo})`.mapWith(
          Number,
        ),
      soldThisMonth:
        sql<number>`count(*) filter (where ${vehicles.status} = 'sold' and ${vehicles.soldAt} >= ${saoPauloMonthStart(now).toISOString()}::timestamptz)`.mapWith(
          Number,
        ),
    })
    .from(vehicles)
    .where(mine);

  const q = input.q?.trim().slice(0, 40) ?? "";
  const like = `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
  const plate = q.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const found = await deps.db
    .select()
    .from(vehicles)
    .where(
      and(
        mine,
        status === "all"
          ? undefined
          : status === "published"
            ? inArray(vehicles.status, ON_AIR)
            : eq(vehicles.status, status),
        input.cursor && UUID.test(input.cursor)
          ? lt(vehicles.id, input.cursor)
          : undefined,
        q
          ? or(
              ilike(vehicles.make, like),
              ilike(vehicles.model, like),
              ilike(vehicles.version, like),
              plate ? ilike(vehicles.plate, `%${plate}%`) : undefined,
            )
          : undefined,
      ),
    )
    .orderBy(desc(vehicles.id))
    .limit(LIST_PAGE + 1);
  const rows = found.slice(0, LIST_PAGE);

  const live = await storeIsLive(deps.db, storeId);
  const verifying = await storeVerifying(deps.db, storeId);
  const covers = rows.length
    ? await deps.db
        .select({
          vehicleId: vehiclePhotos.vehicleId,
          publicId: vehiclePhotos.publicId,
        })
        .from(vehiclePhotos)
        .where(
          and(
            inArray(
              vehiclePhotos.vehicleId,
              rows.map((r) => r.id),
            ),
            eq(vehiclePhotos.position, 0),
          ),
        )
    : [];
  const coverOf = new Map(covers.map((p) => [p.vehicleId, p.publicId]));

  return {
    nextCursor: found.length > LIST_PAGE ? (rows.at(-1)?.id ?? null) : null,
    counts: {
      all: c.all,
      published: c.published,
      draft: c.draft,
      sold: c.sold,
    },
    kpis: {
      published: c.published,
      onCajugo: c.onCajugo,
      soldThisMonth: c.soldThisMonth,
    },
    items: rows.map((v) => ({
      vehicleId: v.id,
      name: vehicleName(v),
      status: v.status,
      statusLabel: statusLabelOf(v, verifying),
      yearModel: v.yearModel,
      yearManufacture: v.yearManufacture,
      mileageKm: v.mileageKm,
      priceCents: v.priceCents,
      coverPublicId: coverOf.get(v.id) ?? null,
      shareOnCajugo: v.shareOnCajugo,
      shareCaption: shareCaption({
        status: v.status,
        share: v.shareOnCajugo,
        storeLive: live,
        approved: !!v.approvedAt,
        rejectedReason: v.rejectedReason,
        verifying,
      }),
      canShare: v.status === "published",
      canSell: ON_AIR.includes(v.status),
      moderation: moderationOf(v),
    })),
  };
}

/** A loja já tem veículo publicado? (primeiros passos, VEH-FR-015) */
export async function hasPublishedVehicle(
  db: Db,
  storeId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(and(eq(vehicles.storeId, storeId), eq(vehicles.status, "published")))
    .limit(1);
  return !!row;
}

/** O veículo da loja da sessão está publicado? (para renovar as páginas públicas) */
export async function isPublished(
  db: Db,
  session: Session | null,
  vehicleId: string,
): Promise<boolean> {
  const { vehicle } = await ownVehicle(db, session, vehicleId);
  return vehicle.status === "published";
}

/**
 * Só testes (`pnpm e2e:seed`, que recusa a produção): apaga veículos, fotos e histórico
 * das lojas dos e2e e devolve as fotos para o seed apagar no Cloudinary.
 */
/** Fotos de todos os veículos da loja (arquivamento, 011b): apagadas no Cloudinary antes. */
export async function storeVehiclePhotos(
  db: Db,
  storeId: string,
): Promise<string[]> {
  const rows = await db
    .select({ publicId: vehiclePhotos.publicId })
    .from(vehiclePhotos)
    .innerJoin(vehicles, eq(vehicles.id, vehiclePhotos.vehicleId))
    .where(eq(vehicles.storeId, storeId));
  return rows.map((r) => r.publicId);
}

/**
 * Loja arquivada (011b, CAN-FR-007): as fotos saem de todos os veículos; o veículo com
 * venda registrada fica (sem fotos) porque a venda e a taxa dela continuam na
 * contabilidade e no extrato do vendedor; os outros são apagados. Na transação do
 * arquivamento.
 */
export async function removeStoreVehicles(
  tx: Db,
  storeId: string,
): Promise<{ deleted: number; kept: number }> {
  const withSale = new Set(
    (
      await tx
        .select({ id: sales.vehicleId })
        .from(sales)
        .where(eq(sales.storeId, storeId))
    ).map((r) => r.id),
  );
  const all = (
    await tx
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(eq(vehicles.storeId, storeId))
  ).map((v) => ({ id: v.id, sold: withSale.has(v.id) }));
  if (!all.length) return { deleted: 0, kept: 0 };
  await tx.delete(vehiclePhotos).where(
    inArray(
      vehiclePhotos.vehicleId,
      all.map((v) => v.id),
    ),
  );
  const gone = all.filter((v) => !v.sold).map((v) => v.id);
  if (gone.length) {
    await tx
      .delete(vehicleHistory)
      .where(inArray(vehicleHistory.vehicleId, gone));
    await tx.delete(vehicles).where(inArray(vehicles.id, gone));
  }
  return { deleted: gone.length, kept: all.length - gone.length };
}

export async function removeVehiclesForTests(
  db: Db,
  storeIds: string[],
): Promise<string[]> {
  if (!storeIds.length) return [];
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(inArray(vehicles.storeId, storeIds));
    const ids = rows.map((r) => r.id);
    if (!ids.length) return [];
    const photos = await tx
      .delete(vehiclePhotos)
      .where(inArray(vehiclePhotos.vehicleId, ids))
      .returning({ publicId: vehiclePhotos.publicId });
    await tx
      .delete(vehicleHistory)
      .where(inArray(vehicleHistory.vehicleId, ids));
    await tx.delete(vehicles).where(inArray(vehicles.id, ids));
    return photos.map((p) => p.publicId);
  });
}

/**
 * Renova a referência FIPE guardada no veículo quando a tabela muda de mês
 * (VEH-FR-007), ao abrir a edição. A API fora do ar não atrapalha: fica a anterior.
 */
export async function refreshFipeReference(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
): Promise<void> {
  const { storeId } = storeOf(session);
  if (!UUID.test(vehicleId)) return;
  const mine = and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, storeId));
  const [v] = await deps.db
    .select({
      brand: vehicles.fipeBrandId,
      model: vehicles.fipeModelId,
      year: vehicles.fipeYearId,
      month: vehicles.fipeMonth,
      status: vehicles.status,
    })
    .from(vehicles)
    .where(mine);
  if (!v?.brand || !v.model || !v.year || !isEditable(v.status)) return;
  const ref = await reference(deps, v.brand, v.model, v.year.split(":")[1]);
  if (!ref || ref.month === v.month) return;
  await deps.db
    .update(vehicles)
    .set({
      fipeCode: ref.fipeCode,
      fipePriceCents: ref.priceCents,
      fipeMonth: ref.month,
    })
    .where(mine);
}

const COMPLETE_PHOTOS = 6;

/**
 * Campos que a vitrine usa para filtrar, buscar e ordenar (spec 006), recalculados na
 * transação de quem mudou o veículo. Relevância: dia da publicação + até 7 pontos de
 * anúncio completo (6 fotos ou mais, descrição, itens); rascunho fica com 0.
 */
/**
 * Texto da busca (VEH, TIP-FR-009): marca, modelo e versão; o tipo no singular e no
 * plural ("moto motos", "caminhao caminhoes"); e a ficha que se procura pelo nome
 * ("160 cc", "escavadeira", carroceria e tração).
 */
function searchTextOf(v: typeof vehicles.$inferSelect): string {
  const type = vehicleType(v.type);
  const words = [
    v.make,
    v.model,
    v.version,
    v.displacementCc ? `${v.displacementCc} cc` : null,
    v.machineCategory
      ? (MACHINE_CATEGORIES as Record<string, string>)[v.machineCategory]
      : null,
    v.bodyMake,
    v.traction,
    type.label,
    type.slug.replace(/-/g, " "),
    type.path.slice(1),
  ];
  return [
    ...new Set(words.filter((w): w is string => !!w).map((w) => plainText(w))),
  ].join(" ");
}

async function syncSearchFields(tx: Db, vehicleId: string) {
  const [v] = await tx
    .select()
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId));
  const photos = await photoCount(tx, vehicleId);
  const points =
    (photos >= COMPLETE_PHOTOS ? 3 : 0) +
    (v.description?.trim() ? 2 : 0) +
    (v.features.length ? 2 : 0);
  await tx
    .update(vehicles)
    .set({
      makeSlug: v.make ? slugify(brandName(v.make)) : null,
      modelSlug: v.model ? slugify(v.model) : null,
      searchText: searchTextOf(v),
      rankScore: v.publishedAt
        ? Math.floor(v.publishedAt.getTime() / DAY_MS) + points
        : 0,
    })
    .where(eq(vehicles.id, vehicleId));
}

export { BODIES, CONDITIONS, FEATURES, FUELS, TRANSMISSIONS } from "./lists";

export { VEHICLES_TAG } from "./tags";

/** Nome curto "Fiat Argo" (marca e modelo): aviso à loja e cards da equipe (007b). */
export const shortTitle = (v: { make: string | null; model: string | null }) =>
  [v.make && brandName(v.make), v.model].filter(Boolean).join(" ") || "Veículo";

export type ModerationMark = {
  reason: NonNullable<typeof vehicles.$inferSelect.hiddenReason>;
  note: string | null;
};

/** O veículo de uma decisão da CajuGo: a loja a avisar e o nome para o aviso. */
export type ModeratedVehicle = { storeId: string; title: string };

/**
 * Ocultar (RPT-FR-004, 005, 009): só admin e suporte; publicado → oculto, com a marca de
 * moderação (motivo, nota, quando, quem). Só o veículo do id muda (RPT-SEC-004). `null`
 * quando ele já não estava publicado. Use dentro da transação da decisão.
 */
export async function hideVehicle(
  db: Db,
  session: Session | null,
  vehicleId: string,
  mark: ModerationMark,
  now: Date = new Date(),
): Promise<ModeratedVehicle | null> {
  const actor = authorizeTo(session, "admin.moderate");
  const [v] = await db
    .update(vehicles)
    .set({
      status: "hidden",
      hiddenReason: mark.reason,
      hiddenNote: mark.reason === "other" ? mark.note : null,
      hiddenAt: now,
      hiddenBy: actor.userId,
      updatedAt: now,
    })
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.status, "published")))
    .returning();
  return v ? { storeId: v.storeId, title: shortTitle(v) } : null;
}

/**
 * Mostrar de novo (RPT-FR-008): só admin e suporte; tira a marca de moderação. Oculto
 * volta a publicado; despublicado ou vendido continua como está. `null` sem marca.
 */
export async function showVehicle(
  db: Db,
  session: Session | null,
  vehicleId: string,
  now: Date = new Date(),
): Promise<ModeratedVehicle | null> {
  authorizeTo(session, "admin.moderate");
  const [v] = await db
    .update(vehicles)
    .set({
      status: sql`case when ${vehicles.status} = 'hidden' then 'published'::vehicle_status else ${vehicles.status} end`,
      hiddenReason: null,
      hiddenNote: null,
      hiddenAt: null,
      hiddenBy: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(vehicles.id, vehicleId),
        isNotNull(vehicles.hiddenReason),
        ne(vehicles.status, "deleted"),
      ),
    )
    .returning();
  return v ? { storeId: v.storeId, title: shortTitle(v) } : null;
}

/**
 * Grava o ajuste da comissão do veículo (009, RCL-FR-003): só na loja dada e em veículo
 * não excluído. Quem chama (Rede Caju) confere a permissão e os limites. `false`
 * quando o veículo não é da loja.
 */
export async function writeCommissionOverride(
  db: Db,
  input: {
    storeId: string;
    vehicleId: string;
    type: "pct" | "fixed" | null;
    value: number | null;
  },
): Promise<boolean> {
  const done = await db
    .update(vehicles)
    .set({
      commissionOverrideType: input.type,
      commissionOverrideValue: input.value,
    })
    .where(
      and(
        eq(vehicles.id, input.vehicleId),
        eq(vehicles.storeId, input.storeId),
        ne(vehicles.status, "deleted"),
      ),
    )
    .returning({ id: vehicles.id });
  return done.length > 0;
}

/**
 * Vendido pela Confirmar venda da Rede Caju (009, D3): mesma regra do "Vendido"
 * (sai de todos os lugares, divulgação guardada), com o id da venda. Dentro da
 * transação de quem registra a venda. `false` quando o veículo não é da loja ou
 * não está no ar.
 */
export async function sellInTx(
  tx: Db,
  input: { storeId: string; vehicleId: string; saleId: string; userId: string },
  now: Date,
): Promise<boolean> {
  const done = await tx
    .update(vehicles)
    .set({
      status: "sold",
      soldAt: now,
      shareBeforeSale: sql`${vehicles.shareOnCajugo}`,
      shareOnCajugo: false,
      saleId: input.saleId,
      updatedAt: now,
    })
    .where(
      and(
        eq(vehicles.id, input.vehicleId),
        eq(vehicles.storeId, input.storeId),
        inArray(vehicles.status, ON_AIR),
      ),
    )
    .returning({ id: vehicles.id });
  if (!done.length) return false;
  await logActivity(tx, {
    userId: input.userId,
    action: "vehicle.sold",
    entity: "vehicle",
    entityId: input.vehicleId,
  });
  return true;
}

/**
 * Desfaz o vendido de uma venda da Rede Caju (009, RCL-FR-015): mesma regra dos 7 dias
 * e do "como estava", e tira o id da venda. Dentro da transação de quem cancela a
 * venda; fora do prazo ou veículo que não é da loja → 409/404.
 */
export async function reopenInTx(
  tx: Db,
  input: { storeId: string; vehicleId: string; userId: string },
  now: Date,
): Promise<void> {
  const [v] = await tx
    .select()
    .from(vehicles)
    .where(
      and(
        eq(vehicles.id, input.vehicleId),
        eq(vehicles.storeId, input.storeId),
      ),
    )
    .for("update");
  if (!v) throw AppError.notFound();
  if (v.status !== "sold" || !withinUndo(v, now))
    throw AppError.conflict(UNDO_TOO_LATE);
  await tx
    .update(vehicles)
    .set({ ...reopened(v), saleId: null, updatedAt: now })
    .where(eq(vehicles.id, v.id));
  await logActivity(tx, {
    userId: input.userId,
    action: "vehicle.sale_undone",
    entity: "vehicle",
    entityId: v.id,
  });
}

/**
 * Salvar a **Procedência e situação** (019, PRO-FR-001, 008, PRO-SEC-001, 002): só a
 * loja dona, com a declaração marcada (vai para o registro de atividade com data e
 * conta). Rascunho guarda até item bloqueado, para a tela mostrar o motivo; publicado
 * com item bloqueado é recusado (409), e não sai do ar por isso.
 */
export async function saveProvenance(
  deps: VehicleDeps,
  session: Session | null,
  vehicleId: string,
  input: unknown,
): Promise<{ kind: Classification["kind"] }> {
  const { userId, storeId } = await editableVehicle(
    deps.db,
    session,
    vehicleId,
  );
  const { declared: _declared, ...answers } = parse(provenanceSchema, input);
  void _declared;
  const now = clock(deps);
  const result = classify(answers);
  return deps.db.transaction(async (tx) => {
    const [v] = await tx
      .select({ status: vehicles.status })
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicleId), eq(vehicles.storeId, storeId)))
      .for("update");
    if (!v || !isEditable(v.status)) throw AppError.conflict(NOT_EDITABLE);
    if (v.status !== "draft" && result.kind === "blocked")
      throw AppError.conflict(
        `Este veículo não pode ficar no ar: ${result.reasons.map((r) => r.message).join(" ")}`,
      );
    await tx
      .update(vehicles)
      .set({
        ...answers,
        provenanceDeclaredAt: now,
        provenanceDeclaredBy: userId,
        updatedAt: now,
      })
      .where(eq(vehicles.id, vehicleId));
    await logActivity(tx, {
      userId,
      action: "vehicle.provenance_declared",
      entity: "vehicle",
      entityId: vehicleId,
      data: { ...answers, kind: result.kind },
    });
    return { kind: result.kind };
  });
}
