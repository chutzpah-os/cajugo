"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { brlWhole } from "@/platform/br/money";
import { Button } from "@/ui/button";
import { MoneyField, PercentField } from "@/ui/number-field";
import { SectionCard } from "@/ui/section-card";
import { SelectField } from "@/ui/select-field";
import {
  deleteRuleAction,
  saveRuleAction,
  type RuleFormState,
} from "../actions";
import { termsText, type Terms } from "../rules";
import type { RulesView } from "../service";

const pctText = (bps: number) =>
  (bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const reais = (cents: number | null) =>
  cents === null ? "" : (cents / 100).toLocaleString("pt-BR");

/** Campos comuns de uma regra: percentual, mínimo e máximo (vazio = sem teto). */
function TermsFields({
  prefix,
  initial,
  errors,
  disabled,
}: {
  prefix: string;
  initial?: Terms;
  errors: Record<string, string>;
  disabled: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <PercentField
        id={`${prefix}-pct`}
        name="pct"
        label="Percentual da venda"
        defaultValue={initial ? pctText(initial.pctBps) : ""}
        error={errors.pctBps}
        disabled={disabled}
      />
      <MoneyField
        id={`${prefix}-min`}
        name="min"
        label="Mínimo"
        defaultValue={initial ? reais(initial.minCents) : ""}
        error={errors.minCents}
        disabled={disabled}
      />
      <MoneyField
        id={`${prefix}-max`}
        name="max"
        label="Máximo (vazio = sem teto)"
        defaultValue={initial ? reais(initial.maxCents) : ""}
        error={errors.maxCents}
        disabled={disabled}
      />
    </div>
  );
}

/** Um formulário de regra com o próprio Salvar; recarrega a tela no sucesso. */
function RuleForm({
  scope,
  children,
  initial,
  canEdit,
  label,
}: {
  scope: string;
  children?: React.ReactNode;
  initial?: Terms;
  canEdit: boolean;
  label: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<RuleFormState, FormData>(
    saveRuleAction,
    null,
  );
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  const errors = state?.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="scope" value={scope} />
      {children}
      <TermsFields
        prefix={scope}
        initial={initial}
        errors={errors}
        disabled={!canEdit}
      />
      {state?.message && (
        <p role="alert" className="text-sm text-caju-deep">
          {state.message}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-ok">
          Salvo. Vale para os veículos publicados daqui em diante.
        </p>
      )}
      {canEdit && (
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? "Salvando…" : label}
        </Button>
      )}
    </form>
  );
}

function RemoveButton({ ruleId }: { ruleId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await deleteRuleAction({ ruleId });
        setBusy(false);
        if (r.ok) router.refresh();
      }}
    >
      Tirar
    </Button>
  );
}

/**
 * Tela **Comissão** do admin (022, COM-FR-001, 002): a regra padrão, as faixas de preço
 * e as regras por anunciante e por veículo, nessa ordem de prioridade invertida (a mais
 * específica vence). Suporte vê sem editar (COM-SEC-001).
 */
export function RulesAdmin({ view }: { view: RulesView }) {
  return (
    <div className="flex flex-col gap-5">
      <SectionCard title="Regra padrão">
        <p className="mb-3 text-sm text-text-2">
          Vale quando não há regra mais específica. Hoje:{" "}
          <strong>{termsText(view.default)}</strong>.
        </p>
        <RuleForm
          scope="default"
          initial={view.default}
          canEdit={view.canEdit}
          label="Salvar regra padrão"
        />
      </SectionCard>

      <SectionCard title="Por faixa de preço">
        {view.bands.length > 0 && (
          <ul className="mb-4 flex flex-col divide-y divide-line-2">
            {view.bands.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  {brlWhole(b.fromPriceCents)} até{" "}
                  {b.toPriceCents === null
                    ? "sem fim"
                    : brlWhole(b.toPriceCents)}
                  : <strong>{termsText(b)}</strong>
                </span>
                {view.canEdit && <RemoveButton ruleId={b.id} />}
              </li>
            ))}
          </ul>
        )}
        <RuleForm
          scope="price_band"
          canEdit={view.canEdit}
          label="Adicionar faixa"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <MoneyField id="band-from" name="from" label="Preço de" />
            <MoneyField
              id="band-to"
              name="to"
              label="Preço até (vazio = sem fim)"
            />
          </div>
        </RuleForm>
      </SectionCard>

      <SectionCard title="Por anunciante">
        {view.stores.length > 0 && (
          <ul className="mb-4 flex flex-col divide-y divide-line-2">
            {view.stores.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  {r.storeName}: <strong>{termsText(r)}</strong>
                </span>
                {view.canEdit && <RemoveButton ruleId={r.id} />}
              </li>
            ))}
          </ul>
        )}
        <RuleForm
          scope="store"
          canEdit={view.canEdit}
          label="Salvar para o anunciante"
        >
          <SelectField
            id="rule-store"
            name="storeId"
            label="Anunciante"
            placeholder="Escolha"
            options={view.storeOptions.map((s) => [s.id, s.name] as const)}
            defaultValue=""
          />
        </RuleForm>
      </SectionCard>

      {view.vehicles.length > 0 && (
        <SectionCard title="Por veículo">
          <ul className="flex flex-col divide-y divide-line-2">
            {view.vehicles.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  {r.title}: <strong>{termsText(r)}</strong>
                </span>
                {view.canEdit && <RemoveButton ruleId={r.id} />}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}
