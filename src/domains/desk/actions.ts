"use server";

import { updateTag } from "next/cache";
import { currentSession } from "@/domains/auth/service";
import { STORES_TAG } from "@/domains/stores/tags";
import { VEHICLES_TAG } from "@/domains/vehicles/tags";
import { reaisToCents } from "@/platform/br/money";
import { getDb } from "@/platform/db/client";
import { AppError } from "@/platform/http/errors";
import { errorMessage, logger } from "@/platform/http/logger";
import {
  addDeskNote,
  claimLead,
  moveDeskLead,
  registerDeskSale,
  setAccountManager,
  transferLead,
  undoDeskSale,
} from "./service";

export type DeskResult = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
};

const deps = () => ({ db: getDb() });

async function run(
  name: string,
  fn: () => Promise<unknown>,
  after?: () => void,
): Promise<DeskResult> {
  try {
    await fn();
    after?.();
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
    logger.error(`desk.${name}_failed`, { error: errorMessage(error) });
    return { ok: false, message: "Não foi possível concluir agora." };
  }
}

/** Assumir da fila geral (ATD-FR-003). */
export async function claimLeadAction(input: unknown) {
  return run("claim", async () =>
    claimLead(deps(), await currentSession(), input),
  );
}

/** Mudar a etapa ou marcar Perdido (ATD-FR-004). */
export async function moveDeskLeadAction(input: unknown) {
  return run("move", async () =>
    moveDeskLead(deps(), await currentSession(), input),
  );
}

/** Anotação (ATD-FR-004). */
export async function addDeskNoteAction(input: unknown) {
  return run("note", async () =>
    addDeskNote(deps(), await currentSession(), input),
  );
}

/** Transferir atendimento (ATD-FR-008, admin). */
export async function transferLeadAction(input: unknown) {
  return run("transfer", async () =>
    transferLead(deps(), await currentSession(), input),
  );
}

/** Vendedor responsável pelo anunciante (ATD-FR-008, admin). */
export async function setAccountManagerAction(input: unknown) {
  return run("manager", async () =>
    setAccountManager(deps(), await currentSession(), input),
  );
}

/** Registrar venda: o veículo sai do ar na hora (ATD-FR-006). Valor em reais da tela. */
export async function registerDeskSaleAction(input: {
  leadId: string;
  finalPrice: string;
}) {
  return run(
    "sale",
    async () =>
      registerDeskSale(deps(), await currentSession(), {
        leadId: input.leadId,
        finalPriceCents: reaisToCents(String(input.finalPrice ?? "")),
      }),
    () => {
      updateTag(VEHICLES_TAG);
      updateTag(STORES_TAG);
    },
  );
}

/** Desfazer a venda em até 7 dias (ATD-FR-006). */
export async function undoDeskSaleAction(input: unknown) {
  return run(
    "undo",
    async () => undoDeskSale(deps(), await currentSession(), input),
    () => {
      updateTag(VEHICLES_TAG);
      updateTag(STORES_TAG);
    },
  );
}
