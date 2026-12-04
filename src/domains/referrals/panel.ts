import { and, desc, eq, sum } from "drizzle-orm";
import { z } from "zod";
import { getSettings } from "@/domains/settings/service";
import {
  profiles,
  referralCodes,
  referralRewards,
  referrals,
  stores,
} from "@/platform/db/schema";
import type { Db } from "@/platform/db/types";
import { authorize, type Session } from "@/platform/http/session";
import { referralUrl } from "@/platform/http/urls";
import { canRefer, getOrCreateCode } from "./service";

/** Quem tem painel do Caju Indica: lojista [8a], vendedor e indicador [9d]. */
const REFERRERS = ["store_owner", "seller", "referrer"] as const;

export type ReferralPanel =
  | { enabled: false }
  | {
      enabled: true;
      code: string;
      url: string;
      pctBps: number;
      months: number;
    };

/**
 * Painel do Caju Indica (IND-FR-001, 002, 015): o código pessoal, criado no 1º
 * acesso (um por pessoa), o link e as regras. Programa desligado ou papel fora de
 * "quem pode indicar" → sem código.
 */
export async function referralPanel(
  db: Db,
  session: Session | null,
): Promise<ReferralPanel> {
  const s = authorize(session, REFERRERS);
  const settings = await getSettings(db);
  if (!canRefer(settings, s.roles)) return { enabled: false };
  const [me] = await db
    .select({ name: profiles.name })
    .from(profiles)
    .where(eq(profiles.id, s.userId));
  const code = await getOrCreateCode(db, s.userId, me?.name ?? "");
  return {
    enabled: true,
    code,
    url: referralUrl(code),
    pctBps: settings.referral_pct_bps,
    months: settings.referral_months,
  };
}

export const REFERRAL_FILTERS = ["todas", "pagas", "aguardando"] as const;

/**
 * Status mostrado com o prêmio fixo (026): **aguardando** a aprovação do 1º veículo,
 * **paga** (o prêmio já entrou no saldo), **encerrada** sem prêmio e **não válida**.
 */
export type ReferralStatus = "waiting" | "paid" | "ended" | "invalid";

const FILTER_STATUS: Record<
  (typeof REFERRAL_FILTERS)[number],
  ReferralStatus | null
> = {
  todas: null,
  pagas: "paid",
  aguardando: "waiting",
};

const filterSchema = z.object({
  filtro: z.enum(REFERRAL_FILTERS).catch("todas").default("todas"),
});

export type ReferralItem = {
  /** Só o nome da loja (IND-SEC-002). */
  store: string;
  status: ReferralStatus;
  earnedCents: number;
};

/** O que já rendeu vale como paga, inclusive a mensalidade de antes da 026 (D3). */
function statusOf(r: {
  status: string;
  storeStatus: string;
  earned: number;
}): ReferralStatus {
  if (r.status === "rejected") return "invalid";
  if (r.earned > 0) return "paid";
  if (
    r.status === "ended" ||
    r.storeStatus === "canceled" ||
    r.storeStatus === "archived"
  )
    return "ended";
  return "waiting";
}

/** Indicações de quem está conectado [8b]/[9d] (IND-FR-005, 008, 017, SEC-001, 002). */
export async function referralsList(
  db: Db,
  session: Session | null,
  raw: unknown,
): Promise<{
  filter: (typeof REFERRAL_FILTERS)[number];
  counts: { all: number; paid: number; waiting: number };
  items: ReferralItem[];
}> {
  const s = authorize(session, REFERRERS);
  const { filtro } = filterSchema.parse(raw ?? {});
  const rows = await db
    .select({
      store: stores.name,
      storeStatus: stores.status,
      status: referrals.status,
      earned: sum(referralRewards.amountCents).mapWith(Number),
      createdAt: referrals.createdAt,
    })
    .from(referrals)
    .innerJoin(stores, eq(stores.id, referrals.referredStoreId))
    .leftJoin(referralRewards, eq(referralRewards.referralId, referrals.id))
    .where(eq(referrals.referrerId, s.userId))
    .groupBy(referrals.id, stores.id)
    .orderBy(referrals.createdAt);
  const all = rows.map((r): ReferralItem => {
    const status = statusOf({ ...r, earned: r.earned ?? 0 });
    return {
      store: r.store,
      status,
      earnedCents: status === "invalid" ? 0 : (r.earned ?? 0),
    };
  });
  const count = (st: ReferralStatus) =>
    all.filter((i) => i.status === st).length;
  const wanted = FILTER_STATUS[filtro];
  return {
    filter: filtro,
    counts: { all: all.length, paid: count("paid"), waiting: count("waiting") },
    items: wanted ? all.filter((i) => i.status === wanted) : all,
  };
}

export type BalanceView = {
  balanceCents: number;
  minCents: number;
  /** De 0 a 1, até o resgate mínimo. */
  progress: number;
  movements: { store: string; amountCents: number; date: Date }[];
};

/**
 * Saldo do vendedor e do indicador [9d] (IND-FR-010, SEC-001): a soma das recompensas
 * em saldo de quem está conectado (os resgates descontam na 010b).
 */
export async function balanceView(
  db: Db,
  session: Session | null,
): Promise<BalanceView> {
  const s = authorize(session, ["seller", "referrer"]);
  const mine = and(
    eq(referralRewards.beneficiaryId, s.userId),
    eq(referralRewards.target, "balance"),
  );
  const [total] = await db
    .select({ cents: sum(referralRewards.amountCents).mapWith(Number) })
    .from(referralRewards)
    .where(mine);
  const movements = await db
    .select({
      store: stores.name,
      amountCents: referralRewards.amountCents,
      date: referralRewards.createdAt,
    })
    .from(referralRewards)
    .innerJoin(referrals, eq(referrals.id, referralRewards.referralId))
    .innerJoin(stores, eq(stores.id, referrals.referredStoreId))
    .where(mine)
    .orderBy(desc(referralRewards.createdAt))
    .limit(20);
  const { payout_min_cents: minCents } = await getSettings(db);
  const balanceCents = total?.cents ?? 0;
  return {
    balanceCents,
    minCents,
    progress: minCents ? Math.min(1, balanceCents / minCents) : 1,
    movements,
  };
}

const CODE = /^[A-Za-z0-9]{3,20}$/;

export type Landing = {
  /** Primeiro nome de quem indicou (ou o nome da campanha); nulo sem indicação. */
  referrerName: string | null;
  membershipCents: number;
  signupUrl: string;
};

/**
 * Landing do link `/i/{codigo}` [8c] (IND-FR-003, 015): quem indicou (só o primeiro
 * nome, STO-SEC-005) e o Catálogo com a mensalidade das regras. Código inválido,
 * desativado ou fora das regras → landing sem indicação.
 */
export async function landing(db: Db, rawCode: string): Promise<Landing> {
  const settings = await getSettings(db);
  const none = {
    referrerName: null,
    membershipCents: settings.membership_cents,
    signupUrl: "/lojistas/cadastro",
  };
  if (!CODE.test(rawCode)) return none;
  const code = rawCode.toUpperCase();
  const [row] = await db
    .select({
      active: referralCodes.active,
      campaignName: referralCodes.campaignName,
      name: profiles.name,
      roles: profiles.roles,
    })
    .from(referralCodes)
    .leftJoin(profiles, eq(profiles.id, referralCodes.profileId))
    .where(eq(referralCodes.code, code));
  if (!row?.active || !canRefer(settings, row.roles)) return none;
  return {
    referrerName: row.name
      ? row.name.trim().split(/\s+/)[0]
      : (row.campaignName ?? "CajuGo"),
    membershipCents: settings.membership_cents,
    signupUrl: `/lojistas/cadastro?codigo=${code}`,
  };
}

/** Banner "Indique uma loja e ganhe" da vitrine [9a] (IND-FR-014); nulo com o programa desligado. */
export async function programBanner(
  db: Db,
): Promise<{ pctBps: number; months: number; rewardCents: number } | null> {
  const s = await getSettings(db);
  if (!s.referral_enabled) return null;
  return {
    pctBps: s.referral_pct_bps,
    months: s.referral_months,
    rewardCents: Math.floor((s.membership_cents * s.referral_pct_bps) / 10_000),
  };
}
