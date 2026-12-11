import { eq } from "drizzle-orm";
import { profiles, settingValues, stores } from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { uuidv7 } from "@/platform/db/uuid";
import type { Role, Session } from "@/platform/http/session";
import { FakeAuthProvider } from "@/platform/supabase/fake-auth-provider";
import { registerStore } from "@/domains/stores/service";

/** Só testes: lojista com loja `registered` e a sessão dele. */
export async function storeOwner(
  db: Db,
  slug: string,
  email: string,
  extra: { referralCode?: string; name?: string } = {},
): Promise<Session & { storeId: string }> {
  const { userId, storeId } = await registerStore(
    { db, auth: new FakeAuthProvider() },
    null,
    {
      storeName: `Loja ${slug}`,
      city: "Aracaju",
      state: "SE",
      whatsapp: "79999990000",
      slug,
      name: extra.name ?? "Dono",
      email,
      phone: `7998${Math.floor(1000000 + Math.random() * 8999999)}`,
      password: "senha-forte-1",
      terms: true,
      kind: "cnpj",
      taxId: "11.222.333/0001-81",
      ...(extra.referralCode ? { referralCode: extra.referralCode } : {}),
    },
    { ipHash: crypto.randomUUID() },
  );
  // Como as lojas de antes da 023: sem documento até o teste informar um.
  await db
    .update(stores)
    .set({ taxId: null, taxIdType: null })
    .where(eq(stores.id, storeId));
  return {
    userId,
    roles: ["store_owner"],
    activeRole: "store_owner",
    storeId,
    mustChangePassword: false,
  };
}

/** Só testes: alguém com um papel da equipe ou da loja. */
export async function personWith(
  db: Db,
  role: Role,
  storeId: string | null = null,
): Promise<Session> {
  const id = uuidv7();
  await db.insert(profiles).values({
    id,
    email: `${id}@x.com`,
    name: `Pessoa ${role}`,
    roles: [role],
    storeId,
  });
  return {
    userId: id,
    roles: [role],
    activeRole: role,
    storeId,
    mustChangePassword: false,
  };
}

export const PIX = {
  type: "email",
  key: "pix@cajugo.com",
  beneficiary: "CajuGo Tecnologia",
  city: "Aracaju",
} as const;

/** Só testes: chave Pix configurada nas regras. */
export async function configurePix(db: Db, at = new Date("2001-01-01")) {
  await db
    .insert(settingValues)
    .values({ key: "pix", value: PIX, validFrom: at });
}

export async function storeRow(db: Db, storeId: string) {
  const [s] = await db.select().from(stores).where(eq(stores.id, storeId));
  return s;
}

/** Só testes: loja ativa com dia de cobrança e próximo vencimento (spec 011). */
export async function payingStore(
  db: Db,
  slug: string,
  input: {
    billingDay: number;
    nextDueAt: Date;
    status?: "active" | "past_due" | "suspended";
    pastDueSince?: Date;
  },
) {
  const owner = await storeOwner(db, slug, `${slug}@x.com`);
  await db
    .update(stores)
    .set({
      status: input.status ?? "active",
      // Contrato aceito e loja aprovada (025): a loja que paga está no ar.
      contractAcceptedAt: new Date("2026-01-01T12:00:00Z"),
      approvedAt: new Date("2026-01-01T12:00:00Z"),
      billingDay: input.billingDay,
      nextDueAt: input.nextDueAt,
      pastDueSince: input.pastDueSince ?? null,
      activatedAt: new Date("2026-01-01"),
    })
    .where(eq(stores.id, owner.storeId));
  return owner;
}

/** Só testes: CPF válido e diferente a cada chamada (o CPF é único por loja, 023). */
export function randomCpf(): string {
  const base = String(Math.floor(100000000 + Math.random() * 899999999));
  const dv = (d: string, from: number) => {
    const r =
      [...d].reduce((acc, c, i) => acc + Number(c) * (from - i), 0) % 11;
    return r < 2 ? "0" : String(11 - r);
  };
  const first = base + dv(base, 10);
  return first + dv(first, 11);
}
