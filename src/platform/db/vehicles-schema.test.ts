import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { profiles, stores, vehiclePhotos, vehicles } from "./schema";
import { createTestDb } from "./testing/test-db";
import { uuidv7 } from "./uuid";

describe("veículos no banco", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let storeId: string;

  beforeEach(async () => {
    t = await createTestDb();
    const ownerId = uuidv7();
    await t.db
      .insert(profiles)
      .values({ id: ownerId, email: "d@x.com", name: "Dono" });
    [{ id: storeId }] = await t.db
      .insert(stores)
      .values({
        name: "Loja",
        slug: "loja",
        city: "Aracaju",
        state: "SE",
        whatsapp: "5579999990000",
        ownerId,
      })
      .returning({ id: stores.id });
  });
  afterEach(() => t.close());

  it("[VEH-FR-003] veículo novo nasce rascunho, com condições e itens vazios", async () => {
    const [v] = await t.db.insert(vehicles).values({ storeId }).returning();

    expect(v).toMatchObject({
      status: "draft",
      conditions: {},
      features: [],
      shareOnCajugo: true,
    });
  });

  it("[TIP-FR-001] [TIP-FR-002] veículo sem tipo vira Carro; o tipo aceita só os da lista e a ficha nasce vazia", async () => {
    const [v] = await t.db.insert(vehicles).values({ storeId }).returning();
    const [moto] = await t.db
      .insert(vehicles)
      .values({ storeId, type: "moto", displacementCc: 160 })
      .returning();

    expect(v).toMatchObject({
      type: "carro",
      displacementCc: null,
      hoursUsed: null,
    });
    expect(moto).toMatchObject({ type: "moto", displacementCc: 160 });
    await expect(
      t.db.execute(
        sql`insert into vehicles (store_id, type) values (${storeId}, 'trator')`,
      ),
    ).rejects.toThrow();
  });

  it("[PRO-FR-007] veículo de antes da 019 fica com a procedência não informada (nula)", async () => {
    const [v] = await t.db.insert(vehicles).values({ storeId }).returning();

    expect(v).toMatchObject({
      origin: null,
      damage: null,
      gnv: null,
      lien: null,
      provenanceDeclaredAt: null,
    });
  });

  it("[VEH-FR-004] duas fotos não ocupam a mesma posição no mesmo veículo", async () => {
    const [v] = await t.db
      .insert(vehicles)
      .values({ storeId })
      .returning({ id: vehicles.id });
    const photo = (position: number) =>
      t.db.insert(vehiclePhotos).values({
        vehicleId: v.id,
        publicId: `p-${position}-${uuidv7()}`,
        position,
      });
    await photo(0);
    await photo(1);

    await expect(photo(1)).rejects.toThrow();
  });

  it("[SHW-FR-004] o texto de busca gera a coluna indexável, sem precisar de extensão", async () => {
    await t.db
      .insert(vehicles)
      .values({ storeId, searchText: "citroen c3 tendance" });

    const rows = await t.db.execute<{ n: number }>(
      sql`select count(*)::int n from vehicles where search @@ to_tsquery('simple', 'citro:*')`,
    );

    expect(
      rows.rows?.[0] ?? (rows as unknown as { n: number }[])[0],
    ).toMatchObject({ n: 1 });
  });
});
