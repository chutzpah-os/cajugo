import Link from "next/link";

/**
 * **Voltar** das telas internas (pedido do dono, 2026-12-04: navegação entre as
 * páginas): sempre para a tela de cima, com alvo de 44 px e o destino no rótulo.
 */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      data-testid="back-link"
      className="-ml-1 flex min-h-11 items-center gap-1 self-start pr-2 text-sm font-semibold text-text-2 hover:text-ink"
    >
      <span aria-hidden className="text-lg leading-none">
        ‹
      </span>
      Voltar para {label}
    </Link>
  );
}
