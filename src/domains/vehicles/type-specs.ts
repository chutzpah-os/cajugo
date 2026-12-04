import type { VehicleTypeSlug } from "@/domains/showcase/vehicle-types";

/**
 * Ficha de cada tipo de veículo (014, TIP-FR-004, 005, 015, 022): quais campos o
 * cadastro [2a] mostra, o campo principal exigido para publicar, de onde vêm marca e
 * modelo, se o tipo usa horas no lugar de km e os filtros do tipo na vitrine.
 * Módulo puro: vale na tela, no schema do servidor e na página do veículo.
 */

/** Campos da ficha que variam por tipo (as colunas de `vehicles`). */
export type SpecField =
  | "mileageKm"
  | "transmission"
  | "fuel"
  | "body"
  | "displacementCc"
  | "starter"
  | "axles"
  | "traction"
  | "loadCapacityKg"
  | "passengers"
  | "hoursUsed"
  | "powerHp"
  | "machineCategory"
  | "seats"
  | "beds"
  | "bodyMake"
  | "rangeKm"
  | "motorW"
  | "wheelSize";

/** Origem de marca e modelo (TIP-FR-005): a tabela FIPE do tipo ou a lista CajuGo. */
export type BrandSource =
  "fipe:cars" | "fipe:motorcycles" | "fipe:trucks" | "catalog";

/** Filtros próprios do tipo na vitrine (TIP-FR-007). */
export type TypeFilter = "km" | "cambio" | "cilindrada" | "horas" | "tracao";

export type TypeSpec = {
  fields: readonly SpecField[];
  /** Campo principal exigido para publicar (TIP-FR-015); `null` = só o de sempre. */
  required: SpecField | null;
  brandSource: BrandSource;
  filters: readonly TypeFilter[];
};

const CAR: TypeSpec = {
  fields: ["mileageKm", "transmission", "fuel", "body"],
  required: null,
  brandSource: "fipe:cars",
  filters: ["km", "cambio"],
};

const MOTORCYCLE: TypeSpec = {
  fields: ["mileageKm", "fuel", "displacementCc", "starter"],
  required: "displacementCc",
  brandSource: "fipe:motorcycles",
  filters: ["km", "cilindrada"],
};

export const TYPE_SPECS: Record<VehicleTypeSlug, TypeSpec> = {
  carro: CAR,
  suv: CAR,
  picape: CAR,
  minivan: { ...CAR, fields: [...CAR.fields, "seats"] },
  van: {
    fields: ["mileageKm", "transmission", "fuel", "seats"],
    required: "seats",
    brandSource: "fipe:cars",
    filters: ["km", "cambio"],
  },
  moto: MOTORCYCLE,
  scooter: MOTORCYCLE,
  triciclo: MOTORCYCLE,
  quadriciclo: { ...MOTORCYCLE, brandSource: "catalog" },
  caminhao: {
    fields: [
      "mileageKm",
      "transmission",
      "fuel",
      "axles",
      "traction",
      "loadCapacityKg",
    ],
    required: "axles",
    brandSource: "fipe:trucks",
    filters: ["km", "tracao"],
  },
  // Chassi pela FIPE de caminhões; a carroceria vem da lista CajuGo (TIP-FR-019).
  onibus: {
    fields: [
      "mileageKm",
      "transmission",
      "fuel",
      "axles",
      "traction",
      "passengers",
      "bodyMake",
    ],
    required: "axles",
    brandSource: "fipe:trucks",
    filters: ["km", "tracao"],
  },
  carretas: {
    fields: ["axles", "loadCapacityKg"],
    required: "axles",
    brandSource: "catalog",
    filters: [],
  },
  maquinas: {
    fields: ["hoursUsed", "powerHp", "traction", "machineCategory", "fuel"],
    required: "hoursUsed",
    brandSource: "catalog",
    filters: ["horas", "tracao"],
  },
  motorhome: {
    fields: ["mileageKm", "transmission", "fuel", "seats", "beds"],
    required: "seats",
    brandSource: "catalog",
    filters: ["km", "cambio"],
  },
  "bicicleta-eletrica": {
    fields: ["rangeKm", "motorW", "wheelSize"],
    required: null,
    brandSource: "catalog",
    filters: [],
  },
};

export const typeSpec = (type: VehicleTypeSlug) => TYPE_SPECS[type];

/** O tipo tem quilometragem (e a exige para publicar, como hoje)? */
export const usesKm = (type: VehicleTypeSlug) =>
  TYPE_SPECS[type].fields.includes("mileageKm");

/** Máquinas: horas de uso no lugar da km, no card e na ficha (TIP-FR-006). */
export const usesHours = (type: VehicleTypeSlug) =>
  TYPE_SPECS[type].fields.includes("hoursUsed");

/** Tem referência FIPE e o selo "Abaixo da FIPE" (TIP-FR-005)? */
export const hasFipe = (type: VehicleTypeSlug) =>
  TYPE_SPECS[type].brandSource !== "catalog";

export const STARTERS = {
  electric: "Elétrica",
  kick: "Pedal",
  both: "Elétrica e pedal",
} as const;

export const TRACTIONS = ["4x2", "4x4", "6x2", "6x4", "8x2", "8x4"] as const;

export const MACHINE_CATEGORIES = {
  escavadeira: "Escavadeira",
  retroescavadeira: "Retroescavadeira",
  "pa-carregadeira": "Pá carregadeira",
  motoniveladora: "Motoniveladora",
  "rolo-compactador": "Rolo compactador",
  guindaste: "Guindaste",
  empilhadeira: "Empilhadeira",
  "caminhao-basculante": "Caminhão basculante",
  outra: "Outra",
} as const;

/** Rótulo e unidade de cada campo, na tela e na ficha da página [1b] (TIP-FR-006). */
export const FIELD_LABELS: Record<SpecField, { label: string; unit?: string }> =
  {
    mileageKm: { label: "Quilometragem", unit: "km" },
    transmission: { label: "Câmbio" },
    fuel: { label: "Combustível" },
    body: { label: "Carroceria" },
    displacementCc: { label: "Cilindrada", unit: "cc" },
    starter: { label: "Partida" },
    axles: { label: "Eixos" },
    traction: { label: "Tração" },
    loadCapacityKg: { label: "Capacidade de carga", unit: "kg" },
    passengers: { label: "Passageiros" },
    hoursUsed: { label: "Horas de uso", unit: "h" },
    powerHp: { label: "Potência", unit: "cv" },
    machineCategory: { label: "Categoria" },
    seats: { label: "Lugares" },
    beds: { label: "Camas" },
    bodyMake: { label: "Carroceria (marca)" },
    rangeKm: { label: "Autonomia", unit: "km" },
    motorW: { label: "Potência do motor", unit: "W" },
    wheelSize: { label: "Aro" },
  };

/** Mensagem do campo principal que falta para publicar (TIP-FR-015). */
export const REQUIRED_MESSAGE: Partial<Record<SpecField, string>> = {
  displacementCc: "Informe a cilindrada.",
  axles: "Informe o número de eixos.",
  hoursUsed: "Informe as horas de uso.",
  seats: "Informe o número de lugares.",
};
