# Comparação com o design · 012

Rotina:
1. `pnpm e2e:seed` e `pnpm dev`.
2. `pnpm design:shots [tela]` grava as capturas em `test-results/design/` (fora do git).
3. Comparar lado a lado com a captura de `docs/design/telas/<Turno>/` em 390 px (e com [15a]–[15c] em 1280 px).
4. Registrar abaixo: estrutura, ordem, componentes e textos. Diferença só com justificativa:
   - "conteúdo da spec NNN" (DSG-FR-016);
   - "sem captura de desktop: padrão [15b]/[15c]" (DSG-FR-017).

Legenda: ✅ igual ao design · ⚠️ diferença justificada · ⏳ a fazer.

| Tela | Captura | 390 | 1280 | Diferenças justificadas |
|---|---|---|---|---|
| Moldura do lojista | 1c, 15b | ✅ | ✅ | Avatar abre o menu da conta (trocar de painel e sair), já que o design não mostra onde ficam |
| Moldura do admin | 4a, 15c | ✅ | ✅ | O mesmo |
| [6f] Confirmações | Turno 06 | ✅ | ✅ | [12h]: motivos da lista da 011b, com as consequências da 011b numa nota (conteúdo da spec 011b) |
| [1c] Meus veículos | Turno 01 | ✅ | — | Status da assinatura no texto ("Ativo") e no selo, como na captura |
| [15b] Meus veículos | Turno 15 | — | ✅ | "Vendidos no mês" sem a dica "via Rede Caju" (o dado não existe na tela; conteúdo da spec 005) |
| [3a] Leads | Turno 03 | ✅ | ✅ | Conferido na T007 (f165f5f); interessados agora ficam com a equipe (spec 021) |
| [3b] Minha loja | Turno 03 | ✅ | ✅ | Conferido na T008 (f165f5f) |
| [3c] Conta | Turno 03 | ✅ | ✅ | Conferido na T009 (f165f5f); card escuro mostra o contrato de exclusividade no lugar da assinatura (spec 025) |
| [10c], [6c], [10a], [5d], [12e], [12f] | Turnos 06, 10, 12 | ✅ | ✅ | Conferido na T010 (e535553); com a mensalidade desligada (025), [5d] vira o contrato e [10a] "Cadastro em análise" |
| [2a], [6e] | Turnos 02, 06 | ✅ | ✅ | Conferido na T011 (9d1b6c3); ficha por tipo (spec 014) |
| [4b] Assinaturas | Turno 04 | ✅ | ✅ | Conferido na T012 (9b66a61) |
| [4c] Conta admin | Turno 04 | ✅ | ✅ | Conferido na T013 (5d54389) |
| [10b] Pagamentos Pix | Turno 10 | ✅ | ✅ | Sem o KPI "Lojas em atraso": sem mensalidade não há atraso (conteúdo da spec 025) |
| [14c] Aprovações | Turno 14 | ✅ | ✅ | Foto com nº de fotos, preço, checklist (fotos, FIPE, placa e chassi), Pedir ajuste e Aprovar; marcar vários e a seção Anunciantes com o documento da pessoa física (specs 025 e 023) |
| [14e] Denúncias | Turno 14 | ✅ | ✅ | Contagem por motivo e aba Ocultados (conteúdo da spec 007b) |
| [12a] Busca sem resultado | Turno 12 | ✅ | ✅ | "Buscar só por X" no lugar de Buscar "X" (mesmo efeito, texto mais claro) |
| [8f] Regras do Caju Indica | Turno 08 | ✅ | ✅ | Prêmio fixo de R$ 50 e resgate mínimo no lugar da % da mensalidade (conteúdo da spec 026) |
| ~~[7h], [7a]–[7d], [13c], [7e]–[7g]~~ | Turnos 07, 13 | — | — | Rede Caju encerrada (spec 024): telas removidas |
| [8a]–[8e], [9a], [9b], [9d] | Turnos 08, 09 | ✅ | ✅ | Caju Indica do lojista na Conta (Meu link aberto; Indicações e Crédito recolhidos), sem outra página; chamada em amarelo sobre o escuro em [8a] e [9d]; prêmio fixo de R$ 50 no lugar da % da mensalidade e "Anúncio CajuGo" R$ 0 em [8c] (conteúdo das specs 025 e 026) |
| [9f], Nova senha, [6b] | Turnos 06, 09 | ✅ | ✅ | Só e-mail e senha: código por celular é fase 2 ([9c]); "Rede Caju" sai de "Ainda não tem conta?" (024); painel lateral da marca no mesmo layout (AuthLayout) nas três telas |
| [1a], [15a], [6d] | Turnos 01, 06, 15 | ✅ | ✅ | Conferido na T019 (1983ada); filtros em árvore na própria tela e seção Tipo (spec 014) |
| [1b], [14b], [14d], [12d] | Turnos 01, 12, 14 | ✅ | ✅ | "Tenho interesse" no lugar do WhatsApp do anunciante (spec 021); Ver parcelas, Compare os preços e Veja as parcelas (spec 015); ficha com os campos do tipo (spec 014) |
| Página da loja, [12g], [12a]–[12c], [14a] | Turnos 05, 12, 14 | ✅ | ✅ | Catálogo da loja com os cards e filtros da vitrine; "Conversar" leva ao Tenho interesse (spec 021) |
| [11a], [5b], [5c] | Turnos 05, 11 | ✅ | ✅ | [5b] sem preço de R$ 100/mês: anúncio com exclusividade, R$ 0 (spec 025); [5c] começa com Pessoa física ou Lojista (spec 023) |
