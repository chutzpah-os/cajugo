/**
 * Comissão da CajuGo (spec 022): só quando a equipe CajuGo fecha a venda. Percentual do
 * valor da venda, limitado ao mínimo e ao máximo (sem teto quando o máximo é nulo).
 * Módulo puro: vale no cadastro, na venda e na tela.
 */
export type Terms = {
  /** Pontos-base: 200 = 2%. */
  pctBps: number;
  minCents: number;
  /** Nulo = sem teto. */
  maxCents: number | null;
};

export type Rule = Terms & {
  scope: "default" | "price_band" | "store" | "vehicle";
  storeId: string | null;
  vehicleId: string | null;
  fromPriceCents: number | null;
  toPriceCents: number | null;
};

/** Ordem de prioridade (COM-FR-002): veículo > anunciante > faixa de preço > padrão. */
const ORDER: Rule["scope"][] = ["vehicle", "store", "price_band", "default"];

const inBand = (r: Rule, priceCents: number | null) =>
  priceCents !== null &&
  (r.fromPriceCents ?? 0) <= priceCents &&
  (r.toPriceCents === null || priceCents < r.toPriceCents);

/** A regra que vale para o veículo; `null` só se não houver nem a padrão. */
export function pickRule(
  rules: Rule[],
  v: { id: string; storeId: string; priceCents: number | null },
): Terms | null {
  for (const scope of ORDER) {
    const hit = rules.find(
      (r) =>
        r.scope === scope &&
        (scope === "vehicle"
          ? r.vehicleId === v.id
          : scope === "store"
            ? r.storeId === v.storeId
            : scope === "price_band"
              ? inBand(r, v.priceCents)
              : true),
    );
    if (hit)
      return {
        pctBps: hit.pctBps,
        minCents: hit.minCents,
        maxCents: hit.maxCents,
      };
  }
  return null;
}

/** Valor da comissão (COM-FR-003): percentual do valor final, entre o mínimo e o máximo. */
export function commissionCents(t: Terms, finalPriceCents: number): number {
  const raw = Math.round((finalPriceCents * t.pctBps) / 10_000);
  const atLeast = Math.max(raw, t.minCents);
  return t.maxCents === null ? atLeast : Math.min(atLeast, t.maxCents);
}

const money = (cents: number) =>
  (cents / 100)
    .toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: cents % 100 ? 2 : 0,
    })
    .replace(/\s/g, " ");

/** "2% do valor da venda, mínimo R$ 300, sem teto" (COM-FR-004). */
export function termsText(t: Terms): string {
  const pct = (t.pctBps / 100).toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
  });
  return [
    `${pct}% do valor da venda`,
    t.minCents ? `mínimo ${money(t.minCents)}` : null,
    t.maxCents === null ? "sem teto" : `máximo ${money(t.maxCents)}`,
  ]
    .filter(Boolean)
    .join(", ");
}

export const sameTerms = (a: Terms, b: Terms) =>
  a.pctBps === b.pctBps &&
  a.minCents === b.minCents &&
  a.maxCents === b.maxCents;
