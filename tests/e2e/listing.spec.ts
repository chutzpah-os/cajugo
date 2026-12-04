import type { Page } from "@playwright/test";
import { E2E_SHOWCASE as S } from "../../src/domains/showcase/testing/e2e-seed";
import { accounts, audit, expect, signIn, test } from "./fixtures";

const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

for (const width of [390, 1280])
  test.describe(`Anúncio com exclusividade e comissão em ${width} px (022, 025)`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 800 } });

    test(`[EXC-FR-012] [EXC-FR-013] Aprovações do admin em ${width} px`, async ({
      page,
    }) => {
      await enterAs(page, accounts.admin.email, "/admin/aprovacoes");
      await expect(
        page.getByRole("heading", { name: "Aprovações", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: /^Veículos \(/ }),
      ).toBeVisible();
      expect(await audit(page), "aprovações").toEqual(CLEAN);
    });

    test(`[COM-FR-001] [COM-FR-008] Regras de comissão e Comissões em ${width} px`, async ({
      page,
    }) => {
      await enterAs(page, accounts.admin.email, "/admin/comissao");
      await expect(page.getByText(/% do valor da venda/).first()).toBeVisible();
      expect(await audit(page), "regras").toEqual(CLEAN);
      await page.goto("/admin/comissoes");
      await expect(
        page.getByRole("heading", { name: "Comissões", level: 1 }),
      ).toBeVisible();
      expect(await audit(page), "comissões").toEqual(CLEAN);
    });

    test(`[EXC-FR-008] [EXC-FR-014] andamento da venda no veículo do painel em ${width} px`, async ({
      page,
    }) => {
      await enterAs(
        page,
        accounts.showcaseOwner.email,
        `/painel/veiculos/${S.fullId}`,
      );
      await expect(page.getByTestId("sale-progress")).toBeVisible();
      await expect(page.getByTestId("vehicle-commission")).toContainText(
        "% do valor da venda",
      );
      expect(await audit(page), "veículo").toEqual(CLEAN);
    });
  });

test("[COM-SEC-001] suporte vê as regras de comissão sem editar", async ({
  page,
}) => {
  await enterAs(page, accounts.support.email, "/admin/comissao");
  await expect(page.getByText("Só o admin altera a comissão.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Salvar regra padrão" }),
  ).toHaveCount(0);
});
