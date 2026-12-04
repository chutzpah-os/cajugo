import type { Metadata } from "next";
import { AreaLayout } from "@/domains/auth/components/area-layout";
import type { Banner, NavCounts } from "@/domains/auth/components/area-shell";
import { can } from "@/domains/auth/service";
import { deskCount } from "@/domains/desk/service";
import { getDb } from "@/platform/db/client";
import { BackLink } from "@/ui/back-link";

/** Contador da Fila: os meus abertos (vendedor) ou a fila geral (admin). */
const navCounts: NavCounts = async (session) => ({
  "/atendimento": await deskCount(getDb(), session),
});

/** Admin volta ao painel dele pela seta (pedido do dono, 2026-12-04); sem cartão de nome. */
const banner: Banner = async (session) =>
  can(session, "leads.assign") ? (
    <BackLink href="/admin" label="o painel admin" />
  ) : null;

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout area="atendimento" navCounts={navCounts} banner={banner}>
      {children}
    </AreaLayout>
  );
}
