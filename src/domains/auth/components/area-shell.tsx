import { getDb } from "@/platform/db/client";
import { getSettings } from "@/domains/settings/service";
import type { ReactNode } from "react";
import { PanelNav, type SidebarIdentity } from "@/ui/panel-nav";
import { requireArea } from "../guards";
import { accountMenu, rememberPanel } from "../service";
import { PANEL_LABEL } from "../labels";
import { AREA_NAV } from "../navigation";
import type { Area } from "../permissions";
import { noticesCount } from "@/domains/notices/service";
import type { AreaNavItem as NavItem } from "../navigation";
import { can } from "../service";
import type { Session } from "@/platform/http/session";
import { AccountMenu } from "./account-menu";

const AREA_ROOT: Record<Area, string> = {
  painel: "/painel",
  indica: "/indica",
  admin: "/admin",
  atendimento: "/atendimento",
};

/** Contadores do menu por endereço (ex.: `/admin/alertas` → 2), vindos da rota. */
export type NavCounts = (session: Session) => Promise<Record<string, number>>;

/** Alerta no topo da área, montado pela rota (ex.: fatura do lojista, 011). */
export type Banner = (session: Session) => Promise<ReactNode>;

/** Card da sidebar do desktop [15b] (a loja, a pessoa), montado pela rota (012). */
export type Identity = (session: Session) => Promise<SidebarIdentity | null>;

/** Itens que a pessoa pode abrir, com os contadores que a rota passou. */
async function visibleNav(
  items: NavItem[] | undefined,
  session: Session,
  navCounts?: NavCounts,
): Promise<NavItem[] | undefined> {
  if (!items) return items;
  const membership = items.some((i) => i.membershipOnly)
    ? (await getSettings(getDb())).membership_required
    : true;
  const allowedItems = items.filter(
    (i) =>
      (!i.permission || can(session, i.permission)) &&
      (!i.membershipOnly || membership),
  );
  const counts = navCounts ? await navCounts(session) : {};
  // Avisos não dispensados no item "Avisos" do menu (012): é o único lugar deles.
  const avisos = items.find((i) => i.href.endsWith("/avisos"));
  if (avisos) counts[avisos.href] = await noticesCount(getDb(), session);
  return allowedItems.map((item) => {
    const i: NavItem = {
      href: item.href,
      label: item.label,
      mobile: item.mobile,
    };
    return counts[i.href] !== undefined ? { ...i, count: counts[i.href] } : i;
  });
}

/**
 * Moldura das áreas logadas (DESIGN.md §3, 012):
 * - celular: o cabeçalho é da página (escuro ou claro); a moldura põe o avatar com o
 *   menu da conta no canto dele, o alerta da fatura logo abaixo e a barra inferior
 *   fixa; os avisos ficam só na tela Avisos do menu (012);
 * - desktop: a sidebar escura com o logo, a identidade, os itens com contadores e a
 *   conta no pé.
 * A página sempre renderiza e checa a própria permissão (AUT-FR-012).
 */
export async function AreaShell({
  area,
  navCounts,
  banner: renderBanner,
  identity: renderIdentity,
  children,
}: {
  area: Area;
  navCounts?: NavCounts;
  banner?: Banner;
  identity?: Identity;
  children: ReactNode;
}) {
  const { session, allowed } = await requireArea(area, AREA_ROOT[area]);
  // Abrir a área pelo endereço também conta como último painel (AUT-FR-006).
  if (allowed) await rememberPanel(getDb(), session, area);
  // Menu só para quem tem a área; sem permissão, nada da área aparece.
  const nav = allowed
    ? await visibleNav(AREA_NAV[area], session, navCounts)
    : undefined;
  const banner = allowed && renderBanner ? await renderBanner(session) : null;
  const identity =
    allowed && renderIdentity ? await renderIdentity(session) : null;
  const me = await accountMenu(getDb(), session);
  const account = {
    fullName: me?.fullName ?? "Conta",
    // Ex-vendedor da Rede Caju (024) entra pelo Caju Indica: um painel por nome.
    panels: session.roles
      .map((r) => ({ role: r, label: PANEL_LABEL[r] }))
      .filter((p, i, all) => all.findIndex((x) => x.label === p.label) === i),
    activeRole: session.activeRole,
  };
  const lightHeader = area === "admin";

  return (
    <div className="flex w-full flex-1 flex-col lg:pl-60">
      {nav && (
        <PanelNav
          items={nav}
          identity={identity}
          tag={area === "admin" ? "Admin" : undefined}
          footer={<AccountMenu {...account} variant="sidebar" />}
        />
      )}
      <div className="relative mx-auto flex w-full max-w-[480px] flex-1 flex-col px-4 pb-44 md:max-w-3xl lg:max-w-6xl lg:px-8 lg:pt-6 lg:pb-10">
        <div className="absolute top-[22px] right-4 z-10 lg:hidden">
          <AccountMenu
            {...account}
            variant={lightHeader ? "avatar-light" : "avatar-dark"}
          />
        </div>
        {/* O cabeçalho da página vem primeiro, os avisos logo abaixo (012). */}
        <main className="flex min-w-0 flex-1 flex-col *:order-2 [&>[data-header]]:order-0 [&>[data-notices]]:order-1 [&>[data-updates]]:order-3">
          {/* Alerta que pede ação (fatura) logo abaixo do cabeçalho. */}
          <div data-notices className="flex flex-col empty:hidden">
            {banner}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
