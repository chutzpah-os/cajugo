---
id: 026
slug: referral-flat
title: Caju Indica com prêmio fixo por indicação
status: implemented
owner: dono do produto
created: 2026-12-04
---

# 026 · Caju Indica com prêmio fixo

## Contexto
Sem mensalidade (025), o Caju Indica não pode mais pagar parte de cada mensalidade. Decisão do dono em 2026-12-04: "Caju Indica ganha 50 reais fixo (uma vez por cada indicação bem-sucedida)".

## Decisões
- **D1** (recomendação aplicada) Indicação **bem-sucedida**: o anunciante indicado tem a loja aprovada pela CajuGo e o primeiro veículo aprovado na vitrine (025, EXC-FR-012/013). A aprovação manual evita prêmio por anúncio falso.
- **D2** O valor é uma regra do admin (**Prêmio por indicação**), começando em R$ 50; muda só para indicações novas.
- **D3** Indicações que já rendiam pela mensalidade param de render mensalidade; quem já tinha saldo continua podendo resgatar.

## Requisitos funcionais
- **REF-FR-101** Quando a indicação fica bem-sucedida (D1), quem indicou ganha o prêmio uma vez, no saldo, com o resgate por Pix de hoje.
  - Dado uma loja indicada aprovada, quando o primeiro veículo dela é aprovado, então quem indicou ganha R$ 50 uma vez; o segundo veículo não rende de novo.
- **REF-FR-102** Lojista ou pessoa física que anuncia também pode indicar e ganha igual.
- **REF-FR-103** Páginas do Caju Indica, cadastro e painel falam do prêmio fixo ("R$ 50 por indicação que der certo"), sem mensalidade.

## Requisitos de segurança e privacidade
- **REF-SEC-101** Autoindicação continua bloqueada (mesmo CPF, e-mail ou celular); prêmio só uma vez por anunciante indicado, mesmo com corrida.
