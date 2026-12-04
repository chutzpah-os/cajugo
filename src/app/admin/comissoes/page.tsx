import type { Metadata } from "next";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { commissionsAdmin } from "@/domains/commission/charges";
import { CommissionsAdmin } from "@/domains/commission/components/commission-views";
import { getDb } from "@/platform/db/client";

export const metadata: Metadata = { title: "Comissões | CajuGo" };

async function Content({
  searchParams,
}: {
  searchParams: PageProps<"/admin/comissoes">["searchParams"];
}) {
  const { session, allowed, home } = await requireArea(
    "admin",
    "/admin/comissoes",
  );
  if (!allowed) return <NoPermission home={home} />;
  const { situacao } = await searchParams;
  const view = await commissionsAdmin(
    { db: getDb() },
    session,
    typeof situacao === "string" ? situacao : "all",
  );
  return (
    <section className="flex flex-col gap-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">
          Comissões
        </h1>
        <p className="text-sm text-text-2">
          O que a CajuGo ganhou em cada venda. Marque como paga quando o Pix
          cair na conta.
        </p>
      </header>
      <CommissionsAdmin {...view} />
    </section>
  );
}

/** Comissões da CajuGo (022, COM-FR-005, 008). */
export default function Page(props: PageProps<"/admin/comissoes">) {
  return (
    <AreaPage>
      <Content searchParams={props.searchParams} />
    </AreaPage>
  );
}
