---
id: 025
slug: exclusive-listing
title: Anúncio com exclusividade de venda, sem mensalidade
status: implemented
owner: dono do produto
created: 2026-12-03
---

# 025 · Anúncio com exclusividade de venda

## Contexto
Decisão do dono em 2026-12-03: "eu quero que seja anunciado na nossa plataforma e nós cuidamos da prospecção e venda, mas isso exige um contrato de exclusividade, e isso permite entrar na nossa vitrine. Nesse caso, não precisa pagar a taxa de 100 reais. Se não quiser isso, não anuncia na nossa loja. Não tem mais o pagamento dessa taxa de uso dos 100 reais, mas deixe isso no sistema de forma que possa ser aproveitada em outros módulos."

Quem anuncia (pessoa física ou lojista, 020) assina o **contrato de anúncio com exclusividade**: a CajuGo divulga, prospecta, atende (021) e vende, e ganha a comissão (022). Sem contrato, não anuncia. A mensalidade do Plano Catálogo deixa de ser cobrada; a cobrança por Pix (004, 011) continua no sistema, desligada, para outros módulos (a comissão da 022 usa a mesma fatura).

## Decisões (recomendação aceita pelo dono: "faça o que você recomendou")
- **D1** O contrato é aceito no cadastro (e por quem já anuncia, no próximo acesso). O aceite guarda a versão do texto, a data e quem aceitou.
- **D2** (dono, 2026-12-04, substitui a versão anterior) A exclusividade de cada veículo vale **30 dias a contar da data em que ele entra na vitrine**. Se a CajuGo não vender nesse prazo, a exclusividade sobre aquele veículo acaba. Recomendação aplicada: se o anunciante vender depois para um comprador que a CajuGo atendeu naquele veículo, nos 90 dias seguintes, a comissão continua devida.
- **D3** Vendido fora da CajuGo durante a exclusividade: a comissão é devida (substitui o "Vendido por mim sem comissão" da 022). Para vender por conta própria, o anunciante tira o veículo do ar antes.
- **D4** A mensalidade fica desligada por uma regra do admin (**Cobrar mensalidade**: não). Com ela desligada, ninguém passa pelo pagamento e o ciclo de cobrança não abre faturas mensais.
- **D6** (dono, 2026-12-03) "Todo o contato, leads etc. fica dentro da equipe interna de vendedores CLT/CPF/PJ vinculados à CajuGo": o contato do interessado nunca vai para o anunciante nem para fora da equipe; o vendedor interno tem o **vínculo** registrado (CLT, autônomo com CPF ou PJ).
- **D5** O texto do contrato é um rascunho até a revisão jurídica (item do lançamento, 013).

## Requisitos funcionais
- **EXC-FR-001** O cadastro [5c] termina com o contrato: resumo (exclusividade de venda, comissão só quando a CajuGo vende, 90 dias depois de sair do ar, comissão devida se vender por fora), link para o texto completo e o aceite. Sem aceite, não cria a conta de anunciante.
- **EXC-FR-002** Com o contrato aceito e a mensalidade desligada, o anunciante fica **no ar** na hora (lojista) ou depois da verificação do documento (pessoa física, 023); não vê pagamento.
- **EXC-FR-003** Quem já anunciava vê o contrato ao entrar no painel e só volta a usar o painel e a aparecer na vitrine depois de aceitar.
- **EXC-FR-004** O admin liga ou desliga **Cobrar mensalidade** nas regras [4c]; desligada, o ciclo não abre faturas mensais nem suspende por falta delas.
- **EXC-FR-005** "Marcar como vendido" pelo anunciante com o veículo no ar gera a comissão (D3), com o aviso antes de confirmar.
- **EXC-FR-006** Páginas de vendas, home e cadastro falam de anúncio com exclusividade, sem mensalidade, comissão só na venda.

- **EXC-FR-007** Ao convidar um vendedor interno [4c], o admin informa o vínculo (CLT, autônomo CPF ou PJ); a Equipe mostra o vínculo de cada um.

- **EXC-FR-008** (dono, 2026-12-03: "dentro da plataforma o anunciante pode acompanhar o processo de compra/venda") No painel, cada veículo mostra o **andamento da venda**: os interessados numerados (Interessado 1, 2…), a etapa de cada um (Novo, Em atendimento, Visita ou proposta, Vendido, Perdido), a data da última mudança e as **atualizações para o anunciante** que o vendedor interno escreve no atendimento (ex.: "visita marcada sábado às 10h", "proposta de R$ 48.000"). Venda registrada pela equipe aparece com o valor e a comissão para confirmar (022).
  - Dado um atendimento em Visita ou proposta com uma atualização para o anunciante, quando o anunciante abre o veículo no painel, então vê a etapa e a atualização, sem nome nem contato do interessado.
- **EXC-FR-009** No atendimento [021], o vendedor interno escolhe se a anotação é **interna** (só equipe) ou **atualização para o anunciante**; o padrão é interna.

- **EXC-FR-010** (dono, 2026-12-03: "anunciou conosco, tem que ter contrato de exclusividade. Nós informamos uma previsão até que o bem seja vendido") Todo veículo anunciado tem uma **previsão de venda** (data até quando a CajuGo prevê vender), definida pelo vendedor interno responsável ou pelo admin depois de avaliar o veículo, e atualizada quando mudar, com o motivo. O anunciante vê a previsão no veículo e no andamento (EXC-FR-008), com o histórico das mudanças.
  - Dado um veículo publicado com previsão de venda em 15/01/2027, quando o anunciante abre o veículo no painel, então vê "Previsão de venda: até 15/01/2027".
- **EXC-FR-015** (dono, 2026-12-04: "vendemos cada veículo anunciado em até 15 dias", depois "até 30 dias") A previsão de venda começa em 30 dias depois da entrada na vitrine (o fim da exclusividade, D2); o vendedor interno ajusta com o motivo. Os textos falam em **meta de 15 dias, que pode chegar a 30** (dono, 2026-12-04: "a meta é 15 dias, mas pode chegar a 30 dias, não uma promessa") (não promessa), para não virar propaganda enganosa (CDC).
- **EXC-FR-016** (dono, 2026-12-04: "consultores, com outro nome, para cada comprador e até para o vendedor, 24 h por dia") O vendedor interno aparece para o público como **Especialista CajuGo**: cada comprador e cada anunciante têm o seu, e os textos falam em atendimento 24 horas. A escala da equipe precisa cobrir as 24 horas antes do lançamento (item do 013).
- **EXC-FR-011** Veículo publicado sem previsão aparece para a equipe na fila [Atendimento] como **Definir previsão**; previsão vencida sem venda aparece como **Previsão vencida**, para o vendedor rever com o anunciante (preço, fotos, nova data).

- **EXC-FR-012** (dono, 2026-12-04: "a loja precisa ser aprovada pela CajuGo e cada veículo também, de maneira individual ou em lote. Um sinal de que foi aprovada é que ela aparece na vitrine") O anunciante só aparece na vitrine depois que o admin **aprova** a loja (com o contrato aceito); recusada, ele vê o motivo e pode corrigir e pedir de novo.
- **EXC-FR-013** Todo veículo publicado fica **Aguardando aprovação** e só entra na vitrine e no catálogo depois que o admin ou o vendedor interno responsável aprova. A fila **Aprovações** do admin aprova ou recusa (com motivo) um a um ou vários de uma vez (marcar e **Aprovar selecionados**).
  - Dado três veículos aguardando, quando o admin marca dois e toca em Aprovar selecionados, então os dois aparecem na vitrine e o terceiro continua aguardando.
- **EXC-FR-014** No painel, o anunciante vê o status de cada veículo (Aguardando aprovação, Aprovado · na vitrine, Recusado com o motivo) e o da loja; aprovado é o que está na vitrine.

- **EXC-FR-017** No 30º dia na vitrine sem venda, a exclusividade daquele veículo termina sozinha: o anunciante recebe o aviso e pode continuar com a CajuGo (renova por mais 30 dias) ou tirar o veículo e vender por conta própria, sem comissão (salvo D2). A equipe vê o veículo como **Exclusividade vencendo** 5 dias antes.

## Requisitos de segurança e privacidade
- **EXC-SEC-004** A atualização para o anunciante é texto livre do vendedor, mostrado como escrito; a tela do atendimento avisa para não colocar nome nem contato do interessado.
- **EXC-SEC-003** Nome, WhatsApp, e-mail e mensagem do interessado só aparecem para a equipe interna (vendedor responsável e admin); nenhuma tela, aviso, e-mail ou exportação do anunciante traz esses dados (reforça ATD-SEC-001).
- **EXC-SEC-001** O aceite é registrado com versão, data e conta, e fica no registro de atividade; não pode ser desfeito pelo anunciante.
- **EXC-SEC-002** Loja sem contrato aceito não aparece na vitrine, no catálogo nem no sitemap.
