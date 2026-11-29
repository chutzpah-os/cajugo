---
id: 020
slug: advertiser-types
title: Anunciante pessoa física ou lojista
status: implemented
owner: dono do produto
created: 2026-11-29
---

# 020 · Anunciante pessoa física ou lojista

## Contexto
Pedido do dono em 2026-11-29: a CajuGo é um espaço para anunciar veículos, não uma loja, e não é só para lojistas. Pessoa física (CPF) e lojista (CNPJ) anunciam pelo mesmo Plano Catálogo. Os textos públicos falam de **anunciante** e de "seus veículos", não de "loja" e "estoque". Lojista é quem tem CNPJ. Pessoa física e lojista usam o mesmo painel (o que era só do lojista): quem coloca o seu ou os seus veículos na vitrine tem o mesmo painel. No código, a conta de quem anuncia continua sendo a `store`.

## Fora de escopo
- Preço diferente para pessoa física (fica o Plano Catálogo, R$ 100/mês, até o dono decidir).
- O novo atendimento pela equipe CajuGo (sem vendedores externos): plano próprio em `docs/atendimento/PLAN.md`.

## Requisitos funcionais
- **ADV-FR-001** Anunciante com CPF tem no máximo 1 veículo no ar (publicado ou oculto). Publicar outro ou desfazer uma venda com outro já no ar é recusado com a mensagem "Pessoa física anuncia 1 veículo por vez…", e o veículo fica como estava. Vendido, rascunho e despublicado não contam. Só contam os veículos da própria conta.
  - Dado um anunciante com CPF e 1 veículo publicado, quando publica o 2º, então recebe 409 e o 2º continua rascunho.
- **ADV-FR-002** Anunciante com CNPJ, ou que ainda não informou o documento (antes do 1º pagamento, quando nada aparece na vitrine), publica sem limite.
  - Dado um anunciante com CNPJ e 2 veículos no ar, quando publica o 3º, então ele é publicado.
- **ADV-FR-003** Menus, rodapé, página inicial, Entrar e as páginas de vendas e de cadastro dizem "Anunciar meus veículos", "Para quem anuncia" e "Pessoa física ou lojista", e mostram o limite (pessoa física: 1 veículo por vez; lojista: sem limite).

## Pendências
- Pessoa física que informa o CPF no pagamento já com mais de 1 veículo no ar: hoje continuam no ar; decidir se o pagamento recusa ou se os excedentes voltam a rascunho.
