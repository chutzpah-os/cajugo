/**
 * Procedência e situação do veículo (spec 019): as respostas do cadastro [2a], a regra
 * dos três grupos (livre, com aviso obrigatório, bloqueado) e o que a vitrine mostra.
 * Módulo puro: vale na tela, no serviço (bloqueio no servidor, PRO-SEC-001) e na
 * página do veículo.
 */

export const ORIGINS = {
  private: "Particular ou loja, sem restrições",
  fleet: "Ex-frota ou locadora",
  auction_maker: "Leilão de montadora ou fábrica",
  auction_bank: "Leilão de financiadora (banco)",
} as const;
export type Origin = keyof typeof ORIGINS;

export const DAMAGES = {
  none: "Nenhum",
  small: "Pequena monta",
  medium_recovered:
    "Média monta recuperada (CSV emitido e desbloqueio no Detran)",
  flood_recovered: "Inundação ou enchente recuperada (CSV concluído)",
  medium_unregularized: "Média monta não regularizada (sem CSV)",
  total: "Grande monta ou sucata",
} as const;
export type Damage = keyof typeof DAMAGES;

export const GNVS = {
  none: "Não tem",
  regularized: "Regularizado (no CRLV-e, CSV anual em dia)",
  unregistered: "Não averbado (clandestino)",
} as const;
export type Gnv = keyof typeof GNVS;

/** Respostas da seção; `null` = não informado (veículos de antes da 019, PRO-FR-007). */
export type Provenance = {
  origin: Origin | null;
  damage: Damage | null;
  gnv: Gnv | null;
  remarked: boolean | null;
  lien: boolean | null;
  judicialRestriction: boolean | null;
  theft: boolean | null;
};

export type ProvenanceField = keyof Provenance;

export type Classification =
  | { kind: "unanswered"; missing: ProvenanceField[] }
  | { kind: "blocked"; reasons: { field: ProvenanceField; message: string }[] }
  | { kind: "notice"; notices: string[] }
  | { kind: "free" };

const FIELDS: ProvenanceField[] = [
  "origin",
  "damage",
  "gnv",
  "remarked",
  "lien",
  "judicialRestriction",
  "theft",
];

/** Bloqueados: não aptos ao varejo (PRO-FR-004), com o motivo mostrado na hora. */
function blockedReasons(p: Provenance) {
  const r: { field: ProvenanceField; message: string }[] = [];
  if (p.damage === "total")
    r.push({ field: "damage", message: "Veículo de grande monta ou sucata." });
  if (p.damage === "medium_unregularized")
    r.push({
      field: "damage",
      message: "Média monta sem regularização (sem CSV).",
    });
  if (p.judicialRestriction)
    r.push({
      field: "judicialRestriction",
      message: "Restrição judicial (RENAJUD) ou tributária.",
    });
  if (p.theft)
    r.push({ field: "theft", message: "Registro de roubo ou furto ativo." });
  if (p.gnv === "unregistered")
    r.push({ field: "gnv", message: "Kit GNV não averbado no documento." });
  return r;
}

/**
 * Avisos obrigatórios (PRO-FR-003): o texto do que significa para o comprador, na
 * ordem em que aparecem no quadro da página do veículo.
 */
export function notices(p: Provenance): string[] {
  const n: string[] = [];
  if (p.origin === "auction_bank")
    n.push(
      "Leilão de financiadora: o veículo foi retomado por banco e vendido em leilão.",
    );
  if (p.damage === "medium_recovered")
    n.push(
      "Média monta recuperada: o veículo teve dano médio, foi reparado e tem CSV e desbloqueio no Detran.",
    );
  if (p.damage === "flood_recovered")
    n.push(
      "Enchente recuperada: o veículo passou por inundação e foi recuperado, com CSV concluído.",
    );
  if (p.remarked)
    n.push(
      "Chassi ou motor remarcado: a remarcação está regularizada e averbada no documento.",
    );
  if (p.lien)
    n.push(
      "Gravame: há saldo devedor a ser quitado ou transferido na negociação.",
    );
  return n;
}

/**
 * Livre, com aviso, bloqueado ou não respondido (PRO-FR-002…004, PRO-FR-007). Bloqueado
 * vence aviso: um item bloqueado basta para não publicar.
 */
export function classify(p: Provenance): Classification {
  const missing = FIELDS.filter((f) => p[f] === null);
  if (missing.length) return { kind: "unanswered", missing };
  const reasons = blockedReasons(p);
  if (reasons.length) return { kind: "blocked", reasons };
  const n = notices(p);
  return n.length ? { kind: "notice", notices: n } : { kind: "free" };
}

/** Selo **Leilão** no card e na página (PRO-FR-005). */
export const isAuction = (p: Pick<Provenance, "origin">): boolean =>
  p.origin === "auction_maker" || p.origin === "auction_bank";

/** Linha "Procedência" da ficha [1b] (PRO-FR-009): sempre presente. */
export function provenanceSummary(p: Provenance): string {
  const c = classify(p);
  if (c.kind === "unanswered") return "Não informada";
  if (c.kind === "free" && p.origin === "private" && p.damage === "none")
    return "Sem restrições";
  return ORIGINS[p.origin!];
}

/** Filtro **Procedência** da vitrine (PRO-FR-006). */
export const PROVENANCE_FILTERS = {
  limpo: "Histórico limpo",
  leilao: "Leilão",
  "media-monta": "Média monta (recuperado)",
  enchente: "Enchente (recuperado)",
} as const;
export type ProvenanceFilter = keyof typeof PROVENANCE_FILTERS;
