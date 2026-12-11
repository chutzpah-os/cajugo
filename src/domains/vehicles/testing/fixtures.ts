import { eq } from "drizzle-orm";
import { stores, vehicles } from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";

export {
  personWith,
  randomCpf,
  storeOwner,
} from "@/domains/billing/testing/fixtures";

/** Só testes: loja no ar (o 1º pagamento é da spec 004). */
export async function goLive(db: Db, storeId: string) {
  await db
    .update(stores)
    // No ar com contrato aceito e aprovada (025).
    .set({
      status: "active",
      contractAcceptedAt: new Date("2026-11-01T12:00:00Z"),
      approvedAt: new Date("2026-11-01T12:00:00Z"),
    })
    .where(eq(stores.id, storeId));
}

export async function vehicleRow(db: Db, vehicleId: string) {
  const [v] = await db
    .select()
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId));
  return v;
}

/** Só testes: procedência limpa e declarada (019), para publicar. */
export const CLEAN_PROVENANCE = {
  origin: "private",
  damage: "none",
  gnv: "none",
  remarked: false,
  lien: false,
  judicialRestriction: false,
  theft: false,
  declared: true,
} as const;
