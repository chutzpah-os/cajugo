import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { personWith, storeOwner } from "@/domains/billing/testing/fixtures";
import { car, liveStore } from "@/domains/showcase/testing/fixtures";
import { searchShowcase } from "@/domains/showcase/service";
import { parseFilters } from "@/domains/showcase/filters";
import { activityLog, leads, stores, vehicles } from "@/platform/db/schema";
import { addDeskNote } from "@/domains/desk/service";
import { FakeCloudinary } from "@/platform/cloudinary/fake-cloudinary";
import { createTestDb } from "@/platform/db/testing/test-db";
import {
  acceptContract,
  approvalQueue,
  approveStore,
  approveVehicles,
  contractStatus,
  rejectStore,
  listingAlerts,
  saleProgress,
  rejectVehicle,
  setForecast,
  vehicleForecast,
} from "./service";

const NOW = new Date("2026-12-04T12:00:00Z");
const DAY = 86_400_000;

describe("anúncio com exclusividade (025)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const deps = () => ({
    db: t.db,
    now: () => NOW,
    cloudinary: new FakeCloudinary(),
  });

  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  const storeRow = async (id: string) =>
    (await t.db.select().from(stores).where(eq(stores.id, id)))[0];

  it("[EXC-FR-001] [EXC-FR-002] [EXC-SEC-001] sem mensalidade, aceitar o contrato guarda versão, data e conta e deixa a loja em análise", async () => {
    const a = await storeOwner(t.db, "loja-a", "a@x.com");

    await expect(
      acceptContract(deps(), a, { accept: false }),
    ).rejects.toMatchObject({ status: 422 });
    await acceptContract(deps(), a, { accept: true });

    const s = await storeRow(a.storeId!);
    expect(s).toMatchObject({
      status: "payment_review",
      contractVersion: "2026-12-04",
      contractAcceptedAt: NOW,
      contractAcceptedBy: a.userId,
    });
    expect(await contractStatus(deps(), a)).toMatchObject({
      accepted: true,
      approved: false,
      membershipRequired: false,
    });
    const log = await t.db.select().from(activityLog);
    expect(log.map((l) => l.action)).toContain("store.contract_accepted");
  });

  it("[EXC-FR-003] quem já anunciava, sem contrato, não aparece até aceitar; aceitar não tira a loja do ar", async () => {
    // Arrange: loja no ar de antes da 025, sem contrato aceito.
    const a = await liveStore(t.db, "loja-a");
    await car(t.db, a.storeId);
    await t.db
      .update(stores)
      .set({ contractAcceptedAt: null })
      .where(eq(stores.id, a.storeId));
    const owner = await personWith(t.db, "store_owner", a.storeId);
    const onShowcase = async () =>
      (
        await searchShowcase(t.db, {
          scope: "showcase",
          filters: parseFilters({}),
        })
      ).items.length;
    expect((await contractStatus(deps(), owner)).accepted).toBe(false);
    expect(await onShowcase()).toBe(0);

    // Act
    await acceptContract(deps(), owner, { accept: true });

    // Assert
    expect((await contractStatus(deps(), owner)).accepted).toBe(true);
    expect((await storeRow(a.storeId)).status).toBe("active");
    expect(await onShowcase()).toBe(1);
  });

  it("[EXC-FR-012] o admin aprova a loja (entra no ar) ou recusa com motivo; sem contrato, 409", async () => {
    const admin = await personWith(t.db, "admin");
    const a = await storeOwner(t.db, "loja-a", "a@x.com");
    const b = await storeOwner(t.db, "loja-b", "b@x.com");

    await expect(
      approveStore(deps(), admin, { storeId: a.storeId }),
    ).rejects.toMatchObject({ status: 409 });
    await acceptContract(deps(), a, { accept: true });
    await acceptContract(deps(), b, { accept: true });
    expect(
      (await approvalQueue(deps(), admin)).stores.map((x) => x.storeId).sort(),
    ).toEqual([a.storeId, b.storeId].sort());

    await approveStore(deps(), admin, { storeId: a.storeId });
    await rejectStore(deps(), admin, {
      id: b.storeId,
      reason: "Documento ilegível",
    });

    expect(await storeRow(a.storeId!)).toMatchObject({
      status: "active",
      approvedAt: NOW,
    });
    expect(await storeRow(b.storeId!)).toMatchObject({
      rejectedReason: "Documento ilegível",
      contractAcceptedAt: null,
    });
    expect((await approvalQueue(deps(), admin)).stores).toEqual([]);
  });

  it("[EXC-FR-013] [EXC-FR-015] [EXC-SEC-002] veículo publicado só entra na vitrine depois de aprovado; aprova em lote", async () => {
    const admin = await personWith(t.db, "admin");
    const a = await liveStore(t.db, "loja-a");
    const [v1, v2, v3] = await Promise.all(
      [1, 2, 3].map(() => car(t.db, a.storeId, { approvedAt: null })),
    );
    const onShowcase = async () =>
      (
        await searchShowcase(t.db, {
          scope: "showcase",
          filters: parseFilters({}),
        })
      ).items.map((i) => i.vehicleId);
    expect(await onShowcase()).toEqual([]);

    const r = await approveVehicles(deps(), admin, {
      vehicleIds: [v1.id, v2.id],
    });

    expect(r.approved).toBe(2);
    expect((await onShowcase()).sort()).toEqual([v1.id, v2.id].sort());
    const [row] = await t.db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, v1.id));
    expect(row.exclusiveUntil).toEqual(new Date(NOW.getTime() + 30 * DAY));
    // A previsão começa no fim da exclusividade; a meta de 15 dias é só texto.
    expect(row.saleForecastAt).toEqual(new Date(NOW.getTime() + 30 * DAY));
    expect(
      (await approvalQueue(deps(), admin)).vehicles.map((v) => v.vehicleId),
    ).toEqual([v3.id]);
  });

  it("[EXC-FR-013] recusar devolve a rascunho com o motivo; o vendedor interno só aprova a própria carteira", async () => {
    const admin = await personWith(t.db, "admin");
    const vera = await personWith(t.db, "sales");
    const mine = await liveStore(t.db, "loja-a", {
      accountManagerId: vera.userId,
    });
    const other = await liveStore(t.db, "loja-b");
    const vMine = await car(t.db, mine.storeId, { approvedAt: null });
    const vOther = await car(t.db, other.storeId, { approvedAt: null });

    expect(
      (await approvalQueue(deps(), vera)).vehicles.map((v) => v.vehicleId),
    ).toEqual([vMine.id]);
    expect(
      (
        await approveVehicles(deps(), vera, {
          vehicleIds: [vMine.id, vOther.id],
        })
      ).approved,
    ).toBe(1);
    await rejectVehicle(deps(), admin, {
      id: vOther.id,
      reason: "Fotos de outro carro",
    });

    const [rejected] = await t.db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, vOther.id));
    expect(rejected).toMatchObject({
      status: "draft",
      rejectedReason: "Fotos de outro carro",
    });
    // Loja fora da carteira (PFA-FR-003: o vendedor aprova só as dele).
    await expect(
      approveStore(deps(), vera, { storeId: other.storeId }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("[EXC-FR-010] a previsão de venda muda com o motivo; de outra carteira, 404", async () => {
    const vera = await personWith(t.db, "sales");
    const davi = await personWith(t.db, "sales");
    const a = await liveStore(t.db, "loja-a", {
      accountManagerId: vera.userId,
    });
    const v = await car(t.db, a.storeId);
    const date = new Date("2027-01-15T12:00:00Z");

    await setForecast(deps(), vera, {
      vehicleId: v.id,
      forecastAt: date.toISOString(),
      reason: "Preço acima da média",
    });

    const [row] = await t.db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, v.id));
    expect(row.saleForecastAt).toEqual(date);
    await expect(
      setForecast(deps(), davi, {
        vehicleId: v.id,
        forecastAt: date.toISOString(),
        reason: "Outro",
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("[EXC-FR-011] [EXC-FR-017] avisos da equipe: sem previsão, previsão vencida e exclusividade vencendo; só da carteira", async () => {
    const vera = await personWith(t.db, "sales");
    const a = await liveStore(t.db, "loja-a", {
      accountManagerId: vera.userId,
    });
    const other = await liveStore(t.db, "loja-b");
    const none = await car(t.db, a.storeId);
    const late = await car(t.db, a.storeId, {
      saleForecastAt: new Date(NOW.getTime() - DAY),
      exclusiveUntil: new Date(NOW.getTime() + 20 * DAY),
    });
    const ending = await car(t.db, a.storeId, {
      saleForecastAt: new Date(NOW.getTime() + DAY),
      exclusiveUntil: new Date(NOW.getTime() + 3 * DAY),
    });
    await car(t.db, other.storeId);

    const alerts = await listingAlerts(deps(), vera);

    expect(alerts.map((x) => [x.vehicleId, x.kind]).sort()).toEqual(
      [
        [none.id, "no_forecast"],
        [late.id, "forecast_overdue"],
        [ending.id, "exclusive_ending"],
      ].sort(),
    );
    await setForecast(deps(), vera, {
      vehicleId: none.id,
      forecastAt: new Date(NOW.getTime() + 10 * DAY).toISOString(),
      reason: "Avaliado",
    });
    const f = await vehicleForecast(t.db, none.id);
    expect(f.history.map((h) => h.reason)).toEqual(["Avaliado"]);
  });

  it("[EXC-FR-008] [EXC-FR-009] [EXC-SEC-003] [EXC-SEC-004] o anunciante vê a previsão, os interessados numerados e só as atualizações para ele (como escritas; a anotação é interna por padrão), sem dados do interessado", async () => {
    const vera = await personWith(t.db, "sales");
    const a = await liveStore(t.db, "loja-a", {
      accountManagerId: vera.userId,
    });
    const b = await liveStore(t.db, "loja-b");
    const v = await car(t.db, a.storeId, {
      saleForecastAt: new Date(NOW.getTime() + 15 * DAY),
      exclusiveUntil: new Date(NOW.getTime() + 30 * DAY),
    });
    const [lead] = await t.db
      .insert(leads)
      .values({
        storeId: a.storeId,
        vehicleId: v.id,
        channel: "form",
        origin: "cajugo",
        status: "negotiating",
        name: "Carla Souza",
        phone: "5579998765432",
        assignedTo: vera.userId,
      })
      .returning();
    await addDeskNote(deps(), vera, {
      leadId: lead.id,
      body: "Visita marcada sábado às 10h",
      forAdvertiser: true,
    });
    await addDeskNote(deps(), vera, {
      leadId: lead.id,
      body: "Carla quer financiar",
    });

    const p = await saleProgress(deps(), a, v.id);

    expect(p.interested).toEqual([
      expect.objectContaining({
        number: 1,
        stageLabel: "Visita ou proposta",
        updates: [
          expect.objectContaining({ body: "Visita marcada sábado às 10h" }),
        ],
      }),
    ]);
    expect(JSON.stringify(p)).not.toMatch(/Carla|5579998765432|financiar/);
    await expect(saleProgress(deps(), b, v.id)).rejects.toMatchObject({
      status: 404,
    });
  });
});
