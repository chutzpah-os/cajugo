import { SiteFooter } from "@/ui/site-footer";
import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { pageMetadata } from "@/platform/seo/seo";

export const metadata: Metadata = pageMetadata({
  title: "Termos de uso e privacidade",
  description:
    "Termos de uso e política de privacidade da CajuGo: anúncio com exclusividade, comissão, Caju Indica e seus dados (LGPD).",
  path: "/termos",
});

/**
 * Termos (rascunho até a revisão jurídica, item do lançamento 013): o modelo da 025,
 * sem mensalidade, com exclusividade e comissão só quando a CajuGo vende.
 */
const TERMS = [
  [
    "O que é a CajuGo",
    "Plataforma de anúncios de veículos. Pessoa física ou lojista anuncia, e a equipe da CajuGo atende os interessados, negocia e fecha a venda. A CajuGo não é dona dos veículos anunciados.",
  ],
  [
    "Contrato de exclusividade",
    "Para anunciar, o anunciante aceita o contrato de anúncio com exclusividade. Cada veículo fica com a CajuGo por 30 dias a contar de quando entra na vitrine; nesse prazo, só a CajuGo vende. Se não vender, a exclusividade daquele veículo acaba. A meta é vender em 15 dias, e pode levar até 30: é meta, não promessa.",
  ],
  [
    "Aprovação",
    "O anunciante e cada veículo passam pela aprovação da CajuGo antes de aparecer na vitrine. A CajuGo pode recusar, informando o motivo.",
  ],
  [
    "Sem mensalidade, com comissão",
    "Anunciar não tem mensalidade. A CajuGo ganha uma comissão quando a equipe dela vende o veículo, na regra que o anunciante aceita ao publicar cada um. Se o anunciante vender o veículo por conta própria enquanto ele está com a CajuGo, ou depois para alguém que a CajuGo atendeu (até 90 dias), a comissão é devida.",
  ],
  [
    "Responsabilidade pelos anúncios",
    "Cada anunciante é responsável pelas informações, fotos, preço e situação dos seus veículos. A CajuGo pode ocultar anúncios denunciados ou fora das regras.",
  ],
  [
    "Caju Indica",
    "Quem indica ganha um prêmio fixo, uma vez por anunciante indicado, quando ele é aprovado e o primeiro veículo dele entra na vitrine. Usar o próprio código não vale.",
  ],
] as const;

const PRIVACY = [
  [
    "Dados que coletamos",
    "Nome, e-mail, celular e senha para a conta; dados públicos do anunciante (nome, cidade, horário, fotos); o WhatsApp do anunciante, que só a equipe CajuGo vê; CPF (pessoa física) ou CNPJ (lojista), informado no cadastro; chave Pix só quando necessária (resgate do Caju Indica).",
  ],
  [
    "Documento da pessoa física",
    "Para evitar golpe, quem anuncia com CPF envia a foto de um documento com foto (frente e verso). O arquivo é privado: só a equipe CajuGo que aprova a conta vê, e ele é apagado 30 dias depois da aprovação, na hora se a conta for recusada, ou quando a conta sai da CajuGo. O mesmo CPF não abre duas contas de anunciante.",
  ],
  [
    "Como usamos",
    "Para manter a conta, mostrar os veículos, atender os interessados, intermediar a venda, cobrar a comissão e evitar fraudes. Endereços de rede são guardados de forma irreversível, só para limitar abusos.",
  ],
  [
    "Compartilhamento",
    "Os dados públicos da loja aparecem no catálogo e na vitrine. Nome, WhatsApp, e-mail e mensagem de quem toca em Tenho interesse vão só para a equipe CajuGo, que atende e intermedia a negociação; o anunciante não recebe esses dados. São apagados 180 dias depois da venda ou do fim do atendimento, ou 2 anos depois do envio. Não vendemos dados.",
  ],
  [
    "Avisar quando chegar",
    "Quem pede para ser avisado de uma busca informa nome e celular com WhatsApp. Só a equipe da CajuGo vê esses dados, nunca o anunciante, e eles são apagados quando o aviso é enviado, quando você cancela pelo link ou quando o pedido vence (prazo definido nas regras da CajuGo). Favoritos ficam só no seu aparelho.",
  ],
  [
    "Cookies",
    "Usamos cookies para manter você conectado. Não usamos cookies de publicidade nem de rastreamento.",
  ],
  [
    "Seus direitos (LGPD)",
    "Você pode pedir acesso, correção ou exclusão dos seus dados. Dados de anunciantes que saem da CajuGo são apagados 90 dias depois da saída.",
  ],
  ["Contato do encarregado", "privacidade@cajugo.com.br"],
] as const;

function Section({
  id,
  title,
  items,
}: {
  id: string;
  title: string;
  items: readonly (readonly [string, string])[];
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-4 flex-col gap-4"
    >
      <h2 id={`${id}-title`} className="text-[22px] font-extrabold">
        {title}
      </h2>
      {items.map(([h, text]) => (
        <div key={h}>
          <h3 className="font-bold">{h}</h3>
          <p className="text-[15px] text-text-2">{text}</p>
        </div>
      ))}
    </section>
  );
}

/** Termos e privacidade [12i] (STO-FR-016): versão inicial do rascunho do PRD. */
export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-4 py-6 md:max-w-3xl">
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em]">
          Termos e privacidade
        </h1>
        <p
          role="note"
          className="rounded-card bg-warn-soft p-3 text-sm text-warn"
        >
          <strong>Versão inicial, em revisão jurídica.</strong> O texto pode
          mudar; avisaremos no painel quando houver uma nova versão.
        </p>
        <nav aria-label="Seções" className="flex gap-2">
          <a
            href="#termos"
            className="flex min-h-11 items-center rounded-button border border-field bg-surface px-4 text-sm font-bold"
          >
            Termos
          </a>
          <a
            href="#privacidade"
            className="flex min-h-11 items-center rounded-button border border-field bg-surface px-4 text-sm font-bold"
          >
            Privacidade
          </a>
        </nav>
        <Section id="termos" title="Termos de uso" items={TERMS} />
        <Section
          id="privacidade"
          title="Política de privacidade"
          items={PRIVACY}
        />
      </main>
      <SiteFooter />
    </>
  );
}
