---
spec: 021
status: approved
---

# Plano · 021 Atendimento CajuGo

## Impacto por camada
| Camada | Mudança |
|---|---|
| Dados (migration 0030) | `user_role` + `sales`; `lead_status` + `qualified`; `sale_attribution` + `cajugo`; `stores.account_manager_id` (→ profiles, set null); `leads.assigned_to`, `leads.assigned_at`, `leads.lost_reason`; tabela `lead_events` (lead, autor, tipo `stage`/`note`/`assign`, etapa, texto, data); check de papéis: `sales` é equipe |
| `src/domains/auth` | `sales` em `TEAM_ROLES`, rótulos, painel `/atendimento`, área `atendimento` (sales e admin), permissões `leads.handle` (sales, admin), `leads.assign` (admin), `advertisers.register` (sales, admin); convite com papel Vendedor interno; remover devolve atendimentos e carteira |
| `src/domains/desk` (novo: Atendimento) | `deskQueue`, `deskLead`, `claimLead`, `moveDeskLead`, `addDeskNote`, `transferLead`, `registerDeskSale`, `undoDeskSale`, `setAccountManager`; regras de etapa em `stages.ts` |
| `src/domains/leads` | lead novo nasce com o responsável da carteira; sem WhatsApp do anunciante; quadro do anunciante sem contato e sem mover etapa; retenção de 180 dias para Vendido/Perdido |
| `src/domains/stores` | `createStoreByAdmin` liberado para `advertisers.register`; criado por vendedor interno entra na carteira dele |
| `src/domains/showcase` | página do veículo: **Tenho interesse** (âncora para o formulário), sem WhatsApp; catálogo sem telefone no JSON-LD |
| `src/app` | `/atendimento` (fila), `/atendimento/[id]` (atendimento), `/atendimento/anunciantes/novo`; admin: Atendimento no menu e "Vendedor responsável" no detalhe da loja |

## Requisito → solução → teste
| Req | Solução | Teste |
|---|---|---|
| ATD-FR-001 | formulário Tenho interesse (nome, WhatsApp, e-mail opcional, aceite); sem `whatsappUrl` | unit leads, UI vehicle-details |
| ATD-FR-002 | convite `sales`; `removeTeamMember` limpa `assigned_to` abertos e `account_manager_id` | unit team |
| ATD-FR-003 | `insertLead` com `assigned_to` da carteira; `deskQueue` (meus, fila, todos); `claimLead` | unit desk |
| ATD-FR-004 | `stages.ts` + `moveDeskLead` (motivo obrigatório no Perdido) + `lead_events` | unit desk |
| ATD-FR-005 | `deskLead` com contato do interessado e do anunciante (`wa.me`) | unit desk |
| ATD-FR-006 | `registerDeskSale` (veículo vendido + venda `cajugo` + lead Vendido), `undoDeskSale` em 7 dias | unit desk |
| ATD-FR-007 | `createStoreByAdmin` por vendedor interno → carteira | unit stores |
| ATD-FR-008 | `transferLead`, `setAccountManager`, visão Todos com filtros | unit desk |
| ATD-FR-009 | `leadsBoard` sem nome/contato e com etapa | unit leads |
| ATD-SEC-001 | posse no `where`; anunciante B 404 | unit desk/leads |
| ATD-SEC-002 | honeypot e limite já existentes; `purgeOldLeads` 180 dias | unit leads |
| ATD-SEC-003 | `logActivity` em etapa, transferência e cadastro | unit desk |
| ATD-NFR-001 | índices `leads_assigned_status`, `leads_unassigned`; e2e 390/1280 | e2e |

## Riscos
- `ALTER TYPE … ADD VALUE` na mesma migration: os valores novos só são usados depois do commit (o check usa `text[]`).
- O quadro do anunciante perde ações: os testes antigos de mover lead viram testes de "só leitura".
