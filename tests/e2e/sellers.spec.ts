import type { Page } from "@playwright/test";
import { accounts, audit, expect, signIn, test } from "./fixtures";

const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

test.describe("Rede Caju: vendedor no encerramento", () => {
  test("[SEL-FR-014] [SEL-SEC-001] conta com CPF mascarado e troca da chave Pix", async ({
    page,
  }) => {
    await enterAs(page, accounts.sellerReferrer.email, "/rede-caju/conta");
    await expect(page.getByTestId("seller-cpf")).toHaveText(
      "CPF 529.***.***-25",
    );
    await page.getByRole("button", { name: "Trocar" }).click();
    await page.getByLabel("Tipo da chave Pix").selectOption("phone");
    await page.getByLabel("Chave Pix", { exact: true }).fill("(79) 98888-7777");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByTestId("seller-pix")).toHaveText("+5579988887777");
    expect(await audit(page), "[13c] 390 px").toEqual(CLEAN);
  });
});

test.describe("Rede Caju no desktop (1280 px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("[SEL-FR-015] [SEL-NFR-001] [END-FR-002] menu do vendedor na barra lateral, aviso do encerramento e extrato", async ({
    page,
  }) => {
    await enterAs(page, accounts.sellerReferrer.email, "/rede-caju");
    await expect(page.getByTestId("network-closing")).toContainText(
      "A Rede Caju encerra em 31/12/2026",
    );
    const side = page.getByRole("navigation", {
      name: "Menu do painel",
      exact: true,
    });
    for (const label of ["Início", "Extrato", "Conta", "Avisos"])
      await expect(side.getByRole("link", { name: label })).toBeVisible();
    expect(await audit(page), "[7b] 1280 px").toEqual(CLEAN);
    await page.goto("/rede-caju/extrato");
    // As vendas do extrato (008b) vêm do seed.
    await expect(page.getByTestId("statement-sale").first()).toBeVisible();
  });
});
