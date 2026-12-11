# Plano do CajuGo (MVP)

> Ordem de construção do MVP. Cada bloco numerado é uma **spec** (`SDD.md`): passa por `/spec → /clarify → /plan → /tasks → /implement → /verify`. As tarefas abaixo são o roteiro de alto nível; o `tasks.md` de cada spec detalha.

## Estratégia
1. **Lançamento completo:** Catálogo, vitrine, Pix manual, **Rede Caju e Caju Indica** ficam prontos juntos no lançamento do MVP (PRD v2 §3.1).
2. **Pix manual com comprovante** (PRD §5.6): sem gateway e sem taxa por cobrança. Gateway (Stripe ou outro) é fase 2.
3. **Uma fatia vertical por spec:** dados + servidor + tela + testes.
4. **Custo zero** até ter cliente pagando: Vercel Hobby, Supabase Free, Cloudinary Free; login só com e-mail e senha; avisos pelo painel + botões `wa.me` (sem SMS, WhatsApp automático ou e-mail obrigatório).

## Decisões pendentes (preciso de você)
| # | Decisão | Quando é necessária | Sugestão |
|---|---|---|---|
| D1 | Gerenciador de pacotes | Fase 0 | ✅ **pnpm** |
| D2 | Lint/format | Fase 0 | ✅ **ESLint + Prettier** |
| D3 | Testes | Fase 0 | ✅ **Vitest** (serviços contra PGlite, sem Docker) + **Playwright** (e2e) |
| D4 | Validação de schema | Fase 0 | ✅ **zod** |
| D5 | CSS / componentes | Fase 0 | ✅ **Tailwind** com os tokens do `DESIGN.md` |
| D6 | Fonte da FIPE | spec 005 | API pública gratuita da FIPE com cache no banco: fipe.api.br v2 desde 2026-11-25 (spec 015; antes, Parallelum v1) |
| D7 | E-mail transacional | **fase 2** (opcional antes) | Resend (plano gratuito); no MVP os avisos são no painel + `wa.me` |
| D8 | Gateway de pagamento | **fase 2** | Stripe ou outro; MVP usa pagamento manual |
| D9 | Pendências do PRD §12.1 | antes de cada spec afetada | — |

---

## Fase 0 — Fundação (sem spec, é infraestrutura)
- [x] **F01** Decidir D1–D5.
- [x] **F02a** `CLAUDE.md` na raiz do repositório e `.claude/settings.json` com as regras de `deny`.
- [x] **F02b** `git init` e `.gitignore` (com `.env*`, `node_modules`, `.next`).
- [x] **F03** Definir a estrutura de pastas e registrá-la em `ARCHITECTURE.md` §3 e no `CLAUDE.md`.
- [x] **F04** Criar o app Next.js (TypeScript, App Router) e os comandos `dev`, `lint`, `typecheck`, `test`; registrar em `CLAUDE.md` › Comandos.
- [x] **F05** Criar os projetos Supabase `cajugo-staging` e `cajugo-prod` (Free, região São Paulo): desligar Data API, Auth com e-mail/senha e templates em pt-BR (`SECURITY.md` §3–4).
  - Feito: `cajugo-staging` (Free, São Paulo, Postgres 17), Data API desligada, RLS automático, Confirm email desligado, senha mínima 8, conexões pelo pooler no `.env.local` testadas; migration `0000_init` aplicada (tabelas com RLS, 0 policies). Decidido: o app usa o usuário `postgres` no MVP; `app_user` na fase 2 (`SECURITY.md` §4). `cajugo-prod` criado em 2026-10-23 (ref `bomhlbnniwdxavtsipkx`, mesmas configurações), migrations aplicadas; produção usa ele, staging fica para desenvolvimento, testes e Preview.
- [x] **F06** Drizzle + Drizzle Kit (postgres.js no runtime, pooler sem prepared statements), primeira migration (`profiles`, `stores`, RLS ligado sem policy) e testes de integração com **PGlite** (Postgres em memória, sem Docker).
- [x] **F07** Conta Cloudinary; desligar upload sem assinatura; pastas `staging/` e `prod/`.
  - Feito: conta Free (`victorhanielbusiness@gmail.com`, cloud name `zr1zxzni`), chaves no `.env.local`, conexão testada; único preset (`ml_default`) é assinado.
- [x] **F08** Projeto na Vercel ligado ao GitHub; variáveis de ambiente (`DEPLOYMENT.md`); Preview protegido.
  - Feito: projeto `cajugo` na Vercel (Hobby), deploy automático a cada push na `main`, região `gru1`, `ENABLE_EXPERIMENTAL_COREPACK=1`. Variáveis do banco, Cloudinary e `HASH_SECRET` entram na spec 001. Produção: https://cajugo.vercel.app; prévias protegidas (Vercel Authentication).
- [~] **F09** Tokens de design (cores, tipografia Archivo/JetBrains Mono, raios) e componentes base do `DESIGN.md` §3: botão, input, chip, selo, toggle, segmentado, bottom sheet, nav inferior, cabeçalho escuro/claro, estado vazio, skeleton, toast.
  - Feito: tokens no Tailwind, fontes Archivo/JetBrains Mono, `src/ui/` (Logo, Button, Badge, Chip, TextField, Toggle, YesNo, EmptyState, Skeleton) com testes de acessibilidade; vitrine em `/dev/ui` (só em desenvolvimento). Falta, junto com as telas que usam: bottom sheet, nav inferior, cabeçalhos, toast, slider, opção de rádio.
- [x] **F10** Infra de servidor comum: `requireSession`, helper de erro (problem+json / `{ ok:false, errors }`), rate limit por IP (`rate_limits`), honeypot, `activity_log`, logger JSON.
  - Em `src/platform/http/`: `AppError` + problem+json + `ActionResult`, `authorize`/`authorizeStore`, `consumeRateLimit` (tabela `rate_limits`), `clientIp`/`hashIp`, honeypot (+ `HoneypotField` em `src/ui`), `logActivity` (tabela `activity_log`), `logger` com redação de dados pessoais. A leitura da sessão do Supabase Auth fica para a spec 001.
- [x] **F11** Verificação local única (`pnpm check`) rodada pelo Husky no pre-commit (`docs/TESTING.md`); comandos de migration. Sem GitHub Actions.
- ~~**F12** Script de seed com lojas e veículos de exemplo~~: cancelado (2026-11-08, `/clarify` da 005). Nenhum dado de exemplo em ambiente nenhum; os testes criam e apagam os próprios dados.
- [x] **F13** Criar as skills de processo SDD (`/spec`, `/clarify`, `/plan`, `/tasks`, `/implement`, `/verify`) a partir do `SDD.md` §12.

**Pronto quando:** `dev` sobe, o deploy de preview funciona, a tela de componentes base renderiza e o `pnpm check` passa.

---

> Specs grandes podem ser divididas no `/spec` (limite do `SDD.md` §3.2: 15 FR / 25 tasks). Todas ficam prontas antes do lançamento (013).

## 001 · Contas, papéis e login — telas 9f (e-mail e senha), 6b (manual), nova senha
> ✅ **Implementada** em 2026-10-23 (`docs/specs/001-auth/`): 147 testes de unidade/integração e 13 e2e; todos os FR/SEC com teste. Extra pedido pelo dono: menu do `/admin`. Produção já no `cajugo-prod`.
- Login com Supabase Auth via Server Action → cookies httpOnly; `proxy.ts` renova a sessão.
- **Conta com vários papéis:** `profiles.role` vira `roles[]` (migration aditiva + cópia); `Session` e `authorize` passam a usar `roles` + papel ativo; `switchRole`.
- Redirecionamento pós-login por papel e status da loja (PRD [9f]); primeiro admin criado por script.
- Recuperar senha **manual** [6b]; senha temporária (script até a spec 012); troca obrigatória na tela "Nova senha".
- Logout; proteção de `/painel/*`, `/rede/*`, `/indica/*` e `/admin/*` no servidor.
- **Testes-chave:** usuário B não acessa dados de A; papel errado → 403; lojista não acessa `/admin`.

## 002 · Regras configuráveis — tabela `settings`, telas 4c (parte de regras), 8f (parte numérica)
> ✅ **Implementada** em 2026-11-08 (`docs/specs/002-settings/`): regras com histórico (`setting_values`, ADR 0010), telas [4c] e [8f], chave Pix com senha, troca da própria senha em `/conta/senha`; 200 testes de unidade/integração e 24 e2e; todos os FR/SEC com teste. Migration 0005 no staging e no prod.
- Tabela `settings` (PRD §5.14) com valores provisórios; leitura com cache curto; edição pelo admin com auditoria.
- Base para todas as specs seguintes (nada de número fixo no código).

## 003 · Cadastro do lojista, Minha loja e menu — telas 11a, 5b, 5c (+ código 8d), 3b
> ✅ **Implementada** em 2026-11-08 (`docs/specs/003-store-signup/`): menu [11a], landing [5b] com SEO, cadastro [5c] com código de indicação e autoindicação por e-mail/celular, Minha loja [3b] (dados, horário, logo/capa no Cloudinary, link, QR, código pessoal, troca de endereço com redirecionamento), termos [12i]; 268 testes de unidade/integração e 35 e2e; todos os FR/SEC com teste. Migrations 0006 e 0007 no staging; **no prod pendentes (T023), aplicar antes do push**.
- Menu da home [11a] e landing [5b].
- Cadastro: loja + responsável, slug `[a-z0-9-]` (loja em `/loja/{slug}`), código Caju Indica opcional (validado, bloqueia autoindicação); loja nasce `registered`.
- Minha loja: dados públicos, horário, logo e capa (Cloudinary), link + QR code pela função única de URL, divulgar por padrão, troca de slug com redirecionamento.

## 004 · Pix manual e ativação — telas 5d, 6c, 10a, 10b, 12e, 5e, 6g (registro manual)
> ✅ **Implementada** em 2026-11-08 (`docs/specs/004-pix-activation/`): [5d] com CPF/CNPJ e autoindicação por documento, [6c] com BR Code e comprovante privado (rota do servidor, ADR 0011), [10a], [10b] com correção de valor, confirmar/recusar e registro sem comprovante, [12e], [5e] e avisos no painel; fatura, pagamento e vencimento já no formato da 011; 345 testes de unidade/integração e 38 e2e; todos os FR/SEC com teste. Migrations 0008 e 0009 no staging e no prod.
- [5d] só Pix → [6c] chave + **QR estático** + upload **privado** do comprovante (imagem/PDF) → [10a] "em análise" (rascunhos liberados).
- Admin [10b]: fila com alerta de valor divergente, **Confirmar** (ativa a loja, próximo vencimento, `wa.me`) / **Recusar** com motivo → [12e].
- Registro manual sem comprovante (exceção) em [6g]; onboarding [5e].

## 005 · Veículos do lojista — telas 1c, 2a, 6e, 6f
> ✅ **Implementada** em 2026-11-09 (`docs/specs/005-vehicles/`): [1c], [2a] com FIPE guardada sob demanda (ADR 0012), fotos reduzidas e sem metadados, salvamento automático, publicar, [6e], vendido com desfazer, despublicar, excluir e catálogo simples em `/loja/{slug}`; 408 testes de unidade/integração e 40 e2e; todos os FR/SEC com teste. Migration 0010 no staging e no prod.
- Formulário [2a] com autosave; fotos (até 20, upload assinado); FIPE (D6).
- **Antes das fotos de veículo:** a assinatura do Cloudinary (003) fixa pasta, nome e formatos, mas não o tamanho máximo nem a remoção de metadados (EXIF/GPS) pedidos em `SECURITY.md` §5; os 15 MB são conferidos depois do envio e o arquivo recusado já é apagado (004/T007). Remoção de metadados resolvida na 005/T005: transformação de entrada `c_limit,w_1600,h_1600` (prova no staging: foto com GPS guardada com 1600 px e zero EXIF).
- Estados: rascunho → (pendente de aprovação) → publicado ⇄ oculto → vendido (desfazer 7 dias) → excluído.
- Divulgar na CajuGo; histórico de preço; lista com KPIs, busca e filtros; resumo [6e].
- FIPE: API pública gratuita, copiada para o banco da CajuGo (listas sincronizadas; preço por versão uma vez por mês); o formulário não depende da API no ar.

## 005b · Aprovação prévia — tela 14c
- Estado "pendente de aprovação"; fila [14c] com checagens automáticas (fotos ≥ mínimo, preço vs. FIPE, placa/chassi), aprovar / pedir ajuste com motivo e aviso à loja. A regra vem desligada por padrão (PRD §5.12).

## 006 · Vitrine e comprador — telas 1a, 1b, 6d, 9a, 12a–12d, 12g, 14a, 14b, 15a
> ✅ **Implementada** em 2026-11-15 (`docs/specs/006-showcase/`): vitrine [1a] pré-renderizada e `/vitrine` com filtros (ADR 0013), catálogo da loja, filtros [6d] com contagem ao vivo, busca sem acento, ordenações, "Carregar mais" por cursor (também em [1c]), página do veículo [1b] com Car/Offer, [12a]–[12d], [12g], desktop [15a], 308/404 reais no `proxy.ts`, sitemap em índice. LCP 1,3–2,0 s e CLS ≤ 0,002 em 4G no build de produção. Migration `0011` no staging e no prod. Favoritos, simulador, Caju Indica, mensagem à loja e denúncia ficam na 006b/006c e seguintes.
- **Paginação (API.md §3):** a lista [1c] e o catálogo da loja (005) ainda trazem todos os veículos de uma vez; o catálogo completo daqui entra com paginação, e [1c] junto.
- **Status HTTP real nas páginas públicas (SEO):** hoje `/loja/{slug}` (003) responde 200 com redirecionamento no navegador e 404 "suave" (`noindex`), porque o Next 16 envia o layout antes da página (streaming). Catálogo e veículo precisam de 301/404 de verdade: resolver no `proxy.ts` só para `/loja/*` e `/v/*` (consulta indexada) ou renderizar essas páginas sem streaming do layout.
- Vitrine e catálogo da loja (mesmo layout), busca full-text, filtros, ordenação, cursor; view `showcase_vehicles`; ISR + `revalidateTag`.
- Página do veículo; guarda `?ref=` do vendedor; [12d] para vendido/oculto; [12g] para loja suspensa.
- Estados [12a, 12b, 12c]; desktop [15a].
- **SEO (`SEO.md`)**: título, descrição, canônica, JSON-LD e Open Graph pelas funções de `src/platform/seo/`, sitemap índice e `robots.txt`.

## 006b · Páginas de descoberta
> ✅ **Implementada** em 2026-11-15 (`docs/specs/006b-discovery/`): `/carros/{marca}`, `/carros/{marca}/{modelo}`, `/carros/{cidade}-{uf}`, `/carros/{cidade}-{uf}/{marca}` (ADR 0014) e índice `/carros`, com a lista da vitrine, filtros com a dimensão fixa, parágrafo gerado, caminho e JSON-LD; página vazia 200 fora do Google com a página acima; 404 real no `proxy.ts`; `discovery.xml`; links no veículo, na loja e na vitrine; nome conhecido da marca (`brandName`). LCP 1,2 s e CLS 0,002 em 4G no build de produção. Migrations `0012`–`0014` no staging; `0014` no prod pendente, **aplicar antes do push**.
- Páginas por marca, modelo e cidade (só com pelo menos 1 veículo) e links internos entre veículo, loja e descoberta (`SEO.md`).

## 006c · Ferramentas do comprador — telas 14a, 14b
> ✅ **Implementada** em 2026-11-16 (`docs/specs/006c-buyer-tools/`): simulador [14b] na página do veículo (só com "Exibir parcela estimada"; mesma conta Price do card; mensagem pronta à loja; abre antes do JavaScript); favoritos no aparelho com coração em todo card público e na página do veículo; `/favoritos` [14a] com "Baixou R$ X", "Vendido" levando à página do modelo e estado vazio, `noindex`. Sem migration. LCP 1,3–1,8 s e CLS ≤ 0,003 em 4G no build de produção.
- Simulador [14b] (Price, valores das regras); favoritos [14a] com selos, no aparelho.

## 006d · Avisar quando chegar — tela 12a (alerta)
> ✅ **Implementada** em 2026-11-16 (`docs/specs/006d-search-alerts/`): "Avisar quando chegar" [12a] na vitrine e na descoberta (nome, celular com WhatsApp, consentimento, honeypot e limite por IP; até 5 pendentes por celular; mesma busca não repete), tela Alertas do admin e do suporte com veículo compatível, `wa.me` com mensagem pronta e contador no menu, cancelar pelo link assinado, validade nas regras e job diário `/api/v1/cron/daily` que vence alertas e limpa rate limits, apagando nome e celular ao fechar. Migration `0015` no staging e no prod. `CRON_SECRET` na Vercel pendente (você).
- "Avisar quando chegar" [12a] com nome e celular, tela Alertas do admin com `wa.me`. Dividida da 006c no `/clarify` de 2026-11-16; o banner Caju Indica [9a] foi para a 010.

## 007 · Leads e desempenho do anúncio — telas 1b (formulário/WhatsApp), 3a, 6e
> ✅ **Implementada** em 2026-11-16 (`docs/specs/007-leads/`): formulário "Envie uma mensagem à loja" e WhatsApp (barra e simulador) virando lead em [1b], com origem via CajuGo / Seu catálogo pela aba e 1 lead de WhatsApp por aparelho a cada 24 h; visualizações 1 por aparelho por dia, sem robôs; menu do painel do lojista (Veículos · Leads · Minha loja · Conta) com contador; tela Leads [3a] com indicadores, filtros, avanço de status e Perdido; "Desempenho do anúncio" em [6e]; job diário apaga dados de leads com mais de 2 anos. Migration `0016` no staging e no prod. LCP de [1b] 1,86 s e CLS 0,001 em 4G no build de produção.
- Formulário com honeypot + rate limit; clique no WhatsApp gera lead; origem cajugo / catálogo (vendedor na 008/009).
- Tela Leads com status e destaque de novos; desempenho do anúncio [6e] (visualizações, leads, dias no ar).
- Dividida no `/clarify` de 2026-11-16: denúncias foram para a 007b.

## 007b · Denúncias — telas 14d, 14e
> ✅ **Implementada** em 2026-11-16 (`docs/specs/007b-reports/`): "Denunciar anúncio" [14d] na página do veículo (4 motivos, descrição, honeypot e limite por IP, 1 por aparelho a cada 24 h, sem guardar quem denunciou); fila "Denúncias" [14e] em `/admin/denuncias` com contador no menu, **Manter** e **Ocultar** com motivo, aba "Ocultados" com **Mostrar de novo**; o oculto sai da vitrine, da descoberta e do sitemap (`noindex`) e continua no catálogo; a loja recebe o aviso com o motivo, vende e exclui, não edita nem divulga, e republicar mantém oculto. Migration `0017` no staging e no prod. LCP de [1b] 1,97 s e CLS 0,001 em 4G no build de produção.
- Denunciar anúncio [14d] (anônimo, rate limit) e fila do admin [14e] (manter / ocultar com motivo).

## 008 · Rede Caju: vendedor — telas 7a, 7b, 7c, 7d, 13c, 7h
> ✅ **Implementada** em 2026-11-16 (`docs/specs/008-sellers/`): cadastro do vendedor [7a] (conta nova ou papel na mesma conta; CPF único, chave Pix, honeypot e limite por IP) com a foto do documento privada; curadoria do admin [7h] (suporte só vê; aprovar gera o código, bloquear com motivo, desbloquear); área do vendedor com status ou painel [7b], vitrine [7c] com "Você ganha R$ X", link `?ref=` e "Pedir parceria"; clique do link 1 por aparelho a cada 24 h; lead "via vendedor {nome}" quando o vendedor é parceiro; conta [13c] com CPF mascarado e troca da chave Pix. Extrato e "Recebi" na 008b. Migration `0018` no staging e no prod. LCP de [1b] pelo link 1,96 s e CLS 0,001.
- Cadastro do vendedor (CPF, chave Pix, documentos privados) → em análise → admin aprova/bloqueia [7h].
- Painel, vitrine com "Você ganha R$ X", link `?ref=`, pedir parceria; extrato com "Recebi"; conta.

## 009 · Rede Caju: lojista e venda — telas 7e, 7f, 7g, 13a, 13b, 13d
> ✅ **Implementada** em 2026-11-17 (`docs/specs/009-store-network/`): Comissão [7e] ("Aceitar vendedores", comissão padrão até 10% ou R$ 10.000 com prévia da taxa, ajuste por veículo); Vendedores [7f] (aprovar, recusar, encerrar; parceiros com celular e Pix; bloqueado com selo); bloco Rede Caju na Conta; **Confirmar venda** [7g] com o vendedor sugerido pelo link, outro parceiro ou a loja, comissão e taxa CajuGo calculadas e guardadas, veículo fora de todos os lugares na hora; desfazer cancela venda, comissão e taxa (não com comissão paga). Parceria só vale com a loja aceitando vendedores. Migration `0019` no staging e no prod. Convite, perfil, avaliação e denúncia de vendedor na 009b.
- Comissão da loja (% ou fixo, ajuste por veículo); aceitar vendedores.
- Parcerias (aprovar, recusar, convidar, encerrar); vendedores disponíveis e perfil; avaliar; denunciar vendedor.
- **Confirmar venda** [7g]: atribuição, valor final, comissão (A receber/Paga), **taxa CajuGo** registrada para a próxima fatura; veículo sai de todos os lugares.

## 008b · Rede Caju: extrato do vendedor — tela 7d
> ✅ **Implementada** em 2026-11-23 (`docs/specs/008b-seller-statement/`): Extrato [7d] com filtros Todas · A receber · Pagas (na URL, com contagens), valor final e comissão, **Recebi** com confirmação e **Desfazer** por 24 h, Carregar mais; painel [7b] com a receber, vendas do mês e últimas vendas; aviso ao vendedor na venda confirmada e à loja no Recebi e no desfazer. Migration `0021` no staging (prod com autorização).
- Extrato com filtros (Todas · A receber · Em análise · Pagas) e **Recebi**; "a receber", vendas do mês e últimas vendas no painel [7b]. Dividida da 008 no `/clarify` de 2026-11-16: depende da Confirmar venda [7g] da 009.

## 010 · Caju Indica — telas 8a–8g, 9a, 9b, 9d, 9e
> ✅ **Implementada** em 2026-11-24 (`docs/specs/010-referrals/`): landing do link [8c] (`noindex`), cadastro do indicador [9b], [8a]/[9d] com código e link (um por pessoa, também para o vendedor), indicações [8b] com status calculados, recompensa nas primeiras mensalidades da loja indicada (uma por fatura, mesmo paga com atraso), crédito do lojista [8e] abatido na fatura, saldo do vendedor e do indicador, banner e rodapé na vitrine [9a], regras do programa nos códigos. Migration `0022` no staging (prod com autorização). Resgate, [8g] e campanhas na 010b.
- Banner e rodapé "Indique uma loja e ganhe" na vitrine [9a] (vindo da 006d), com a recompensa das regras e oculto com o programa desligado.
- Código/link pessoal, landing [8c], aplicação no cadastro (vem da 003), indicações e status.
- Recompensas creditadas na confirmação do pagamento da indicada (até 3 meses, pausa em atraso); crédito do lojista; saldo e resgate Pix ≥ mínimo; admin marca Pix pago; regras e links de campanha [8f].
- Antifraude: autoindicação, CPF único por resgate.

## 009b · Rede Caju: convite, perfil, avaliação e denúncia — telas 13a, 13b, 13d
- Vendedores disponíveis e convite [13a]; perfil do vendedor com vendas, lojas, nota e avaliações [13b] (lojista avalia); denunciar vendedor [13d] com análise do admin (motivos do PRD §5.7). Ficou de fora da 009 e não tinha seção no PLAN (incluída em 2026-11-24).

## 010b · Caju Indica: resgate, admin e campanhas — telas 9e, 8g, 8f (links)
- Resgate por Pix [9e] com CPF único e chave Pix no primeiro resgate; indicações e pagamentos do admin [8g] com **Marcar Pix pago** e `wa.me`; links de campanha [8f] sem recompensa. Dividida da 010 no `/clarify` de 2026-11-23.

## 011 · Fatura, atraso, suspensão e cancelamento — telas 10c, 12f, 12g, 12h, 4b, 3c
> ✅ **Implementada** em 2026-11-23 (`docs/specs/011-billing-cycle/`): fatura mensal aberta pelo job 3 dias antes do vencimento (mensalidade + taxas CajuGo das vendas via vendedor − créditos), uma por mês; atraso no dia seguinte e suspensão depois da tolerância, sem mexer em loja com comprovante em conferência; [10c] e Pix da mensal com o total em aberto, quitação da mais antiga e sobra como crédito; alerta no painel e [12f]; Conta [3c]; Assinaturas [4b] com MRR, vencendo em 3 dias, Suspender e Reativar com motivo; taxa de venda desfeita sai da fatura ou vira crédito. Migration `0020` no staging e no prod. Cancelamento e fim da assinatura na 011b.
- Fatura mensal = mensalidade + taxas Rede Caju − crédito Caju Indica; pagamento pela mesma fila de comprovantes (004).
- Jobs diários: vencimentos em 3 dias (lista + `wa.me`), `past_due`, suspensão após tolerância, reativação na confirmação, cancelamento no fim do período, arquivamento após retenção, liberação de slug.
- Cancelar [12h] com desfazer; Assinaturas do admin [4b]; Conta do lojista [3c].

## 011b · Cancelamento e fim da assinatura — telas 12h, 4b (Editar plano)
> ✅ **Implementada** em 2026-11-24 (`docs/specs/011b-cancellation/`): Cancelar assinatura [12h] na Conta com motivo, no ar até o próximo vencimento e **Desfazer** até lá (aviso no painel); em atraso ou suspensa, cancelada na hora com as faturas abertas canceladas; o job encerra o período (crédito expira, parcerias encerradas, fora do ar), arquiva em 90 dias (apaga loja, veículos sem venda, fotos, comprovantes, leads e a conta de login sem outro papel; perfil anônimo; ficam nome, faturas e pagamentos) e dá endereço provisório a quem não pagou em 7 dias; Reassinar com nova 1ª mensalidade; loja cancelada com 404 "Esta loja não está mais na CajuGo"; [4b] com Cancelamento agendado, Canceladas e **Editar plano** (vigência futura, aviso de 30 dias, lista de `wa.me`). Migration `0023` no staging; no prod, pendente de autorização.
- Cancelar [12h] com motivo e desfazer até o fim do período; fim do período (cancelada), arquivamento em 90 dias, liberação do endereço sem 1º pagamento em 7 dias, Editar plano com aviso de 30 dias. Dividida da 011 no `/clarify` de 2026-11-23.

## 012 · Fidelidade ao design nas telas já entregues — todas as telas de 001 a 011b, 15b
- Pedido do dono do produto (2026-11-24): seguir o design de forma fiel. Comparação lado a lado com as capturas de `docs/design/telas/` em 390 e 1280 px; cabeçalho escuro com KPIs, sidebar escura no desktop, card de loja com sigla, selos, tabela de veículos [15b], card escuro da assinatura em [3c]. Sem mudar regra de negócio. Spec em `docs/specs/012-design-fidelity/` (draft).
> ✅ **Implementada** em 2026-12-11 (`docs/specs/012-design-fidelity/`): telas conferidas com as capturas em 390 e 1280 px (`comparacao.md` sem pendência), e2e `design-fidelity.spec.ts` com auditoria de toque/rótulo/rolagem, botões pequenos com 44 px, LCP 0,24–0,67 s e CLS 0 no build de produção (4G, CPU 4×). Suíte e2e: 145 passaram, 0 falharam.

## 012b · Admin: painel, lojas, usuários e detalhe da loja — telas 4a, 1d, 6g, 4c (equipe e logs), 15c
> ✅ **Implementada** em 2026-11-25 (`docs/specs/012b-admin-panel/`): painel [4a] e Visão geral [15c] com KPIs, Precisa de atenção e Comprovantes Pix inline; Lojas [1d] com Veículos CajuGo e Usuários; Nova loja; detalhe da loja [6g] com editar, senha temporária, histórico no Log e suspender/reativar; Equipe CajuGo na Conta; Log com regras e logs de atividade; menu Mais no celular. Migration `0024` no staging e no prod. A fila de aprovação inline vai com a 005b.
- Painel com KPIs e "Precisa de atenção" (comprovantes, vencimentos, atrasos, vendedores em análise, aprovações, denúncias, resgates, alertas de busca).
- Lojas, usuários, detalhe da loja (senha temporária, suspender/reativar), equipe CajuGo, logs de atividade.
- Desktop: painel do lojista [15b] e admin [15c] com sidebar e filas inline.

## 014 · Tipos de veículo e o que a loja vende — telas 2a, 3b, 1a, 1b, 15a
- 11 tipos (carro, moto, scooter, picape, van, ônibus, caminhão, trator, quadriciclo, motorhome, implemento); o lojista diz o que vende; ficha e campo obrigatório por tipo; filtro Tipo → Marca → Modelo na vitrine. Spec em `docs/specs/014-vehicle-types/` (planned: plano e 20 tasks; em 2026-11-29 entraram SUV e utilitário, Minivan, Triciclo e ciclomotor, Bicicleta elétrica e mais categorias de máquinas pesadas, e as ilustrações novas).
> ✅ **Implementada** em 2026-12-11 (`docs/specs/014-vehicle-types/`): 15 tipos com ficha, campos obrigatórios e filtros próprios, FIPE de carros, motos e caminhões, histórico do veículo, busca e sitemap por tipo; sem "o que a loja vende" (D-ANUNCIANTE). Migration `0034` no staging e no prod.

## 015 · Compare os preços (FIPE) e financiamento — tela 1b
> ✅ **Implementada** em 2026-11-25 (`docs/specs/015-price-compare-financing/`): FIPE pela fipe.api.br v2; fim da parcela estimada e do simulador; página do veículo completa (galeria contida com setas, coluna da direita com preço, Ver parcelas, WhatsApp e mensagem, Sobre a loja com aberta agora, Compare os preços com a média CajuGo e a FIPE, Veja as parcelas com o aviso da integração com os bancos, Você também pode gostar), rodapé do site. Migrations `0024`, `0025` e `0026` aplicadas no staging e no prod em 2026-11-25 (autorizadas pelo dono).

## 016 · LaudoCaju · consulta veicular por Pix — telas 1b, admin
- **Pedidos de contato (017, 2026-11-25):** "Quero ser avisado" do leilão e "Esqueci a senha" caem no admin em Contatos; migration `0027` aplicada no staging e no prod em 2026-11-25 (autorizada pelo dono).
- Pedido com contato, veículo e Pix de R$ 70; fila do admin (Recebi, Enviei); página de vendas `/laudocaju`. Spec em `docs/specs/016-laudo-caju/` (in-progress, **pausada pelo dono em 2026-11-25**: feitas T001 e T002; a `0026` já está no prod).

## 018 · Indicação legítima — telas 4c (lojista), 8b, 8g
- O lojista indicado vê quem indicou e contesta; o admin invalida ou mantém. Spec em `docs/specs/018-referral-legitimacy/` (planned: plano e 7 tasks em 2026-11-25).

## 020 · Anunciante pessoa física ou lojista
> ✅ **Implementada** em 2026-11-29 (`docs/specs/020-advertiser-types/`): pessoa física (CPF) com 1 veículo no ar por vez, lojista (CNPJ) sem limite, conferido no servidor ao publicar e ao desfazer venda; textos públicos com "anunciante" e "seus veículos".

## 019 · Procedência e situação do veículo — telas 2a, 1a, 1b, 14d
- Leilão, sinistro, GNV, remarcação, gravame e restrições: livres, com aviso obrigatório ou bloqueados (no servidor); declaração de veracidade; selo Leilão; filtro Procedência. Spec em `docs/specs/019-vehicle-provenance/` (in-progress: T001, T002 e T008 feitas; migration `0028` no staging e no prod em 2026-11-29, autorizada pelo dono).

## 017 · Página inicial e menu do site
- `/` como página inicial, vitrine em `/veiculos`, páginas por tipo, menus Comprar · Vender · Aluguel · Financiar · Serviços · Cuidar · Assinar · Descobrir, páginas de vendas em `/conheca/*`, Entrar e cadastros com desktop. Spec em `docs/specs/017-home-menu/`.
> ✅ **Implementada** em 2026-11-25: página inicial, vitrine em `/veiculos` e páginas por tipo, menus com Em breve no desktop e no celular, rodapé, páginas de vendas em `/conheca/*`, Entrar e cadastros com versão desktop, pedidos de contato no admin (Contatos) sem número da equipe em público. Migration `0027` no staging e no prod.

## 014b · Tipos de veículo · descoberta, alertas, admin e cadastro da loja — telas 5b, 5c, 14c, 14e, 1d
- Páginas `/motos/...`, `/caminhoes/...` etc.; alerta de busca por tipo; tipo nas filas do admin; landing e cadastro com "o que você vende". Spec em `docs/specs/014b-vehicle-types-discovery/` (draft).

## 013 · Lançamento — tela 12i
- Termos e privacidade [12i] (rascunho para revisão jurídica): Rede Caju, Caju Indica, LGPD, encarregado.
- Valores definitivos de `settings` (chave Pix etc.); checklist de produção do `DEPLOYMENT.md`.
- Medir o login em produção com tráfego real (AUT-NFR-001: p95 ≤ 2 s): com a função aquecida ~0,3 s no servidor, mas o *cold start* da Vercel passa de 2 s; avaliar se pede ajuste.
- Rotacionar as credenciais que passaram pelo chat (chave secreta e senha do banco do `cajugo-prod`, senhas das contas admin).
- Revisão de segurança (`SECURITY.md` §12) e acessibilidade (`DESIGN.md` §7); performance (LCP < 2,5 s em 4G).
- **Auditoria de SEO** de todas as páginas públicas; Google Search Console e Bing Webmaster com sitemap enviado.
- Decidir: Vercel Pro ou migração para VPS antes de cobrar; fase 2 dos endereços (PRD §1.7) quando houver domínio.
- Trocar as credenciais que apareceram no chat durante o setup: senha do banco do `cajugo-staging`, a API Key Root do Cloudinary e a secret key do Supabase (`sb_secret_…`). Adiado por decisão do dono em 2026-10-23.

---

## Fase 2 (depois do MVP)
- **Atendimento CajuGo** (decisão do dono em 2026-11-29): sem vendedores externos; os interessados caem para a equipe interna, que qualifica e fecha a venda por comissão. Plano em `docs/atendimento/PLAN.md`; specs `clarified` em 2026-12-01: **021** atendimento e vendedores internos, **022** comissão da CajuGo, **023** pessoa física sem mensalidade e com verificação, **024** encerramento da Rede Caju. Ordem: 024 (rápida) → 021 → 022 → 023. ✅ **024** implementada em 2026-12-01 (migration `0029`); ✅ **021** implementada em 2026-12-03 (migration `0030`, papel `sales`, `/atendimento`, Tenho interesse no lugar do WhatsApp do anunciante). ✅ **022** implementada (migration `0031`). ✅ **023** implementada em 2026-12-11 (`docs/specs/023-individual-advertiser/`): cadastro com Pessoa física ou Lojista e CPF/CNPJ, CPF único, documento com foto privado no painel, aprovação da loja exige o documento (admin ou vendedor da carteira), fotos apagadas 30 dias depois. Migrations `0029` a `0035` aplicadas no staging e no prod.
- **Anúncio com exclusividade, sem mensalidade** (decisão do dono em 2026-12-03): spec `docs/specs/025-exclusive-listing/`. ✅ Implementada em 2026-12-11 (contrato, aprovação da loja e dos veículos, previsão de venda que começa no fim dos 30 dias de exclusividade, andamento da venda). A cobrança por Pix fica no sistema, desligada, para outros módulos.
- **Caju Indica com prêmio fixo** (decisão do dono em 2026-12-04): R$ 50 uma vez por indicação bem-sucedida. Spec `docs/specs/026-referral-flat/` (clarified).
- **CajuGo Agro** (decisão do dono em 2026-11-29): tratores, colheitadeiras e implementos agrícolas num produto próprio, reaproveitando a estrutura do CajuGo Veículos. Plano em `docs/agro/PLAN.md`; não é feito agora.
Cobrança automática com gateway (Stripe ou outro): Pix automático, cartão, webhooks, recibos e troca de forma de pagamento. Login por celular com código [9c]. Envio automático de avisos (WhatsApp Business API, SMS, e-mail) e alerta de queda de preço. Backup do banco (Supabase Pro ou `pg_dump` agendado) quando houver lojistas pagando. Usuário de banco próprio (`app_user`) com menos permissões. Recuperação de senha automática por e-mail (SMTP próprio no Supabase Auth). Pagamento de comissão intermediado pela plataforma. Consulta de placa, analytics de funil, app Expo (aí entra a API com Bearer e a spec OpenAPI), motos/caminhões.
