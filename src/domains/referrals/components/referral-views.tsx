import { REFERRAL_FLAT_CENTS } from "../flat";
import Link from "next/link";
import { brl, brlWhole } from "@/platform/br/money";
import { Badge, type BadgeTone } from "@/ui/badge";
import { ButtonLink } from "@/ui/button";
import { CopyLine } from "@/ui/copy-line";
import { EmptyState } from "@/ui/empty-state";
import type { ReferralItem, ReferralPanel, ReferralStatus } from "../service";

const brDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
});

const STATUS: Record<ReferralStatus, [string, BadgeTone]> = {
  waiting: ["Aguardando", "info"],
  paid: ["Paga", "ok"],
  ended: ["Encerrada", "neutral"],
  invalid: ["Não válida", "neutral"],
};

/** Linha de cada indicação (026): o prêmio ganho ou o que falta para ganhar. */
const DETAIL: Record<ReferralStatus, (earnedCents: number) => string> = {
  waiting: () =>
    `Ganha ${brlWhole(REFERRAL_FLAT_CENTS)} quando o 1º veículo for aprovado`,
  paid: (cents) => `Você ganhou ${brl(cents)}`,
  ended: () => "Saiu antes de anunciar, sem prêmio",
  invalid: () => "Não rende prêmio",
};

/** Código, link, Copiar e WhatsApp [8a]/[9d] (IND-FR-001, 002, 015). */
export function ReferralShare({ panel }: { panel: ReferralPanel }) {
  if (!panel.enabled)
    return (
      <p role="status" className="rounded-card bg-neutral-soft p-4 text-sm">
        O Caju Indica está pausado no momento. Suas indicações já feitas
        continuam valendo.
      </p>
    );
  const message = `Quer vender seu veículo? A CajuGo vende pra você, sem mensalidade: ${panel.url}`;
  return (
    <section className="flex flex-col overflow-hidden rounded-card border border-line bg-surface">
      {/* Chamada em amarelo sobre o escuro, como [8a] e [9d]. */}
      <div className="flex flex-col gap-1 bg-ink p-4">
        <h2 className="text-[21px] leading-tight font-extrabold text-castanha">
          Ganhe {brlWhole(REFERRAL_FLAT_CENTS)} por indicação que der certo
        </h2>
        <p className="text-sm text-on-dark-2">
          Quando a CajuGo aprova o anunciante e o primeiro veículo dele entra na
          vitrine. Uma vez por anunciante.
        </p>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <CopyLine label="Seu código" value={panel.code} />
        <CopyLine label="Seu link" value={panel.url} />
        <ButtonLink
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          variant="whatsapp"
          block
        >
          Enviar pelo WhatsApp
        </ButtonLink>
      </div>
    </section>
  );
}

/** "Como funciona" do Caju Indica. */
export function HowItWorks() {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-[17px] font-extrabold">Como funciona</h2>
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-text-2">
        <li>Mande o seu link para quem quer vender um veículo.</li>
        <li>A pessoa anuncia com o seu código.</li>
        <li>
          Quando a CajuGo aprova e o primeiro veículo entra na vitrine, você
          ganha {brlWhole(REFERRAL_FLAT_CENTS)}.
        </li>
      </ol>
    </section>
  );
}

/** Indicações com filtros [8b]/[9d] (IND-FR-005, 017): só o nome da loja e o status. */
export function ReferralList({
  basePath,
  filter,
  counts,
  items,
}: {
  basePath: string;
  filter: string;
  counts: { all: number; paid: number; waiting: number };
  items: ReferralItem[];
}) {
  const filters = [
    ["todas", "Todas", counts.all],
    ["pagas", "Pagas", counts.paid],
    ["aguardando", "Aguardando", counts.waiting],
  ] as const;
  if (!counts.all)
    return (
      <EmptyState title="Nenhuma indicação ainda">
        Envie o seu link: quem se cadastrar com ele aparece aqui.
      </EmptyState>
    );
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Filtrar indicações" className="flex flex-wrap gap-2">
        {filters.map(([value, label, n]) => (
          <Link
            key={value}
            href={value === "todas" ? basePath : `${basePath}?filtro=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={`inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold ${
              filter === value
                ? "border-ink bg-ink text-white"
                : "border-field bg-surface text-ink"
            }`}
          >
            {label}
            <span className="opacity-60">{n}</span>
          </Link>
        ))}
      </nav>
      {items.length ? (
        <ul className="flex flex-col gap-2">
          {items.map((item, i) => {
            const [label, tone] = STATUS[item.status];
            return (
              <li
                key={`${item.store}-${i}`}
                data-testid="referral-item"
                className="flex items-center justify-between gap-2 rounded-card border border-line bg-surface px-4 py-3"
              >
                <span className="text-sm">
                  <strong className="block">{item.store}</strong>
                  {DETAIL[item.status](item.earnedCents)}
                </span>
                <Badge tone={tone}>{label}</Badge>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-text-2">Nenhuma indicação neste filtro.</p>
      )}
    </div>
  );
}

/** Movimentações (crédito ou saldo), da mais recente. */
export function Movements({
  items,
}: {
  items: { label: string; amountCents: number; date: Date; note?: string }[];
}) {
  if (!items.length)
    return <p className="text-sm text-text-2">Nenhuma movimentação ainda.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface">
      {items.map((m, i) => (
        <li
          key={i}
          className="flex items-center justify-between gap-2 px-4 py-3 text-sm"
        >
          <span>
            <strong className="block">{m.label}</strong>
            <span className="text-text-2">
              {brDate.format(new Date(m.date))}
              {m.note ? ` · ${m.note}` : ""}
            </span>
          </span>
          <span className="font-bold whitespace-nowrap">
            + {brl(m.amountCents)}
          </span>
        </li>
      ))}
    </ul>
  );
}
