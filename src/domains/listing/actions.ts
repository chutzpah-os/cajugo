"use server";

import { updateTag } from "next/cache";
import { currentSession } from "@/domains/auth/service";
import { STORES_TAG } from "@/domains/stores/tags";
import { VEHICLES_TAG } from "@/domains/vehicles/tags";
import { getCloudinary } from "@/platform/cloudinary/cloudinary";
import { getDb } from "@/platform/db/client";
import { AppError } from "@/platform/http/errors";
import { errorMessage, logger } from "@/platform/http/logger";
import {
  acceptContract,
  approveStore,
  approveVehicles,
  rejectStore,
  rejectVehicle,
  setForecast,
} from "./service";

export type ListingResult = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  approved?: number;
};

async function run(
  name: string,
  fn: () => Promise<{ approved: number } | void>,
): Promise<ListingResult> {
  try {
    const r = await fn();
    updateTag(VEHICLES_TAG);
    updateTag(STORES_TAG);
    return { ok: true, ...(r ?? {}) };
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
    logger.error(`listing.${name}_failed`, { error: errorMessage(error) });
    return { ok: false, message: "Não foi possível concluir agora." };
  }
}

const deps = () => ({ db: getDb() });

/** Aceitar o contrato de exclusividade (025, EXC-FR-001). */
export async function acceptContractAction(input: { accept: boolean }) {
  return run("contract", async () =>
    acceptContract(deps(), await currentSession(), input),
  );
}

export async function approveStoreAction(input: { storeId: string }) {
  return run("approve_store", async () =>
    approveStore(deps(), await currentSession(), input),
  );
}

export async function rejectStoreAction(input: { id: string; reason: string }) {
  return run("reject_store", async () =>
    rejectStore(
      { ...deps(), cloudinary: getCloudinary() },
      await currentSession(),
      input,
    ),
  );
}

export async function approveVehiclesAction(input: { vehicleIds: string[] }) {
  return run("approve_vehicles", async () =>
    approveVehicles(deps(), await currentSession(), input),
  );
}

export async function rejectVehicleAction(input: {
  id: string;
  reason: string;
}) {
  return run("reject_vehicle", async () =>
    rejectVehicle(deps(), await currentSession(), input),
  );
}

export async function setForecastAction(input: {
  vehicleId: string;
  forecastAt: string;
  reason: string;
}) {
  return run("forecast", async () =>
    setForecast(deps(), await currentSession(), input),
  );
}
