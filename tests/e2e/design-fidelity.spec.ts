import type { Page } from "@playwright/test";
import { accounts, audit, expect, signIn, test } from "./fixtures";

/**
 * Fidelidade ao design (spec 012): cada tela comparada em `comparacao.md` abre em
 * 390 e 1280 px com título, sem rolagem horizontal, sem alvo de toque pequeno e sem
 * campo sem rótulo. A comparação visual em si fica registrada no `comparacao.md`.
 */
const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

type Screen = [id: string, path: string];

const PUBLIC: Screen[] = [
  ["1a", "/veiculos"],
  ["12a", "/veiculos?q=Ferrari%20488"],
  ["5b", "/lojistas"],
  ["5c", "/lojistas/cadastro"],
  ["9f", "/entrar"],
  ["6b", "/recuperar"],
  ["loja", "/loja/e2e-vitrine"],
  ["8c", "/i/lojista10"],
  ["14a", "/favoritos"],
];
const OWNER: Screen[] = [
  ["1c", "/painel/veiculos"],
  ["2a", "/painel/veiculos/novo"],
  ["3a", "/painel/leads"],
  ["3b", "/painel/loja"],
  ["3c", "/painel/conta"],
];
const ADMIN: Screen[] = [
  ["4b", "/admin/assinaturas"],
  ["4c", "/admin/conta"],
  ["10b", "/admin/pagamentos"],
  ["14c", "/admin/aprovacoes"],
  ["14e", "/admin/denuncias"],
  ["8f", "/admin/indica"],
];
const REFERRER: Screen[] = [["9d", "/indica"]];

async function enter(page: Page, email: string) {
  await page.goto("/entrar");
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname !== "/entrar");
}

async function check(page: Page, [id, path]: Screen) {
  const response = await page.goto(path);
  expect(response?.status(), id).toBeLessThan(400);
  await expect(page.locator("h1:visible").first(), id).toBeVisible();
  expect(await audit(page), id).toEqual(CLEAN);
}

for (const width of [390, 1280]) {
  test.describe(`telas do design em ${width} px`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 800 } });

    test(`[DSG-FR-009] [DSG-FR-015] [DSG-NFR-002] páginas públicas em ${width} px`, async ({
      page,
    }) => {
      for (const screen of PUBLIC) await check(page, screen);
    });

    test(`[DSG-FR-004] [DSG-FR-006] [DSG-FR-010] [DSG-FR-017] [DSG-NFR-002] painel do anunciante em ${width} px`, async ({
      page,
    }) => {
      await enter(page, accounts.showcaseOwner.email);
      for (const screen of OWNER) await check(page, screen);
    });

    test(`[DSG-FR-007] [DSG-FR-008] [DSG-FR-017] [DSG-NFR-002] admin em ${width} px`, async ({
      page,
    }) => {
      await enter(page, accounts.admin.email);
      for (const screen of ADMIN) await check(page, screen);
    });

    test(`[DSG-FR-012] [DSG-FR-017] [DSG-NFR-002] painel do indicador em ${width} px`, async ({
      page,
    }) => {
      await enter(page, accounts.referrer.email);
      for (const screen of REFERRER) await check(page, screen);
    });
  });
}

test("[DSG-FR-014] textos-padrão do DESIGN.md §6 aparecem como escritos", async ({
  page,
}) => {
  await enter(page, accounts.showcaseOwner.email);
  await page.goto("/painel/veiculos/novo");
  await expect(
    page.getByText("A placa não aparece no anúncio. Só o final é exibido."),
  ).toBeVisible({ timeout: 15_000 });
});

test("[DSG-SEC-001] a conta admin da loja segue com o documento mascarado para o suporte", async ({
  page,
}) => {
  await enter(page, accounts.support.email);
  await page.goto("/admin/lojas");
  await expect(page.locator("h1:visible").first()).toBeVisible();
  // O suporte não vê CPF ou CNPJ inteiro em nenhuma lista.
  const html = await page.content();
  expect(html).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
  expect(html).not.toMatch(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/);
});
