import { describe, expect, it } from "vitest";
import { highlighted, STATUS_LABEL } from "./status";

const HOUR = 3_600_000;

describe("status do lead", () => {
  it("[ATD-FR-009] o anunciante vê a etapa da equipe CajuGo: Em contato e Qualificado como Em atendimento", () => {
    // Arrange / Act / Assert
    expect(STATUS_LABEL.contacting).toBe("Em atendimento");
    expect(STATUS_LABEL.qualified).toBe("Em atendimento");
    expect(STATUS_LABEL.negotiating).toBe("Visita ou proposta");
  });

  it("[LED-FR-009] destaca só o Novo com mais de 24 horas", () => {
    // Arrange
    const now = new Date("2026-11-16T12:00:00Z");
    const ago = (h: number) => new Date(now.getTime() - h * HOUR);

    // Act / Assert
    expect(highlighted("new", ago(25), now)).toBe(true);
    expect(highlighted("new", ago(1), now)).toBe(false);
    expect(highlighted("contacting", ago(25), now)).toBe(false);
  });
});
