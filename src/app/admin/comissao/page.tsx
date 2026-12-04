import type { Metadata } from "next";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { RulesAdmin } from "@/domains/commission/components/rules-admin";
import { rulesView } from "@/domains/commission/service";
import { getDb } from "@/platform/db/client";
import { ReadOnlyNotice } from "@/ui/read-only-notice";

export const metadata: Metadata = { title: "Comissão | CajuGo" };

async function Content() {
  const { session, allowed, home } = await requireArea(
    "admin",
    "/admin/comissao",
  );
  if (!allowed) return <NoPermission home={home} />;
  const view = await rulesView({ db: getDb() }, session);
  return (
    <section className="flex flex-col gap-4 py-6 lg:max-w-3xl">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">
          Comissão
        </h1>
        <p className="text-sm text-text-2">
          Quanto a CajuGo ganha quando vende. O anunciante vê e aceita a regra
          de cada veículo ao publicar. Vale a mais específica: veículo,
          anunciante, faixa de preço e, por fim, a padrão.
        </p>
      </header>
      {!view.canEdit && (
        <ReadOnlyNotice>Só o admin altera a comissão.</ReadOnlyNotice>
      )}
      <RulesAdmin view={view} />
    </section>
  );
}

/** Regras da comissão da CajuGo (022, COM-FR-001, 002, COM-SEC-001). */
export default function Page() {
  return (
    <AreaPage>
      <Content />
    </AreaPage>
  );
}
