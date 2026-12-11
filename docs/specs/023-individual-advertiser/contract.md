# Contrato · 023 Anunciante pessoa física

| Método | Path | Auth | Rate limit | Idempotente | Requisitos |
|---|---|---|---|---|---|
| GET | /api/v1/stores/{storeId}/document/{side} | admin, ou o vendedor interno da carteira da loja | não (sessão obrigatória) | sim (leitura) | PFA-FR-003, PFA-SEC-001 |

`side` é `front` ou `back`.

## Respostas
- `200`: a foto do documento (`image/jpeg`, `image/png`, `image/webp`, `image/heic` ou `application/pdf`), com:
  - `Cache-Control: private, no-store`
  - `Content-Disposition: inline; filename="documento-{side}.{ext}"`
  - `X-Content-Type-Options: nosniff`
- `401`: sem sessão.
- `404`:
  - loja inexistente ou sem a foto daquele lado (ainda não enviada, recusada ou apagada 30 dias depois da aprovação);
  - `side` fora de `front`/`back` ou `storeId` fora do formato UUID;
  - quem pede não é admin nem o vendedor da carteira (o próprio anunciante também não vê).
- Erros no formato do `API.md` §3: `unauthorized`, `not-found`.

## Notas
- O servidor lê o arquivo no Cloudinary (`type: authenticated`, ADR 0011); nenhuma URL do Cloudinary chega ao navegador.
- Abrir não grava no `activity_log` (é leitura).
