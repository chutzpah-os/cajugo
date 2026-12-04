import type { VehicleTypeSlug } from "@/domains/showcase/vehicle-types";

/**
 * Marcas e modelos sem FIPE (014, TIP-FR-005, TIP-FR-019): a lista da CajuGo, no
 * código, com as mais procuradas primeiro (anexos da spec). Modelo fora da lista é
 * escrito em "Outro"; quadriciclo, motorhome, carretas e bicicleta elétrica têm a marca
 * e o modelo escritos no MVP (lista na fase 2).
 */

/** Modelos por marca, na ordem do anexo; lista vazia = modelo escrito. */
export type BrandCatalog = Readonly<Record<string, readonly string[]>>;

const MACHINES: BrandCatalog = {
  Caterpillar: ["416F2", "420F2", "924K", "320 GC", "140K"],
  JCB: ["3CX", "4CX", "422ZX", "JS200"],
  "Case Construction": ["580N", "580SN", "621G", "CX220C", "845C"],
  "New Holland Construction": ["B95B", "B110B", "W130", "E215C"],
  Komatsu: ["WB146", "PC200", "WA200", "GD555"],
  "Volvo CE": ["BL60", "L60H", "EC220D"],
  "John Deere": [],
  XCMG: [],
  LiuGong: [],
  SANY: [],
  Randon: ["RD406", "RK406"],
  Hyster: [],
  "Toyota Material Handling": [],
  Still: [],
  Clark: [],
};

/** Carroceria do ônibus (o chassi vem da FIPE de caminhões, TIP-FR-019). */
export const BUS_BODIES: BrandCatalog = {
  Marcopolo: [
    "Paradiso G8 1050",
    "Paradiso G8 1200",
    "Paradiso G8 1350",
    "Paradiso G8 1600 LD",
    "Paradiso G8 1800 DD",
    "Viaggio G8 900",
    "Viaggio G8 1050",
    "Torino",
    "Senior",
    "Volare V8",
    "Volare W9",
    "Volare Fly 10",
  ],
  Caio: ["Apache Vip", "Millennium", "Foz Super", "Giro 3600", "Solar"],
  Comil: ["Campione", "Invictus", "Svelto", "Versatile", "Piá"],
  Busscar: [
    "Vissta Buss 340",
    "Vissta Buss 360",
    "Vissta Buss 400",
    "El Buss 340",
    "Urbanuss",
  ],
  Mascarello: ["Roma 350", "Roma 370", "Gran Via", "Gran Micro"],
  Neobus: ["New Road N10", "New Road N12", "Mega", "Thunder"],
  Induscar: ["Apache", "Millennium"],
};

/** Tipos com marca da lista CajuGo; os ausentes têm marca e modelo escritos. */
export const CATALOG_BRANDS: Partial<Record<VehicleTypeSlug, BrandCatalog>> = {
  maquinas: MACHINES,
};

/**
 * Marcas mais procuradas de cada tipo com FIPE, na ordem do anexo (TIP-FR-019): vêm
 * antes das outras na lista de marcas do cadastro.
 */
export const POPULAR_BRANDS: Partial<
  Record<VehicleTypeSlug, readonly string[]>
> = {
  moto: [
    "Honda",
    "Yamaha",
    "Shineray",
    "Dafra",
    "Haojue",
    "Bajaj",
    "BMW Motorrad",
    "Kawasaki",
    "Suzuki",
    "Triumph",
    "Ducati",
    "Harley-Davidson",
    "Royal Enfield",
    "KTM",
    "Zontes",
    "Kymco",
    "Hisun",
  ],
  caminhao: [
    "Mercedes-Benz",
    "Volkswagen Caminhões e Ônibus",
    "Volvo",
    "Scania",
    "Iveco",
    "DAF",
    "Ford Trucks",
    "Agrale",
    "Foton",
    "Shacman",
  ],
  onibus: [
    "Mercedes-Benz",
    "Volkswagen Caminhões e Ônibus",
    "Volvo",
    "Scania",
    "Iveco",
    "Agrale",
  ],
};
POPULAR_BRANDS.scooter = POPULAR_BRANDS.moto;
POPULAR_BRANDS.triciclo = POPULAR_BRANDS.moto;

/** Marcas da lista CajuGo do tipo, na ordem do anexo; vazia = escritas. */
export const catalogBrands = (type: VehicleTypeSlug): string[] =>
  Object.keys(CATALOG_BRANDS[type] ?? {});

/** Modelos da marca na lista CajuGo; vazia = modelo escrito em "Outro". */
export const catalogModels = (
  type: VehicleTypeSlug,
  brand: string,
): string[] => [...(CATALOG_BRANDS[type]?.[brand] ?? [])];

/** Ordena as marcas da FIPE com as mais procuradas do tipo primeiro, nessa ordem. */
export function sortByPopularity<T extends { name: string }>(
  type: VehicleTypeSlug,
  brands: readonly T[],
): T[] {
  const popular = POPULAR_BRANDS[type] ?? [];
  const rank = (name: string) => {
    const i = popular.findIndex((p) => p.toLowerCase() === name.toLowerCase());
    return i < 0 ? popular.length : i;
  };
  return [...brands].sort(
    (a, b) =>
      rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, "pt-BR"),
  );
}
