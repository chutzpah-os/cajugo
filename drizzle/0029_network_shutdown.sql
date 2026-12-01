-- Fim da Rede Caju externa (spec 024, END-FR-005): nenhuma loja aceita vendedores;
-- vendas e comissões já confirmadas ficam como estão.
UPDATE "stores" SET "accepts_sellers" = false WHERE "accepts_sellers" = true;
