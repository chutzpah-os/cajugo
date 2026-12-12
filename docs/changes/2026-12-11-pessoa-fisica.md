# 023 · Anunciante pessoa física

- 023 T001: migration 0035 (aditiva) com as fotos do documento na loja (frente e verso, privadas) e índice único do CPF. Aplicada no staging e, em 11/12/2026, no prod (era a única pendente; nenhum CPF repetido).
- 023 T002: cadastro [5c] começa com Pessoa física (CPF) ou Lojista (CNPJ), validados e guardados na loja; CPF repetido é recusado no cadastro e no pagamento (mensagem no campo e índice único). Prefixo dos requisitos: PFA.
- 023 T003: pessoa física envia o documento com foto (frente e verso, foto ou PDF até 10 MB) no painel, depois do contrato; arquivo privado na pasta da loja, troca apaga a anterior.
- 023 T004: aprovação da pessoa física exige as duas fotos (409 sem elas); fila Aprovações mostra o tipo e os links do documento (rota privada /api/v1/stores/{id}/document/{side}); vendedor interno aprova e recusa os anunciantes da carteira; recusa apaga as fotos para o reenvio.
- 023 T005: veículo publicado da pessoa física com documento pendente aparece no painel como Aguardando verificação (legenda: entra na vitrine depois da verificação do documento).
- 023 T006: job diário apaga as fotos do documento 30 dias depois da aprovação (no Cloudinary e na loja, com registro); o arquivamento da loja cancelada (011b) também apaga.
- 023 T007: textos da landing e do cadastro explicam o documento da pessoa física; e2e do cadastro com CPF até a fila Aprovações (arquivo privado abre para o admin e não para o anunciante).
- 023 T008: rastreabilidade completa (todos os PFA com teste); spec implemented.
- /verify 014, 022 e 025: testes que faltavam (contrato de quem já anunciava, anotação interna por padrão, textos da exclusividade, ilustrações dos tipos); previsão de venda inicial passa de 15 para 30 dias (fim da exclusividade, EXC-FR-015); TIP-FR-018 e TIP-SEC-002 riscados (substituídos). As três specs ficam implemented.
- Termos [12i]: privacidade ganha o documento da pessoa física (privado, apagado 30 dias depois da aprovação, CPF único) e o CPF/CNPJ do cadastro.
- Revisão de segurança (SECURITY.md §12): abrir a foto do documento grava `store.document_viewed` (quem, loja, lado) no log; tentativa negada não grava.
