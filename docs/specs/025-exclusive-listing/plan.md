---
spec: 025
status: approved
---

# Plano · 025 Anúncio com exclusividade, sem mensalidade

| Camada | Mudança |
|---|---|
| Dados (migration 0032) | `stores.contract_version`, `contract_accepted_at`, `contract_accepted_by`; regra `membership_required` (falso); `vehicles.sale_forecast_at` e tabela `vehicle_forecasts` (data, motivo, autor); `lead_events.for_advertiser`; `profiles.employment` (`clt`, `cpf`, `pj`) |
| `src/domains/stores` | `acceptContract` (versão, data, conta, registro); sem mensalidade, aceitar ativa a loja |
| `src/domains/showcase` | `publicVisible` exige contrato aceito (EXC-SEC-002) |
| `src/domains/billing` | ciclo e checkout só com `membership_required` ligado; código mantido |
| `src/domains/desk` | previsão de venda (definir, mudar com motivo), itens **Definir previsão** e **Previsão vencida**; anotação interna ou para o anunciante |
| `src/domains/vehicles` | "Marcar como vendido" com o veículo no ar gera a comissão (D3) |
| `src/domains/auth` | vínculo do vendedor interno no convite e na Equipe |
| `src/app` | `/lojistas/contrato` (cadastro, passo 2) e `/painel/contrato` (quem já anunciava); andamento da venda no veículo do painel |

| Req | Teste |
|---|---|
| EXC-FR-001…003, EXC-SEC-001/002 | unit stores/showcase, e2e cadastro |
| EXC-FR-004 | unit billing (ciclo desligado) |
| EXC-FR-005 | unit vehicles/commission |
| EXC-FR-006 | textos (feito em 2026-12-04) |
| EXC-FR-007 | unit team |
| EXC-FR-008…011, EXC-SEC-003/004 | unit desk/leads, UI |
