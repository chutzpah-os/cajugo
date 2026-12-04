import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LeadCard, LeadsBoard } from "../service";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
const { LeadsBoardView } = await import("./leads-board");

const NOW = new Date("2026-11-16T12:00:00Z");
const HOUR = 3_600_000;

const card = (over: Partial<LeadCard> = {}): LeadCard => ({
  id: "l1",
  status: "new",
  channel: "form",
  origin: "cajugo",
  sellerName: null,
  createdAt: new Date(NOW.getTime() - 2 * HOUR),
  highlight: false,
  vehicle: {
    id: "v1",
    title: "Fiat ARGO",
    priceCents: 7_000_000,
    deleted: false,
  },
  ...over,
});

const board = (
  cards: LeadCard[],
  over: Partial<LeadsBoard> = {},
): LeadsBoard => ({
  cards,
  counts: { all: 4, new: 2, contacting: 1, negotiating: 1, sold: 0, lost: 0 },
  newCount: 2,
  cajugoShare: 75,
  ...over,
});

const render = (b: LeadsBoard, filter: "all" | "new" = "all") =>
  renderToStaticMarkup(<LeadsBoardView board={b} filter={filter} now={NOW} />);

describe("tela Leads", () => {
  it("[LED-FR-005] [LED-FR-006] indicadores e filtros com contagem", () => {
    // Act
    const html = render(board([card()]), "new");

    // Assert
    expect(html).toContain("Novos, aguardando a equipe");
    expect(html).toContain("75%");
    expect(html).toMatch(/Novo<span[^>]*>2<\/span>/);
    expect(html).toMatch(/aria-current="page"[^>]*><span[^>]*>Novo/);
    expect(html).toContain('href="/painel/leads?status=negotiating"');
  });

  it("[DSG-FR-019] chips Vendido e Perdido nos filtros: a soma bate com Todos", () => {
    const html = render(board([card()]));

    expect(html).toContain('href="/painel/leads?status=sold"');
    expect(html).toContain('href="/painel/leads?status=lost"');
    expect(html).toMatch(/Vendido<span[^>]*>0<\/span>/);
  });

  it("[ATD-FR-009] card com tempo, veículo e etapa; sem contato do interessado nem ações", () => {
    // Act
    const html = render(board([card({ status: "qualified" })]));

    // Assert
    for (const text of [
      "Interessado",
      "há 2 h",
      "Fiat ARGO",
      "R$",
      "via CajuGo",
      "Em atendimento",
    ])
      expect(html).toContain(text);
    expect(html).toContain('href="/painel/veiculos/v1"');
    expect(html).not.toContain("wa.me");
    expect(html).not.toContain(">Ligar<");
    expect(html).not.toContain("→");
  });

  it("[LED-FR-009] [LED-FR-010] destaque do Novo com mais de 24 h; veículo excluído sem link", () => {
    // Act
    const html = render(
      board([
        card({ highlight: true }),
        card({
          id: "l2",
          vehicle: {
            id: "v2",
            title: "Fiat UNO",
            priceCents: null,
            deleted: true,
          },
        }),
      ]),
    );

    // Assert
    expect(html).toContain('data-highlight="true"');
    expect(html).toContain("Aguardando a equipe CajuGo há mais de 24 horas");
    expect(html).toContain("Fiat UNO · Veículo excluído");
    expect(html).not.toContain('href="/painel/veiculos/v2"');
  });

  it("[LED-FR-014] lead antigo via WhatsApp aparece como Contato pelo WhatsApp", () => {
    // Act
    const html = render(
      board([card({ channel: "whatsapp", status: "contacting" })]),
    );

    // Assert
    expect(html).toContain("Contato pelo WhatsApp");
    expect(html).toContain("Em atendimento");
  });

  it("[LED-FR-005] sem leads, explica de onde eles vêm", () => {
    // Act
    const html = render(
      board([], {
        counts: {
          all: 0,
          new: 0,
          contacting: 0,
          negotiating: 0,
          sold: 0,
          lost: 0,
        },
        newCount: 0,
        cajugoShare: null,
      }),
    );

    // Assert
    expect(html).toContain("Nenhum interessado ainda");
    expect(html).toContain("–");
  });

  it("[SEL-FR-011] lead do link do vendedor mostra 'via vendedor {nome}'", () => {
    // Act
    const html = render(
      board([card({ origin: "seller", sellerName: "Bia Lima" })]),
    );

    // Assert
    expect(html).toContain("via vendedor Bia Lima");
  });
});
