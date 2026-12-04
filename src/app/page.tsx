import { SiteFooter } from "@/ui/site-footer";
import type { Metadata } from "next";
import { SiteHeader } from "@/domains/auth/components/site-header";
import { HomeView } from "@/domains/showcase/components/home-view";
import { JsonLd, pageMetadata } from "@/platform/seo/seo";
import { websiteJsonLd } from "@/platform/seo/catalog";

export const metadata: Metadata = pageMetadata({
  title: "CajuGo: plataforma de anúncios de veículos",
  description:
    "Plataforma de anúncios de veículos novos e usados da sua região. Você anuncia e a CajuGo vende, sem mensalidade.",
  path: "/",
});

/** Página inicial (017): pré-renderizada; a lista de veículos fica em `/veiculos`. */
export default function Home() {
  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <SiteHeader active="inicio" />
      <HomeView />
      <SiteFooter />
    </>
  );
}
