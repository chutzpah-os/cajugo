"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/ui/button";
import { TextField } from "@/ui/text-field";
import { setForecastAction } from "../actions";

const day = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

/**
 * Previsão de venda (025, EXC-FR-010): mostra a atual e, aberto, pede a nova data e o
 * motivo; o anunciante vê a mudança no painel.
 */
export function ForecastForm({
  vehicleId,
  forecastAt,
  exclusiveUntil,
}: {
  vehicleId: string;
  forecastAt: Date | null;
  exclusiveUntil: Date | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>
        Previsão de venda:{" "}
        <strong>{forecastAt ? day.format(forecastAt) : "não definida"}</strong>
        {exclusiveUntil && (
          <span className="text-text-2">
            {" "}
            · exclusividade até {day.format(exclusiveUntil)}
          </span>
        )}
      </p>
      {open ? (
        <div className="flex flex-col gap-2">
          <TextField
            id={`forecast-date-${vehicleId}`}
            label="Nova previsão"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={errors.forecastAt}
          />
          <TextField
            id={`forecast-reason-${vehicleId}`}
            label="Motivo (o anunciante vê)"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={errors.reason}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={busy || !date}
              onClick={async () => {
                setBusy(true);
                const r = await setForecastAction({
                  vehicleId,
                  forecastAt: `${date}T15:00:00Z`,
                  reason,
                });
                setBusy(false);
                if (!r.ok) return setErrors(r.errors ?? {});
                setOpen(false);
                router.refresh();
              }}
            >
              Salvar previsão
            </Button>
            <Button size="sm" variant="soft" onClick={() => setOpen(false)}>
              Voltar
            </Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          onClick={() => setOpen(true)}
        >
          {forecastAt ? "Mudar previsão" : "Definir previsão"}
        </Button>
      )}
    </div>
  );
}
