import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { REFERRAL_FLAT_CENTS } from "@/domains/referrals/flat";
import { brlWhole } from "@/platform/br/money";
import { pageMetadata } from "@/platform/seo/seo";
import { SiteFooter } from "@/ui/site-footer";
import { ProgramLanding } from "@/ui/program-landing";

const PRIZE = brlWhole(REFERRAL_FLAT_CENTS);

export const metadata: Metadata = pageMetadata({
  title: `Caju Indica: indique e ganhe ${PRIZE} por indicação`,
  description: `Conhece alguém que quer vender um veículo? Indique a CajuGo com o seu link e ganhe ${PRIZE} quando der certo. Resgate por Pix.`,
  path: "/conheca/caju-indica",
});

/** Página de vendas do Caju Indica (Descobrir, 017; prêmio fixo da 026). */
export default function CajuIndicaLanding() {
  return (
    <>
      <SiteHeader active="descobrir" />
      <ProgramLanding
        example={<EarningsExample />}
        c={{
          eyebrow: "Caju Indica",
          title: `Conhece alguém que quer vender um veículo? Ganhe ${PRIZE}.`,
          lead: `Mande o seu link para quem quer vender um carro, uma moto ou tem uma loja. Quando a pessoa anunciar e o primeiro veículo dela entrar na vitrine, você ganha ${PRIZE}.`,
          primary: { label: "Quero indicar", href: "/indica/cadastro" },
          signIn: {
            label: "Já indico: entrar",
            href: "/entrar?next=%2Findica",
          },
          highlights: [
            { value: PRIZE, label: "por indicação que der certo" },
            { value: "Pix", label: "para resgatar o saldo" },
            { value: "Grátis", label: "para participar" },
          ],
          audience: [
            {
              title: "Quem conhece lojistas",
              text: "Amigos, clientes e parceiros de lojas de veículos.",
            },
            {
              title: "Quem sabe de alguém vendendo",
              text: "O vizinho que quer vender o carro, o parente que vai trocar de moto.",
            },
            {
              title: "Quem já anuncia na CajuGo",
              text: "Indique outros anunciantes e ganhe igual.",
            },
          ],
          steps: [
            {
              title: "Crie a sua conta",
              text: "Em um minuto. Você recebe o seu link e o seu código.",
            },
            {
              title: "Mande o link",
              text: "Pelo WhatsApp, para quem quer vender. A pessoa se cadastra com o seu código.",
            },
            {
              title: "Ganhe quando der certo",
              text: `Quando a CajuGo aprova o anunciante e o primeiro veículo dele entra na vitrine, os ${PRIZE} entram no seu saldo.`,
            },
          ],
          benefits: [
            {
              title: "Valor fixo",
              text: `${PRIZE} por indicação que der certo, sem conta complicada.`,
            },
            {
              title: "Qualquer pessoa pode indicar",
              text: "Não precisa ter loja nem vender carro.",
            },
            {
              title: "Acompanhe no painel",
              text: "Veja cada indicação, em que pé está e o seu saldo.",
            },
            {
              title: "Resgate por Pix",
              text: "O CPF e a chave Pix só são pedidos no primeiro resgate.",
            },
          ],
          faq: [
            {
              q: "Quanto eu ganho?",
              a: `${PRIZE} por anunciante indicado, uma vez só.`,
            },
            {
              q: "Quando a indicação dá certo?",
              a: "Quando a CajuGo aprova o anunciante e o primeiro veículo dele entra na vitrine. Indicar a si mesmo não vale.",
            },
            {
              q: "Como recebo?",
              a: "O valor fica no seu saldo e você pede o resgate por Pix a partir do valor mínimo.",
            },
          ],
          closing: {
            title: "Comece a indicar hoje",
            text: "Crie a conta, pegue o seu link e mande para a primeira pessoa.",
          },
        }}
      />
      <SiteFooter />
    </>
  );
}

/** Exemplo de ganhos com o prêmio fixo. */
function EarningsExample() {
  return (
    <section
      aria-labelledby="exemplo"
      className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5 lg:p-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="exemplo" className="text-[24px] font-extrabold">
          Quanto dá para ganhar
        </h2>
        <p className="text-sm text-text-2">
          {PRIZE} por indicação que der certo, uma vez por anunciante.
        </p>
      </div>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line text-text-3">
            <th className="py-2 font-semibold">Indicações que deram certo</th>
            <th className="py-2 font-semibold">Você ganha</th>
          </tr>
        </thead>
        <tbody>
          {[1, 3, 5, 10].map((n) => (
            <tr key={n} className="border-b border-line-2 last:border-0">
              <td className="py-2.5 font-bold">{n}</td>
              <td className="py-2.5 font-extrabold text-caju-deep">
                {brlWhole(REFERRAL_FLAT_CENTS * n)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
