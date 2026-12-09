import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { VehicleFormView } from "../service";
import { VehicleForm } from "./vehicle-form";

vi.mock("../actions", () => ({}));

const VIEW: VehicleFormView = {
  vehicleId: "v1",
  status: "draft",
  type: "carro",
  spec: {},
  make: null,
  model: null,
  version: null,
  fipeBrandId: null,
  fipeModelId: null,
  fipeYearId: null,
  yearManufacture: null,
  yearModel: null,
  plate: null,
  mileageKm: null,
  transmission: null,
  fuel: null,
  body: null,
  color: null,
  doors: null,
  engine: null,
  priceCents: null,
  fipePriceCents: null,
  fipeMonth: null,
  conditions: {},
  features: [],
  description: null,
  contactWhatsapp: null,
  shareOnCajugo: true,
  photos: [],
  updatedAt: new Date("2026-12-04T12:00:00Z"),
  provenance: {
    origin: null,
    damage: null,
    gnv: null,
    remarked: null,
    lien: null,
    judicialRestriction: null,
    theft: null,
    declared: false,
  },
};

const html = (view: Partial<VehicleFormView>) =>
  renderToStaticMarkup(<VehicleForm initial={{ ...VIEW, ...view }} />);

describe("cadastro [2a] por tipo (014)", () => {
  it("[TIP-FR-003] Tipo é o 1º campo, com todos os tipos e Carro marcado", () => {
    const page = html({});

    expect(page.indexOf('id="type"')).toBeLessThan(page.indexOf('id="plate"'));
    expect(page).toMatch(/<option value="carro" selected="">Carro<\/option>/);
    expect(page).toContain(">Bicicleta elétrica</option>");
    expect(page).toContain(">Portas<");
  });

  it("[TIP-FR-004] moto mostra cilindrada e partida, sem portas nem carroceria", () => {
    const page = html({ type: "moto", spec: { displacementCc: 160 } });

    expect(page).toContain(">Cilindrada<");
    expect(page).toContain('value="160"');
    expect(page).toContain(">Partida<");
    expect(page).not.toContain(">Portas<");
    expect(page).not.toContain(">Carroceria<");
  });

  it("[TIP-FR-005] [TIP-FR-006] máquinas: marca da lista CajuGo e horas no lugar de km", () => {
    const page = html({ type: "maquinas", make: "JCB", model: "3CX" });

    expect(page).toContain(">Caterpillar</option>");
    expect(page).toContain('<option value="3CX" selected="">3CX</option>');
    expect(page).toContain(">Horas de uso<");
    expect(page).not.toContain(">Quilometragem<");
    expect(page).not.toContain('id="fipeBrandId"');
  });

  it("[TIP-FR-019] ônibus: marca do chassi pela FIPE e carroceria pela lista CajuGo", () => {
    const page = html({ type: "onibus" });

    expect(page).toContain(">Marca do chassi<");
    expect(page).toContain(">Marcopolo</option>");
  });

  it("[TIP-FR-017] Histórico do veículo com os Sim/Não que não são da Procedência, para todos os tipos", () => {
    for (const type of ["carro", "moto", "maquinas"] as const) {
      const page = html({ type, conditions: { spareKey: true } });
      const history = page.slice(page.indexOf('id="historico"'));

      expect(history, type).toContain("Histórico do veículo");
      expect(history, type).toContain("Recuperado de financiamento");
      expect(history, type).toContain("Chave reserva");
      expect(history, type).toContain("Manual e nota fiscal");
      expect(page.slice(0, page.indexOf('id="historico"'))).not.toContain(
        "Chave reserva",
      );
    }
  });

  it("[TIP-FR-003] publicado: o tipo não muda", () => {
    const page = html({ status: "published", type: "moto" });

    expect(page).toMatch(/<select[^>]*id="type"[^>]*disabled=""/);
    expect(page).toContain("O tipo não muda depois de publicado.");
  });
});
