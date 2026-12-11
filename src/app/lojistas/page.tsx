import { SiteFooter } from "@/ui/site-footer";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { appUrl } from "@/platform/http/urls";
import { JsonLd, pageMetadata } from "@/platform/seo/seo";
import { ButtonLink } from "@/ui/button";

const TITLE = "Venda seu veículo com a CajuGo, sem mensalidade";
const DESCRIPTION =
  "Você anuncia e a CajuGo vende: atende quem tem interesse, mostra o veículo, negocia e fecha. Não tem mensalidade. A gente só ganha quando vende.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/lojistas",
});

const BENEFITS = [
  [
    "Um Especialista CajuGo para você, 24 horas",
    "Você tem um especialista só seu, e cada comprador tem o dele. Nada de curioso no seu WhatsApp: quem se interessa fala com a gente, a qualquer hora.",
  ],
  [
    "Venda com segurança",
    "Quem negocia é gente contratada pela CajuGo. A gente tem um nome a zelar.",
  ],
  [
    "Meta de 15 dias",
    "A gente busca vender cada veículo em 15 dias, e pode levar até 30, contados de quando ele entra na vitrine. É meta, não promessa: se não vender em 30 dias, a exclusividade daquele veículo acaba.",
  ],
  [
    "Você vê tudo pelo painel",
    "Quantas pessoas se interessaram, quem foi ver o carro e as propostas que chegaram.",
  ],
] as const;

const PLAN = [
  "Sem mensalidade",
  "Comissão só quando a gente vende",
  "Contrato de exclusividade com a CajuGo",
  "CPF: 1 veículo por vez · CNPJ: quantos quiser",
  "Até 20 fotos por veículo",
];

const FAQ = [
  [
    "Quanto custa?",
    "Para anunciar, nada. Quando a gente vende, cobra uma comissão sobre o valor da venda. Você vê quanto é antes de publicar.",
  ],
  [
    "Por que exclusividade?",
    "Porque a gente vai trabalhar pela sua venda: anúncio, atendimento, visita e negociação. A exclusividade vale por 30 dias desde que o veículo entra na vitrine. Se a gente não vender nesse prazo, ela acaba e você fica livre para vender como quiser.",
  ],
  [
    "Eu falo com quem tem interesse?",
    "Não. Quem atende é a nossa equipe, pelo WhatsApp da CajuGo. Isso evita golpe e te poupa tempo. O que acontece aparece no seu painel.",
  ],
  [
    "Preciso ter CNPJ?",
    "Não. Com CPF você anuncia um veículo por vez e envia a foto de um documento (RG ou CNH) para a gente conferir antes de o veículo aparecer. Com CNPJ, quantos quiser.",
  ],
] as const;

/** Landing do lojista [5b] (STO-FR-002, STO-NFR-001). */
export default function MerchantLandingPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "CajuGo",
              url: appUrl(),
            },
            {
              "@type": "Service",
              name: "Anúncio com venda pela CajuGo",
              description: DESCRIPTION,
              provider: { "@type": "Organization", name: "CajuGo" },
              areaServed: "BR",
            },
            {
              "@type": "FAQPage",
              mainEntity: FAQ.map(([q, a]) => ({
                "@type": "Question",
                name: q,
                acceptedAnswer: { "@type": "Answer", text: a },
              })),
            },
          ],
        }}
      />
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-8 px-4 pt-6 pb-12 md:max-w-3xl">
        <section className="flex flex-col gap-3 rounded-card bg-ink p-6 text-white">
          <span className="self-start rounded-badge bg-caju px-2 py-1 text-[11px] font-bold tracking-[0.03em] uppercase">
            Para quem quer vender
          </span>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
            Quer vender seu veículo? A gente vende pra você.
          </h1>
          <p className="text-[15px] text-on-dark-2">
            Você anuncia e a CajuGo cuida do resto: atende, mostra o veículo,
            negocia e fecha. A meta é vender em 15 dias, e pode levar até 30.
            Não tem mensalidade: a gente só ganha quando vende.
          </p>
          <Link
            href="/entrar"
            className="flex min-h-11 items-center self-start text-sm font-semibold underline underline-offset-2"
          >
            Já tenho conta: entrar
          </Link>
        </section>

        <section aria-labelledby="beneficios" className="flex flex-col gap-3">
          <h2 id="beneficios" className="text-[20px] font-extrabold">
            Como a gente trabalha
          </h2>
          <ol className="flex flex-col gap-3">
            {BENEFITS.map(([title, text], i) => (
              <li
                key={title}
                className="flex gap-3 rounded-card border border-line bg-surface p-4"
              >
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-caju-soft font-extrabold text-caju"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="text-sm text-text-2">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="plano"
          className="flex flex-col gap-3 rounded-card border-2 border-ink bg-surface p-5"
        >
          <h2 id="plano" className="text-[20px] font-extrabold">
            Quanto custa
          </h2>
          <p>
            <strong className="text-[32px] font-extrabold">R$ 0</strong>
            <span className="text-text-2"> de mensalidade</span>
          </p>
          <ul className="flex flex-col gap-1.5 text-[15px]">
            {PLAN.map((item) => (
              <li key={item}>✓ {item}</li>
            ))}
          </ul>
          <p className="text-sm text-text-2">
            A gente só ganha quando vende o seu veículo.
          </p>
          <ButtonLink
            href="/lojistas/cadastro"
            className="mt-1 self-start"
            data-testid="plan-cta"
          >
            Quero anunciar
          </ButtonLink>
        </section>

        <section aria-labelledby="perguntas" className="flex flex-col gap-2">
          <h2 id="perguntas" className="text-[20px] font-extrabold">
            Perguntas frequentes
          </h2>
          {FAQ.map(([q, a]) => (
            <details
              key={q}
              className="rounded-card border border-line bg-surface px-4"
            >
              <summary className="flex min-h-12 cursor-pointer items-center font-bold">
                {q}
              </summary>
              <p className="pb-4 text-sm text-text-2">{a}</p>
            </details>
          ))}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
