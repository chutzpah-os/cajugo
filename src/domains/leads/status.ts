/**
 * Status do lead (PRD §5.4): a etapa do atendimento da equipe CajuGo (021; as regras
 * de mudança ficam em `src/domains/desk/stages.ts`). Sem dependência de servidor.
 */
export type LeadStatus =
  "new" | "contacting" | "qualified" | "negotiating" | "sold" | "lost";
export type LeadOrigin = "cajugo" | "store_catalog" | "seller";

/**
 * Etapa como o anunciante vê no painel (021, ATD-FR-009): quem atende é a equipe
 * CajuGo; "Em contato" e "Qualificado" aparecem juntos como "Em atendimento".
 */
export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Novo",
  contacting: "Em atendimento",
  qualified: "Em atendimento",
  negotiating: "Visita ou proposta",
  sold: "Vendido",
  lost: "Perdido",
};

export const ORIGIN_LABEL: Record<LeadOrigin, string> = {
  cajugo: "via CajuGo",
  store_catalog: "Seu catálogo",
  /** O card completa com o nome do vendedor (SEL-FR-011). */
  seller: "via vendedor",
};

const DAY_MS = 86_400_000;

/** Lead "Novo" há mais de 24 horas ganha destaque (LED-FR-009). */
export const highlighted = (
  status: LeadStatus,
  createdAt: Date,
  now: Date,
): boolean => status === "new" && now.getTime() - createdAt.getTime() > DAY_MS;

/** Filtros da tela Leads [3a] (LED-FR-006), na ordem da tela. */
export const LEAD_FILTERS = [
  "all",
  "new",
  "contacting",
  "negotiating",
  "sold",
  "lost",
] as const;
export type LeadFilter = (typeof LEAD_FILTERS)[number];

export const FILTER_LABEL: Record<LeadFilter, string> = {
  all: "Todos",
  new: STATUS_LABEL.new,
  contacting: STATUS_LABEL.contacting,
  negotiating: STATUS_LABEL.negotiating,
  sold: STATUS_LABEL.sold,
  lost: STATUS_LABEL.lost,
};

/** O veículo de um contato em [1b]: o servidor acha a loja; a origem vem da aba (D1). */
export type LeadVehicle = {
  vehicleId: string;
  storeSlug: string;
  shared: boolean;
};
