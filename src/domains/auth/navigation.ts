import type { NavItem } from "@/ui/panel-nav";
import type { Area, Permission } from "./permissions";

/** Item do menu; `permission` esconde o item de quem não pode abrir a tela. */
export type AreaNavItem = NavItem & {
  permission?: Permission;
  /** Só aparece com a mensalidade ligada (regra **Cobrar mensalidade**, 025). */
  membershipOnly?: boolean;
};

/**
 * Menu de cada área (PRD §6 › Navegação). `mobile`: os 4 da barra inferior;
 * o computador mostra todos na barra lateral [15c].
 */
export const AREA_NAV: Partial<Record<Area, AreaNavItem[]>> = {
  painel: [
    {
      href: "/painel/veiculos",
      label: "Veículos",
      mobile: true,
      permission: "vehicles.manage",
    },
    {
      href: "/painel/leads",
      label: "Leads",
      mobile: true,
      permission: "leads.view",
    },
    {
      href: "/painel/loja",
      label: "Minha loja",
      mobile: true,
      permission: "store.edit",
    },
    {
      href: "/painel/conta",
      label: "Conta",
      mobile: true,
      permission: "billing.manage",
    },
    { href: "/painel/avisos", label: "Avisos" },
  ],
  rede: [
    { href: "/rede-caju", label: "Início", mobile: true },
    { href: "/rede-caju/extrato", label: "Extrato", mobile: true },
    { href: "/rede-caju/conta", label: "Conta", mobile: true },
    { href: "/rede-caju/avisos", label: "Avisos", mobile: true },
  ],
  indica: [
    { href: "/indica", label: "Início", mobile: true },
    { href: "/indica/avisos", label: "Avisos", mobile: true },
  ],
  atendimento: [
    { href: "/atendimento", label: "Fila", mobile: true },
    {
      href: "/atendimento/anunciantes/novo",
      label: "Novo anunciante",
      mobile: true,
      permission: "advertisers.register",
    },
    {
      href: "/atendimento/aprovacoes",
      label: "Aprovações",
      mobile: true,
      permission: "approvals.manage",
    },
  ],
  admin: [
    { href: "/admin", label: "Painel", mobile: true },
    { href: "/atendimento", label: "Atendimento" },
    {
      href: "/admin/aprovacoes",
      label: "Aprovações",
      permission: "approvals.manage",
    },
    { href: "/admin/lojas", label: "Lojas", mobile: true },
    { href: "/admin/comissoes", label: "Comissões" },
    { href: "/admin/comissao", label: "Regras de comissão" },
    {
      href: "/admin/assinaturas",
      label: "Assinaturas",
      mobile: true,
      membershipOnly: true,
    },
    {
      href: "/admin/pagamentos",
      label: "Pagamentos Pix",
      membershipOnly: true,
    },
    { href: "/admin/veiculos", label: "Veículos" },
    {
      href: "/admin/denuncias",
      label: "Denúncias",
      permission: "admin.moderate",
    },
    { href: "/admin/alertas", label: "Alertas", permission: "alerts.notify" },
    {
      href: "/admin/contatos",
      label: "Contatos",
      permission: "contacts.handle",
    },
    // Rede Caju encerrada (024): sem cadastro novo; a tela fica para o histórico e os pagamentos já confirmados.
    { href: "/admin/vendedores", label: "Rede Caju (encerrada)" },
    { href: "/admin/indica", label: "Caju Indica" },
    { href: "/admin/conta", label: "Conta", mobile: true },
    { href: "/admin/log", label: "Log" },
    { href: "/admin/avisos", label: "Avisos" },
  ],
};
