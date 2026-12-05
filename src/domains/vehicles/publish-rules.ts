import type { VehicleTypeSlug } from "@/domains/showcase/vehicle-types";
import { hasFipe, REQUIRED_MESSAGE, TYPE_SPECS } from "./type-specs";

/**
 * O que um veículo precisa ter para ficar publicado (VEH-FR-009), por tipo (014,
 * TIP-FR-015): identificação pela FIPE ou escrita, km quando o tipo tem, câmbio e
 * combustível quando são do tipo, o campo principal do tipo e o preço. Sem dependência
 * de servidor: a tela usa as mesmas mensagens antes de existir rascunho.
 */
type Rule = readonly [field: string, message: string];

const FIPE_IDENTIFICATION: Rule[] = [
  ["fipeBrandId", "Escolha a marca."],
  ["fipeModelId", "Escolha o modelo e a versão."],
  ["fipeYearId", "Escolha o ano modelo."],
];
const WRITTEN_IDENTIFICATION: Rule[] = [
  ["make", "Informe a marca."],
  ["model", "Informe o modelo."],
];
const OPTIONAL_BY_TYPE: Rule[] = [
  ["mileageKm", "Informe a quilometragem."],
  ["transmission", "Escolha o câmbio."],
  ["fuel", "Escolha o combustível."],
];

export function publishRequired(type: VehicleTypeSlug): Rule[] {
  const spec = TYPE_SPECS[type];
  const fields: readonly string[] = spec.fields;
  return [
    ...(hasFipe(type) ? FIPE_IDENTIFICATION : WRITTEN_IDENTIFICATION),
    ["yearManufacture", "Informe o ano de fabricação."],
    ...OPTIONAL_BY_TYPE.filter(([f]) => fields.includes(f)),
    ...(spec.required
      ? [[spec.required, REQUIRED_MESSAGE[spec.required]!] as const]
      : []),
    ["priceCents", "Informe o preço."],
  ];
}

/** Carro, o tipo de quem ainda não escolheu (a tela antes do 1º rascunho). */
export const PUBLISH_REQUIRED = publishRequired("carro");

export const PHOTO_REQUIRED = "Envie pelo menos 1 foto.";
