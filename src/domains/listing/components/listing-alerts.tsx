import { ALERT_LABEL, type ListingAlert } from "../service";
import { ForecastForm } from "./forecast-form";

const day = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

/**
 * Avisos da equipe no topo do Atendimento (025, EXC-FR-011, 017): veículos sem
 * previsão, com a previsão vencida ou com a exclusividade acabando.
 */
export function ListingAlerts({ alerts }: { alerts: ListingAlert[] }) {
  if (!alerts.length) return null;
  return (
    <section
      aria-labelledby="avisos-equipe"
      data-testid="listing-alerts"
      className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
    >
      <h2 id="avisos-equipe" className="text-[17px] font-extrabold">
        Veículos para olhar ({alerts.length})
      </h2>
      <ul className="flex flex-col divide-y divide-line-2">
        {alerts.map((a) => (
          <li
            key={`${a.vehicleId}-${a.kind}`}
            className="flex flex-col gap-2 py-3"
          >
            <p className="text-sm">
              <span className="font-bold text-caju-deep">
                {ALERT_LABEL[a.kind]}
              </span>{" "}
              · {a.title} · {a.storeName}
              {a.date && ` · ${day.format(a.date)}`}
            </p>
            {a.kind !== "exclusive_ending" && (
              <ForecastForm
                vehicleId={a.vehicleId}
                forecastAt={a.kind === "no_forecast" ? null : a.date}
                exclusiveUntil={null}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
