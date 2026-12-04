import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DeskLead, DeskQueue } from "../service";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
vi.mock("../actions", () => ({}));
const { QueueView } = await import("./queue-view");
const { LeadDetail } = await import("./lead-detail");

const NOW = new Date("2026-12-01T12:00:00Z");

const queue = (over: Partial<DeskQueue> = {}): DeskQueue => ({
  view: "mine",
  stage: null,
  canSeeAll: false,
  counts: { mine: 1, queue: 3 },
  cards: [
    {
      id: "l1",
      stage: "new",
      stageLabel: "Novo",
      buyerName: "Carla Souza",
      vehicleTitle: "Fiat ARGO",
      advertiserName: "Silva Autos",
      assignedName: null,
      createdAt: new Date(NOW.getTime() - 26 * 3_600_000),
      late: true,
    },
  ],
  ...over,
});

const lead = (over: Partial<DeskLead> = {}): DeskLead => ({
  id: "l1",
  stage: "contacting",
  stageLabel: "Em contato",
  lostReason: null,
  createdAt: NOW,
  buyer: {
    name: "Carla Souza",
    phone: "5579998765432",
    email: null,
    message: "Aceita troca?",
    whatsappUrl: "https://wa.me/5579998765432?text=oi",
  },
  advertiser: {
    storeId: "s1",
    name: "Silva Autos",
    ownerName: "João Silva",
    whatsappUrl: "https://wa.me/5579999990000?text=oi",
  },
  vehicle: {
    id: "v1",
    title: "Fiat ARGO",
    priceCents: 7_000_000,
    status: "published",
    forecastAt: new Date("2026-12-19T12:00:00Z"),
    exclusiveUntil: new Date("2027-01-03T12:00:00Z"),
  },
  assigned: { id: "u1", name: "Vera" },
  events: [],
  sale: null,
  can: {
    claim: false,
    move: ["new", "qualified", "negotiating"],
    lose: true,
    note: true,
    sell: true,
    transfer: false,
  },
  team: [],
  ...over,
});

describe("telas do Atendimento", () => {
  it("[ATD-FR-003] fila com Meus e Fila geral (sem Todos para o vendedor), card com atraso e link", () => {
    const html = renderToStaticMarkup(<QueueView queue={queue()} now={NOW} />);

    expect(html).toContain("Meus");
    expect(html).toContain("Fila geral");
    expect(html).not.toContain(">Todos<");
    expect(html).toContain('href="/atendimento/l1"');
    expect(html).toContain("Sem atendimento há mais de 24 horas");
    expect(html).toContain('href="/atendimento?visao=queue"');
  });

  it("[ATD-FR-008] admin vê a visão Todos com o responsável de cada card", () => {
    const html = renderToStaticMarkup(
      <QueueView queue={queue({ view: "all", canSeeAll: true })} now={NOW} />,
    );

    expect(html).toContain("Todos");
    expect(html).toContain("Fila geral");
  });

  it("[ATD-FR-005] [ATD-FR-006] atendimento com WhatsApp do interessado e do anunciante, etapas e Registrar venda", () => {
    const html = renderToStaticMarkup(<LeadDetail lead={lead()} now={NOW} />);

    for (const text of [
      "Carla Souza",
      "Chamar no WhatsApp",
      "Falar com o anunciante",
      "Aceita troca?",
      "Mudar etapa",
      "Registrar venda",
      "Salvar anotação",
    ])
      expect(html).toContain(text);
  });

  it("[ATD-SEC-001] da fila geral, sem contato: só Assumir", () => {
    const html = renderToStaticMarkup(
      <LeadDetail
        lead={lead({
          buyer: null,
          advertiser: {
            storeId: "s1",
            name: "Silva Autos",
            ownerName: "João",
            whatsappUrl: null,
          },
          assigned: null,
          can: {
            claim: true,
            move: [],
            lose: false,
            note: false,
            sell: false,
            transfer: false,
          },
        })}
        now={NOW}
      />,
    );

    expect(html).toContain("Assumir atendimento");
    expect(html).toContain("Assuma o atendimento para ver o contato.");
    expect(html).not.toContain("wa.me");
    expect(html).not.toContain("Registrar venda");
  });
});
