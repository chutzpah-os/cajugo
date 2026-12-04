import Link from "next/link";
import { ButtonLink } from "@/ui/button";

const PERKS = [
  "Sem mensalidade",
  "Especialista CajuGo pra você, 24 horas",
  "Você acompanha tudo pelo painel",
  "Comissão só quando a gente vende",
] as const;

/** Aba **Vender** do topo da vitrine (TIP-FR-020): leva à página de quem anuncia. */
export function SellPitch() {
  return (
    <div className="flex flex-col gap-4" data-testid="sell-pitch">
      <div className="flex flex-col gap-1">
        <h2 className="text-[19px] font-extrabold">Quer vender seu veículo?</h2>
        <p className="text-sm text-text-2">
          A CajuGo vende pra você, com a meta de vender em 15 dias (pode levar
          até 30). Não tem mensalidade: a gente só ganha quando a venda sai.
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {PERKS.map((p) => (
          <li key={p} className="flex items-center gap-2 text-sm">
            <span aria-hidden className="font-extrabold text-caju">
              ✓
            </span>
            {p}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <ButtonLink href="/lojistas">Quero anunciar</ButtonLink>
        <Link
          href="/lojistas"
          className="flex h-11 items-center text-sm font-bold text-caju-ink"
        >
          Saiba mais →
        </Link>
      </div>
    </div>
  );
}
