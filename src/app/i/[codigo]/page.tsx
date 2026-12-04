import { SiteFooter } from "@/ui/site-footer";
import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { cachedLanding } from "@/domains/referrals/current";
import { ButtonLink } from "@/ui/button";

/** Rota bloqueante: o código não gerado no build é lido sem `<Suspense>`. */
export const instant = false;

/** Valor de validação do build (guia do Next com Cache Components): nunca é um código. */
export function generateStaticParams() {
  return [{ codigo: "__build__" }];
}

/** Página pessoal de quem indica: fora da busca (IND-FR-003). */
export const metadata: Metadata = {
  title: "Indicação para anunciar na CajuGo",
  description:
    "Você anuncia e a CajuGo vende, sem mensalidade. A gente só ganha quando a venda sai.",
  robots: { index: false, follow: true },
};

const PLAN = [
  "Sem mensalidade",
  "Quem atende os interessados é a nossa equipe",
  "Comissão só quando a gente vende",
  "Meta de vender em 15 dias (até 30)",
];

/** Landing do link de indicação [8c] (IND-FR-003). */
export default async function ReferralLanding({
  params,
}: PageProps<"/i/[codigo]">) {
  const { codigo } = await params;
  const view = await cachedLanding(codigo);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-5 px-4 py-6">
        {view.referrerName && (
          <p
            data-testid="referral-from"
            className="self-start rounded-badge bg-caju-soft px-3 py-1 text-sm font-bold text-caju-deep"
          >
            Indicação de {view.referrerName}
          </p>
        )}
        <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.02em]">
          Quer vender seu veículo? A gente vende pra você.
        </h1>
        <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
          <p className="text-sm font-bold text-text-2">Como funciona</p>
          <p className="text-[30px] font-extrabold">
            R$ 0
            <span className="text-base font-semibold text-text-2">
              {" "}
              de mensalidade
            </span>
          </p>
          <ul className="flex flex-col gap-1 text-sm text-text-2">
            {PLAN.map((item) => (
              <li key={item}>✓ {item}</li>
            ))}
          </ul>
          <ButtonLink href={view.signupUrl} block>
            Quero anunciar meu veículo
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
