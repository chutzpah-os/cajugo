"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { brlWhole } from "@/platform/br/money";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { CopyLine } from "@/ui/copy-line";
import { EmptyState } from "@/ui/empty-state";
import { SectionCard } from "@/ui/section-card";
import {
  confirmCajugoSaleAction,
  contestCajugoSaleAction,
  markCommissionPaidAction,
} from "../charge-actions";
import type {
  AdminCommission,
  CommissionFilter,
  StoreCommission,
} from "../charges";
import type { CajugoSale } from "../service";

const day = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

/** "Comissões a pagar" na Conta do anunciante (022, COM-FR-005), com a chave Pix. */
export function StoreCommissions({
  items,
  pix,
}: {
  items: StoreCommission[];
  pix: { key: string; type: string; beneficiary: string } | null;
}) {
  if (!items.length) return null;
  return (
    <SectionCard title="Comissões a pagar">
      <div className="flex flex-col gap-3" data-testid="store-commissions">
        <ul className="flex flex-col divide-y divide-line-2">
          {items.map((c) => (
            <li key={c.saleId} className="flex flex-col gap-0.5 py-2.5 text-sm">
              <p className="flex justify-between gap-2">
                <strong>{c.vehicleTitle}</strong>
                <strong>{brlWhole(c.commissionCents)}</strong>
              </p>
              <p className={c.overdue ? "text-caju-deep" : "text-text-2"}>
                Venda de {brlWhole(c.finalPriceCents)}
                {c.dueAt &&
                  ` · ${c.overdue ? "venceu em" : "vence em"} ${day.format(c.dueAt)}`}
              </p>
            </li>
          ))}
        </ul>
        {pix ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-text-2">
              Pague por Pix na chave da CajuGo ({pix.beneficiary}). A equipe
              confere e dá baixa. Comissão vencida há mais de 15 dias tira os
              seus veículos da vitrine até o pagamento.
            </p>
            <CopyLine label="Chave Pix" value={pix.key} />
          </div>
        ) : (
          <p className="text-sm text-text-2">
            A chave Pix da CajuGo aparece aqui assim que for configurada.
          </p>
        )}
      </div>
    </SectionCard>
  );
}

/** Venda da CajuGo no veículo do painel: confirmar ou contestar (022, COM-FR-004). */
export function CajugoSaleBox({ sale }: { sale: CajugoSale }) {
  const router = useRouter();
  const [contest, setContest] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const done = (r: {
    ok: boolean;
    message?: string;
    errors?: Record<string, string>;
  }) => {
    if (!r.ok) return setMessage(r.errors?.note ?? r.message ?? null);
    router.refresh();
  };
  return (
    <SectionCard title="Venda pela CajuGo">
      <div className="flex flex-col gap-3 text-sm" data-testid="cajugo-sale">
        <p>
          Vendido por <strong>{brlWhole(sale.finalPriceCents)}</strong> ·
          comissão <strong>{brlWhole(sale.commissionCents)}</strong> (
          {sale.termsText}).
        </p>
        {sale.status === "to_confirm" || sale.status === "contested" ? (
          <>
            {sale.status === "contested" && (
              <p className="text-warn">
                Você contestou. A CajuGo vai entrar em contato.
              </p>
            )}
            {contest ? (
              <div className="flex flex-col gap-2">
                <label className="flex flex-col gap-1 text-[13px] font-semibold">
                  O que não está certo?
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={500}
                    rows={3}
                    className="rounded-input border border-field p-3 text-[15px] font-normal"
                  />
                </label>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={async () =>
                      done(
                        await contestCajugoSaleAction({
                          saleId: sale.saleId,
                          note,
                        }),
                      )
                    }
                  >
                    Enviar contestação
                  </Button>
                  <Button
                    size="sm"
                    variant="soft"
                    onClick={() => setContest(false)}
                  >
                    Voltar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={async () =>
                    done(await confirmCajugoSaleAction({ saleId: sale.saleId }))
                  }
                >
                  Confirmar venda e comissão
                </Button>
                {sale.status === "to_confirm" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setContest(true)}
                  >
                    Contestar
                  </Button>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-text-2">
            {sale.status === "paid"
              ? "Comissão paga. Obrigado!"
              : "Venda confirmada. A comissão está em Conta › Comissões a pagar."}
          </p>
        )}
        {message && (
          <p role="alert" className="text-caju-deep">
            {message}
          </p>
        )}
      </div>
    </SectionCard>
  );
}

const FILTER_LABELS: [CommissionFilter, string][] = [
  ["all", "Todas"],
  ["to_confirm", "A confirmar"],
  ["contested", "Contestadas"],
  ["to_pay", "A pagar"],
  ["paid", "Pagas"],
];

/** Lista **Comissões** do admin (022, COM-FR-008). */
export function CommissionsAdmin({
  filter,
  items,
  toReceiveCents,
  canMarkPaid,
}: {
  filter: CommissionFilter;
  items: AdminCommission[];
  toReceiveCents: number;
  canMarkPaid: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-2">
        A receber:{" "}
        <strong className="text-ink">{brlWhole(toReceiveCents)}</strong>
      </p>
      <nav aria-label="Filtrar comissões" className="flex flex-wrap gap-2">
        {FILTER_LABELS.map(([f, label]) => (
          <Link
            key={f}
            href={
              f === "all"
                ? "/admin/comissoes"
                : `/admin/comissoes?situacao=${f}`
            }
            aria-current={filter === f ? "page" : undefined}
            className="group flex h-11 items-center"
          >
            <span className="flex h-[34px] items-center rounded-full border border-field bg-surface px-3.5 text-[13px] font-semibold group-aria-[current=page]:border-ink group-aria-[current=page]:bg-ink group-aria-[current=page]:text-white">
              {label}
            </span>
          </Link>
        ))}
      </nav>
      {items.length ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {items.map((c) => (
            <li
              key={c.saleId}
              data-testid="admin-commission"
              className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4 text-sm"
            >
              <p className="flex items-start justify-between gap-2">
                <strong className="text-[15px]">{c.vehicleTitle}</strong>
                <Badge
                  size="sm"
                  tone={
                    c.overdue
                      ? "caju"
                      : c.status === "paid"
                        ? "ok"
                        : c.status === "contested"
                          ? "warn"
                          : "info"
                  }
                >
                  {c.overdue ? "Vencida" : c.statusLabel}
                </Badge>
              </p>
              <p className="text-text-2">
                {c.storeName} · venda de {brlWhole(c.finalPriceCents)} ·
                comissão{" "}
                <strong className="text-ink">
                  {brlWhole(c.commissionCents)}
                </strong>
              </p>
              <p className="text-xs text-text-3">
                Vendeu: {c.soldBy} · {day.format(c.createdAt)}
                {c.dueAt && ` · vence ${day.format(c.dueAt)}`}
              </p>
              {c.contestNote && (
                <p className="rounded-xl bg-warn-soft px-3 py-2 text-warn">
                  Contestação: {c.contestNote}
                </p>
              )}
              {canMarkPaid && c.status === "to_pay" && (
                <Button
                  size="sm"
                  className="self-start"
                  disabled={busy === c.saleId}
                  onClick={async () => {
                    setBusy(c.saleId);
                    await markCommissionPaidAction({ saleId: c.saleId });
                    setBusy(null);
                    router.refresh();
                  }}
                >
                  Marcar como paga
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Nenhuma comissão aqui">
          Quando a equipe CajuGo registrar uma venda, a comissão aparece aqui.
        </EmptyState>
      )}
    </div>
  );
}
