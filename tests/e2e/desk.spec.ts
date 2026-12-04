import type { Page } from "@playwright/test";
import { accounts, audit, expect, signIn, test } from "./fixtures";

const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

for (const width of [390, 1280])
  test.describe(`Atendimento CajuGo em ${width} px (021)`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 800 } });

    test(`[ATD-FR-003] [ATD-FR-005] [ATD-FR-008] [ATD-NFR-001] admin abre a fila e um atendimento em ${width} px`, async ({
      page,
    }) => {
      await enterAs(page, accounts.admin.email, "/atendimento");
      await expect(
        page.getByRole("heading", { name: "Atendimento", level: 1 }),
      ).toBeVisible();
      await page.goto("/atendimento?visao=all");
      expect(await audit(page), "fila").toEqual(CLEAN);
      const first = page.getByTestId("desk-card").first();
      await expect(first).toBeVisible();
      await first.click();
      await page.waitForURL(/\/atendimento\/[0-9a-f-]{36}$/);
      await expect(page.getByLabel("Responsável")).toBeVisible();
      expect(await audit(page), "atendimento").toEqual(CLEAN);
    });

    test(`[ATD-FR-007] Novo anunciante abre para o admin em ${width} px`, async ({
      page,
    }) => {
      await enterAs(
        page,
        accounts.admin.email,
        "/atendimento/anunciantes/novo",
      );
      await expect(page.getByLabel("Nome da loja")).toBeVisible();
      expect(await audit(page), "novo anunciante").toEqual(CLEAN);
    });
  });

test("[ATD-SEC-001] lojista não abre o Atendimento", async ({ page }) => {
  await enterAs(page, accounts.owner.email, "/painel/veiculos");
  await page.goto("/atendimento");
  await expect(page.getByTestId("desk-card")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Sem permissão" }),
  ).toBeVisible();
});
