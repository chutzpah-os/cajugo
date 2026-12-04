import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { LeadDetail } from "@/domains/desk/components/lead-detail";
import { deskLead } from "@/domains/desk/service";
import { getDb } from "@/platform/db/client";

export const metadata: Metadata = { title: "Atendimento | CajuGo" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, allowed, home } = await requireArea(
    "atendimento",
    `/atendimento/${id}`,
  );
  if (!allowed) return <NoPermission home={home} />;
  const lead = await deskLead({ db: getDb() }, session, id).catch(() => null);
  if (!lead) notFound();
  return (
    <section className="flex flex-col gap-4 py-6">
      <Link
        href="/atendimento"
        className="flex min-h-11 items-center self-start text-sm font-semibold text-text-2"
      >
        ← Fila
      </Link>
      <LeadDetail lead={lead} now={new Date()} />
    </section>
  );
}

/** Um atendimento: interessado, anunciante, etapas e venda (021). */
export default function Page(props: PageProps<"/atendimento/[id]">) {
  return (
    <AreaPage>
      <Content params={props.params} />
    </AreaPage>
  );
}
