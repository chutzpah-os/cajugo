import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReferralBanner } from "./referral-banner";
import { Movements, ReferralList, ReferralShare } from "./referral-views";

const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const BANNER = { pctBps: 3000, months: 3, rewardCents: 3_000 };

describe("faixa do Caju Indica na vitrine [9a]", () => {
  it("[IND-FR-014] [REF-FR-103] prêmio fixo por indicação, levando ao cadastro do indicador", () => {
    const html = renderToStaticMarkup(<ReferralBanner banner={BANNER} />);

    expect(text(html)).toContain("Ganhe R$ 50 por indicação que der certo");
    expect(html).toContain('href="/indica/cadastro"');
  });

  it("[IND-FR-014] programa desligado: nada aparece", () => {
    expect(renderToStaticMarkup(<ReferralBanner banner={null} />)).toBe("");
  });
});

describe("telas do Caju Indica", () => {
  it("[IND-FR-001] [IND-FR-002] chamada com as regras, código, link, Copiar e WhatsApp", () => {
    const html = renderToStaticMarkup(
      <ReferralShare
        panel={{
          enabled: true,
          code: "RICARDO10",
          url: "https://cajugo.test/i/ricardo10",
          pctBps: 3000,
          months: 3,
        }}
      />,
    );

    const t = text(html);
    expect(t).toContain("Ganhe R$ 50 por indicação que der certo");
    expect(t).toContain("Uma vez por anunciante");
    expect(t).toContain("RICARDO10");
    expect(t).toContain("https://cajugo.test/i/ricardo10");
    expect(html).toContain("https://wa.me/?text=");
    expect(t).toContain("Copiar");
  });

  it("[IND-FR-015] programa pausado: aviso, sem código", () => {
    const html = renderToStaticMarkup(
      <ReferralShare panel={{ enabled: false }} />,
    );

    expect(text(html)).toContain("O Caju Indica está pausado no momento.");
    expect(html).not.toContain("Copiar");
  });

  it("[IND-FR-005] [IND-FR-017] [REF-FR-103] filtros com contagens; prêmio ganho, aguardando e não válida", () => {
    const html = renderToStaticMarkup(
      <ReferralList
        basePath="/painel/conta"
        filter="todas"
        counts={{ all: 3, paid: 1, waiting: 1 }}
        items={[
          { store: "Loja Boa", status: "paid", earnedCents: 5_000 },
          { store: "Loja Nova", status: "waiting", earnedCents: 0 },
          { store: "Loja Mesma", status: "invalid", earnedCents: 0 },
        ]}
      />,
    );

    const t = text(html);
    expect(t).toContain("Pagas 1");
    expect(t).toContain("Você ganhou R$ 50,00");
    expect(t).toContain("Ganha R$ 50 quando o 1º veículo for aprovado");
    expect(t).toContain("Não válida");
    expect(t).not.toMatch(/Rendendo|faltam/);
    expect(html).toContain('href="/painel/conta?filtro=aguardando"');
  });

  it("[IND-FR-009] [IND-FR-010] movimentações com data e valor", () => {
    const html = renderToStaticMarkup(
      <Movements
        items={[
          {
            label: "Indicação",
            amountCents: 3_000,
            date: new Date("2026-11-20T12:00:00Z"),
            note: "disponível",
          },
        ]}
      />,
    );

    expect(text(html)).toContain(
      "Indicação 20/11/2026 · disponível + R$ 30,00",
    );
  });
});
