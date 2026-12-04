---
id: 021
slug: cajugo-sales
title: Atendimento CajuGo · vendedores internos e fila de interessados
status: implemented
owner: dono do produto
created: 2026-12-01
---

# 021 · Atendimento CajuGo

## Contexto
Decisão do dono em 2026-11-29 e 2026-12-01: "quem vende é a própria CajuGo. Os vendedores são vendedores internos, contratados pela CajuGo, com vínculo com a CajuGo." O interessado não fala mais direto com o anunciante: o contato cai para a equipe, que trata, qualifica e fecha a venda. Isso evita golpes e garante a comissão (022). A CajuGo não é dona dos veículos: o veículo é do anunciante e a equipe intermedia. Plano e reaproveitamento do módulo da Rede Caju em `docs/atendimento/PLAN.md`.

Sucesso: um visitante clica em **Tenho interesse**, o pedido aparece na fila de um vendedor interno, que liga, qualifica, marca a visita e registra a venda.

## Atores
- **Vendedor interno**: funcionário da CajuGo; atende os interessados e cadastra anunciantes.
- **Admin**: cria e desliga vendedores internos, vê toda a fila e redistribui.
- **Anunciante** (pessoa física ou lojista, 020): acompanha o andamento dos interessados nos seus veículos.
- **Visitante**: deixa o contato.

## Fora de escopo
- Comissão e cobrança (022), anunciante pessoa física sem mensalidade e verificação (023), encerramento da Rede Caju (024).
- Chat dentro da CajuGo, ligação pelo sistema, agenda integrada.

## Requisitos funcionais
- **ATD-FR-001** Na página do veículo [1b], nos cards e no catálogo do anunciante, o botão **Tenho interesse** abre um formulário (nome, WhatsApp, aceite) e o pedido vai para a fila de atendimento da CajuGo. O WhatsApp do anunciante não aparece em nenhuma página pública.
  - Dado um veículo publicado, quando o visitante envia nome e WhatsApp, então vê "A equipe CajuGo vai te chamar no WhatsApp" e o pedido aparece na fila.
- **ATD-FR-002** O admin convida um **vendedor interno** pela Equipe (012b), com nome e e-mail, e pode desligá-lo; desligado, perde o acesso e os seus atendimentos abertos voltam para a fila geral.
  - Dado um vendedor interno desligado, quando ele tenta abrir o Atendimento, então é recusado e os pedidos dele estão na fila geral.
- **ATD-FR-003** Cada anunciante pode ter um vendedor interno responsável (**carteira**). O pedido de um veículo dele vai para esse vendedor; sem responsável, vai para a **fila geral**, onde qualquer vendedor interno pode **Assumir**.
  - Dado um anunciante com responsável, quando chega um pedido, então ele aparece só para o responsável e para o admin.
- **ATD-FR-004** O atendimento tem as etapas **Novo → Em contato → Qualificado → Visita ou proposta → Vendido** ou **Perdido** (motivo: sem resposta, desistiu, comprou outro, sem crédito, outro), com anotações e a data de cada mudança.
  - Dado um atendimento Qualificado, quando o vendedor marca Perdido sem motivo, então a mudança é recusada.
- **ATD-FR-005** No atendimento, o vendedor interno vê o contato do interessado e o do anunciante (com `wa.me`), o veículo e o histórico.
- **ATD-FR-006** O vendedor interno registra a **venda** com o valor final; o veículo sai da vitrine e do catálogo na hora, e a venda segue para a confirmação do anunciante e a comissão (022). Desfazer vale em até 7 dias.
- **ATD-FR-007** O vendedor interno cadastra um anunciante novo (pessoa física ou lojista) em nome dele: dados do anúncio, WhatsApp, e-mail e documento. A conta nasce com senha temporária (como no admin), e o vendedor vira o responsável.
  - Dado um vendedor interno, quando cadastra um anunciante, então a conta existe com senha temporária e o anunciante está na carteira dele.
- **ATD-FR-008** O admin vê a fila inteira, filtra por etapa e vendedor, e transfere atendimentos e carteiras.
- **ATD-FR-009** No painel, o anunciante vê os interessados de cada veículo e a etapa (Novo, Em atendimento, Visita, Vendido, Perdido), sem o nome nem o contato do interessado.

## Requisitos não funcionais
- **ATD-NFR-001** Fila e atendimento em 390 e 1280 px, alvos de pelo menos 44 px; a fila abre em até 1 s com 1.000 atendimentos.

## Requisitos de segurança e privacidade
- **ATD-SEC-001** O contato do interessado só aparece para o vendedor responsável e para o admin. O anunciante não o vê, nem o de outro anunciante, e o anunciante B não vê os interessados do A (404).
- **ATD-SEC-002** O formulário **Tenho interesse** tem campo isca e limite por rede; o pedido Perdido ou Vendido há mais de 180 dias tem nome e WhatsApp apagados.
- **ATD-SEC-003** Toda mudança de etapa, transferência e cadastro feito por vendedor interno fica no registro de atividade, com quem fez.
