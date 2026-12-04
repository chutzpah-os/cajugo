import type { Metadata } from "next";
import { AreaPage } from "@/domains/auth/components/area-layout";
import { NoPermission } from "@/domains/auth/components/no-permission";
import { requireArea } from "@/domains/auth/guards";
import { QueueView } from "@/domains/desk/components/queue-view";
import { deskQueue } from "@/domains/desk/service";
import { getDb } from "@/platform/db/client";
import { can } from "@/domains/auth/service";
import { ListingAlerts } from "@/domains/listing/components/listing-alerts";
import { listingAlerts } from "@/domains/listing/service";

export const metadata: Metadata = { title: "Atendimento | CajuGo" };

async function Content({
  searchParams,
}: {
  searchParams: PageProps<"/atendimento">["searchParams"];
}) {
  const { session, allowed, home } = await requireArea(
    "atendimento",
    "/atendimento",
  );
  if (!allowed) return <NoPermission home={home} />;
  const { visao, etapa } = await searchParams;
  const queue = await deskQueue({ db: getDb() }, session, {
    view: visao ?? "mine",
    stage: etapa ?? null,
  }).catch(() => deskQueue({ db: getDb() }, session, { view: "mine" }));
  // Avisos da carteira: sem previsão, previsão vencida, exclusividade acabando (025).
  const alerts = can(session, "approvals.manage")
    ? await listingAlerts({ db: getDb() }, session)
    : [];
  return (
    <>
      <QueueView queue={queue} now={new Date()} />
      <ListingAlerts alerts={alerts} />
    </>
  );
}

/** Fila do Atendimento CajuGo (021, ATD-FR-003, ATD-FR-008). */
export default function Page(props: PageProps<"/atendimento">) {
  return (
    <AreaPage>
      <Content searchParams={props.searchParams} />
    </AreaPage>
  );
}
