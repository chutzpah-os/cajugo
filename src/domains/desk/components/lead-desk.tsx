"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/ui/button";
import { MoneyField } from "@/ui/number-field";
import { SelectField } from "@/ui/select-field";
import { TextAreaField } from "@/ui/textarea-field";
import {
  addDeskNoteAction,
  claimLeadAction,
  moveDeskLeadAction,
  registerDeskSaleAction,
  transferLeadAction,
  undoDeskSaleAction,
  type DeskResult,
} from "../actions";
import type { DeskLead } from "../service";
import { LOST_REASONS, STAGE_LABEL } from "../stages";

/** Um envio por vez; erro aparece embaixo, e a página recarrega os dados no sucesso. */
function useSubmit() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DeskResult | null>(null);
  async function submit(fn: () => Promise<DeskResult>) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    setResult(r);
    if (r.ok) router.refresh();
    return r;
  }
  return { busy, result, submit };
}

function Alert({ result }: { result: DeskResult | null }) {
  if (!result || result.ok || !result.message) return null;
  return (
    <p role="alert" className="text-sm text-caju-deep">
      {result.message}
    </p>
  );
}

/** Ações do atendimento (ATD-FR-003, 004, 006, 008), conforme o que a sessão pode. */
export function LeadDesk({ lead }: { lead: DeskLead }) {
  const { busy, result, submit } = useSubmit();
  const [stage, setStage] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [body, setBody] = useState("");
  const [forAdvertiser, setForAdvertiser] = useState(false);
  const errors = result?.errors ?? {};

  const transfer = lead.can.transfer ? (
    <SelectField
      id="desk-transfer"
      label="Responsável"
      value={lead.assigned?.id ?? ""}
      disabled={busy}
      onChange={(e) =>
        submit(() =>
          transferLeadAction({
            leadId: lead.id,
            to: e.target.value || null,
          }),
        )
      }
      options={[
        ["", "Fila geral"],
        ...lead.team.map((m) => [m.id, m.name] as const),
      ]}
      error={errors.to}
    />
  ) : null;

  if (lead.can.claim)
    return (
      <div className="flex flex-col gap-4">
        <Button
          disabled={busy}
          onClick={() => submit(() => claimLeadAction({ leadId: lead.id }))}
        >
          {busy ? "Aguarde…" : "Assumir atendimento"}
        </Button>
        {transfer}
        <Alert result={result} />
      </div>
    );

  async function move(e: FormEvent) {
    e.preventDefault();
    const r = await submit(() =>
      moveDeskLeadAction({
        leadId: lead.id,
        to: stage,
        ...(stage === "lost" && reason ? { reason } : {}),
        ...(note.trim() ? { note } : {}),
      }),
    );
    if (r.ok) {
      setStage("");
      setReason("");
      setNote("");
    }
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    const r = await submit(() =>
      addDeskNoteAction({ leadId: lead.id, body, forAdvertiser }),
    );
    if (r.ok) {
      setBody("");
      setForAdvertiser(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {(lead.can.move.length > 0 || lead.can.lose) && (
        <form onSubmit={move} className="flex flex-col gap-3" noValidate>
          <SelectField
            id="desk-stage"
            label="Mudar etapa"
            placeholder="Escolha a etapa"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            options={[
              ...lead.can.move.map((s) => [s, STAGE_LABEL[s]] as const),
              ...(lead.can.lose ? ([["lost", "Perdido"]] as const) : []),
            ]}
            error={errors.to}
          />
          {stage === "lost" && (
            <SelectField
              id="desk-reason"
              label="Motivo"
              placeholder="Escolha o motivo"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              options={Object.entries(LOST_REASONS)}
              error={errors.reason}
            />
          )}
          {stage && (
            <TextAreaField
              id="desk-stage-note"
              name="note"
              label="Observação (opcional)"
              max={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              error={errors.note}
            />
          )}
          <Button type="submit" variant="dark" disabled={busy || !stage}>
            Salvar etapa
          </Button>
        </form>
      )}

      {lead.can.sell && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(() =>
              registerDeskSaleAction({ leadId: lead.id, finalPrice: price }),
            );
          }}
          className="flex flex-col gap-3 rounded-card border border-line p-4"
          noValidate
        >
          <h2 className="text-[17px] font-extrabold">Registrar venda</h2>
          <p className="text-sm text-text-2">
            O veículo sai da vitrine e do catálogo na hora. Dá para desfazer em
            até 7 dias.
          </p>
          <MoneyField
            id="desk-price"
            name="finalPrice"
            label="Valor final da venda"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            error={errors.finalPriceCents}
          />
          <Button type="submit" disabled={busy || !price.trim()}>
            Registrar venda
          </Button>
        </form>
      )}

      {lead.sale?.canUndo && (
        <Button
          variant="soft"
          disabled={busy}
          onClick={() => submit(() => undoDeskSaleAction({ leadId: lead.id }))}
        >
          Desfazer venda
        </Button>
      )}

      {lead.can.note && (
        <form onSubmit={addNote} className="flex flex-col gap-3" noValidate>
          <TextAreaField
            id="desk-note"
            name="body"
            label="Anotação"
            max={1000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            error={errors.body}
          />
          <label className="flex min-h-11 items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={forAdvertiser}
              onChange={(e) => setForAdvertiser(e.target.checked)}
              className="mt-0.5 size-5 flex-none accent-caju"
            />
            Mostrar ao anunciante (sem nome nem contato do interessado)
          </label>
          <Button type="submit" variant="ghost" disabled={busy || !body.trim()}>
            Salvar anotação
          </Button>
        </form>
      )}

      {transfer}
      <Alert result={result} />
    </div>
  );
}
