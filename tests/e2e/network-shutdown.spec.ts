import { expect, signIn, test, accounts } from "./fixtures";

test.describe("Fim da Rede Caju (024)", () => {
  test("[END-FR-001] cadastro de vendedor e página de vendas levam à página inicial", async ({
    page,
  }) => {
    for (const path of [
      "/rede-caju/cadastro",
      "/rede-caju/cadastro/documento",
      "/conheca/rede-caju",
    ]) {
      const res = await page.request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(308);
      expect(res.headers().location, path).toMatch(/\/$/);
    }
  });

  test("[END-FR-005] a Conta do lojista não tem mais Comissão nem Vendedores", async ({
    page,
  }) => {
    await page.goto("/entrar?next=%2Fpainel%2Fconta");
    await signIn(page, accounts.owner.email);
    await page.waitForURL("**/painel/conta");
    await expect(page.getByRole("heading", { name: "Conta" })).toBeVisible();
    await expect(page.getByText("Aceitar vendedores")).toHaveCount(0);
  });
});
