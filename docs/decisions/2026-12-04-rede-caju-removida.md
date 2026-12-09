# 2026-12-04 · Rede Caju removida
- O dono pediu para não manter páginas avisando que a Rede Caju fechou: endereços antigos vão ao início (308).
- O papel `seller` continua no banco e abre o Caju Indica, onde o ex-vendedor já podia indicar; sem migration.
- Tabelas sellers, partnerships e cliques ficam: apagar seria migration destrutiva. A limpeza de documento e Pix segue no job diário (END-SEC-001).
- Venda registrada pela equipe CajuGo não se desfaz no painel do anunciante; o Atendimento desfaz.
- 014 D-ANUNCIANTE: com pessoa física anunciando, o cadastro oferece todos os tipos e o catálogo olha os veículos publicados; "o que a loja vende" sairia como passo a mais.
- 014: ficha e marcas sem FIPE num módulo puro (tela, servidor e página usam o mesmo mapa); lista CajuGo no código, sem tabela, até a fase 2.
- 014 T005: a checagem por tipo fica no serviço (não no zod) porque depende do tipo já salvo no rascunho.
- 014 T006: prefixo no id em vez de coluna `kind` evita migration e mantém os ids de carro já gravados; custo zero (mesma API gratuita, cache de 30 dias).
- 014 T009: leilão, sinistro, GNV e ex-frota/locadora já são perguntados na Procedência (019); não repetir no Histórico.
