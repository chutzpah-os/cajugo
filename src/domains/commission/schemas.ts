import { z } from "zod";

const cents = z.number().int().min(0).max(10_000_000_000);

/** Regra da comissão (COM-FR-001, 002): valores já em pontos-base e centavos. */
export const ruleSchema = z
  .object({
    scope: z.enum(["default", "price_band", "store", "vehicle"]),
    storeId: z.uuid().optional(),
    vehicleId: z.uuid().optional(),
    fromPriceCents: cents.optional(),
    toPriceCents: cents.nullable().optional(),
    pctBps: z
      .number({ error: "Informe o percentual." })
      .int()
      .min(0, "Use de 0% a 100%.")
      .max(10_000, "Use de 0% a 100%."),
    minCents: cents,
    maxCents: cents.nullable(),
  })
  .strict()
  .refine((r) => r.scope !== "store" || !!r.storeId, {
    path: ["storeId"],
    message: "Escolha o anunciante.",
  })
  .refine((r) => r.scope !== "vehicle" || !!r.vehicleId, {
    path: ["vehicleId"],
    message: "Informe o veículo.",
  })
  .refine((r) => r.maxCents === null || r.maxCents >= r.minCents, {
    path: ["maxCents"],
    message: "O máximo não pode ser menor que o mínimo.",
  })
  .refine(
    (r) =>
      r.scope !== "price_band" ||
      r.toPriceCents == null ||
      r.toPriceCents > (r.fromPriceCents ?? 0),
    { path: ["toPriceCents"], message: "O fim da faixa vem depois do início." },
  );

export const deleteRuleSchema = z.object({ ruleId: z.uuid() }).strict();

export const saleIdSchema = z.object({ saleId: z.uuid() }).strict();

export const contestSchema = z
  .object({
    saleId: z.uuid(),
    note: z
      .string()
      .trim()
      .min(5, "Conte o que não está certo.")
      .max(500, "Use até 500 caracteres."),
  })
  .strict();
