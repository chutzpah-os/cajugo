---
spec: 023
status: approved
created: 2026-12-11
---

# Plano · 023 Anunciante pessoa física

## Resumo
A 025 já trouxe o contrato, a mensalidade desligada e a **aprovação da loja** pela CajuGo (sem ela, nada aparece na vitrine). A 023 encaixa nisso: o cadastro passa a pedir **Pessoa física (CPF)** ou **Lojista (CNPJ)** com o documento fiscal; a pessoa física envia a foto do documento (frente e verso, arquivo privado) e a aprovação da loja só passa com as duas fotos. Aprovar a loja = aprovar o documento. As fotos são apagadas 30 dias depois da aprovação, ou na hora se a loja for recusada (reenvio).

## Impacto por camada
- **Banco (migration `0035_individual_advertiser`, aditiva):** em `stores`, `document_front_public_id`, `document_front_format`, `document_back_public_id`, `document_back_format`; índice único parcial `stores_cpf_unique` em `tax_id` onde `tax_id_type = 'cpf'` (PFA-SEC-002; lojas arquivadas já têm `tax_id` nulo).
- **`src/domains/stores`:** `registerStoreSchema`/`addStoreSchema` ganham `kind` (`cpf`|`cnpj`) e `taxId`; `createStore` grava o documento; CPF repetido → erro no campo. Novo `documents.ts` (upload assinado, anexar, arquivo para admin, apagar depois da aprovação).
- **`src/domains/listing`:** `approvalQueue` mostra o tipo e as fotos do documento; vendedor interno vê e aprova as lojas da carteira dele; `approveStore` recusa CPF sem as duas fotos (409); `rejectStore` apaga as fotos (reenvio).
- **`src/domains/vehicles/captions.ts`:** loja de pessoa física ainda não aprovada → veículo publicado mostra **Aguardando verificação**.
- **`src/app`:** passo "Envie seu documento" no painel (banner do layout) para CPF sem fotos; rota privada `GET /api/v1/stores/[id]/document/[side]` (`contract.md`); job diário chama a limpeza.
- **UI:** escolha Pessoa física / Lojista no topo do cadastro [5c] com o campo CPF ou CNPJ.

## Requisito → solução
| Requisito | Solução |
|---|---|
| PFA-FR-001 | `kind` + `taxId` no schema do cadastro (visitante e conectado); `parseTaxId` e o tipo tem que bater com a escolha; gravado em `stores.tax_id(_type)` |
| PFA-FR-002 | com a mensalidade desligada (025) ninguém passa pelo pagamento; CPF vê o passo do documento no painel (depois do contrato) e pode cadastrar e publicar |
| PFA-FR-003 | `approveStore` exige as duas fotos para CPF; admin ou o vendedor da carteira aprovam; `rejectStore` guarda o motivo e apaga as fotos; legenda "Aguardando verificação" |
| PFA-FR-004 | lojista segue o fluxo da 025; o checkout (quando a mensalidade estiver ligada) já usa o documento guardado (`storedTaxId`) |
| PFA-FR-005 | substituído pela EXC-FR-006 (ninguém paga mensalidade); o cadastro mostra a escolha com "sem mensalidade, comissão só na venda" e o limite de cada um |
| PFA-SEC-001 | upload assinado `authenticated` (ADR 0011) em `stores/{id}/document`; `checkPrivateUpload`; rota só para `stores.approve` ou vendedor da carteira; `purgeApprovedDocuments` no job diário apaga 30 dias depois da aprovação |
| PFA-SEC-002 | checagem no serviço (mensagem no campo) + índice único parcial (corrida) |

## Testes
- Integração (PGlite + FakeCloudinary): cadastro com CPF/CNPJ, documento inválido, tipo trocado, CPF repetido; upload e anexo (formato, outra loja → 404); fila e aprovação (sem fotos → 409; vendedor de outra carteira → 404); recusa apaga as fotos; limpeza de 30 dias; rota do arquivo (dono da loja → 403/404).
- Unitário: legenda "Aguardando verificação".
- e2e (390 px): cadastro como pessoa física até o passo do documento.

## Riscos
- O índice único falha se já houver CPF repetido no banco: conferir staging e prod antes de migrar.
- Lojas antigas sem documento continuam como estão (ADV-FR-002); a aprovação delas não exige foto.

## Conformidade (SDD §6.3)
- [x] Schema só por migration aditiva · [x] `storeId` da sessão · [x] outra loja → 404 · [x] arquivo privado com upload assinado · [x] saída montada à mão · [x] sem dependência nova · [x] formulário público já tem honeypot e rate limit.
