import type { Metadata } from "next";
import { AreaLayout } from "@/domains/auth/components/area-layout";
import type {
  Banner,
  Identity,
  NavCounts,
} from "@/domains/auth/components/area-shell";
import { storeIdentity } from "@/domains/stores/service";
import { BillingAlertBanner } from "@/domains/billing/components/billing-alert";
import { billingAlert } from "@/domains/billing/service";
import { newLeadsCount } from "@/domains/leads/service";
import { getDb } from "@/platform/db/client";
import { can } from "@/domains/auth/service";
import { ContractStep } from "@/domains/listing/components/contract-step";
import { contractStatus } from "@/domains/listing/service";
import { DocumentStep } from "@/domains/stores/components/document-step";
import { documentStatus } from "@/domains/stores/documents";

/** "Leads" com o número de leads novos da loja, sem cache (LED-FR-011, LED-NFR-003). */
const navCounts: NavCounts = async (session) => ({
  "/painel/leads": await newLeadsCount(getDb(), session),
});

/**
 * Contrato de exclusividade de quem já anunciava (025, EXC-FR-003): aparece no topo de
 * todas as telas até o lojista aceitar; depois, o documento da pessoa física (023) e
 * o alerta da fatura [12f] (011).
 */
const banner: Banner = async (session) => {
  if (session.storeId && can(session, "billing.manage")) {
    const contract = await contractStatus({ db: getDb() }, session);
    if (!contract.accepted && !contract.membershipRequired)
      return (
        <div className="pt-4">
          <ContractStep
            rejectedReason={contract.rejectedReason}
            next="/painel/veiculos"
          />
        </div>
      );
    // Pessoa física: depois do contrato, o documento com foto (023, PFA-FR-002).
    const document = await documentStatus(getDb(), session);
    if (document.required && (!document.front || !document.back))
      return (
        <div className="pt-4">
          <DocumentStep
            sent={{ front: document.front, back: document.back }}
            rejectedReason={contract.rejectedReason}
          />
        </div>
      );
  }
  return (
    <BillingAlertBanner alert={await billingAlert({ db: getDb() }, session)} />
  );
};

/** Card da loja na sidebar do desktop [15b]: nome e "Plano Catálogo · status" (012). */
const identity: Identity = async (session) => storeIdentity(getDb(), session);

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AreaLayout
      area="painel"
      navCounts={navCounts}
      banner={banner}
      identity={identity}
    >
      {children}
    </AreaLayout>
  );
}
