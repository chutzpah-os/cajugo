/**
 * Contrato de anúncio com exclusividade (spec 025). O texto é um rascunho até a revisão
 * jurídica (D5); trocar o texto muda a versão, e o aceite guarda a versão aceita.
 */
export const CONTRACT_VERSION = "2026-12-04";

/** Resumo mostrado antes do aceite (EXC-FR-001). */
export const CONTRACT_SUMMARY = [
  "A CajuGo anuncia, atende os interessados, negocia e vende os veículos que você cadastrar.",
  "Cada veículo fica com a CajuGo por 30 dias a contar de quando entra na vitrine. Nesse prazo, só a CajuGo vende.",
  "A meta é vender em 15 dias, e pode levar até 30. Não é promessa: se não vender em 30 dias, a exclusividade daquele veículo acaba.",
  "Não tem mensalidade. A CajuGo ganha uma comissão quando vende, na regra que você aceita ao publicar cada veículo.",
  "Se você vender o veículo por conta própria enquanto ele está com a CajuGo, ou depois para alguém que a CajuGo atendeu (até 90 dias), a comissão é devida.",
  "Quem fala com os interessados é a equipe CajuGo. O contato deles não é repassado.",
] as const;

/**
 * Dias de exclusividade (025, D2) e da previsão de venda inicial: começa no fim da
 * exclusividade (EXC-FR-015); a meta de 15 dias aparece só nos textos, não como prazo.
 */
export const EXCLUSIVE_DAYS = 30;
export const FORECAST_DAYS = EXCLUSIVE_DAYS;
