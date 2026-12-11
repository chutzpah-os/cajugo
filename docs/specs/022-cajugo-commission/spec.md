---
id: 022
slug: cajugo-commission
title: Comissão da CajuGo nas vendas
status: implemented
owner: dono do produto
created: 2026-12-01
---

# 022 · Comissão da CajuGo

## Contexto
Decisão do dono em 2026-12-01: a comissão é um **percentual do valor da venda pago pelo anunciante, com mínimo e máximo**, "bem flexível, pois eu quero que a CajuGo possa ganhar muito"; "os ganhos em comissão por venda são infinitos, mas isso é informado para quem for divulgar"; "a ideia é colocar lá se quer vender. Se nós vendermos, nós ganhamos a comissão". A regra é configurada pelo admin, sem teto fixo no sistema, e o anunciante a vê e aceita antes de publicar. Só há comissão quando a equipe CajuGo fecha a venda. Reaproveita a venda, a taxa e o desfazer da Rede Caju (009).

## Fora de escopo
- Comissão do vendedor interno (salário, meta e bônus ficam fora do sistema por enquanto).
- Cobrança automática por gateway (Pix manual com comprovante, como as faturas).

## Requisitos funcionais
- **COM-FR-001** O admin define a **regra padrão**: percentual (0 a 100%, com duas casas), mínimo e máximo em reais (o máximo pode ficar em branco, sem teto).
- **COM-FR-002** O admin pode definir regras mais específicas, que vencem a padrão nesta ordem: **veículo** > **anunciante** > **tipo de veículo** (014) > **faixa de preço** > padrão.
  - Dado padrão 2% e regra do tipo Moto 5%, quando uma moto é vendida, então vale 5%.
- **COM-FR-003** Ao registrar a venda (021), a comissão é calculada (percentual sobre o valor final, limitado ao mínimo e ao máximo) e guardada com a regra usada. Mudar a regra depois não muda vendas já registradas.
  - Dado 2% com mínimo R$ 300, quando o veículo é vendido por R$ 10.000, então a comissão é R$ 300.
- **COM-FR-004** Ao publicar, o anunciante vê a regra que vale para o veículo ("Comissão CajuGo se a CajuGo vender: 2% do valor da venda, mínimo R$ 300, sem teto") e marca o aceite; sem aceite, não publica. O aceite fica guardado com a regra e a data. No painel, a regra aparece em cada veículo, e o anunciante confirma a venda com o valor e a comissão; contestar abre um aviso para o admin.
  - Dado um veículo pronto, quando o anunciante publica sem marcar o aceite, então a publicação é recusada.
- **COM-FR-009** ~~(substituído pela 025, D3: com exclusividade, vender por fora com o veículo no ar gera comissão)~~ Só há comissão em venda registrada pela equipe CajuGo (021). O anunciante que vende por conta própria marca **Vendido por mim** e não paga comissão; se o comprador teve atendimento da CajuGo naquele veículo nos últimos 90 dias, o admin recebe um aviso para conferir.
  - Dado um veículo sem atendimento CajuGo, quando o anunciante marca Vendido por mim, então nenhuma comissão é gerada.
- **COM-FR-005** Venda confirmada gera a **cobrança da comissão** por Pix, com o comprovante enviado no painel, como as faturas (004); o vencimento é de 5 dias.
- **COM-FR-006** Comissão vencida há mais de 15 dias tira os veículos do anunciante da vitrine até o pagamento, com aviso no painel.
- **COM-FR-007** Desfazer a venda em até 7 dias cancela a comissão; já paga, não desfaz (fala com a CajuGo).
- **COM-FR-008** O admin vê as comissões por período, vendedor interno, anunciante e situação (a confirmar, a pagar, paga, vencida, cancelada).

## Requisitos de segurança e privacidade
- **COM-SEC-001** Só o admin muda regras de comissão; toda mudança vai para o registro de atividade com o antes e o depois.
- **COM-SEC-002** O anunciante B não vê as comissões nem as regras do A (404).
