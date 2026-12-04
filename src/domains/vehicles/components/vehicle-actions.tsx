"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/ui/button";
import { ConfirmSheet, type ConfirmKind } from "@/ui/confirm-sheet";
import { Toggle } from "@/ui/toggle";
import {
  markSoldAction,
  removeAction,
  setShareAction,
  undoSoldAction,
  unpublishAction,
} from "../actions";
import type { VehicleSummary } from "../service";

type Kind = "sold" | "unpublish" | "remove";

const SHEETS: Record<
  Kind,
  { title: string; text: string; confirm: string; kind: ConfirmKind }
> = {
  sold: {
    title: "Marcar como vendido?",
    // Exclusividade (025, D3, EXC-FR-005): vender por conta própria no prazo gera comissão.
    text: "Sai do seu catálogo e da vitrine CajuGo na hora. Se o veículo ainda está no prazo de exclusividade com a CajuGo, a comissão é devida mesmo vendendo por conta própria. Dá para desfazer em até 7 dias.",
    confirm: "Marcar como vendido",
    kind: "sold",
  },
  unpublish: {
    title: "Despublicar veículo?",
    text: "Ele volta a ser rascunho e sai do seu catálogo e da vitrine CajuGo.",
    confirm: "Despublicar",
    kind: "hide",
  },
  remove: {
    title: "Excluir veículo?",
    text: "Ele some da sua lista e de todas as páginas públicas. Você não poderá recuperá-lo depois.",
    confirm: "Excluir veículo",
    kind: "cancel",
  },
};

/** Divulgação e ações do resumo [6e] (VEH-FR-010, 013, 014), com o diálogo [6f]. */
export function VehicleActions({
  v,
  sellAction,
  undoAction,
}: {
  v: VehicleSummary;
  /** Botão de vender de outro fluxo (Confirmar venda da Rede Caju, 009, D2). */
  sellAction?: ReactNode;
  /** Botão de desfazer de outro fluxo (venda da Rede Caju, 009, D2). */
  undoAction?: ReactNode;
}) {
  const router = useRouter();
  const [share, setShare] = useState(v.shareOnCajugo);
  const [sheet, setSheet] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const published = v.status === "published";
  // Oculto pela CajuGo (RPT-FR-009): vende, despublica e exclui; não divulga.
  const onAir = v.canSell;

  const confirm = async () => {
    if (!sheet) return;
    setBusy(true);
    const action = {
      sold: markSoldAction,
      unpublish: unpublishAction,
      remove: removeAction,
    }[sheet];
    const r = await action(v.vehicleId);
    setBusy(false);
    const done = sheet;
    setSheet(null);
    if (!r.ok) return setError(r.message);
    if (done === "remove") return router.push("/painel/veiculos");
    router.refresh();
  };

  const undo = async () => {
    setBusy(true);
    const r = await undoSoldAction(v.vehicleId);
    setBusy(false);
    if (!r.ok) return setError(r.message);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3">
      {v.status !== "hidden" && (
        <section className="rounded-card border border-line bg-surface p-4">
          <Toggle
            title="Divulgar na CajuGo"
            caption={v.shareCaption}
            checked={share}
            disabled={!published || busy}
            onChange={async (e) => {
              const on = e.target.checked;
              setShare(on);
              const r = await setShareAction(v.vehicleId, on);
              if (!r.ok) {
                setShare(!on);
                setError(r.message);
              } else router.refresh();
            }}
          />
        </section>
      )}
      <div className="flex flex-col gap-2">
        {onAir &&
          (sellAction ?? (
            <Button
              variant="dark"
              block
              disabled={busy}
              onClick={() => setSheet("sold")}
            >
              Marcar como vendido
            </Button>
          ))}
        {v.canUndoSale &&
          (undoAction ?? (
            <Button variant="dark" block disabled={busy} onClick={undo}>
              Desfazer venda
            </Button>
          ))}
        {onAir && (
          <Button
            variant="ghost"
            block
            disabled={busy}
            onClick={() => setSheet("unpublish")}
          >
            Despublicar
          </Button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => setSheet("remove")}
          className="flex min-h-11 items-center justify-center text-sm font-bold text-caju-deep"
        >
          Excluir veículo
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-caju-deep">
          {error}
        </p>
      )}
      <ConfirmSheet
        open={sheet !== null}
        title={sheet ? SHEETS[sheet].title : ""}
        confirmLabel={sheet ? SHEETS[sheet].confirm : ""}
        kind={sheet ? SHEETS[sheet].kind : "neutral"}
        busy={busy}
        onClose={() => setSheet(null)}
        onConfirm={confirm}
      >
        {sheet ? SHEETS[sheet].text : ""}
      </ConfirmSheet>
    </div>
  );
}
