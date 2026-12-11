import { z } from "zod";
import { parseTaxId } from "@/platform/br/tax-id";
import { findCity } from "@/platform/geo/cities";
import { hoursSchema } from "./hours";
import { slugSchema } from "./slug";

/** Telefone brasileiro (DDD + número), guardado com DDI: `55` + 10 ou 11 dígitos. */
export { brPhoneSchema } from "@/platform/br/phone";
import { brPhoneSchema } from "@/platform/br/phone";

const storeFields = {
  storeName: z
    .string()
    .trim()
    .min(2, "Use pelo menos 2 caracteres.")
    .max(60, "Use no máximo 60 caracteres."),
  city: z.string().trim().max(80),
  state: z.string().trim().max(2),
  whatsapp: brPhoneSchema,
  slug: slugSchema,
  referralCode: z.string().trim().max(20).optional(),
};

/** Cidade precisa existir no IBGE com a UF (STO-FR-004); grava o nome oficial. */
function withCity<T extends { city: string; state: string }>(
  v: T,
  ctx: z.RefinementCtx,
) {
  const city = findCity(v.city, v.state);
  if (!city) {
    ctx.addIssue({
      code: "custom",
      path: ["city"],
      message: "Escolha uma cidade da lista.",
    });
    return z.NEVER;
  }
  return { ...v, city: city.name, state: city.state };
}

/** Pessoa física (CPF) ou lojista (CNPJ), escolhido no topo do cadastro (023, PFA-FR-001). */
const advertiserFields = {
  kind: z.enum(["cpf", "cnpj"], { error: "Escolha pessoa física ou lojista." }),
  taxId: z.string().trim().max(20, "Documento inválido."),
};

/** Cidade do IBGE e documento válido do tipo escolhido; grava só os dígitos. */
function withCityAndTaxId<
  T extends {
    city: string;
    state: string;
    kind: "cpf" | "cnpj";
    taxId: string;
  },
>(v: T, ctx: z.RefinementCtx) {
  const city = findCity(v.city, v.state);
  const tax = parseTaxId(v.taxId);
  if (!city)
    ctx.addIssue({
      code: "custom",
      path: ["city"],
      message: "Escolha uma cidade da lista.",
    });
  if (!tax || tax.type !== v.kind)
    ctx.addIssue({
      code: "custom",
      path: ["taxId"],
      message:
        v.kind === "cpf" ? "Informe um CPF válido." : "Informe um CNPJ válido.",
    });
  if (!city || !tax || tax.type !== v.kind) return z.NEVER;
  return {
    ...v,
    city: city.name,
    state: city.state,
    taxId: tax.digits,
    taxIdType: tax.type,
  };
}

/** Cadastro [5c] de visitante: conta + loja (STO-FR-003/004). Sem campo privilegiado. */
export const registerStoreSchema = z
  .object({
    ...storeFields,
    name: z.string().trim().min(2, "Informe seu nome.").max(80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Informe um e-mail válido."))
      .pipe(z.string().max(254)),
    phone: brPhoneSchema,
    password: z
      .string()
      .min(8, "Use pelo menos 8 caracteres.")
      .max(200, "Use no máximo 200 caracteres."),
    terms: z.literal(true, { error: "Aceite os termos para continuar." }),
    ...advertiserFields,
  })
  .strict()
  .transform(withCityAndTaxId);

/** Cadastro de quem já está conectado: só os dados da loja (STO-FR-015). */
export const addStoreSchema = z
  .object({
    ...storeFields,
    terms: z.literal(true, { error: "Aceite os termos para continuar." }),
    ...advertiserFields,
  })
  .strict()
  .transform(withCityAndTaxId);

/** Nova loja pelo admin (ADM-FR-005): loja + dono, sem senha, aceite nem indicação. */
export const adminCreateStoreSchema = z
  .object({
    storeName: storeFields.storeName,
    city: storeFields.city,
    state: storeFields.state,
    whatsapp: storeFields.whatsapp,
    slug: storeFields.slug,
    name: z.string().trim().min(2, "Informe o nome do dono.").max(80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Informe um e-mail válido."))
      .pipe(z.string().max(254)),
    phone: brPhoneSchema.optional(),
  })
  .strict()
  .transform(withCity);

export type RegisterStoreInput = z.input<typeof registerStoreSchema>;

/** Texto opcional: vazio vira `null`. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => v || null)
    .nullable()
    .optional();

/** Instagram como `@usuario` ou link; guarda só o usuário. */
const instagramSchema = z
  .string()
  .trim()
  .transform((v) =>
    v
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
      .replace(/^@/, "")
      .replace(/\/.*$/, ""),
  )
  .pipe(
    z
      .string()
      .regex(
        /^$|^[A-Za-z0-9._]{1,30}$/,
        "Informe o usuário do Instagram (ex.: @silvaautocar).",
      ),
  )
  .transform((v) => v || null)
  .nullable()
  .optional();

/** CEP opcional: só dígitos, 8 ou vazio (vira `null`). */
const zipSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .pipe(z.string().regex(/^$|^\d{8}$/, "O CEP tem 8 dígitos."))
  .transform((v) => v || null)
  .nullable()
  .optional();

/** Minha loja [3b] (STO-FR-008, 009, 012). Sem `storeId`, `status` nem endereço do catálogo. */
export const storeUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Use pelo menos 2 caracteres.")
      .max(60, "Use no máximo 60 caracteres."),
    about: optionalText(2000),
    whatsapp: brPhoneSchema,
    instagram: instagramSchema,
    addressStreet: optionalText(120),
    addressNumber: optionalText(10),
    addressComplement: optionalText(60),
    addressDistrict: optionalText(60),
    addressZip: zipSchema,
    hours: hoursSchema.nullable().optional(),
    shareByDefault: z.boolean(),
  })
  .strict();

/**
 * Editar dados da loja pelo admin [6g] (ADM-FR-010): os campos de Minha loja (nome,
 * WhatsApp, cidade, endereço, sobre, Instagram), sem o endereço do catálogo nem o dono.
 */
export const adminStoreUpdateSchema = z
  .object({
    storeId: z.string(),
    name: storeFields.storeName,
    whatsapp: storeFields.whatsapp,
    city: storeFields.city,
    state: storeFields.state,
    about: optionalText(2000),
    instagram: instagramSchema,
    addressStreet: optionalText(120),
    addressNumber: optionalText(10),
    addressComplement: optionalText(60),
    addressDistrict: optionalText(60),
    addressZip: zipSchema,
  })
  .strict()
  .transform(withCity);
