import { z } from "zod";

/** Aceite do contrato: a caixa marcada vem como `true`. */
export const acceptSchema = z
  .object({
    accept: z.literal(true, { error: "Marque o aceite do contrato." }),
  })
  .strict();

export const storeIdSchema = z.object({ storeId: z.uuid() }).strict();

export const approveVehiclesSchema = z
  .object({
    vehicleIds: z
      .array(z.uuid())
      .min(1, "Escolha pelo menos um veículo.")
      .max(100),
  })
  .strict();

export const rejectSchema = z
  .object({
    id: z.uuid(),
    reason: z
      .string()
      .trim()
      .min(3, "Diga o motivo.")
      .max(300, "Use até 300 caracteres."),
  })
  .strict();

export const forecastSchema = z
  .object({
    vehicleId: z.uuid(),
    forecastAt: z.coerce.date({ error: "Informe a data." }),
    reason: z
      .string()
      .trim()
      .min(3, "Diga o motivo da mudança.")
      .max(300, "Use até 300 caracteres."),
  })
  .strict();
