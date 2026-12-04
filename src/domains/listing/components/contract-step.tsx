"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/ui/button";
import { acceptContractAction } from "../actions";
import { CONTRACT_SUMMARY, CONTRACT_VERSION } from "../contract";

/** Contrato de anúncio com exclusividade, com o aceite (025, EXC-FR-001, 003). */
export function ContractStep({
  rejectedReason,
  next,
}: {
  rejectedReason?: string | null;
  next: string;
}) {
  const router = useRouter();
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section
      data-testid="contract-step"
      className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5"
    >
      <h2 className="text-[19px] font-extrabold">
        Contrato de anúncio com exclusividade
      </h2>
      {rejectedReason && (
        <p
          role="status"
          className="rounded-card bg-warn-soft p-3 text-sm text-warn"
        >
          A CajuGo não aprovou o cadastro: {rejectedReason}. Corrija em Minha
          loja e aceite de novo para pedir outra análise.
        </p>
      )}
      <ul className="flex flex-col gap-2.5 text-[15px]">
        {CONTRACT_SUMMARY.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden className="font-extrabold text-caju">
              ·
            </span>
            {item}
          </li>
        ))}
      </ul>
      <p className="text-xs text-text-3">Versão {CONTRACT_VERSION}.</p>
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={accept}
          onChange={(e) => setAccept(e.target.checked)}
          className="mt-0.5 size-5 flex-none accent-caju"
        />
        Li e aceito o contrato de anúncio com exclusividade da CajuGo.
      </label>
      {message && (
        <p role="alert" className="text-sm text-caju-deep">
          {message}
        </p>
      )}
      <Button
        disabled={!accept || busy}
        onClick={async () => {
          setBusy(true);
          const r = await acceptContractAction({ accept });
          setBusy(false);
          if (!r.ok) return setMessage(r.message ?? r.errors?.accept ?? null);
          router.push(next);
          router.refresh();
        }}
      >
        {busy ? "Enviando…" : "Aceitar e continuar"}
      </Button>
    </section>
  );
}
