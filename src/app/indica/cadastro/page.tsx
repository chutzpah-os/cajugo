import { SiteFooter } from "@/ui/site-footer";
import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { AuthLayout } from "@/ui/auth-layout";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentSession } from "@/domains/auth/service";
import { ReferrerSignupForm } from "@/domains/referrals/components/referrer-signup-form";

export const metadata: Metadata = {
  title: "Indique lojas e ganhe | CajuGo",
  robots: { index: false, follow: true },
};

async function Form() {
  await connection();
  const session = await currentSession();
  // Já indica: o painel do lojista ou o do indicador/vendedor.
  if (session?.roles.includes("store_owner")) redirect("/painel/conta");
  if (session?.roles.some((r) => r === "referrer" || r === "seller"))
    redirect("/indica");
  return (
    <>
      {session && (
        <p className="rounded-card bg-info-soft p-3 text-sm text-info">
          Você está conectado: o Caju Indica fica na sua conta.
        </p>
      )}
      <ReferrerSignupForm signedIn={!!session} />
    </>
  );
}

/** Cadastro rápido do indicador [9b] (IND-FR-004). */
const PANEL = {
  eyebrow: "Caju Indica",
  title: "Conhece alguém que quer vender um veículo? Ganhe R$ 50",
  perks: [
    "Mande o seu link para quem quer vender",
    "A pessoa anuncia com o seu código",
    "Deu certo: R$ 50 no seu saldo, uma vez por anunciante",
    "Resgate por Pix",
  ],
} as const;

export default function ReferrerSignupPage() {
  return (
    <>
      <SiteHeader />
      <AuthLayout
        title="Indique e ganhe R$ 50"
        subtitle="R$ 50 por indicação que der certo. CPF e chave Pix só no primeiro resgate."
        panel={PANEL}
        steps={[
          "Crie a sua conta de indicador",
          "Mande o seu link para quem quer vender",
          "Deu certo, você ganha R$ 50 e resgata por Pix",
        ]}
        faq={[
          {
            q: "Preciso ter uma loja?",
            a: "Não. Qualquer pessoa pode indicar.",
          },
          {
            q: "Quando eu ganho?",
            a: "Quando a CajuGo aprova o anunciante e o primeiro veículo dele entra na vitrine. É uma vez por anunciante.",
          },
          {
            q: "Como recebo?",
            a: "O saldo fica no seu painel e você resgata por Pix a partir do valor mínimo.",
          },
        ]}
      >
        <Suspense fallback={null}>
          <Form />
        </Suspense>
      </AuthLayout>
      <SiteFooter />
    </>
  );
}
