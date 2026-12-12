# 023 · Anunciante pessoa física

- Plano: aprovar a loja (025) passa a ser aprovar o documento da pessoa física; sem tela nova de verificação. As fotos ficam na própria loja, não numa tabela à parte, porque são 1 por loja e somem 30 dias depois da aprovação.
- CPF único por índice parcial (só `cpf`): a checagem no serviço dá a mensagem; o índice segura dois cadastros ao mesmo tempo.
- PFA-FR-005 substituído pela EXC-FR-006: com a 025 ninguém paga mensalidade.
- Prefixo dos requisitos da 023 virou **PFA** (pessoa física anunciante): IND já era do Caju Indica (010, 018).
- Vendedor interno aprova anunciantes da carteira (PFA-FR-003 pede admin ou vendedor); fora da carteira é 404, não 403, como nos veículos.
- EXC-FR-015: a previsão inicial é o fim da exclusividade (30 dias); a meta de 15 dias fica só nos textos, como pede a spec (meta, não promessa).
- Documento de identidade é o dado mais sensível da plataforma: registrar quem abriu permite responder ao titular (LGPD) sem custo. Demais itens do checklist §12 já atendidos (sessão, carteira, 404, upload `authenticated`, sem cache, CPF só com limite de tentativas).
