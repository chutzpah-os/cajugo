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
  const code = new URLSearchParams(view.signupUrl.split("?")[1] ?? "").get(
    "codigo",
  );
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-5 px-4 py-6">
        {view.referrerName && (
          <p
            data-testid="referral-from"
            className="flex items-center gap-3 rounded-card bg-caju-soft p-3 text-sm text-caju-deep"
          >
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-white"
            >
              {view.referrerName.slice(0, 2).toUpperCase()}
            </span>
            <span>
              <strong>{view.referrerName}</strong> indicou a CajuGo para você.
            </span>
          </p>
        )}
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] leading-tight font-extrabold tracking-[-0.02em]">
            Quer vender seu veículo? A gente vende pra você.
          </h1>
          <p className="text-[15px] text-text-2">
            Você anuncia, a equipe CajuGo atende e negocia. Sem mensalidade.
          </p>
        </div>
        <section className="flex flex-col gap-3 rounded-card border border-ink bg-surface p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[19px] font-extrabold">Anúncio CajuGo</h2>
            <p className="text-[17px] font-extrabold">
              R$ 0
              <span className="text-xs font-semibold text-text-3">
                /mensalidade
              </span>
            </p>
          </div>
          <ul className="flex flex-col gap-2 text-sm">
            {PLAN.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span aria-hidden className="font-extrabold text-ok">
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
          <ButtonLink href={view.signupUrl} block>
            Quero anunciar meu veículo
          </ButtonLink>
        </section>
        {code && (
          <p className="text-center text-xs text-text-3">
            Código <code className="font-mono font-bold text-ink">{code}</code>{" "}
            aplicado automaticamente.
          </p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
