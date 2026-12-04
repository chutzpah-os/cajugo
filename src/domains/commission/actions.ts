"use server";

import { currentSession } from "@/domains/auth/service";
import { percentToBps } from "@/domains/settings/format";
import { reaisToCents } from "@/platform/br/money";
import { getDb } from "@/platform/db/client";
import { AppError } from "@/platform/http/errors";
import { errorMessage, logger } from "@/platform/http/logger";
import { deleteRule, saveRule } from "./service";

export type RuleFormState = {
  ok: boolean;
  message?: string;
  errors: Record<string, string>;
} | null;

/** Texto da tela → valores da regra; a validação é do serviço (mensagem por campo). */
function fromForm(form: FormData) {
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const scope = text("scope");
  const max = text("max");
  return {
    scope,
    ...(scope === "store" ? { storeId: text("storeId") } : {}),
    ...(scope === "price_band"
      ? {
          fromPriceCents: reaisToCents(text("from") || "0"),
          toPriceCents: text("to") ? reaisToCents(text("to")) : null,
        }
      : {}),
    pctBps: percentToBps(text("pct")),
    minCents: reaisToCents(text("min") || "0"),
    maxCents: max ? reaisToCents(max) : null,
  };
}

/** Salvar uma regra da comissão (022, COM-FR-001, 002). */
export async function saveRuleAction(
  _prev: RuleFormState,
  form: FormData,
): Promise<RuleFormState> {
  try {
    await saveRule({ db: getDb() }, await currentSession(), fromForm(form));
    return { ok: true, errors: {} };
  } catch (error) {
    if (error instanceof AppError)
      return {
        ok: false,
        message: error.errors.length
          ? undefined
          : (error.detail ?? error.title),
        errors: Object.fromEntries(
          error.errors.map((e) => [e.field, e.message]),
        ),
      };
    logger.error("commission.rule_failed", { error: errorMessage(error) });
    return { ok: false, message: "Não foi possível salvar agora.", errors: {} };
  }
}

/** Tirar uma regra (a padrão fica). */
export async function deleteRuleAction(input: { ruleId: string }) {
  try {
    await deleteRule({ db: getDb() }, await currentSession(), input);
    return { ok: true };
  } catch (error) {
    if (error instanceof AppError)
      return { ok: false, message: error.detail ?? error.title };
    logger.error("commission.rule_delete_failed", {
      error: errorMessage(error),
    });
    return { ok: false, message: "Não foi possível tirar agora." };
  }
}
