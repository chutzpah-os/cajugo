---
spec: 024
status: approved
---

# Plano · 024 Encerramento da Rede Caju

| Camada | Mudança |
|---|---|
| Dados | Migration `0029_network_shutdown`: `UPDATE stores SET accepts_sellers = false` (dado, não destrutiva: vendas e comissões ficam) |
| `src/domains/sellers/shutdown.ts` | `NETWORK_ENDS_AT` (31/12/2026 00h SP), `networkPanelOpen()`, `NETWORK_ENDS_LABEL`, `purgeClosedNetwork()` |
| `src/domains/sellers/service.ts` | `setNetworkRules` recusa `acceptsSellers: true` (409) |
| `src/domains/sellers/components/network-closing.tsx` | aviso no painel até o fim; depois, painel fechado |
| `src/proxy.ts` | 308 de `/rede-caju/cadastro*` e `/conheca/rede-caju` para `/`; sem o cookie `cajugo_ref` |
| `src/domains/leads/actions.ts` | lead sem código de vendedor (END-FR-004) |
| `src/app` | saem o cadastro do vendedor e a página de vendas; Conta do lojista sem o bloco Rede Caju; menu do vendedor sem Vitrine |
| Job diário | `purgeClosedNetwork` depois do fim |

| Requisito | Solução | Teste |
|---|---|---|
| END-FR-001 | proxy 308 | e2e `network-shutdown` |
| END-FR-002 | `NetworkClosing` com a data | unit `shutdown`, e2e `sellers` |
| END-FR-003 | `networkPanelOpen` falso → painel fechado | unit `shutdown` |
| END-FR-004 | sem cookie de vendedor; menu sem Vitrine | unit `navigation` |
| END-FR-005 | migration + recusa no serviço + Conta sem o bloco | unit `store-network`, `migrations`; e2e |
| END-FR-006 | Caju Indica sem mudança | testes existentes |
| END-SEC-001 | `purgeClosedNetwork` (mantém quem tem comissão a receber e a chave Pix do indicador) | unit `shutdown` |

Conformidade: sem dependência nova; migration só de dado; regra no serviço; sem dado pessoal novo.
Código mantido para reaproveitar (021–023): documento do vendedor, venda e comissão, extrato. Suspeitos de código morto, para remover depois de 31/12: `registerSeller` e `sellerSignupSchema`, `CommissionForm`, `VehicleOverrides`, `PartnersView`, `NetworkBlock`, `requestPartnership`, a vitrine do vendedor.
