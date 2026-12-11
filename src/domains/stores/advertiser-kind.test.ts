import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { profiles, stores } from "@/platform/db/schema";
import { createTestDb } from "@/platform/db/testing/test-db";
import { FakeAuthProvider } from "@/platform/supabase/fake-auth-provider";
import { registerStore } from "./service";

const CPF = "529.982.247-25";
const CNPJ = "11.222.333/0001-81";

const input = (n: number, extra: Record<string, unknown>) => ({
  storeName: `Anunciante ${n}`,
  city: "aracaju",
  state: "se",
  whatsapp: "(79) 3211-1234",
  slug: `anunciante-${n}`,
  name: "João Silva",
  email: `joao${n}@silva.com`,
  phone: "(79) 98888-7777",
  password: "senha-forte-1",
  terms: true,
  ...extra,
});

describe("cadastro de pessoa física ou lojista (023)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let auth: FakeAuthProvider;
  const deps = () => ({ db: t.db, auth });
  const ctx = { ipHash: "rede-a" };

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
    auth = new FakeAuthProvider();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  const storeOf = async (id: string) =>
    (await t.db.select().from(stores).where(eq(stores.id, id)))[0];

  it("[PFA-FR-001] pessoa física com CPF válido: o documento fica na conta desde o cadastro", async () => {
    // Act
    const { storeId } = await registerStore(
      deps(),
      null,
      input(1, { kind: "cpf", taxId: CPF }),
      ctx,
    );

    // Assert
    const store = await storeOf(storeId);
    expect(store.taxIdType).toBe("cpf");
    expect(store.taxId).toBe("52998224725");
  });

  it("[PFA-FR-001] [PFA-FR-004] lojista com CNPJ válido segue sem pagamento e com o CNPJ guardado", async () => {
    const { storeId } = await registerStore(
      deps(),
      null,
      input(1, { kind: "cnpj", taxId: CNPJ }),
      ctx,
    );

    const store = await storeOf(storeId);
    expect(store.taxIdType).toBe("cnpj");
    expect(store.taxId).toBe("11222333000181");
    expect(store.status).toBe("registered");
  });

  it("[PFA-FR-001] sem escolha, documento inválido ou do tipo trocado: erro no campo e nada é criado", async () => {
    for (const [extra, field] of [
      [{ taxId: CPF }, "kind"],
      [{ kind: "cpf", taxId: "529.982.247-24" }, "taxId"],
      [{ kind: "cpf", taxId: CNPJ }, "taxId"],
      [{ kind: "cnpj", taxId: CPF }, "taxId"],
    ] as const) {
      await expect(
        registerStore(deps(), null, input(1, extra), ctx),
      ).rejects.toMatchObject({
        errors: expect.arrayContaining([expect.objectContaining({ field })]),
      });
    }
    expect(await t.db.select().from(stores)).toHaveLength(0);
    expect((await t.db.select().from(profiles)).length).toBe(0);
  });

  it("[PFA-SEC-002] o mesmo CPF não abre duas contas de anunciante; CNPJ repetido não é barrado aqui", async () => {
    // Arrange
    await registerStore(
      deps(),
      null,
      input(1, { kind: "cpf", taxId: CPF }),
      ctx,
    );

    // Act + Assert
    await expect(
      registerStore(
        deps(),
        null,
        input(2, { kind: "cpf", taxId: "52998224725" }),
        { ipHash: "rede-b" },
      ),
    ).rejects.toMatchObject({
      errors: [expect.objectContaining({ field: "taxId", code: "taken" })],
    });
    expect((await t.db.select().from(profiles)).length).toBe(1);
    await registerStore(deps(), null, input(3, { kind: "cnpj", taxId: CNPJ }), {
      ipHash: "rede-c",
    });
    await registerStore(deps(), null, input(4, { kind: "cnpj", taxId: CNPJ }), {
      ipHash: "rede-d",
    });
  });

  it("[PFA-SEC-002] o índice do banco segura o CPF repetido mesmo fora do serviço", async () => {
    const { storeId } = await registerStore(
      deps(),
      null,
      input(1, { kind: "cnpj", taxId: CNPJ }),
      ctx,
    );
    const other = await registerStore(
      deps(),
      null,
      input(2, { kind: "cnpj", taxId: CNPJ }),
      { ipHash: "rede-b" },
    );
    await t.db
      .update(stores)
      .set({ taxId: "52998224725", taxIdType: "cpf" })
      .where(eq(stores.id, storeId));

    await expect(
      t.db
        .update(stores)
        .set({ taxId: "52998224725", taxIdType: "cpf" })
        .where(eq(stores.id, other.storeId)),
    ).rejects.toThrow();
  });
});
