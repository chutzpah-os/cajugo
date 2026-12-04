import { z } from "zod";
import { DESK_VIEWS, LOST_REASONS, OPEN_STAGES } from "./stages";

const leadId = z.uuid();
const LEAD_STAGES = [...OPEN_STAGES, "sold", "lost"] as const;

/** Fila: visão e etapa vêm da URL; valor estranho vira o padrão. */
export const queueSchema = z.object({
  view: z
    .enum(Object.keys(DESK_VIEWS) as [keyof typeof DESK_VIEWS])
    .catch("mine"),
  stage: z.enum(LEAD_STAGES).nullable().catch(null).default(null),
});

export const claimSchema = z.object({ leadId }).strict();

export const moveSchema = z
  .object({
    leadId,
    to: z.enum([...OPEN_STAGES, "lost"]),
    reason: z
      .enum(Object.keys(LOST_REASONS) as [keyof typeof LOST_REASONS])
      .optional(),
    note: z.string().trim().max(500, "Use até 500 caracteres.").optional(),
  })
  .strict()
  .refine((v) => v.to !== "lost" || !!v.reason, {
    path: ["reason"],
    message: "Escolha o motivo.",
  });

export const noteSchema = z
  .object({
    leadId,
    body: z
      .string()
      .trim()
      .min(1, "Escreva a anotação.")
      .max(1000, "Use até 1.000 caracteres."),
    /** Atualização para o anunciante (025, EXC-FR-009); o padrão é interna. */
    forAdvertiser: z.boolean().optional(),
  })
  .strict();

export const transferSchema = z
  .object({ leadId, to: z.uuid().nullable() })
  .strict();

export const managerSchema = z
  .object({ storeId: z.uuid(), to: z.uuid().nullable() })
  .strict();

/** Valor final em centavos: de R$ 100 a R$ 100 milhões. */
export const saleSchema = z
  .object({
    leadId,
    finalPriceCents: z
      .number({ error: "Informe o valor da venda." })
      .int()
      .min(10_000, "Informe o valor da venda.")
      .max(10_000_000_000, "Valor alto demais."),
  })
  .strict();
