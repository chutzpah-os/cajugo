import { SectionCard } from "@/ui/section-card";
import type { SaleProgress } from "../service";

const day = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

/**
 * **Andamento da venda** no veículo do painel (025, EXC-FR-008, 010, 014): a situação,
 * a previsão com o histórico e os interessados numerados com as atualizações da equipe.
 */
export function SaleProgressView({ progress }: { progress: SaleProgress }) {
  return (
    <SectionCard title="Andamento da venda">
      <div className="flex flex-col gap-4 text-sm" data-testid="sale-progress">
        {!progress.approved ? (
          <p className="rounded-card bg-info-soft p-3 text-info">
            Aguardando a aprovação da CajuGo. Depois de aprovado, o veículo
            entra na vitrine e a equipe começa a atender os interessados.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-text-3">Previsão de venda</dt>
              <dd className="text-[15px] font-bold">
                {progress.forecastAt
                  ? `até ${day.format(progress.forecastAt)}`
                  : "em avaliação"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-3">Exclusividade até</dt>
              <dd className="text-[15px] font-bold">
                {progress.exclusiveUntil
                  ? day.format(progress.exclusiveUntil)
                  : "—"}
              </dd>
            </div>
          </dl>
        )}
        {progress.forecastHistory.length > 1 && (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-bold text-caju-ink">
              Mudanças na previsão
            </summary>
            <ul className="flex flex-col gap-1.5">
              {progress.forecastHistory.map((h) => (
                <li key={h.createdAt.toISOString()}>
                  {day.format(h.createdAt)}: até {day.format(h.forecastAt)}
                  {h.reason && ` · ${h.reason}`}
                </li>
              ))}
            </ul>
          </details>
        )}
        {progress.interested.length ? (
          <ul className="flex flex-col divide-y divide-line-2">
            {progress.interested.map((i) => (
              <li key={i.number} className="flex flex-col gap-1 py-2.5">
                <p className="flex items-baseline justify-between gap-2">
                  <strong>Interessado {i.number}</strong>
                  <span className="text-xs text-text-3">
                    {i.stageLabel} · {day.format(i.updatedAt)}
                  </span>
                </p>
                {i.updates.map((u) => (
                  <p
                    key={u.createdAt.toISOString()}
                    className="rounded-xl bg-bg px-3 py-2"
                  >
                    {u.body}
                    <span className="block text-xs text-text-3">
                      {day.format(u.createdAt)}
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        ) : (
          progress.approved && (
            <p className="text-text-2">
              Ainda sem interessados. A equipe CajuGo avisa aqui o que
              acontecer.
            </p>
          )
        )}
      </div>
    </SectionCard>
  );
}
