"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Galeria [1b]: rolagem nativa com encaixe, sem dependência; altura fixa evita CLS. */
export function Gallery({
  images,
  alt,
  children,
}: {
  images: string[];
  alt: string;
  children?: ReactNode;
}) {
  const [current, setCurrent] = useState(0);
  // Foto ampliada (pedido do dono, 2026-12-04): índice aberto ou `null`.
  const [open, setOpen] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) =>
    strip.current?.scrollBy({
      left:
        dir * (strip.current.clientWidth / (window.innerWidth >= 1024 ? 3 : 1)),
      behavior: "smooth",
    });
  const arrow = `absolute top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-2xl font-bold text-ink shadow-md lg:size-12 ${images.length > 3 ? "" : "lg:hidden"}`;
  return (
    <div className="relative h-[280px] overflow-hidden bg-line-2 md:h-[360px] lg:h-[300px] lg:rounded-card">
      <div
        ref={strip}
        data-testid="gallery"
        tabIndex={0}
        role="group"
        aria-label="Fotos do veículo"
        className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget;
          // Desktop: 3 fotos por vez (015, PRC-FR-006).
          const perView = window.innerWidth >= 1024 ? 3 : 1;
          setCurrent(Math.round((scrollLeft / clientWidth) * perView));
        }}
      >
        {images.map((src, i) => (
          <button
            // A mesma foto pode aparecer duas vezes; a posição torna a chave única.
            key={`${i}-${src}`}
            type="button"
            aria-label={`Ampliar foto ${i + 1}`}
            onClick={() => setOpen(i)}
            className="h-full w-full shrink-0 cursor-zoom-in snap-start lg:w-1/3 lg:border-r-4 lg:border-bg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- URL do Cloudinary já otimizada */}
            <img
              src={src}
              alt={`${alt} – foto ${i + 1}`}
              width={1600}
              height={1200}
              fetchPriority={i === 0 ? "high" : undefined}
              loading={i === 0 ? "eager" : "lazy"}
              className="h-full w-full object-cover"
            />
          </button>
        ))}
      </div>
      {children}
      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Fotos anteriores"
            onClick={() => move(-1)}
            className={`${arrow} left-3`}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Próximas fotos"
            onClick={() => move(1)}
            className={`${arrow} right-3`}
          >
            ›
          </button>
        </>
      )}
      {images.length > 0 && (
        <span
          data-testid="gallery-counter"
          className="absolute right-3 bottom-8 rounded-full bg-[rgba(28,27,32,.7)] px-2.5 py-1 text-xs font-semibold text-white"
        >
          {current + 1}/{images.length}
        </span>
      )}
      {open !== null && (
        <Lightbox
          images={images}
          alt={alt}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/**
 * Foto ampliada em tela cheia: X para fechar, setas para passar e o contador. Usa o
 * `<dialog>` modal do navegador (foco preso, Esc fecha); clicar fora da foto fecha.
 */
function Lightbox({
  images,
  alt,
  index,
  onIndex,
  onClose,
}: {
  images: string[];
  alt: string;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const many = images.length > 1;
  const go = (dir: 1 | -1) =>
    onIndex((index + dir + images.length) % images.length);

  useEffect(() => {
    const dialog = ref.current;
    // Sem `close()` na limpeza: o evento `close` fecharia a foto de novo (o efeito
    // roda duas vezes em desenvolvimento); o diálogo sai junto com o componente.
    if (dialog && !dialog.open) dialog.showModal();
    // A página atrás não rola enquanto a foto está aberta.
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, []);

  const round =
    "flex size-11 items-center justify-center rounded-full bg-white/15 text-2xl font-bold text-white hover:bg-white/25";
  return (
    <dialog
      ref={ref}
      aria-label={`${alt} – foto ${index + 1} de ${images.length}`}
      data-testid="lightbox"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (!many) return;
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
      className="m-0 h-dvh max-h-none w-dvw max-w-none bg-[rgba(14,13,16,.94)] p-0 backdrop:bg-transparent"
    >
      <div
        className="flex h-full w-full items-center justify-center p-4 pt-16 pb-14"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- URL do Cloudinary já otimizada */}
        <img
          src={images[index]}
          alt={`${alt} – foto ${index + 1}`}
          className="max-h-full max-w-full rounded-input object-contain"
        />
      </div>
      <button
        type="button"
        aria-label="Fechar foto ampliada"
        onClick={onClose}
        className={`${round} absolute top-3 right-3`}
      >
        ✕
      </button>
      {many && (
        <>
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
            className={`${round} absolute top-1/2 left-3 -translate-y-1/2`}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Próxima foto"
            onClick={() => go(1)}
            className={`${round} absolute top-1/2 right-3 -translate-y-1/2`}
          >
            ›
          </button>
        </>
      )}
      <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold text-white">
        {index + 1}/{images.length}
      </span>
    </dialog>
  );
}
