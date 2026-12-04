import type { LeadStatus } from "@/domains/leads/status";

/**
 * Etapas do atendimento CajuGo (021, ATD-FR-004): Novo → Em contato → Qualificado →
 * Visita ou proposta → Vendido (só pelo registro da venda), ou Perdido com motivo.
 * Módulo puro: vale na tela e no serviço.
 */
export const STAGE_LABEL: Record<LeadStatus, string> = {
  new: "Novo",
  contacting: "Em contato",
  qualified: "Qualificado",
  negotiating: "Visita ou proposta",
  sold: "Vendido",
  lost: "Perdido",
};

export const OPEN_STAGES = [
  "new",
  "contacting",
  "qualified",
  "negotiating",
] as const satisfies readonly LeadStatus[];
export type OpenStage = (typeof OPEN_STAGES)[number];

export const isOpenStage = (s: LeadStatus): s is OpenStage =>
  (OPEN_STAGES as readonly LeadStatus[]).includes(s);

/** Para onde dá para ir a partir de cada etapa aberta (voltar uma etapa vale). */
export function stagesFrom(s: LeadStatus): OpenStage[] {
  if (!isOpenStage(s)) return [];
  return OPEN_STAGES.filter((x) => x !== s);
}

export const LOST_REASONS = {
  no_answer: "Sem resposta",
  gave_up: "Desistiu",
  bought_other: "Comprou outro",
  no_credit: "Sem crédito",
  other: "Outro",
} as const;
export type LostReason = keyof typeof LOST_REASONS;

/** Visões da fila (ATD-FR-003, 008): "Todos" só para quem transfere (admin). */
export const DESK_VIEWS = {
  mine: "Meus",
  queue: "Fila geral",
  all: "Todos",
} as const;
export type DeskView = keyof typeof DESK_VIEWS;
