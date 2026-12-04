import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { pageMetadata } from "@/platform/seo/seo";
import { ButtonLink } from "@/ui/button";
import { CheckIcon } from "@/ui/icons";
import { SiteFooter } from "@/ui/site-footer";
import { ProgramLanding } from "@/ui/program-landing";

export const metadata: Metadata = pageMetadata({
  title: "Venda seu veículo com a CajuGo, sem mensalidade",
  description:
    "Você anuncia e a CajuGo vende: atende quem tem interesse, mostra o veículo, negocia e fecha. Não tem mensalidade. A gente só ganha quando vende.",
  path: "/conheca/lojistas",
});

const PLAN = [
  "Sem mensalidade",
  "Comissão só quando a gente vende",
  "Ninguém liga no seu número",
  "Meta de venda: 15 dias (até 30)",
  "Tudo o que acontece, no seu painel",
  "CPF: 1 veículo por vez · CNPJ: quantos quiser",
] as const;

/** Página de vendas para quem anuncia (Descobrir, 017; modelo da 025). */
export default function MerchantDiscoverLanding() {
  return (
    <>
      <SiteHeader active="descobrir" />
      <ProgramLanding
        example={<PlanCard />}
        c={{
          eyebrow: "Para quem quer vender",
          title: "Quer vender seu veículo? A gente vende pra você.",
          lead: "Você anuncia e a CajuGo cuida do resto: atende quem tem interesse, mostra o veículo, negocia e fecha. A meta é vender em 15 dias, e pode levar até 30. Não tem mensalidade: a gente só ganha quando vende.",
          primary: {
            label: "Quero anunciar",
            href: "/lojistas/cadastro",
          },
          signIn: {
            label: "Já anuncio: entrar",
            href: "/entrar?next=%2Fpainel",
          },
          highlights: [
            { value: "R$ 0", label: "de mensalidade" },
            { value: "Comissão", label: "só quando a venda sai" },
            { value: "24 horas", label: "de Especialista CajuGo pra você" },
            { value: "15 dias", label: "é a meta de venda (até 30)" },
          ],
          audience: [
            {
              title: "Quem vai vender o próprio carro",
              text: "Anuncie com o seu CPF e esqueça as ligações de curioso.",
            },
            {
              title: "Lojas e revendas",
              text: "Com CNPJ, anuncie quantos veículos quiser e deixe o atendimento com a gente.",
            },
            {
              title: "Quem tem medo de golpe",
              text: "O comprador fala com um Especialista CajuGo, não com você. Seu número fica guardado.",
            },
          ],
          steps: [
            {
              title: "Crie sua conta",
              text: "Leva poucos minutos.",
            },
            {
              title: "Assine o contrato de exclusividade",
              text: "Por 30 dias desde que o veículo entra na vitrine, quem vende é a CajuGo. Não vendeu? A exclusividade acaba.",
            },
            {
              title: "Cadastre o veículo",
              text: "A gente avalia, diz até quando espera vender e começa a atender os interessados.",
            },
          ],
          benefits: [
            {
              title: "Venda com segurança",
              text: "Quem negocia é gente contratada pela CajuGo. A gente tem um nome a zelar, e cuida dele em cada venda.",
            },
            {
              title: "Meta de 15 dias",
              text: "A gente busca vender em 15 dias, e pode levar até 30, contados de quando o veículo entra na vitrine. É meta, não promessa: não vendeu em 30 dias, a exclusividade acaba.",
            },
            {
              title: "Especialista CajuGo, 24 horas",
              text: "Você tem um especialista só seu e cada comprador tem o dele, a qualquer hora do dia.",
            },
            {
              title: "Você vê tudo",
              text: "Quantas pessoas se interessaram, quem foi ver o carro, as propostas que chegaram. Tudo no painel.",
            },
          ],
          faq: [
            {
              q: "Quanto custa?",
              a: "Para anunciar, nada. Quando a gente vende, cobra uma comissão sobre o valor da venda. Você vê quanto é antes de publicar.",
            },
            {
              q: "Por que exclusividade?",
              a: "Porque a gente vai trabalhar pela sua venda: anúncio, atendimento, visita e negociação. A exclusividade vale por 30 dias desde que o veículo entra na vitrine. Se a gente não vender nesse prazo, ela acaba e você fica livre.",
            },
            {
              q: "Preciso ter CNPJ?",
              a: "Não. Com CPF você anuncia um veículo por vez. Com CNPJ, quantos quiser.",
            },
          ],
          closing: {
            title: "Nome é a coisa mais valiosa que alguém pode ter.",
            text: "Por isso a gente acompanha cada venda de perto. Crie sua conta e deixe a venda com a gente.",
          },
        }}
      />
      <SiteFooter />
    </>
  );
}

/** Quanto custa: sem mensalidade, comissão só na venda (025). */
function PlanCard() {
  return (
    <section
      aria-labelledby="plano"
      className="grid gap-6 rounded-card border-2 border-ink bg-surface p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:p-8"
    >
      <div className="flex flex-col items-start gap-2">
        <h2 id="plano" className="text-[24px] font-extrabold">
          Quanto custa
        </h2>
        <p>
          <strong className="text-[40px] font-extrabold tracking-[-0.02em]">
            R$ 0
          </strong>
          <span className="text-text-2"> de mensalidade</span>
        </p>
        <p className="text-sm text-text-2">
          A gente só ganha quando vende o seu veículo.
        </p>
        <ButtonLink href="/lojistas/cadastro" className="mt-2">
          Quero anunciar
        </ButtonLink>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {PLAN.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-[15px]">
            <span className="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full bg-ok-soft text-ok">
              <CheckIcon size={12} />
            </span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
