/** Selo e legenda da divulgação por estado do veículo (PRD [1c], VEH-FR-002/010). */

export const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  pending_approval: "Em aprovação",
  published: "Publicado",
  hidden: "Oculto",
  sold: "Vendido",
  deleted: "Excluído",
};

/**
 * Status como o anunciante vê (025, EXC-FR-014): publicado sem a aprovação da CajuGo é
 * **Aguardando aprovação**; recusado volta a rascunho com o selo **Recusado**.
 */
export function statusLabelOf(
  v: {
    status: string;
    approvedAt: Date | null;
    rejectedReason: string | null;
  },
  /** Pessoa física com o documento ainda não aprovado (023, PFA-FR-003). */
  verifying = false,
): string {
  if (v.status === "published" && !v.approvedAt)
    return verifying ? "Aguardando verificação" : "Aguardando aprovação";
  if (v.status === "draft" && v.rejectedReason) return "Recusado";
  return STATUS_LABEL[v.status];
}

export function shareCaption(v: {
  status: string;
  share: boolean;
  storeLive: boolean;
  approved?: boolean;
  rejectedReason?: string | null;
  verifying?: boolean;
}): string {
  if (v.status === "sold") return "Removido de todos os catálogos";
  if (v.status === "hidden") return "Oculto da vitrine pela CajuGo";
  if (v.status === "draft" && v.rejectedReason)
    return `Recusado: ${v.rejectedReason}`;
  if (v.status !== "published") return "Publique para liberar";
  if (v.approved === false)
    return v.verifying
      ? "Entra na vitrine depois da verificação do seu documento"
      : "Entra na vitrine quando a CajuGo aprovar";
  if (!v.storeLive) return "Aparece quando a loja for ativada";
  return v.share ? "Visível na vitrine CajuGo" : "Só no seu catálogo";
}

/** Cor do selo de status (DESIGN.md §3). */
export const STATUS_TONE: Record<
  string,
  "dark" | "ok" | "warn" | "info" | "neutral" | "caju"
> = {
  draft: "neutral",
  pending_approval: "info",
  published: "ok",
  hidden: "warn",
  sold: "caju",
  deleted: "neutral",
};

/** Nome do veículo: a versão da FIPE já traz o modelo ("ONIX HATCH LT 1.0…"). */
export function vehicleName(v: {
  version: string | null;
  model: string | null;
}) {
  return v.version ?? v.model ?? "Veículo sem nome";
}
