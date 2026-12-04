import type { Metadata } from "next";
import { AreaLayout } from "@/domains/auth/components/area-layout";
import type { Identity, NavCounts } from "@/domains/auth/components/area-shell";
import { accountMenu } from "@/domains/auth/service";
import { deskCount } from "@/domains/desk/service";
import { getDb } from "@/platform/db/client";

/** Card da pessoa na sidebar do desktop (012). */
const identity: Identity = async (session) => {
  const me = await accountMenu(getDb(), session);
  return me ? { name: me.fullName, caption: "Atendimento CajuGo" } : null;
};

/** Contador da Fila: os meus abertos (vendedor) ou a fila geral (admin). */
const navCounts: NavCounts = async (session) => ({
  "/atendimento": await deskCount(getDb(), session),
});

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout area="atendimento" identity={identity} navCounts={navCounts}>
      {children}
    </AreaLayout>
  );
}
