import { describe, expect, it } from "vitest";
import { commissionCents, pickRule, termsText, type Rule } from "./rules";

const rule = (over: Partial<Rule>): Rule => ({
  scope: "default",
  storeId: null,
  vehicleId: null,
  fromPriceCents: null,
  toPriceCents: null,
  pctBps: 200,
  minCents: 30_000,
  maxCents: null,
  ...over,
});

describe("regra da comissão CajuGo", () => {
  const v = { id: "v1", storeId: "s1", priceCents: 5_000_000 };

  it("[COM-FR-002] veículo > anunciante > faixa de preço > padrão", () => {
    const rules = [
      rule({}),
      rule({
        scope: "price_band",
        fromPriceCents: 0,
        toPriceCents: 10_000_000,
        pctBps: 300,
      }),
      rule({ scope: "store", storeId: "s1", pctBps: 400 }),
      rule({ scope: "vehicle", vehicleId: "v1", pctBps: 500 }),
    ];

    expect(pickRule(rules, v)?.pctBps).toBe(500);
    expect(pickRule(rules.slice(0, 3), v)?.pctBps).toBe(400);
    expect(pickRule(rules.slice(0, 2), v)?.pctBps).toBe(300);
    expect(
      pickRule(rules.slice(0, 2), { ...v, priceCents: 20_000_000 })?.pctBps,
    ).toBe(200);
    expect(pickRule([rule({ scope: "store", storeId: "s2" })], v)).toBeNull();
  });

  it("[COM-FR-003] percentual do valor, com mínimo e máximo; sem teto quando o máximo é vazio", () => {
    expect(commissionCents(rule({}), 1_000_000)).toBe(30_000);
    expect(commissionCents(rule({}), 100_000_000)).toBe(2_000_000);
    expect(commissionCents(rule({ maxCents: 500_000 }), 100_000_000)).toBe(
      500_000,
    );
  });

  it("[COM-FR-004] texto da regra para o anunciante", () => {
    expect(termsText(rule({}))).toBe(
      "2% do valor da venda, mínimo R$ 300, sem teto",
    );
    expect(
      termsText(rule({ pctBps: 250, minCents: 0, maxCents: 1_000_000 })),
    ).toBe("2,5% do valor da venda, máximo R$ 10.000");
  });
});
