# CajuGo Agro · plano (para depois)

> Decisão do dono em 2026-11-29: os veículos e máquinas do agro saem do CajuGo Veículos e vão para um produto próprio, o **CajuGo Agro**, feito **depois** do lançamento. Nada disto é implementado agora.

## O que é
Plataforma de anúncios de veículos e máquinas agrícolas, no mesmo modelo do CajuGo Veículos: o lojista (revenda, concessionária agrícola) anuncia, o comprador fala com a loja pelo WhatsApp, e a CajuGo não compra nem vende.

## O que vai para o Agro
- Tratores (a ilustração já está em `docs/specs/014-vehicle-types/imgs/agro/cajugo_trator.svg`; a arte com o cultivador, em `agro/cajugo_implementos.svg`).
- Colheitadeiras, plantadeiras e pulverizadores autopropelidos.
- Implementos agrícolas (grade, arado, subsolador, plataformas).
- Caminhões e carretas de uso rural ficam no CajuGo Veículos (são rodoviários).

Fica no CajuGo Veículos: carreta e semirreboque, e as máquinas pesadas de construção (escavadeira, retroescavadeira, pá carregadeira, motoniveladora, rolo compactador, guindaste, empilhadeira, caminhão basculante).

## Como reaproveitar a estrutura do CajuGo Veículos
A base é a mesma; o Agro é uma "vertical" em cima dela, não um sistema novo.

| Peça | Reaproveita | Muda no Agro |
|---|---|---|
| Contas, login, papéis, admin | tudo | — |
| Lojas, Minha loja, catálogo da loja | tudo | a loja diz se anuncia no Veículos, no Agro ou nos dois |
| Pix manual, faturas, assinatura | tudo | preço do plano Agro como regra própria em [4c] |
| Cadastro do veículo [2a] | formulário, fotos, autosave, publicar | tipos e fichas do agro (horas de uso, potência, tração, largura de trabalho), lista de marcas agro (John Deere, Massey Ferguson, New Holland, Valtra, Case IH, Jacto, Stara…) |
| Tipos de veículo (spec 014) | `vehicle_type`, `TYPE_SPECS`, filtros por tipo, faixa de tipos | os tipos do agro entram no mesmo mapa, marcados com a vertical `agro` |
| Vitrine e páginas por tipo | busca, filtros, SEO, sitemap | endereço próprio (ex.: `/agro`, `/agro/tratores`) ou domínio próprio, com título e marca CajuGo Agro |
| Procedência (spec 019) | a mesma regra | itens próprios do agro se o dono pedir |
| Rede Caju e Caju Indica | tudo | regras de comissão próprias, se o dono quiser |

## Decisões para o dono, quando começar
1. **Endereço:** `cajugo…/agro` dentro do mesmo site, ou um domínio próprio.
2. **Plano e preço:** o mesmo Plano Catálogo, ou um plano Agro separado.
3. **Loja nos dois:** uma loja pode anunciar no Veículos e no Agro com a mesma assinatura?
4. **Lista de tipos do agro:** confirmar a lista acima e as ilustrações (uma por tipo, como a 014).

## Ordem sugerida (specs)
1. Vertical no modelo de dados: `vertical` (`veiculos`, `agro`) no tipo de veículo e no que a loja vende; tudo o que existe vira `veiculos`.
2. Tipos e fichas do agro, com marcas e modelos.
3. Vitrine e páginas do Agro (SEO, sitemap, faixa de tipos com as ilustrações do agro).
4. Página de vendas para revendas agrícolas e cadastro.
5. Plano e preço do Agro, se for diferente.
