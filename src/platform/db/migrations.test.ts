import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, describe, expect, it } from "vitest";
import cities from "../geo/cities.json";
import { slugify } from "../br/slug";
import * as schema from "./schema";

/** Copia `drizzle/` mantendo só as primeiras `count` migrations no journal. */
function migrationsUpTo(count: number) {
  const dir = mkdtempSync(join(tmpdir(), "cajugo-migrations-"));
  cpSync("drizzle", dir, { recursive: true });
  const journalPath = join(dir, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));
  journal.entries = journal.entries.slice(0, count);
  writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}

describe("migrations", () => {
  const cleanup: Array<() => unknown> = [];
  afterEach(async () => {
    for (const fn of cleanup.splice(0)) await fn();
  });

  it("[AUT-SEC-002] 0002 copia o papel antigo para a lista de papéis, sem dar papéis novos", async () => {
    // Arrange: banco no estado anterior à 0002, com um lojista e um admin no formato antigo
    const client = new PGlite();
    const db = drizzle(client, { schema });
    const before = migrationsUpTo(2);
    cleanup.push(
      () => client.close(),
      () => rmSync(before, { recursive: true }),
    );
    await migrate(db, { migrationsFolder: before });
    await client.query(
      `insert into profiles (id, name, email, role) values
        ('0192f1e0-0000-7000-8000-000000000001', 'Lojista', 'l@example.com', 'store_owner'),
        ('0192f1e0-0000-7000-8000-000000000002', 'Admin', 'a@example.com', 'admin')`,
    );

    // Act
    await migrate(db, { migrationsFolder: "drizzle" });

    // Assert
    const { rows } = await client.query<{ email: string; roles: string }>(
      "select email, roles::text as roles from profiles order by email",
    );
    expect(rows).toEqual([
      { email: "a@example.com", roles: "{admin}" },
      { email: "l@example.com", roles: "{store_owner}" },
    ]);
  });

  it("loja nova nasce com status 'registered'", async () => {
    const client = new PGlite();
    const db = drizzle(client, { schema });
    cleanup.push(() => client.close());
    await migrate(db, { migrationsFolder: "drizzle" });
    const { rows } = await client.query<{ column_default: string }>(
      "select column_default from information_schema.columns where table_name = 'stores' and column_name = 'status'",
    );
    expect(rows[0].column_default).toContain("registered");
  });

  it("0003 remove a coluna antiga profiles.role, mantendo os papéis já copiados", async () => {
    const client = new PGlite();
    const db = drizzle(client, { schema });
    cleanup.push(() => client.close());
    await migrate(db, { migrationsFolder: "drizzle" });
    const { rows } = await client.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'profiles' and column_name in ('role', 'roles')",
    );
    expect(rows.map((r) => r.column_name)).toEqual(["roles"]);
  });

  it("[AUT-SEC-009] o banco recusa conta que mistura papel de equipe com papel de cliente", async () => {
    // Arrange
    const client = new PGlite();
    const db = drizzle(client, { schema });
    cleanup.push(() => client.close());
    await migrate(db, { migrationsFolder: "drizzle" });
    const insert = (id: string, roles: string) =>
      client.query(
        `insert into profiles (id, name, email, roles) values ($1, 'X', $2, $3::user_role[])`,
        [id, `${id}@x.com`, roles],
      );

    // Act / Assert
    await expect(
      insert("0192f1e0-0000-7000-8000-000000000011", "{admin,seller}"),
    ).rejects.toThrow(/profiles_team_roles_separate/);
    await insert("0192f1e0-0000-7000-8000-000000000012", "{admin,support}");
    await insert("0192f1e0-0000-7000-8000-000000000013", "{seller,referrer}");
  });

  describe("0005 e 0008 regras configuráveis", () => {
    async function migrated() {
      const client = new PGlite();
      const db = drizzle(client, { schema });
      cleanup.push(() => client.close());
      await migrate(db, { migrationsFolder: "drizzle" });
      return client;
    }

    it("[CFG-FR-003] já vem com o valor provisório de cada regra (chave Pix vazia)", async () => {
      // Arrange
      const client = await migrated();

      // Act
      const { rows } = await client.query<{ key: string; value: unknown }>(
        "select key, value from setting_values order by key",
      );

      // Assert
      expect(Object.fromEntries(rows.map((r) => [r.key, r.value]))).toEqual({
        cajugo_fee_bps: 100,
        // Regras da parcela estimada (fora de uso desde a 015): o histórico é só de inclusão.
        installment_down_bps: 2000,
        installment_months: 48,
        installment_rate_bps: 179,
        laudo_price_cents: 7000,
        min_photos: 6,
        membership_cents: 10000,
        // 0032 (025, 026): sem mensalidade e prêmio fixo do Caju Indica.
        membership_required: false,
        past_due_tolerance_days: 5,
        payout_min_cents: 5000,
        pix: null,
        referral_enabled: true,
        referral_flat_cents: 5000,
        referral_months: 3,
        referral_pct_bps: 3000,
        referral_who: { store_owner: true, seller: true, referrer: true },
        require_approval: false,
        retention_days: 90,
        search_alert_validity_days: 90,
        review_business_days: 1,
        support_whatsapp: "557981360206",
      });
    });

    it("[CFG-SEC-003] o histórico não pode ser editado nem apagado", async () => {
      const client = await migrated();

      await expect(
        client.query(
          "update setting_values set value = '2' where key = 'min_photos'",
        ),
      ).rejects.toThrow(/só de inserção/);
      await expect(
        client.query("delete from setting_values where key = 'min_photos'"),
      ).rejects.toThrow(/só de inserção/);
      await client.query(
        "insert into setting_values (id, key, value) values (gen_random_uuid(), 'min_photos', '8')",
      );
    });
  });

  describe("0006 cadastro do lojista", () => {
    async function migrated() {
      const client = new PGlite();
      const db = drizzle(client, { schema });
      cleanup.push(() => client.close());
      await migrate(db, { migrationsFolder: "drizzle" });
      return client;
    }
    const columns = async (client: PGlite, table: string) =>
      (
        await client.query<{ column_name: string }>(
          "select column_name from information_schema.columns where table_name = $1",
          [table],
        )
      ).rows.map((r) => r.column_name);

    it("[STO-FR-008] [STO-FR-013] loja com endereço em campos, sem a coluna antiga, e redirecionamentos", async () => {
      // Arrange / Act
      const client = await migrated();

      // Assert
      const store = await columns(client, "stores");
      expect(store).toEqual(
        expect.arrayContaining([
          "address_street",
          "address_number",
          "address_complement",
          "address_district",
          "address_zip",
          "slug_changed_at",
          "slug_reserved_until",
        ]),
      );
      expect(store).not.toContain("address");
      expect(await columns(client, "store_slug_redirects")).toEqual(
        expect.arrayContaining(["old_slug", "store_id", "expires_at"]),
      );
    });

    it("[DSC-FR-012] [DSC-FR-003] cidade no endereço é igual ao slugify da aplicação, em todas as cidades do IBGE", async () => {
      // Arrange
      const client = await migrated();
      const [{ generation_expression: expr }] = (
        await client.query<{ generation_expression: string }>(
          "select generation_expression from information_schema.columns where table_name = 'stores' and column_name = 'city_slug'",
        )
      ).rows;
      const all = (cities as string[]).map((e) => e.split("|"));

      // Act: a expressão do banco aplicada à lista inteira, numa consulta só
      const { rows } = await client.query<{ slug: string }>(
        `select ${expr} as slug from jsonb_to_recordset($1::jsonb) as t(i int, city text, state text) order by i`,
        [JSON.stringify(all.map(([city, state], i) => ({ i, city, state })))],
      );

      // Assert
      const wrong = rows
        .map((r, i) => [
          r.slug,
          `${slugify(all[i][0])}-${all[i][1].toLowerCase()}`,
        ])
        .filter(([db, app]) => db !== app);
      expect(rows).toHaveLength(all.length);
      expect(wrong).toEqual([]);
    });

    it("[DSC-FR-003] índices de descoberta por cidade e por marca e modelo", async () => {
      // Arrange / Act
      const client = await migrated();

      // Assert
      const { rows } = await client.query<{ indexname: string }>(
        "select indexname from pg_indexes where tablename in ('stores', 'vehicles')",
      );
      expect(rows.map((r) => r.indexname)).toEqual(
        expect.arrayContaining([
          "stores_city_slug_status",
          "vehicles_make_model_slug",
        ]),
      );
    });

    it("[STO-FR-007] [STO-FR-014] códigos de indicação e uma indicação por loja", async () => {
      // Arrange
      const client = await migrated();
      const owner = "0192f1e0-0000-7000-8000-000000000031";
      const store = "0192f1e0-0000-7000-8000-000000000032";
      await client.query(
        "insert into profiles (id, name, email, roles) values ($1, 'Ricardo', 'r@x.com', '{referrer}')",
        [owner],
      );
      await client.query(
        "insert into stores (id, name, slug, city, state, whatsapp, owner_id) values ($1, 'Loja', 'loja', 'Aracaju', 'SE', '5579999999999', $2)",
        [store, owner],
      );
      await client.query(
        "insert into referral_codes (code, profile_id) values ('RICARDO10', $1)",
        [owner],
      );
      const refer = () =>
        client.query(
          "insert into referrals (id, code, referrer_id, referred_store_id) values (gen_random_uuid(), 'RICARDO10', $1, $2)",
          [owner, store],
        );

      // Act
      await refer();

      // Assert: status inicial "registered" e a mesma loja não é indicada duas vezes
      const { rows } = await client.query<{ status: string }>(
        "select status from referrals",
      );
      expect(rows).toEqual([{ status: "registered" }]);
      await expect(refer()).rejects.toThrow();
      await expect(
        client.query(
          "insert into referral_codes (code, profile_id) values ('OUTRO10', $1)",
          [owner],
        ),
      ).rejects.toThrow();
    });
  });

  describe("0016 leads", () => {
    it("[LED-FR-005] [LED-FR-015] leads com status e origem, e visualizações por veículo e dia", async () => {
      // Arrange / Act
      const client = new PGlite();
      cleanup.push(() => client.close());
      await migrate(drizzle(client, { schema }), {
        migrationsFolder: "drizzle",
      });

      // Assert
      const cols = async (table: string) =>
        (
          await client.query<{ column_name: string }>(
            "select column_name from information_schema.columns where table_name = $1",
            [table],
          )
        ).rows.map((r) => r.column_name);
      expect(await cols("leads")).toEqual(
        expect.arrayContaining([
          "store_id",
          "vehicle_id",
          "channel",
          "origin",
          "status",
          "name",
          "email",
          "phone",
          "message",
          "purged_at",
        ]),
      );
      expect(await cols("vehicle_daily_stats")).toEqual(
        expect.arrayContaining(["vehicle_id", "day", "views"]),
      );
      const { rows } = await client.query<{ e: string }>(
        "select unnest(enum_range(null::lead_status))::text as e",
      );
      expect(rows.map((r) => r.e)).toEqual([
        "new",
        "contacting",
        "negotiating",
        "sold",
        "lost",
        // 0030 (021): etapa da equipe CajuGo.
        "qualified",
      ]);
    });
  });
  it("[END-FR-005] 0029 desliga 'Aceitar vendedores' de todas as lojas", async () => {
    // Arrange: banco antes da 0029, com uma loja que aceitava vendedores
    const client = new PGlite();
    const db = drizzle(client, { schema });
    const before = migrationsUpTo(29);
    cleanup.push(
      () => client.close(),
      () => rmSync(before, { recursive: true }),
    );
    await migrate(db, { migrationsFolder: before });
    const owner = "0192f1e0-0000-7000-8000-0000000000a1";
    await client.query(
      "insert into profiles (id, name, email, roles) values ($1, 'Lojista', 'l@example.com', '{store_owner}')",
      [owner],
    );
    await client.query(
      "insert into stores (id, name, slug, city, state, whatsapp, owner_id, accepts_sellers) values ('0192f1e0-0000-7000-8000-0000000000b1', 'Loja', 'loja', 'Aracaju', 'SE', '5579999999999', $1, true)",
      [owner],
    );

    // Act
    await migrate(db, { migrationsFolder: "drizzle" });

    // Assert
    const { rows } = await client.query<{ accepts_sellers: boolean }>(
      "select accepts_sellers from stores",
    );
    expect(rows).toEqual([{ accepts_sellers: false }]);
  });
  it("[ATD-FR-002] 0030: vendedor interno é equipe e não se mistura com papel de cliente", async () => {
    const client = new PGlite();
    const db = drizzle(client, { schema });
    cleanup.push(() => client.close());
    await migrate(db, { migrationsFolder: "drizzle" });

    await client.query(
      "insert into profiles (id, name, email, roles) values ('0192f1e0-0000-7000-8000-0000000000c1', 'Vendedora', 'v@example.com', '{sales}')",
    );
    const mixed = client.query(
      "insert into profiles (id, name, email, roles) values ('0192f1e0-0000-7000-8000-0000000000c2', 'Mista', 'm@example.com', '{sales,store_owner}')",
    );

    await expect(mixed).rejects.toThrow(/profiles_team_roles_separate/);
  });
});
