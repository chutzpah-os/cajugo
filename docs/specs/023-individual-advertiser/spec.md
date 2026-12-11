---
id: 023
slug: individual-advertiser
title: Anunciante pessoa física sem mensalidade, com verificação
status: implemented
owner: dono do produto
created: 2026-12-01
---

# 023 · Anunciante pessoa física

## Contexto
> Atualizado pela 025 (2026-12-03): ninguém paga mensalidade; todos anunciam com o contrato de exclusividade. Esta spec fica com a verificação do documento da pessoa física.

Decisões do dono em 2026-12-01: o lojista (CNPJ) continua com o Plano Catálogo de R$ 100/mês mais a comissão (022); a pessoa física não paga mensalidade, só a comissão quando a CajuGo vende. Para evitar golpe, a pessoa física é verificada antes de o veículo aparecer (reaproveita a conferência de documento da Rede Caju). Continua o limite de 1 veículo no ar (020).

## Requisitos funcionais
- **PFA-FR-001** O cadastro [5c] começa com **Pessoa física** ou **Lojista**, com CPF ou CNPJ válidos; o documento fica na conta desde o cadastro.
- **PFA-FR-002** Pessoa física não passa pelo pagamento: depois do cadastro, envia o documento com foto (frente e verso) e o veículo pode ser cadastrado e publicado.
- **PFA-FR-003** O veículo da pessoa física só aparece na vitrine depois que o admin ou o vendedor interno **aprova** o documento; recusado, o anunciante vê o motivo e reenvia.
  - Dado uma pessoa física com documento pendente, quando publica um veículo, então ele fica "Aguardando verificação" e não aparece na vitrine.
- **PFA-FR-004** Lojista segue o fluxo da 025 (contrato e aprovação da loja; pagamento só se a mensalidade for religada), com o CNPJ já do cadastro.
- **PFA-FR-005** ~~As páginas de vendas e o cadastro mostram: pessoa física sem mensalidade, só comissão na venda; lojista R$ 100/mês mais a comissão.~~ Substituído pela EXC-FR-006 (025): ninguém paga mensalidade; o cadastro mostra a escolha Pessoa física ou Lojista, sem mensalidade, comissão só na venda.

## Requisitos de segurança e privacidade
- **PFA-SEC-001** As fotos do documento são privadas (upload assinado, só admin e vendedor interno veem) e apagadas 30 dias depois da aprovação.
- **PFA-SEC-002** O mesmo CPF não abre duas contas de anunciante.
