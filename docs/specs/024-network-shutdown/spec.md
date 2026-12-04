---
id: 024
slug: network-shutdown
title: Encerramento da Rede Caju externa
status: implemented
owner: dono do produto
created: 2026-12-01
---

# 024 · Encerramento da Rede Caju

## Contexto
Decisão do dono em 2026-12-01 (opção recomendada): sem vendedor independente. A Rede Caju já saiu das páginas públicas em 2026-11-29. O Caju Indica continua.

**D4 (dono, 2026-12-04):** sem nenhum vendedor com comissão a receber, o fim foi antecipado de 31/12 para **04/12/2026**. O painel do vendedor fecha nesse dia e a tela Rede Caju sai do admin.

## Requisitos funcionais
- **END-FR-001** O cadastro de vendedor `/rede-caju/cadastro` e a página `/conheca/rede-caju` respondem 308 para a página inicial; ninguém novo entra.
- **END-FR-002** O painel do vendedor mostra o aviso "A Rede Caju encerra em dd/mm/aaaa" por 30 dias; nesse prazo, o vendedor vê o extrato e recebe as comissões das vendas já confirmadas.
- **END-FR-003** Depois dos 30 dias (antecipado para 04/12/2026, D4), o painel do vendedor fecha e a tela Rede Caju sai do admin.
- **END-FR-004** Links de vendedor (`?v=`) param de atribuir venda na hora; o link continua abrindo o veículo.
- **END-FR-005** O lojista não vê mais Comissão [7e] nem Vendedores [7f]; a confirmação de venda passa a ser a da 021/022.
- **END-FR-006** O Caju Indica continua para indicar lojistas; indicar pessoa física fica para depois.

## Requisitos de segurança e privacidade
- **END-SEC-001** Ao fechar o painel, documentos e chave Pix dos vendedores são apagados quando não houver comissão pendente.
