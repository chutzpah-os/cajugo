"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { uploadSigned } from "@/platform/cloudinary/browser-upload";
import { attachDocumentAction, documentUploadAction } from "../actions";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,.heic,application/pdf";
const SIDES = [
  ["front", "Frente do documento"],
  ["back", "Verso do documento"],
] as const;
type Side = (typeof SIDES)[number][0];

/**
 * Documento com foto da pessoa física (023, PFA-FR-002, PFA-SEC-001): frente e verso,
 * foto ou PDF de até 10 MB, enviados direto ao Cloudinary privado com a assinatura do
 * servidor. Com os dois, a CajuGo confere ao aprovar a conta.
 */
export function DocumentStep({
  sent,
  rejectedReason,
}: {
  sent: Record<Side, boolean>;
  rejectedReason: string | null;
}) {
  const router = useRouter();
  const inputs = useRef<Partial<Record<Side, HTMLInputElement | null>>>({});
  const [done, setDone] = useState(sent);
  const [busy, setBusy] = useState<Side | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(side: Side, file: File) {
    if (file.size > MAX_BYTES)
      return setError("O arquivo pode ter no máximo 10 MB.");
    setBusy(side);
    setError(null);
    try {
      const signed = await documentUploadAction({ side });
      if (!signed.ok) throw new Error(signed.message);
      const publicId = await uploadSigned(
        signed.upload!,
        file,
        "Envie uma foto (JPG, PNG, WEBP ou HEIC) ou um PDF de até 10 MB.",
      );
      const r = await attachDocumentAction({ side, publicId });
      if (!r.ok) throw new Error(r.message);
      const next = { ...done, [side]: true };
      setDone(next);
      if (next.front && next.back) router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      data-testid="document-step"
      className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-[17px] font-extrabold">
          Envie seu documento com foto
        </h2>
        <p className="text-sm text-text-2">
          RG ou CNH, frente e verso. Só a equipe CajuGo vê, e a gente apaga 30
          dias depois de aprovar. Seus veículos entram na vitrine depois da
          verificação.
        </p>
        {rejectedReason && (
          <p role="alert" className="text-sm font-bold text-caju-deep">
            Documento recusado: {rejectedReason}. Envie de novo.
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {SIDES.map(([side, label]) => (
          <div key={side}>
            <input
              ref={(el) => {
                inputs.current[side] = el;
              }}
              id={`document-${side}`}
              type="file"
              accept={ACCEPT}
              tabIndex={-1}
              aria-hidden
              className="sr-only"
              data-testid={`document-${side}`}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void send(side, f);
              }}
            />
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => inputs.current[side]?.click()}
              className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-field-dash bg-surface p-4 text-sm"
            >
              <span className="font-bold">{label}</span>
              <span className="text-text-3">
                {busy === side
                  ? "Enviando…"
                  : done[side]
                    ? "✓ Enviada · toque para trocar"
                    : "Foto ou PDF, até 10 MB"}
              </span>
            </button>
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-caju-deep">
          {error}
        </p>
      )}
    </section>
  );
}
