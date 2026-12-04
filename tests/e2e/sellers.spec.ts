import type { Page } from "@playwright/test";
import { accounts, audit, expect, signIn, test } from "./fixtures";

const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

// Rede Caju encerrada em 04/12/2026 (024, D4): o painel do vendedor só mostra o aviso.
test("[END-FR-003] vendedor vê a Rede Caju encerrada, sem extrato nem conta", async ({
  page,
}) => {
  await enterAs(page, accounts.sellerReferrer.email, "/rede-caju");
  await expect(page.getByTestId("network-closed")).toContainText(
    "A Rede Caju foi encerrada",
  );
  await page.goto("/rede-caju/extrato");
  await expect(page.getByTestId("network-closed")).toBeVisible();
  await expect(page.getByTestId("statement-sale")).toHaveCount(0);
  expect(await audit(page), "[7b] encerrada").toEqual(CLEAN);
});
