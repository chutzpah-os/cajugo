import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  invoices,
  leads,
  profiles,
  settingValues,
  stores,
  vehiclePhotos,
  partnerships,
  referralRewards,
  sales,
  sellers,
  vehicleReports,
  vehicles,
} from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { FakeAuthProvider } from "@/platform/supabase/fake-auth-provider";
import { E2E_ACCOUNTS, E2E_PIX, seedE2E } from "./e2e-seed";
import { E2E_SHOWCASE } from "@/domains/showcase/testing/e2e-seed";
import { E2E_BILLING } from "@/domains/billing/testing/e2e-seed";
import { E2E_CANCEL } from "@/domains/billing/testing/cancel-seed";
import { getSettings } from "@/domains/settings/service";
import { registerStore } from "@/domains/stores/service";
import { signIn } from "./service";

const NOW = new Date("2026-10-23T12:00:00Z");

describe("seedE2E", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let auth: FakeAuthProvider;
  const deps = () => ({ db: t.db, auth, now: () => NOW });

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
    auth = new FakeAuthProvider();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("cria as contas com os papéis e a loja ativa, fora da vitrine", async () => {
    const { ids, storeId } = await seedE2E(deps(), "senha-e2e-1");

    const rows = await t.db.select().from(profiles);
    expect(rows).toHaveLength(Object.keys(E2E_ACCOUNTS).length);
    const owner = rows.find((r) => r.id === ids.owner)!;
    const staff = rows.find((r) => r.id === ids.staff)!;
    expect(owner).toMatchObject({ roles: ["store_owner"], storeId });
    expect(staff).toMatchObject({ roles: ["store_staff"], storeId });
    const [store] = await t.db
      .select()
      .from(stores)
      .where(eq(stores.id, storeId));
    expect(store).toMatchObject({ status: "active", shareByDefault: false });
    const result = await signIn(
      deps(),
      { email: E2E_ACCOUNTS.owner.email, password: "senha-e2e-1" },
      { ipHash: "rede-a" },
    );
    expect(result.redirectTo).toBe("/painel/veiculos");
  });

  it("rodar de novo não duplica e volta tudo ao estado inicial", async () => {
    const first = await seedE2E(deps(), "senha-e2e-1");
    await t.db
      .update(profiles)
      .set({ lastPanel: "referrer", mustChangePassword: false })
      .where(eq(profiles.id, first.ids.sellerReferrer));
    await t.db
      .update(profiles)
      .set({ mustChangePassword: false })
      .where(eq(profiles.id, first.ids.temporary));

    const second = await seedE2E(deps(), "senha-e2e-1");

    expect(second).toEqual(first);
    expect(await t.db.select().from(profiles)).toHaveLength(
      Object.keys(E2E_ACCOUNTS).length,
    );
    const [seller] = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.id, first.ids.sellerReferrer));
    expect(seller.lastPanel).toBeNull();
    const [temp] = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.id, first.ids.temporary));
    expect(temp.mustChangePassword).toBe(true);
  });

  it("zera o bloqueio por e-mail só das contas de teste", async () => {
    // Arrange: lojista de teste bloqueado e uma conta real também
    await seedE2E(deps(), "senha-e2e-1");
    await auth.adminCreateUser("real@x.com", "senha-real-1");
    for (const email of [E2E_ACCOUNTS.owner.email, "real@x.com"])
      for (let i = 0; i < 5; i++)
        await signIn(
          deps(),
          { email, password: "errada-123" },
          { ipHash: `rede-${email}-${i}` },
        ).catch(() => {});

    // Act
    await seedE2E(deps(), "senha-e2e-1");

    // Assert
    const result = await signIn(
      deps(),
      { email: E2E_ACCOUNTS.owner.email, password: "senha-e2e-1" },
      { ipHash: "rede-nova" },
    );
    expect(result.redirectTo).toBe("/painel/veiculos");
    await expect(
      signIn(
        deps(),
        { email: "real@x.com", password: "senha-real-1" },
        { ipHash: "rede-nova-2" },
      ),
    ).rejects.toMatchObject({ type: "too-many-requests" });
  });

  it("volta as regras alteradas aos valores provisórios, sem apagar o histórico", async () => {
    // Arrange: um teste anterior mudou duas regras
    await seedE2E(deps(), "senha-e2e-1");
    await t.db.insert(settingValues).values([
      { key: "min_photos", value: 9 },
      {
        key: "pix",
        value: { type: "email", key: "a@b.com", beneficiary: "CajuGo" },
      },
    ]);
    const rowsBefore = (await t.db.select().from(settingValues)).length;

    // Act
    await seedE2E(deps(), "senha-e2e-1");

    // Assert: valores provisórios de novo, com 2 linhas novas (nada apagado)
    const settings = await getSettings(t.db);
    expect(settings.min_photos).toBe(6);
    expect(settings.pix).toEqual(E2E_PIX);
    expect((await t.db.select().from(settingValues)).length).toBe(
      rowsBefore + 2,
    );
    // Rodar de novo, sem nada alterado, não grava nada.
    await seedE2E(deps(), "senha-e2e-1");
    expect((await t.db.select().from(settingValues)).length).toBe(
      rowsBefore + 2,
    );
  });

  it("apaga as lojas e contas criadas pelos e2e de cadastro, e só elas", async () => {
    // Arrange: um cadastro de teste (indicado pelo lojista de teste) e um cadastro real
    await seedE2E(deps(), "senha-e2e-1");
    const signup = (email: string, slug: string) =>
      registerStore(
        deps(),
        null,
        {
          storeName: "Loja",
          city: "Aracaju",
          state: "SE",
          whatsapp: "79999990000",
          slug,
          name: "Fulano",
          email,
          phone: `7998${Math.floor(1000000 + Math.random() * 8999999)}`,
          password: "senha-boa-123",
          terms: true,
          kind: "cnpj",
          taxId: "11.222.333/0001-81",
        },
        { ipHash: crypto.randomUUID() },
      );
    await signup("e2e-cadastro-1@cajugo.test", "e2e-cadastro-loja");
    const real = await signup("dono@loja.com", "loja-real");

    // Act
    await seedE2E(deps(), "senha-e2e-1");

    // Assert
    const slugs = (await t.db.select({ slug: stores.slug }).from(stores)).map(
      (s) => s.slug,
    );
    expect(slugs).toContain("loja-real");
    expect(slugs).not.toContain("e2e-cadastro-loja");
    expect(
      await auth.verifyPassword("e2e-cadastro-1@cajugo.test", "senha-boa-123"),
    ).toBe(false);
    expect(await auth.verifyPassword("dono@loja.com", "senha-boa-123")).toBe(
      true,
    );
    const [realProfile] = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.id, real.userId));
    expect(realProfile.storeId).toBe(real.storeId);
    expect(await t.db.select().from(settingValues)).toBeTruthy();
  });

  it("apaga veículos, fotos e histórico da loja de teste", async () => {
    // Arrange
    const { storeId } = await seedE2E(deps(), "senha-e2e-1");
    const [v] = await t.db
      .insert(vehicles)
      .values({ storeId })
      .returning({ id: vehicles.id });
    await t.db.insert(vehiclePhotos).values({
      vehicleId: v.id,
      publicId: "staging/vehicles/x/photo-1",
      position: 0,
    });

    // Act
    await seedE2E(deps(), "senha-e2e-1");

    // Assert
    expect(
      await t.db.select().from(vehicles).where(eq(vehicles.storeId, storeId)),
    ).toEqual([]);
    expect(
      await t.db
        .select()
        .from(vehiclePhotos)
        .where(eq(vehiclePhotos.vehicleId, v.id)),
    ).toEqual([]);
  });

  it("[DSG-NFR-004] recria a vitrine sempre igual, com fotos de carro, e nunca apaga essas fotos da Cloudinary", async () => {
    // Arrange
    const destroy = vi.fn();
    const withCloud = () => ({ ...deps(), cloudinary: { destroy } as never });
    await seedE2E(withCloud(), "senha-e2e-1");

    // Act
    await seedE2E(withCloud(), "senha-e2e-1");

    // Assert: 45 no ar, 1 vendido, 1 da loja suspensa, 3 de Recife, o excluído
    // dos leads (007), os 2 da loja da fatura (011) e o vendido do extrato (008b);
    // os 7 leads e a denúncia
    // (007b) são refeitos, não somados
    expect(await t.db.select().from(vehicles)).toHaveLength(
      E2E_SHOWCASE.total + 9,
    );
    expect(await t.db.select().from(leads)).toHaveLength(7);
    expect(await t.db.select().from(vehicleReports)).toEqual([
      expect.objectContaining({
        vehicleId: E2E_SHOWCASE.reportedId,
        status: "open",
      }),
    ]);
    // Vendedor ativo e parceria refeitos, não somados (008).
    expect(
      (await t.db.select().from(sellers)).map((s) => s.code).sort(),
    ).toEqual(["E2ETADEU", "E2EVENDE"]);
    expect(
      (await t.db.select().from(partnerships)).map((p) => p.status).sort(),
    ).toEqual(["active", "pending"]);
    // Duas vendas da vendedora no extrato, refeitas e não somadas (008b).
    expect(
      (await t.db.select().from(sales))
        .filter((x) => x.sellerId)
        .map((x) => x.commissionStatus)
        .sort(),
    ).toEqual(["paid", "to_receive"]);
    // Caju Indica (010): duas recompensas, uma em crédito e uma em saldo, refeitas.
    expect(
      (await t.db.select().from(referralRewards)).map((r) => r.target).sort(),
    ).toEqual(["balance", "credit"]);
    expect(
      destroy.mock.calls.some(([id]) => String(id).includes("/e2e/cars/")),
    ).toBe(false);
  });

  it("[SUB-FR-008] loja da fatura suspensa pelo ciclo real, com R$ 600 em aberto; refeita a cada seed", async () => {
    // Arrange
    await seedE2E(deps(), "senha-e2e-1");

    // Act
    const { ids } = await seedE2E(deps(), "senha-e2e-1");

    // Assert
    const [store] = await t.db
      .select()
      .from(stores)
      .where(eq(stores.ownerId, ids.billingOwner));
    expect(store).toMatchObject({
      slug: E2E_BILLING.slug,
      status: "suspended",
    });
    const rows = await t.db
      .select()
      .from(invoices)
      .where(eq(invoices.storeId, store.id));
    expect(rows.map((r) => [r.kind, r.status, r.totalCents]).sort()).toEqual([
      ["first", "paid", 10_000],
      ["monthly", "open", 60_000],
    ]);
  });

  it("[CAN-FR-005] lojas do cancelamento: uma ativa e uma cancelada pelo ciclo real; refeitas a cada seed", async () => {
    // Arrange
    await seedE2E(deps(), "senha-e2e-1");

    // Act
    const { ids } = await seedE2E(deps(), "senha-e2e-1");

    // Assert
    const of = async (ownerId: string) =>
      (await t.db.select().from(stores).where(eq(stores.ownerId, ownerId)))[0];
    expect(await of(ids.cancelOwner)).toMatchObject({
      slug: E2E_CANCEL.active.slug,
      status: "active",
      cancelRequestedAt: null,
    });
    expect(await of(ids.canceledOwner)).toMatchObject({
      slug: E2E_CANCEL.gone.slug,
      status: "canceled",
    });
  });
});
