"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { brlWhole } from "@/platform/br/money";
import { IMAGE_WIDTHS, imageUrlFor } from "@/platform/cloudinary/urls";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import {
  approveStoreAction,
  approveVehiclesAction,
  rejectStoreAction,
  rejectVehicleAction,
  type ListingResult,
} from "../actions";
import type { ApprovalQueue } from "../service";

type QueueVehicle = ApprovalQueue["vehicles"][number];

/** O que conferir antes de aprovar [14c]: fotos, preço contra a FIPE, placa e chassi. */
function checklist(v: QueueVehicle): [boolean, string][] {
  const items: [boolean, string][] = [
    [v.photos >= 4, `${v.photos} ${v.photos === 1 ? "foto" : "fotos"}`],
  ];
  if (v.priceCents !== null && v.fipePriceCents) {
    const diff = Math.round((1 - v.priceCents / v.fipePriceCents) * 100);
    const text =
      diff > 0
        ? `Preço ${diff}% abaixo da FIPE`
        : diff < 0
          ? `Preço ${-diff}% acima da FIPE`
          : "Preço igual à FIPE";
    items.push(diff > 15 ? [false, `${text}: confirmar`] : [true, text]);
  }
  items.push(
    v.plateAndChassis
      ? [true, "Placa e chassi informados"]
      : [false, "Sem placa ou chassi: pedir ao anunciante"],
  );
  return items;
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
});

/** Recusar com motivo: pede o texto antes de enviar. */
function RejectButton({
  onReject,
  label = "Recusar",
}: {
  onReject: (reason: string) => Promise<ListingResult>;
  /** Veículo: **Pedir ajuste** [14c] (volta a rascunho com o motivo). */
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!open)
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  return (
    <div className="flex w-full flex-col gap-2">
      <label className="flex flex-col gap-1 text-[13px] font-semibold">
        {label === "Recusar" ? "Motivo da recusa" : "O que ajustar"}
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          className="h-11 rounded-input border border-field px-3 text-[15px] font-normal"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-caju-deep">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          variant="danger"
          onClick={async () => {
            const r = await onReject(reason);
            if (!r.ok) setError(r.errors?.reason ?? r.message ?? null);
          }}
        >
          {label === "Recusar" ? "Confirmar recusa" : "Devolver para ajuste"}
        </Button>
        <Button variant="soft" onClick={() => setOpen(false)}>
          Voltar
        </Button>
      </div>
    </div>
  );
}

/** Fila **Aprovações** (025, EXC-FR-012, 013): lojas e veículos, um a um ou em lote. */
export function ApprovalsView({
  queue,
  cloudName,
}: {
  queue: ApprovalQueue;
  cloudName: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const done = (r: ListingResult) => {
    setMessage(r.ok ? null : (r.message ?? "Não foi possível concluir."));
    if (r.ok) {
      setSelected([]);
      router.refresh();
    }
    return r;
  };
  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );
  const all = queue.vehicles.map((v) => v.vehicleId);

  return (
    <div className="flex flex-col gap-6">
      {message && (
        <p role="alert" className="text-sm text-caju-deep">
          {message}
        </p>
      )}
      {queue.canApproveStores && (
        <section aria-labelledby="lojas" className="flex flex-col gap-3">
          <h2 id="lojas" className="text-[19px] font-extrabold">
            Anunciantes ({queue.stores.length})
          </h2>
          {queue.stores.length ? (
            <ul className="flex flex-col gap-3">
              {queue.stores.map((s) => (
                <li
                  key={s.storeId}
                  data-testid="approval-store"
                  className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
                >
                  <div>
                    <p className="font-extrabold">{s.name}</p>
                    <p className="text-sm text-text-2">
                      {s.ownerName} · {s.city} · contrato aceito em{" "}
                      {dateFmt.format(s.acceptedAt)}
                    </p>
                    {s.kind && (
                      <p className="text-sm font-bold">
                        {s.kind === "cpf" ? "Pessoa física" : "Lojista"}
                      </p>
                    )}
                  </div>
                  {s.kind === "cpf" && (
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      {s.document.front && s.document.back ? (
                        (["front", "back"] as const).map((side) => (
                          <a
                            key={side}
                            href={`/api/v1/stores/${s.storeId}/document/${side}`}
                            target="_blank"
                            rel="noopener"
                            className="flex min-h-11 items-center font-bold text-caju-ink underline"
                          >
                            {side === "front"
                              ? "Ver frente do documento"
                              : "Ver verso do documento"}
                          </a>
                        ))
                      ) : (
                        <span className="rounded-full bg-warn-soft px-3 py-1 font-bold text-warn">
                          Documento ainda não enviado
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={
                        s.kind === "cpf" &&
                        !(s.document.front && s.document.back)
                      }
                      onClick={async () =>
                        done(await approveStoreAction({ storeId: s.storeId }))
                      }
                    >
                      Aprovar anunciante
                    </Button>
                    <RejectButton
                      onReject={async (reason) =>
                        done(await rejectStoreAction({ id: s.storeId, reason }))
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-text-2">Nenhum anunciante esperando.</p>
          )}
        </section>
      )}

      <section aria-labelledby="veiculos" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="veiculos" className="text-[19px] font-extrabold">
            Veículos ({queue.vehicles.length})
          </h2>
          {queue.vehicles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                onClick={() =>
                  setSelected(selected.length === all.length ? [] : all)
                }
              >
                {selected.length === all.length
                  ? "Desmarcar todos"
                  : "Marcar todos"}
              </Button>
              <Button
                disabled={!selected.length || busy}
                onClick={async () => {
                  setBusy(true);
                  done(await approveVehiclesAction({ vehicleIds: selected }));
                  setBusy(false);
                }}
              >
                Aprovar selecionados ({selected.length})
              </Button>
            </div>
          )}
        </div>
        {queue.vehicles.length ? (
          <ul className="grid gap-3 lg:grid-cols-2">
            {queue.vehicles.map((v) => (
              <li
                key={v.vehicleId}
                data-testid="approval-vehicle"
                className="flex flex-col overflow-hidden rounded-card border border-line bg-surface"
              >
                <div className="relative aspect-[16/9] bg-neutral-soft">
                  {v.coverPublicId && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrlFor(
                        cloudName,
                        v.coverPublicId,
                        IMAGE_WIDTHS.card,
                      )}
                      alt={v.title}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  )}
                  <span className="absolute right-2 bottom-2 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-bold text-white">
                    {v.photos} {v.photos === 1 ? "foto" : "fotos"}
                  </span>
                </div>
                <div className="flex flex-col gap-3 p-4">
                  <label className="flex min-h-11 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(v.vehicleId)}
                      onChange={() => toggle(v.vehicleId)}
                      aria-label={`Marcar ${v.title}`}
                      className="mt-1 size-5 flex-none accent-caju"
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-extrabold uppercase">
                          {v.title}
                        </span>
                        {v.priceCents !== null && (
                          <span className="shrink-0 font-extrabold">
                            {brlWhole(v.priceCents)}
                          </span>
                        )}
                      </span>
                      <span className="text-sm text-text-2">
                        {v.storeName}
                        {v.publishedAt &&
                          ` · enviado em ${dateFmt.format(v.publishedAt)}`}
                      </span>
                    </span>
                  </label>
                  <ul className="flex flex-col gap-1 text-sm">
                    {checklist(v).map(([ok, text]) => (
                      <li
                        key={text}
                        className={`flex items-center gap-2 ${ok ? "text-ok" : "text-caju-deep"}`}
                      >
                        <span
                          aria-hidden
                          className={`size-2 rounded-full ${ok ? "bg-ok" : "bg-caju-deep"}`}
                        />
                        {text}
                      </li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={async () =>
                        done(
                          await approveVehiclesAction({
                            vehicleIds: [v.vehicleId],
                          }),
                        )
                      }
                    >
                      Aprovar
                    </Button>
                    <RejectButton
                      label="Pedir ajuste"
                      onReject={async (reason) =>
                        done(
                          await rejectVehicleAction({
                            id: v.vehicleId,
                            reason,
                          }),
                        )
                      }
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nada esperando aprovação">
            Quando um anunciante publicar um veículo, ele aparece aqui.
          </EmptyState>
        )}
      </section>
    </div>
  );
}
