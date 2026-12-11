import { expect, test } from "./fixtures";

/**
 * Textos do anúncio com exclusividade (025) no HTML do servidor: sem mensalidade,
 * comissão só na venda, meta de 15 dias que pode chegar a 30 (não promessa) e o
 * Especialista CajuGo 24 horas.
 */
test("[EXC-FR-006] [EXC-FR-015] [EXC-FR-016] página de vendas e cadastro falam de exclusividade, sem mensalidade, meta e Especialista CajuGo", async ({
  request,
}) => {
  for (const path of ["/lojistas", "/lojistas/cadastro"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toMatch(/[Ss]em mensalidade/);
    expect(html, path).toContain("exclusividade");
    expect(html, path).toMatch(/Especialista CajuGo/);
    expect(html, path).toContain("24 horas");
    expect(html, path).toMatch(/15 dias[^<]*30/);
    expect(html, path).not.toMatch(/R\$ ?100/);
  }
  const lojistas = await (await request.get("/lojistas")).text();
  expect(lojistas).toContain("Comissão só quando a gente vende");
  expect(lojistas).toMatch(/[Nn]ão (é )?promessa/);
});
