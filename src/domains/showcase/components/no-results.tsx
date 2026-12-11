import { AlertForm } from "@/domains/buyers/components/alert-form";
import { ButtonLink } from "@/ui/button";
import {
  filterHref,
  filtersToQuery,
  parseFilters,
  type Filters,
} from "../filters";
import type { ListSource } from "../list-source";

/** Só a marca escolhida; sem marca, a 1ª palavra de uma busca com mais de uma. */
function narrower(f: Filters): Record<string, string> | null {
  if (f.makes.length) return { marca: f.makes[0] };
  const words = f.q?.split(/\s+/) ?? [];
  return words.length > 1 ? { q: words[0] } : null;
}

/**
 * Busca sem resultado [12a] (SHW-FR-012). Com `alert` (vitrine ou descoberta),
 * oferece "Avisar quando chegar" (ALR-FR-001); o catálogo da loja não passa `alert`.
 */
export function NoResults({
  filters,
  basePath,
  alert,
}: {
  filters: Filters;
  basePath: string;
  /** Lista de onde vem o pedido de alerta: `source: null` é a vitrine. */
  alert?: { source: ListSource };
}) {
  const hint = narrower(filters);
  const term = filters.q?.trim();
  return (
    <div data-testid="no-results" className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3 px-2 py-4 text-center">
        <span
          aria-hidden
          className="flex size-16 items-center justify-center rounded-card bg-caju-soft text-caju-deep"
        >
          <svg
            viewBox="0 0 24 24"
            width="26"
            height="26"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M8 11h6M20 20l-3.5-3.5" />
          </svg>
        </span>
        <p className="text-[19px] font-extrabold">
          {term ? `Nenhum veículo para “${term}”` : "Nenhum veículo encontrado"}
        </p>
        <p className="text-sm text-text-2">
          Tente tirar algum filtro ou buscar só pela marca.
        </p>
        <div className="flex w-full max-w-sm flex-col gap-2 pt-2">
          <ButtonLink href={basePath} variant="ghost" block>
            Limpar filtros
          </ButtonLink>
          {hint && (
            <ButtonLink
              href={filterHref(basePath, parseFilters(hint))}
              variant="soft"
              block
            >
              Buscar só por {hint.marca ?? hint.q}
            </ButtonLink>
          )}
        </div>
      </div>
      {alert && (
        <div className="rounded-card border border-line bg-surface p-4">
          <AlertForm source={alert.source} query={filtersToQuery(filters)} />
        </div>
      )}
    </div>
  );
}
