import Link from "next/link";
import { relativeTime } from "@/platform/br/relative-time";
import { Badge, type BadgeTone } from "@/ui/badge";
import { cn } from "@/ui/cn";
import { EmptyState } from "@/ui/empty-state";
import type { LeadStatus } from "@/domains/leads/status";
import type { DeskQueue } from "../service";
import { DESK_VIEWS, OPEN_STAGES, STAGE_LABEL, type DeskView } from "../stages";

export const STAGE_TONE: Record<LeadStatus, BadgeTone> = {
  new: "caju",
  contacting: "info",
  qualified: "info",
  negotiating: "warn",
  sold: "ok",
  lost: "neutral",
};

const href = (view: DeskView, stage: LeadStatus | null) => {
  const q = new URLSearchParams();
  if (view !== "mine") q.set("visao", view);
  if (stage) q.set("etapa", stage);
  const s = q.toString();
  return s ? `/atendimento?${s}` : "/atendimento";
};

const chip =
  "flex h-[34px] items-center gap-1.5 rounded-full border border-field bg-surface px-3.5 text-[13px] font-semibold group-aria-[current=page]:border-ink group-aria-[current=page]:bg-ink group-aria-[current=page]:text-white";

/** Fila [Atendimento] (ATD-FR-003, ATD-FR-008): Meus, Fila geral e Todos, por etapa. */
export function QueueView({ queue, now }: { queue: DeskQueue; now: Date }) {
  const views = (Object.keys(DESK_VIEWS) as DeskView[]).filter(
    (v) => v !== "all" || queue.canSeeAll,
  );
  const stages: LeadStatus[] =
    queue.view === "all" ? [...OPEN_STAGES, "sold", "lost"] : [...OPEN_STAGES];
  return (
    <section className="flex flex-col gap-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">
          Atendimento
        </h1>
        <p className="text-sm text-text-2">
          Interessados nos veículos anunciados. Assuma, chame no WhatsApp,
          qualifique e registre a venda.
        </p>
      </header>
      <nav aria-label="Visão da fila" className="flex flex-wrap gap-2">
        {views.map((v) => (
          <Link
            key={v}
            href={href(v, null)}
            aria-current={queue.view === v ? "page" : undefined}
            className="group flex h-11 items-center"
          >
            <span className={chip}>
              {DESK_VIEWS[v]}
              {v !== "all" && (
                <span className="opacity-60">{queue.counts[v]}</span>
              )}
            </span>
          </Link>
        ))}
      </nav>
      <nav
        aria-label="Filtrar por etapa"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0"
      >
        <Link
          href={href(queue.view, null)}
          aria-current={queue.stage === null ? "page" : undefined}
          className="group flex h-11 flex-none items-center"
        >
          <span className={chip}>Todas as etapas</span>
        </Link>
        {stages.map((s) => (
          <Link
            key={s}
            href={href(queue.view, s)}
            aria-current={queue.stage === s ? "page" : undefined}
            className="group flex h-11 flex-none items-center"
          >
            <span className={chip}>{STAGE_LABEL[s]}</span>
          </Link>
        ))}
      </nav>
      {queue.cards.length ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {queue.cards.map((c) => (
            <li key={c.id}>
              <Link
                href={`/atendimento/${c.id}`}
                data-testid="desk-card"
                className={cn(
                  "flex flex-col gap-2 rounded-card border bg-surface p-4",
                  c.late ? "border-[1.5px] border-caju" : "border-line",
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <strong className="truncate text-[15px] font-extrabold">
                    {c.buyerName ?? "Interessado"}
                  </strong>
                  <span className="shrink-0 text-xs text-text-3">
                    {relativeTime(c.createdAt, now)}
                  </span>
                </span>
                <span className="text-[13px] text-text-2">
                  {c.vehicleTitle} · {c.advertiserName}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  <Badge tone={STAGE_TONE[c.stage]} size="sm">
                    {c.stageLabel}
                  </Badge>
                  {queue.view === "all" && (
                    <Badge tone="neutral" size="sm">
                      {c.assignedName ?? "Fila geral"}
                    </Badge>
                  )}
                </span>
                {c.late && (
                  <span className="text-xs font-semibold text-caju-deep">
                    Sem atendimento há mais de 24 horas
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Nada por aqui">
          {queue.view === "queue"
            ? "Nenhum interessado esperando na fila geral."
            : "Quando chegar um interessado, ele aparece aqui."}
        </EmptyState>
      )}
    </section>
  );
}
