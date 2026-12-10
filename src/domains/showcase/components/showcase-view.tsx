import Link from "next/link";
import type { ReactNode } from "react";
import type { Metadata } from "next";
import { cloudName } from "@/platform/cloudinary/cloudinary";
import { IMAGE_WIDTHS, imageUrlFor } from "@/platform/cloudinary/urls";
import {
  breadcrumbJsonLd,
  itemListJsonLd,
  websiteJsonLd,
} from "@/platform/seo/catalog";
import { JsonLd, pageMetadata } from "@/platform/seo/seo";
import { ButtonLink } from "@/ui/button";
import { cachedFacets } from "../current";
import { SHOWCASE_PATH, filtersToQuery, type Filters } from "../filters";
import type { SearchResult } from "../service";
import { FiltersSheet } from "./filters-sheet";
import { SearchBox } from "./search-box";
import { SellPitch } from "./sell-pitch";
import { ShowcasePanel } from "./showcase-panel";
import { ConditionList, TypeChip, TypeList } from "./type-strip";
import { vehicleType, type VehicleTypeSlug } from "../vehicle-types";
import { CatalogView, showcaseCount } from "./catalog-view";
import type { MakeOption } from "./filters-form";
import { FiltersSide } from "./filters-side";
import { NoResults } from "./no-results";
import { SortSelect } from "./sort-select";

const TITLE = "Veículos novos e usados à venda";
/** A vitrine, ou a página do tipo quando há tipo (`/motos`, 014). */
const basePathOf = (f: Filters) =>
  f.type ? vehicleType(f.type).path : SHOWCASE_PATH;

const CONDITION_TITLE = {
  novo: "Veículos novos à venda",
  usado: "Veículos usados à venda",
} as const;

/** Título da lista: o do tipo, o do estado (novo, usado), os dois juntos ou o geral. */
function titleOf(f: Filters): string {
  if (f.type && f.condition) {
    const title = vehicleType(f.type).title;
    // "Motos novas e usadas à venda" → "Motos" e o gênero do adjetivo.
    const feminine = title.includes(" novas ");
    const noun = title.split(feminine ? " novas" : " novos")[0];
    const word = {
      novo: feminine ? "novas" : "novos",
      usado: feminine ? "usadas" : "usados",
    }[f.condition];
    return `${noun} ${word} à venda`;
  }
  if (f.type) return vehicleType(f.type).title;
  if (f.condition) return CONDITION_TITLE[f.condition];
  return TITLE;
}

/**
 * Metadados da vitrine ou da página do tipo, com ou sem filtros: canônica sempre o
 * endereço sem filtros (SEO.md) e fora do Google quando a lista vem vazia
 * (SHW-FR-001, SHW-FR-012).
 */
export function showcaseMetadata(
  result: SearchResult,
  filters?: Filters,
): Metadata {
  const cover = result.items[0]?.coverPublicId;
  const type = filters?.type ? vehicleType(filters.type) : null;
  const meta = pageMetadata({
    title: type ? type.title : TITLE,
    description: `Encontre ${type ? type.label.toLowerCase() : "veículos"} novos e usados das melhores lojas, com preço, fotos e atendimento da equipe CajuGo.`,
    path: type ? type.path : SHOWCASE_PATH,
    image: cover
      ? imageUrlFor(cloudName(), cover, IMAGE_WIDTHS.full)
      : undefined,
  });
  return result.total
    ? meta
    : { ...meta, robots: { index: false, follow: true } };
}

/** Vitrine CajuGo [1a]: `/` pré-renderizada e `/vitrine` com filtros (ADR 0013). */
export async function ShowcaseView({
  filters,
  result,
  promo,
}: {
  filters: Filters;
  result: SearchResult;
  /** Faixa do Caju Indica entre a lista e o rodapé (010, pedido do dono, 2026-11-25). */
  promo?: ReactNode;
}) {
  const { makes, cities, types } = await cachedFacets("showcase", filters.type);
  const filtered = filtersToQuery({ ...filters, type: undefined }) !== "";
  const type = filters.type ? vehicleType(filters.type) : null;
  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 pb-8 md:max-w-3xl lg:max-w-none lg:px-8 lg:pb-0">
      <JsonLd data={websiteJsonLd()} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Início", path: "/" },
          { name: "Veículos", path: SHOWCASE_PATH },
          ...(type ? [{ name: type.label, path: type.path }] : []),
        ])}
      />
      {result.total > 0 && (
        <JsonLd data={itemListJsonLd(result.items.map((c) => c.path))} />
      )}
      <CatalogView
        title={titleOf(filters)}
        count={
          result.total || filtered
            ? showcaseCount(result.total, result.stores)
            : ""
        }
        result={result}
        filters={filters}
        source={null}
        cloudName={cloudName()}
        showStore
        toolbarOnDesktop
        toolbar={
          <div className="flex flex-col gap-3 lg:mx-auto lg:w-full lg:max-w-5xl">
            <ShowcasePanel
              search={
                <ShowcaseSearch
                  filters={filters}
                  makes={makes}
                  cities={cities}
                  total={result.total}
                  types={types}
                />
              }
              sell={<SellPitch />}
            />
          </div>
        }
        sidebar={
          // Sempre no desktop, mesmo sem veículo: a página não perde a estrutura.
          <FiltersSide
            types
            typeCounts={types}
            filters={filters}
            makes={makes}
            cities={cities}
            total={result.total}
            basePath={basePathOf(filters)}
            source={null}
          />
        }
        sort={
          result.total > 1 ? (
            <SortSelect filters={filters} basePath={basePathOf(filters)} />
          ) : undefined
        }
        empty={
          filtered ? (
            <NoResults
              filters={filters}
              basePath={basePathOf(filters)}
              alert={{ source: null }}
            />
          ) : (
            <EmptyShowcase filters={filters} />
          )
        }
      />
      {promo && (
        <div className="border-t border-line py-8 lg:-mx-8 lg:px-8 lg:py-12">
          <div className="lg:mx-auto lg:max-w-5xl">{promo}</div>
        </div>
      )}
    </main>
  );
}

/** Aba Buscar: a busca e a faixa de tipos (sem tipo) ou a barra de filtros. */
function ShowcaseSearch({
  filters,
  makes,
  cities,
  total,
  types,
}: {
  filters: Filters;
  makes: MakeOption[];
  cities: MakeOption[];
  total: number;
  types: Partial<Record<VehicleTypeSlug, number>>;
}) {
  return (
    <>
      <SearchBox
        filters={filters}
        basePath={basePathOf(filters)}
        hidden={[
          ...new URLSearchParams(
            filtersToQuery({ ...filters, q: undefined, type: undefined }),
          ),
        ]}
      />
      <FiltersSheet
        lead={<TypeChip filters={filters} basePath={basePathOf(filters)} />}
        top={
          <>
            <TypeList
              filters={filters}
              basePath={basePathOf(filters)}
              id="tipo-folha"
              counts={types}
            />
            <ConditionList
              filters={filters}
              basePath={basePathOf(filters)}
              id="condicao-folha"
            />
          </>
        }
        filters={filters}
        makes={makes}
        cities={cities}
        total={total}
        basePath={basePathOf(filters)}
        source={null}
      />
    </>
  );
}

/**
 * Vitrine sem nenhum veículo (sem filtro, ou só com o tipo): fala com quem quer
 * comprar; o convite à loja fica num link discreto (pedido do dono, 2026-11-25).
 */
function EmptyShowcase({ filters }: { filters: Filters }) {
  const type = filters.type ? vehicleType(filters.type) : null;
  // "Motos novas e usadas à venda" → "Motos": o substantivo do título do tipo.
  const noun = type
    ? type.title.split(type.title.includes(" novas ") ? " novas" : " novos")[0]
    : "Veículos";
  const feminine = type?.title.includes(" novas ") ?? false;
  return (
    <div
      data-testid="empty-showcase"
      className="flex flex-col items-start gap-3 rounded-card border border-line bg-surface p-6"
    >
      <p className="text-[19px] font-extrabold">
        Ainda não há {noun.toLowerCase()}{" "}
        {feminine ? "anunciadas" : "anunciados"}{" "}
        {type ? "na CajuGo" : "pelas lojas"}
      </p>
      <p className="text-sm text-text-2">
        Assim que as lojas cadastrarem,{" "}
        {feminine ? "elas aparecem" : "eles aparecem"} aqui. Volte em breve.
      </p>
      {type && (
        <ButtonLink href={SHOWCASE_PATH} variant="ghost">
          Ver todos os veículos
        </ButtonLink>
      )}
      <Link
        href="/conheca/lojistas"
        className="mt-1 inline-flex min-h-11 items-center text-[13px] text-text-3 underline underline-offset-2"
      >
        Tem veículo para vender? Anuncie aqui
      </Link>
    </div>
  );
}
