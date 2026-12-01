# Atendimento CajuGo · plano (sem vendedores externos)

> Decisão do dono em 2026-11-29: "agora não vai ter mais vendedores externos. As pessoas mandam mensagem e cai para os admin/vendedores internos. Nós recebemos o contato dos interessados, tratamos, fazemos as qualificações e fechamos as vendas. Dessa forma evita golpes e ganhamos na comissão." A CajuGo continua sendo um **espaço para anunciar veículos**, não uma loja: não compra nem é dona dos veículos; a equipe intermedia o contato e a venda.

## O que muda
| Hoje | Depois |
|---|---|
| O interessado clica em WhatsApp e fala direto com o anunciante | O interessado deixa o contato (ou fala no WhatsApp da CajuGo, sem número público: HOM-SEC-001) e o lead cai na **fila de atendimento** do admin |
| Rede Caju: vendedores independentes divulgam e ganham comissão | **Vendedores internos** (equipe CajuGo, papel novo `sales`) atendem, qualificam e fecham; a Rede Caju externa sai do ar |
| "Sem comissão na venda" no Plano Catálogo | A CajuGo ganha **comissão** nas vendas que fecha |
| Lead no painel do lojista | O anunciante vê o andamento (em atendimento, visita marcada, vendido) e confirma a venda |

## Peças que se reaproveitam
- **Leads (spec 006)**: o lead passa a ter um responsável da equipe e as etapas da qualificação (novo → em contato → qualificado → visita/proposta → vendido/perdido).
- **Contatos do admin (HOM-FR-009)**: a mesma ideia de fila, com contador no menu.
- **Vendas e comissão da Rede Caju (009)**: o registro de venda, a taxa e a confirmação pelo anunciante servem para a comissão da CajuGo.
- **Permissões** (`src/domains/auth/permissions.ts`): o papel `sales` com `leads.handle`, sem acesso a pagamentos nem à equipe.

## Como reaproveitar o módulo do vendedor (`src/domains/sellers`, Rede Caju)
O vendedor independente acabou, mas quase todo o módulo serve à equipe interna e ao combate a golpes:

| Peça de hoje | Vira |
|---|---|
| Cadastro e aprovação do vendedor, papel `seller` | **Vendedor interno** (papel `sales`), convidado pelo admin como a equipe (012b), sem cadastro público |
| Documento com foto, conferido pelo admin (`document-form`, curadoria) | **Verificação do anunciante pessoa física** antes de entrar no ar (CPF e documento com foto): a peça antigolpe |
| Link de divulgação com código e contagem de cliques (`click-ping`, `clicks`) | Link do vendedor interno: o lead que chega pelo link já cai com ele |
| Vitrine do vendedor (`seller-showcase-list`) | Lista de trabalho da equipe: veículos para oferecer, com filtros |
| Confirmar venda [7g], comissão e taxa (`commission.ts`, `confirm-sale`, desfazer em 7 dias) | **Comissão da CajuGo** na venda fechada pela equipe, confirmada pelo anunciante |
| Comissão por loja e por veículo (`commission-form`, `vehicle-overrides`) | Comissão da CajuGo combinada com cada lojista, com ajuste por veículo |
| Extrato do vendedor (`statement`) e chave Pix | Extrato da comissão de cada vendedor interno (meta e bônus), se o dono quiser pagar por venda |
| Parcerias loja ↔ vendedor (`partners-view`, decisões) | **Carteira**: cada anunciante tem um vendedor interno responsável |
| Painel `/rede-caju` (início, vitrine, extrato, conta, avisos) | Painel do vendedor interno, com a fila de atendimento no início |

Sai: o cadastro público `/rede-caju/cadastro`, a página de vendas `/conheca/rede-caju`, os menus "Ser vendedor da Rede Caju" e as regras de vendedor bloqueado e denunciado.

## Decisões do dono (2026-12-01)
1. Comissão: percentual do valor da venda, pago pelo anunciante, com mínimo e máximo configuráveis e sem teto fixo ("a CajuGo pode ganhar muito"), informada e aceita antes de publicar; só se a CajuGo vender (spec 022).
2. Plano: lojista R$ 100/mês + comissão; pessoa física sem mensalidade, só comissão, com verificação do documento (023).
3. WhatsApp do anunciante some das páginas públicas; **Tenho interesse** leva à equipe (021).
4. Rede Caju: cadastro fechado, vendas confirmadas honradas, painel fecha em 30 dias (024).
5. Caju Indica continua (indicar pessoa física fica para depois).
6. Vendedores internos são funcionários da CajuGo e cadastram anunciantes em nome deles (021).

## Perguntas que existiam antes das decisões
1. **Comissão:** percentual ou valor fixo? Quem paga (anunciante, comprador)? Por tipo de veículo? Pessoa física paga igual à empresa?
2. **Plano Catálogo:** continua R$ 100/mês além da comissão, fica mais barato ou sai?
3. **Contato do anunciante na página do veículo:** some de vez (só a CajuGo atende) ou fica para quem anuncia direto?
4. **Rede Caju atual:** vendedores e vendas em andamento terminam como? Aviso, prazo, comissões pendentes pagas.
5. **Caju Indica:** continua (indicar anunciantes) ou sai também?
6. **Contrato e termos:** a intermediação com comissão precisa estar nos Termos e no aceite do anunciante (revisão jurídica, item do lançamento 013).

## Ordem sugerida (specs)
1. Fila de atendimento: lead para a equipe, papel `sales`, responsável e etapas.
2. Página do veículo e cards: "Tenho interesse" leva ao atendimento CajuGo.
3. Comissão da CajuGo: confirmar venda, valor e cobrança (reaproveita a 009).
4. Desligar a Rede Caju externa: menus, páginas de vendas, cadastro e painel do vendedor.
5. Textos: tirar "interessados direto no seu WhatsApp" e "sem comissão na venda" das páginas de vendas, da home e do cadastro.

Já feito em 2026-11-29 (pedido do dono, "a figura do vendedor independente acabou"): a Rede Caju saiu da home, dos menus, do rodapé, do Entrar, das páginas de vendas do anunciante e do sitemap; `/conheca/rede-caju` ficou `noindex`. O cadastro, o painel `/rede-caju` e as vendas em andamento continuam até a decisão 4.
