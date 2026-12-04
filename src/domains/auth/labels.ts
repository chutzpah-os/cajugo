import type { Role } from "@/platform/http/session";

/** Nome de cada papel/painel na tela (GLOSSARY.md). */
export const PANEL_LABEL: Record<Role, string> = {
  store_owner: "Minha loja",
  store_staff: "Loja",
  // Rede Caju encerrada (024): o ex-vendedor segue indicando pelo Caju Indica.
  seller: "Caju Indica",
  referrer: "Caju Indica",
  admin: "Admin",
  support: "Suporte",
  sales: "Atendimento",
};

/** Endereço de entrada de cada painel (o painel decide a tela inicial). */
export const PANEL_HREF: Record<Role, string> = {
  store_owner: "/painel",
  store_staff: "/painel",
  seller: "/indica",
  referrer: "/indica",
  admin: "/admin",
  support: "/admin",
  sales: "/atendimento",
};
