"use client";

import { useState } from "react";
import { Button } from "@/ui/button";
import { saveProvenanceAction } from "../actions";
import {
  classify,
  DAMAGES,
  GNVS,
  notices,
  ORIGINS,
  type Provenance,
} from "../provenance";
import { useVehicleForm } from "./vehicle-form";

const YES_NO: [string, string][] = [
  ["remarked", "Chassi ou motor remarcado (regularizado e averbado)?"],
  ["lien", "Tem gravame (financiamento a quitar)?"],
  ["judicialRestriction", "Restrição judicial (RENAJUD) ou tributária?"],
  ["theft", "Registro de roubo ou furto ativo?"],
];

function Radios<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  options: Record<T, string>;
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-[13px] font-semibold">{legend}</legend>
      {(Object.entries(options) as [T, string][]).map(([key, label]) => (
        <label
          key={key}
          className="flex min-h-11 items-center gap-3 rounded-input border border-line px-3 text-[15px]"
        >
          <input
            type="radio"
            name={name}
            checked={value === key}
            onChange={() => onChange(key)}
            className="size-5 accent-ink"
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * **Procedência e situação** no cadastro [2a] (019, PRO-FR-001, 003, 004, 008): as
 * respostas, o aviso ou o bloqueio na hora e a declaração de veracidade.
 */
export function ProvenanceSection({
  initial,
}: {
  initial?: Provenance & { declared: boolean };
}) {
  const ctx = useVehicleForm();
  const [p, setP] = useState<Provenance>({
    origin: initial?.origin ?? null,
    damage: initial?.damage ?? null,
    gnv: initial?.gnv ?? null,
    remarked: initial?.remarked ?? null,
    lien: initial?.lien ?? null,
    judicialRestriction: initial?.judicialRestriction ?? null,
    theft: initial?.theft ?? null,
  });
  const [declared, setDeclared] = useState(!!initial?.declared);
  const [saved, setSaved] = useState(!!initial?.declared);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const set = (patch: Partial<Provenance>) => {
    setP((x) => ({ ...x, ...patch }));
    setSaved(false);
  };
  const result = classify(p);

  return (
    <section
      id="procedencia"
      aria-labelledby="procedencia-title"
      className="-mx-4 flex scroll-mt-4 flex-col gap-4 border-y border-line bg-surface px-4 py-5 lg:mx-0 lg:rounded-card lg:border"
    >
      <h2 id="procedencia-title" className="text-lg font-extrabold">
        Procedência e situação
      </h2>
      <Radios
        name="origin"
        legend="Origem do veículo"
        options={ORIGINS}
        value={p.origin}
        onChange={(origin) => set({ origin })}
      />
      <Radios
        name="damage"
        legend="Histórico de sinistro"
        options={DAMAGES}
        value={p.damage}
        onChange={(damage) => set({ damage })}
      />
      <Radios
        name="gnv"
        legend="Kit GNV"
        options={GNVS}
        value={p.gnv}
        onChange={(gnv) => set({ gnv })}
      />
      {YES_NO.map(([key, label]) => (
        <fieldset key={key} className="flex flex-col gap-1">
          <legend className="mb-1 text-[13px] font-semibold">{label}</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              [false, "Não"],
              [true, "Sim"],
            ].map(([v, text]) => (
              <label
                key={String(v)}
                className="flex min-h-11 items-center gap-3 rounded-input border border-line px-3 text-[15px]"
              >
                <input
                  type="radio"
                  name={key}
                  checked={p[key as keyof Provenance] === v}
                  onChange={() => set({ [key]: v } as Partial<Provenance>)}
                  className="size-5 accent-ink"
                />
                {text as string}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {result.kind === "blocked" && (
        <p
          role="alert"
          className="rounded-card bg-caju-soft p-3 text-sm text-caju-deep"
        >
          Este veículo não pode ser anunciado na CajuGo:{" "}
          {result.reasons.map((r) => r.message).join(" ")}
        </p>
      )}
      {result.kind === "notice" && (
        <div className="rounded-card bg-warn-soft p-3 text-sm text-warn">
          <p className="font-bold">O anúncio vai mostrar estes avisos:</p>
          <ul className="list-disc pl-5">
            {notices(p).map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={declared}
          onChange={(e) => {
            setDeclared(e.target.checked);
            setSaved(false);
          }}
          className="mt-0.5 size-5 flex-none accent-caju"
        />
        Declaro que as informações de procedência e situação são verdadeiras.
      </label>
      {message && (
        <p role="alert" className="text-sm text-caju-deep">
          {message}
        </p>
      )}
      {saved ? (
        <p role="status" className="text-sm text-ok">
          Procedência salva.
        </p>
      ) : (
        <Button
          variant="dark"
          className="self-start"
          disabled={busy || result.kind === "unanswered" || !declared}
          onClick={async () => {
            setBusy(true);
            setMessage(null);
            const ok = await ctx.flush();
            const id = ctx.currentVehicleId();
            if (!ok || !id) {
              setBusy(false);
              return setMessage("Preencha a identificação do veículo antes.");
            }
            const r = await saveProvenanceAction(id, { ...p, declared });
            setBusy(false);
            if (!r.ok)
              return setMessage(
                r.message ?? Object.values(r.errors ?? {})[0] ?? null,
              );
            setSaved(true);
          }}
        >
          {busy ? "Salvando…" : "Salvar procedência"}
        </Button>
      )}
    </section>
  );
}
