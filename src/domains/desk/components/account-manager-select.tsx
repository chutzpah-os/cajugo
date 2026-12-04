"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SelectField } from "@/ui/select-field";
import { setAccountManagerAction } from "../actions";

/** **Vendedor responsável** pelo anunciante, no detalhe da loja do admin (ATD-FR-008). */
export function AccountManagerSelect({
  storeId,
  current,
  team,
}: {
  storeId: string;
  current: string | null;
  team: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1 border-b border-line-2 py-3">
      <SelectField
        id="account-manager"
        label="Vendedor responsável"
        help="Os novos interessados nos veículos deste anunciante vão para essa pessoa."
        value={value}
        disabled={busy}
        onChange={async (e) => {
          const to = e.target.value;
          setValue(to);
          setBusy(true);
          const r = await setAccountManagerAction({ storeId, to: to || null });
          setBusy(false);
          setMessage(r.ok ? null : (r.message ?? "Não foi possível salvar."));
          if (r.ok) router.refresh();
        }}
        options={[
          ["", "Sem responsável (fila geral)"],
          ...team.map((m) => [m.id, m.name] as const),
        ]}
      />
      {message && (
        <p role="alert" className="text-sm text-caju-deep">
          {message}
        </p>
      )}
    </div>
  );
}
