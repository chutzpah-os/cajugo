---
spec: 022
status: approved
---

# Plano · 022 Comissão da CajuGo

## Impacto por camada
| Camada | Mudança |
|---|---|
| Dados (migration 0031) | enum `commission_rule_scope` (`default`, `price_band`, `store`, `vehicle`); tabela `commission_rules` (percentual em pontos-base, mínimo, máximo opcional, faixa de preço, loja ou veículo; um padrão, um por loja, um por veículo); regra padrão inicial 2%, mínimo R$ 300, sem teto; `vehicles.commission_accepted_at` e `commission_terms` (a regra aceita); `sales.cajugo_status` (`to_confirm`, `contested`, `to_pay`, `paid`, `canceled`), `cajugo_terms`, `cajugo_confirmed_at`, `cajugo_due_at`; `invoice_kind` + `commission` |
| `src/domains/commission` (novo) | `rules.ts` puro (cálculo, ordem das regras, texto); `service.ts`: regras do admin, regra de um veículo, aceite, cálculo na venda, confirmar e contestar, lista do admin, conferência de "vendido por mim", cobrança |
| `src/domains/vehicles` | `publish` pede o aceite quando o veículo ainda não aceitou (422 no campo `commission`) |
| `src/domains/desk` | `registerDeskSale` calcula e guarda a comissão; `undoDeskSale` cancela |
| `src/domains/billing` | fatura `commission` paga por Pix com comprovante, na mesma fila do admin |
| Job diário | comissão vencida há mais de 15 dias tira os veículos do anunciante da vitrine |
| `src/app` | admin: **Comissão** (regras) e **Comissões** (lista); painel: regra no cadastro e no veículo, confirmar ou contestar a venda |

## Requisito → solução → teste
| Req | Solução | Teste |
|---|---|---|
| COM-FR-001, 002 | `commission_rules` + `ruleFor()` (veículo > anunciante > faixa > padrão) | unit `rules`, `service` |
| COM-FR-003 | `calc()` com mínimo e máximo; regra copiada na venda | unit |
| COM-FR-004 | aceite no publicar; regra no painel; confirmar/contestar | unit, UI |
| COM-FR-005 | fatura `commission` (Pix manual, 5 dias) | unit billing |
| COM-FR-006 | job: vencida > 15 dias → veículos fora da vitrine | unit |
| COM-FR-007 | desfazer cancela; paga não desfaz | unit |
| COM-FR-008 | lista do admin por período, vendedor, anunciante e situação | unit |
| COM-FR-009 | "Vendido por mim" sem comissão; conferência para o admin | unit |
| COM-SEC-001 | só `commission.rules` (admin); antes e depois no registro | unit |
| COM-SEC-002 | posse no `where`; loja B 404 | unit |

## Fora deste plano
- Regra por **tipo de veículo**: entra quando o tipo existir no banco (014, T001/T021).
