import { BackLink } from "@/ui/back-link";
import type { Metadata } from "next";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { can } from "@/domains/auth/service";
import { NewStoreForm } from "@/domains/stores/components/new-store-form";
import { appUrl } from "@/platform/http/urls";

export const metadata: Metadata = { title: "Novo anunciante | CajuGo" };

async function Content() {
  const { session, allowed, home } = await requireArea(
    "atendimento",
    "/atendimento/anunciantes/novo",
  );
  if (!allowed || !can(session, "advertisers.register"))
    return <NoPermission home={home} />;
  return (
    <section className="flex flex-col gap-4 py-6 lg:max-w-2xl">
      <BackLink href="/atendimento" label="a fila" />
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">
          Novo anunciante
        </h1>
        <p className="text-sm text-text-2">
          Cadastre a pessoa física ou o lojista. A conta nasce com senha
          temporária e o anunciante fica na sua carteira.
        </p>
      </header>
      <NewStoreForm appHost={new URL(appUrl()).host} />
    </section>
  );
}

/** Cadastro de anunciante pelo vendedor interno (021, ATD-FR-007). */
export default function Page() {
  return (
    <AreaPage>
      <Content />
    </AreaPage>
  );
}
