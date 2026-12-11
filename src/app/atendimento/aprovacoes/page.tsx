import type { Metadata } from "next";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { can } from "@/domains/auth/service";
import { ApprovalsView } from "@/domains/listing/components/approvals-view";
import { approvalQueue } from "@/domains/listing/service";
import { cloudName } from "@/platform/cloudinary/cloudinary";
import { getDb } from "@/platform/db/client";

export const metadata: Metadata = { title: "Aprovações | CajuGo" };

async function Content() {
  const { session, allowed, home } = await requireArea(
    "atendimento",
    "/atendimento/aprovacoes",
  );
  if (!allowed || !can(session, "approvals.manage"))
    return <NoPermission home={home} />;
  const queue = await approvalQueue({ db: getDb() }, session);
  return (
    <section className="flex flex-col gap-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">
          Aprovações
        </h1>
        <p className="text-sm text-text-2">
          O que você aprova entra na vitrine. Aprove um a um ou marque vários.
        </p>
      </header>
      <ApprovalsView queue={queue} cloudName={cloudName()} />
    </section>
  );
}

/** Aprovações do vendedor interno: os veículos da carteira dele (025, EXC-FR-013). */
export default function Page() {
  return (
    <AreaPage>
      <Content />
    </AreaPage>
  );
}
