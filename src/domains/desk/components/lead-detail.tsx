import { brlWhole } from "@/platform/br/money";
import { relativeTime } from "@/platform/br/relative-time";
import { Badge } from "@/ui/badge";
import { ButtonLink } from "@/ui/button";
import { SectionCard } from "@/ui/section-card";
import type { DeskLead } from "../service";
import { ForecastForm } from "@/domains/listing/components/forecast-form";
import { LeadDesk } from "./lead-desk";
import { STAGE_TONE } from "./queue-view";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

/** Tela de um atendimento (ATD-FR-004, 005, 006, 008). */
export function LeadDetail({ lead, now }: { lead: DeskLead; now: Date }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-2">
          <h1 className="text-[24px] font-extrabold tracking-[-0.02em]">
            {lead.buyer?.name ?? "Interessado"}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-2">
            <Badge tone={STAGE_TONE[lead.stage]}>{lead.stageLabel}</Badge>
            {lead.lostReason && <span>{lead.lostReason}</span>}
            <span>chegou {relativeTime(lead.createdAt, now)}</span>
            <span>· {lead.assigned?.name ?? "Fila geral"}</span>
          </div>
        </header>

        <SectionCard title="Interessado">
          {lead.buyer ? (
            <div className="flex flex-col gap-3">
              <dl className="grid gap-2 text-[15px]">
                {lead.buyer.phone && (
                  <div>
                    <dt className="text-xs text-text-3">WhatsApp</dt>
                    <dd className="font-semibold">+{lead.buyer.phone}</dd>
                  </div>
                )}
                {lead.buyer.email && (
                  <div>
                    <dt className="text-xs text-text-3">E-mail</dt>
                    <dd className="font-semibold">{lead.buyer.email}</dd>
                  </div>
                )}
              </dl>
              {lead.buyer.message && (
                <p className="rounded-xl bg-bg px-3.5 py-3 text-sm whitespace-pre-line">
                  {lead.buyer.message}
                </p>
              )}
              {lead.buyer.whatsappUrl && (
                <ButtonLink
                  href={lead.buyer.whatsappUrl}
                  variant="whatsapp"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Chamar no WhatsApp
                </ButtonLink>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-2">
              Assuma o atendimento para ver o contato.
            </p>
          )}
        </SectionCard>

        <SectionCard title="Veículo e anunciante">
          <div className="flex flex-col gap-3 text-[15px]">
            <p>
              <strong>{lead.vehicle.title}</strong>
              {lead.vehicle.priceCents !== null &&
                ` · ${brlWhole(lead.vehicle.priceCents)}`}
            </p>
            <p className="text-sm text-text-2">
              {lead.advertiser.name} · {lead.advertiser.ownerName}
            </p>
            {lead.can.note && lead.vehicle.status === "published" && (
              <ForecastForm
                vehicleId={lead.vehicle.id}
                forecastAt={lead.vehicle.forecastAt}
                exclusiveUntil={lead.vehicle.exclusiveUntil}
              />
            )}
            {lead.sale && (
              <p className="text-sm font-semibold text-ok">
                Vendido por {brlWhole(lead.sale.finalPriceCents)}
              </p>
            )}
            {lead.advertiser.whatsappUrl && (
              <ButtonLink
                href={lead.advertiser.whatsappUrl}
                variant="ghost"
                target="_blank"
                rel="noopener noreferrer"
              >
                Falar com o anunciante
              </ButtonLink>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Histórico">
          {lead.events.length ? (
            <ol className="flex flex-col gap-3" data-testid="desk-history">
              {lead.events.map((e) => (
                <li key={e.id} className="flex flex-col gap-0.5">
                  <span className="text-[15px]">
                    {e.text}
                    {e.forAdvertiser && (
                      <span className="ml-2 text-xs font-bold text-caju-ink">
                        · o anunciante vê
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-text-3">
                    {e.authorName ?? "CajuGo"} · {dateTime.format(e.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-text-2">Nada registrado ainda.</p>
          )}
        </SectionCard>
      </div>
      <aside className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 lg:sticky lg:top-6">
        <LeadDesk lead={lead} />
      </aside>
    </div>
  );
}
