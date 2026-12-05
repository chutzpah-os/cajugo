import { z } from "zod";
import { VEHICLE_TYPES } from "@/domains/showcase/vehicle-types";
import { brPhoneSchema } from "@/platform/br/phone";
import {
  BODIES,
  CONDITIONS,
  DOORS,
  FEATURES,
  FUELS,
  MAX_DESCRIPTION,
  TRANSMISSIONS,
  keysOf,
} from "./lists";
import { MACHINE_CATEGORIES, STARTERS, TRACTIONS } from "./type-specs";

const whole = (min: number, max: number, message: string) =>
  z.number().int(message).min(min, message).max(max, message);

const nullable = <T extends Record<string, z.ZodType>>(fields: T) =>
  Object.fromEntries(
    Object.entries(fields).map(([k, v]) => [k, v.nullable()]),
  ) as { [K in keyof T]: z.ZodNullable<T[K]> };

/**
 * Ficha de cada tipo (014, TIP-FR-004): o serviço recusa o campo que não é do tipo
 * (TIP-SEC-003). Anuláveis no rascunho, como o resto.
 */
export const typeFields = {
  displacementCc: whole(1, 10_000, "Confira a cilindrada."),
  starter: z.enum(keysOf(STARTERS), { error: "Escolha a partida." }),
  axles: whole(1, 12, "Confira o número de eixos."),
  traction: z.enum(TRACTIONS, { error: "Escolha a tração." }),
  loadCapacityKg: whole(1, 200_000, "Confira a capacidade de carga."),
  passengers: whole(1, 120, "Confira o número de passageiros."),
  hoursUsed: whole(0, 500_000, "Confira as horas de uso."),
  powerHp: whole(1, 2_000, "Confira a potência."),
  machineCategory: z.enum(keysOf(MACHINE_CATEGORIES), {
    error: "Escolha a categoria.",
  }),
  seats: whole(1, 120, "Confira o número de lugares."),
  beds: whole(0, 20, "Confira o número de camas."),
  bodyMake: z.string().trim().max(40, "Use no máximo 40 caracteres."),
  rangeKm: whole(1, 1_000, "Confira a autonomia."),
  motorW: whole(1, 20_000, "Confira a potência do motor."),
  wheelSize: whole(10, 30, "Confira o aro."),
};

/**
 * Campos do veículo editáveis pela tela [2a]. Tudo opcional no rascunho (VEH-FR-003);
 * loja, status, datas e referência FIPE nunca vêm da tela (VEH-SEC-001).
 */
export const vehicleFields = {
  type: z.enum(
    VEHICLE_TYPES.map((t) => t.slug) as [
      (typeof VEHICLE_TYPES)[number]["slug"],
      ...(typeof VEHICLE_TYPES)[number]["slug"][],
    ],
    { error: "Escolha o tipo." },
  ),
  /** Marca e modelo escritos: só nos tipos sem FIPE (TIP-FR-005). */
  make: z.string().trim().max(40, "Use no máximo 40 caracteres."),
  model: z.string().trim().max(60, "Use no máximo 60 caracteres."),
  /** Escolha da FIPE (ids); nomes e referência vêm do servidor (VEH-FR-005). */
  fipeBrandId: z.string().max(12).nullable(),
  fipeModelId: z.string().max(12).nullable(),
  fipeYearId: z.string().max(40).nullable(),
  yearManufacture: z
    .number()
    .int()
    .min(1950)
    .max(2100, "Confira o ano de fabricação."),
  plate: z.string().max(10),
  mileageKm: z.number().int().min(0).max(2_000_000, "Confira a quilometragem."),
  transmission: z.enum(keysOf(TRANSMISSIONS), { error: "Escolha o câmbio." }),
  fuel: z.enum(keysOf(FUELS), { error: "Escolha o combustível." }),
  body: z.enum(keysOf(BODIES), { error: "Escolha a carroceria." }),
  color: z.string().trim().max(30, "Use no máximo 30 caracteres."),
  doors: z
    .number()
    .int()
    .refine(
      (d) => (DOORS as readonly number[]).includes(d),
      "Escolha 2, 3, 4 ou 5 portas.",
    ),
  engine: z.string().trim().max(10, "Use no máximo 10 caracteres."),
  priceCents: z
    .number({ error: "Informe o preço." })
    .int("Informe o preço.")
    .min(100_000, "Confira o preço (mínimo R$ 1.000).")
    .max(100_000_000, "Confira o preço."),
  conditions: z
    .object(
      Object.fromEntries(
        keysOf(CONDITIONS).map((k) => [k, z.boolean()]),
      ) as Record<keyof typeof CONDITIONS, z.ZodBoolean>,
    )
    .partial()
    .strict(),
  features: z
    .array(z.enum(keysOf(FEATURES)))
    .max(Object.keys(FEATURES).length)
    .transform((f) => [...new Set(f)]),
  description: z
    .string()
    .max(MAX_DESCRIPTION, `Use no máximo ${MAX_DESCRIPTION} caracteres.`),
  contactWhatsapp: brPhoneSchema,
  shareOnCajugo: z.boolean(),
};

export const draftSchema = z
  .object({
    vehicleId: z.uuid().optional(),
    ...vehicleFields,
    // Podem ser limpos no rascunho; no publicado, o serviço recusa (VEH-FR-009).
    priceCents: vehicleFields.priceCents.nullable(),
    mileageKm: vehicleFields.mileageKm.nullable(),
    yearManufacture: vehicleFields.yearManufacture.nullable(),
    make: vehicleFields.make.nullable(),
    model: vehicleFields.model.nullable(),
    ...nullable(typeFields),
  })
  .partial()
  .strict();

/**
 * Seção **Procedência e situação** (019, PRO-FR-001, 008): todas as respostas juntas e
 * a declaração de veracidade marcada.
 */
export const provenanceSchema = z
  .object({
    origin: z.enum(["private", "fleet", "auction_maker", "auction_bank"], {
      error: "Escolha a origem.",
    }),
    damage: z.enum(
      [
        "none",
        "small",
        "medium_recovered",
        "flood_recovered",
        "medium_unregularized",
        "total",
      ],
      { error: "Escolha o histórico de sinistro." },
    ),
    gnv: z.enum(["none", "regularized", "unregistered"], {
      error: "Escolha a situação do GNV.",
    }),
    remarked: z.boolean({ error: "Responda sobre remarcação." }),
    lien: z.boolean({ error: "Responda sobre gravame." }),
    judicialRestriction: z.boolean({ error: "Responda sobre restrição." }),
    theft: z.boolean({ error: "Responda sobre roubo ou furto." }),
    declared: z.literal(true, {
      error: "Marque a declaração de que as informações são verdadeiras.",
    }),
  })
  .strict();
