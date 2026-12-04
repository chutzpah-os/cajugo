import type { Metadata } from "next";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { can } from "@/domains/auth/service";
import { SubscriptionsAdmin } from "@/domains/billing/components/subscriptions-admin";
import { subscriptionsView } from "@/domains/billing/service";
import { getDb } from "@/platform/db/client";
import { getSettings } from "@/domains/settings/service";

export const metadata: Metadata = { title: "Assinaturas | CajuGo" };

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { session, allowed, home } = await requireArea(
    "admin",
    "/admin/assinaturas",
  );
  if (!allowed || !can(session, "subscriptions.view"))
    return <NoPermission home={home} />;
  // Sem mensalidade (025, D4): a tela fica, desligada, para quando voltar a cobrar.
  const settings = await getSettings(getDb());
  if (!settings.membership_required)
    return (
      <section className="flex flex-col gap-3 py-6">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">
          Assinaturas
        </h1>
        <p className="rounded-card border border-line bg-surface p-4 text-sm text-text-2">
          A mensalidade está desligada: os anunciantes não pagam assinatura e a
          CajuGo ganha a comissão de cada venda. Para voltar a cobrar, ligue
          “Cobrar mensalidade” nas regras da Conta.
        </p>
      </section>
    );
  const view = await subscriptionsView(
    { db: getDb() },
    session,
    await searchParams,
  );
  return <SubscriptionsAdmin view={view} />;
}

/** Assinaturas do admin [4b] (SUB-FR-011, 012, 013): sem cache. */
export default function Page(props: PageProps<"/admin/assinaturas">) {
  return (
    <AreaPage>
      <Content searchParams={props.searchParams} />
    </AreaPage>
  );
}
