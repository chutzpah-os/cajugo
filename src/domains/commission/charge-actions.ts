"use server";

import { currentSession } from "@/domains/auth/service";
import { getDb } from "@/platform/db/client";
import { AppError } from "@/platform/http/errors";
import { errorMessage, logger } from "@/platform/http/logger";
import { markCommissionPaid } from "./charges";
import { confirmCajugoSale, contestCajugoSale } from "./service";

type Result = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
};

async function run(name: string, fn: () => Promise<unknown>): Promise<Result> {
  try {
    await fn();
    return { ok: true };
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
    logger.error(`commission.${name}_failed`, { error: errorMessage(error) });
    return { ok: false, message: "Não foi possível concluir agora." };
  }
}

/** Admin marca a comissão como paga (022, COM-FR-005). */
export async function markCommissionPaidAction(input: { saleId: string }) {
  return run("paid", async () =>
    markCommissionPaid({ db: getDb() }, await currentSession(), input),
  );
}

/** Anunciante confirma a venda da CajuGo (022, COM-FR-004). */
export async function confirmCajugoSaleAction(input: { saleId: string }) {
  return run("confirm", async () =>
    confirmCajugoSale({ db: getDb() }, await currentSession(), input),
  );
}

/** Anunciante contesta a venda ou o valor (022, COM-FR-004). */
export async function contestCajugoSaleAction(input: {
  saleId: string;
  note: string;
}) {
  return run("contest", async () =>
    contestCajugoSale({ db: getDb() }, await currentSession(), input),
  );
}
