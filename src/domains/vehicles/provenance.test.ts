import { describe, expect, it } from "vitest";
import {
  classify,
  isAuction,
  notices,
  provenanceSummary,
  type Provenance,
} from "./provenance";

const CLEAN: Provenance = {
  origin: "private",
  damage: "none",
  gnv: "none",
  remarked: false,
  lien: false,
  judicialRestriction: false,
  theft: false,
};
const p = (over: Partial<Provenance>): Provenance => ({ ...CLEAN, ...over });

describe("procedência e situação (019)", () => {
  it("[PRO-FR-002] livres: sem restrições, ex-frota, leilão de montadora, pequena monta e GNV regularizado", () => {
    // Act / Assert
    for (const over of [
      {},
      { origin: "fleet" as const },
      { origin: "auction_maker" as const },
      { damage: "small" as const },
      { gnv: "regularized" as const },
    ])
      expect(classify(p(over))).toEqual({ kind: "free" });
  });

  it("[PRO-FR-003] com aviso: média monta e enchente recuperadas, leilão de financiadora, remarcado e gravame", () => {
    // Act
    const lien = classify(p({ lien: true }));
    const all = classify(
      p({
        origin: "auction_bank",
        damage: "medium_recovered",
        remarked: true,
        lien: true,
      }),
    );

    // Assert
    expect(lien).toEqual({
      kind: "notice",
      notices: [
        "Gravame: há saldo devedor a ser quitado ou transferido na negociação.",
      ],
    });
    expect(all.kind).toBe("notice");
    expect(notices(p({ damage: "flood_recovered" }))[0]).toMatch(
      /^Enchente recuperada/,
    );
    expect(all.kind === "notice" && all.notices).toHaveLength(4);
  });

  it("[PRO-FR-004] bloqueados: grande monta, média sem CSV, restrição, roubo e GNV não averbado; bloqueio vence aviso", () => {
    // Act / Assert
    for (const [over, field] of [
      [{ damage: "total" }, "damage"],
      [{ damage: "medium_unregularized" }, "damage"],
      [{ judicialRestriction: true }, "judicialRestriction"],
      [{ theft: true }, "theft"],
      [{ gnv: "unregistered" }, "gnv"],
    ] as [Partial<Provenance>, string][]) {
      const c = classify(p({ ...over, lien: true }));
      expect(c.kind).toBe("blocked");
      expect(c.kind === "blocked" && c.reasons[0].field).toBe(field);
    }
  });

  it("[PRO-FR-007] sem resposta: não informado, com os campos que faltam", () => {
    // Act
    const c = classify({ ...CLEAN, origin: null, lien: null });

    // Assert
    expect(c).toEqual({ kind: "unanswered", missing: ["origin", "lien"] });
    expect(provenanceSummary({ ...CLEAN, damage: null })).toBe("Não informada");
  });

  it("[PRO-FR-005] selo Leilão para leilão de montadora e de financiadora", () => {
    // Act / Assert
    expect(isAuction({ origin: "auction_maker" })).toBe(true);
    expect(isAuction({ origin: "auction_bank" })).toBe(true);
    expect(isAuction({ origin: "fleet" })).toBe(false);
    expect(isAuction({ origin: null })).toBe(false);
  });

  it("[PRO-FR-009] a ficha sempre mostra a procedência: Sem restrições quando limpa", () => {
    // Act / Assert
    expect(provenanceSummary(CLEAN)).toBe("Sem restrições");
    expect(provenanceSummary(p({ origin: "fleet" }))).toBe(
      "Ex-frota ou locadora",
    );
  });
});
