import { accounts, audit, expect, signIn, test } from "./fixtures";

const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

/**
 * Tipos de veículo (014): cadastro [2a] com a ficha do tipo e página do tipo na vitrine,
 * em 390 px (projeto padrão) e 1280 px. Cria só um rascunho do lojista de teste.
 */
test.describe("tipos de veículo", () => {
  test.setTimeout(120_000);

  test("[TIP-FR-003] [TIP-FR-004] [TIP-FR-005] [TIP-FR-006] [TIP-FR-015] [TIP-NFR-001] [TIP-NFR-002] cadastro muda a ficha com o tipo, sem recarregar", async ({
    page,
  }) => {
    await page.goto(
      `/entrar?next=${encodeURIComponent("/painel/veiculos/novo")}`,
    );
    await signIn(page, accounts.owner.email);
    await page.waitForURL((u) => u.pathname === "/painel/veiculos/novo");

    // Tipo é o 1º campo, com Carro marcado e a ficha de carro.
    const type = page.getByLabel("Tipo", { exact: true });
    await expect(type).toHaveValue("carro");
    await expect(page.getByLabel("Portas")).toBeVisible();

    // Moto: cilindrada e partida, sem portas nem carroceria.
    await type.selectOption("moto");
    await expect(page.getByLabel("Cilindrada")).toBeVisible();
    await expect(page.getByLabel("Partida")).toBeVisible();
    await expect(page.getByLabel("Portas")).toHaveCount(0);
    await expect(page.getByLabel("Carroceria")).toHaveCount(0);
    await expect(page.getByTestId("autosave")).toHaveText("Rascunho salvo", {
      timeout: 20_000,
    });

    // Máquinas: marca da lista CajuGo, horas no lugar da km.
    await type.selectOption("maquinas");
    await expect(page.getByLabel("Horas de uso")).toBeVisible();
    await expect(page.getByLabel("Quilometragem")).toHaveCount(0);
    const brand = page.getByLabel("Marca", { exact: true });
    await expect(
      brand.locator("option", { hasText: "Caterpillar" }),
    ).toHaveCount(1);
    await brand.selectOption("JCB");
    await page.getByLabel("Modelo", { exact: true }).selectOption("3CX");
    await expect(page.getByTestId("autosave")).toHaveText("Rascunho salvo", {
      timeout: 20_000,
    });
    expect(await audit(page), "[2a] máquinas").toEqual(CLEAN);

    // Publicar pede o campo principal do tipo.
    await page.getByRole("button", { name: "Publicar" }).click();
    await expect(page.getByText("Informe as horas de uso.")).toBeVisible({
      timeout: 20_000,
    });
  });

  test("[TIP-FR-007] [TIP-FR-021] [TIP-NFR-001] página de Motos: filtros do tipo e fora do Google sem moto", async ({
    page,
  }) => {
    await page.goto("/motos");
    await expect(page.locator("main h1").first()).toHaveText(
      "Motos novas e usadas à venda",
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    // Chips do tipo: cilindrada no lugar do câmbio.
    await expect(
      page.getByRole("button", { name: "Cilindrada" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Câmbio" })).toHaveCount(0);
    expect(await audit(page), "/motos 390").toEqual(CLEAN);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/motos");
    const side = page.getByRole("region", { name: "Filtros" });
    await expect(
      side.getByRole("heading", { name: "Cilindrada" }),
    ).toBeVisible();
    await expect(side.getByRole("heading", { name: "Câmbio" })).toHaveCount(0);
    expect(await audit(page), "/motos 1280").toEqual(CLEAN);
  });
});
