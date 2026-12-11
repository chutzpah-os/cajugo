import { SiteFooter } from "@/ui/site-footer";
import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { AuthLayout } from "@/ui/auth-layout";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentSession } from "@/domains/auth/service";
import { StoreSignupForm } from "@/domains/stores/components/store-signup-form";
import { appUrl } from "@/platform/http/urls";

export const metadata: Metadata = {
  title: "Criar conta de anunciante | CajuGo",
  robots: { index: false, follow: true },
};

async function Form({ searchParams }: PageProps<"/lojistas/cadastro">) {
  await connection();
  const { codigo } = await searchParams;
  const code =
    typeof codigo === "string" && /^[A-Za-z0-9]{3,20}$/.test(codigo)
      ? codigo.toUpperCase()
      : "";
  const session = await currentSession();
  return (
    <>
      {session && (
        <p className="rounded-card bg-info-soft p-3 text-sm text-info">
          Você está conectado: o catálogo será criado na sua conta.
        </p>
      )}
      <StoreSignupForm
        signedIn={!!session}
        initialCode={code}
        appHost={new URL(appUrl()).host}
      />
    </>
  );
}

/** Cadastro do lojista [5c] (1/2): conta + loja (STO-FR-003…007, 015). */
const PANEL = {
  eyebrow: "Para quem quer vender",
  title: "Anuncie e deixe a venda com a gente",
  perks: [
    "Sem mensalidade: a gente só ganha quando vende",
    "Um Especialista CajuGo pra você e outro pra cada comprador, 24 horas",
    "Meta de vender em 15 dias (pode levar até 30), com tudo no painel",
    "CPF: 1 veículo por vez. CNPJ: quantos quiser",
  ],
} as const;

export default function StoreSignupPage(
  props: PageProps<"/lojistas/cadastro">,
) {
  return (
    <>
      <SiteHeader />
      <AuthLayout
        title="Criar conta de anunciante"
        progress={{
          label: "1 de 2 · depois, o contrato de exclusividade",
          step: 1,
          total: 2,
        }}
        panel={PANEL}
        steps={[
          "Crie sua conta",
          "Assine o contrato de exclusividade",
          "Cadastre o veículo e deixe a venda com a gente",
        ]}
        faq={[
          {
            q: "Quanto custa?",
            a: "Para anunciar, nada. Quando a gente vende, cobra uma comissão sobre o valor da venda. Você vê quanto é antes de publicar.",
          },
          {
            q: "Por que exclusividade?",
            a: "Porque a gente vai trabalhar pela sua venda. A exclusividade vale por 30 dias desde que o veículo entra na vitrine; se a gente não vender, ela acaba.",
          },
          {
            q: "Quantos veículos posso anunciar?",
            a: "Com CPF, um por vez. Com CNPJ, quantos quiser.",
          },
          {
            q: "Por que pedem o meu documento?",
            a: "Para evitar golpe: com CPF, você envia a foto do RG ou da CNH depois do contrato, e o veículo entra na vitrine quando a gente confere. Só a equipe CajuGo vê, e a foto é apagada 30 dias depois da aprovação.",
          },
        ]}
      >
        <Suspense fallback={null}>
          <Form {...props} />
        </Suspense>
      </AuthLayout>
      <SiteFooter />
    </>
  );
}
