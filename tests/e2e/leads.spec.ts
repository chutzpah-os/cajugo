import { randomInt } from "node:crypto";
import type { Browser, Page } from "@playwright/test";
import { E2E_LEADS as L } from "../../src/domains/leads/testing/e2e-seed";
import { E2E_SHOWCASE as S } from "../../src/domains/showcase/testing/e2e-seed";
import { accounts, audit, expect, heading, signIn, test } from "./fixtures";

const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };
const form = (page: Page) =>
  page.getByRole("form", { name: "Tenho interesse" });
const cards = (page: Page) => page.getByTestId("lead-card");

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

/** Painel da loja da vitrine numa janela separada (o visitante segue em outra). */
async function ownerPage(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await enterAs(page, accounts.showcaseOwner.email, "/painel/leads");
  await expect(cards(page).first()).toBeVisible();
  return page;
}

test.describe("leads (390 px)", () => {
  test.setTimeout(120_000);

  test("[LED-FR-001] [LED-FR-002] [LED-FR-004] [LED-SEC-004] [ATD-FR-001] Tenho interesse pela vitrine vai para a equipe CajuGo; o anunciante não vê o contato", async ({
    page,
    browser,
  }) => {
    const name = `Iris E2E ${randomInt(1e6)}`;
    await page.goto(`/v/${S.fullId}`);
    await expect(page.getByTestId("interest").first()).toHaveAttribute(
      "href",
      "#interesse",
    );
    expect(await page.content()).not.toContain("wa.me/");
    const f = form(page);
    await expect(f.getByRole("link", { name: "Privacidade" })).toHaveAttribute(
      "href",
      "/termos#privacidade",
    );

    await f.getByLabel("Nome").fill(name);
    await f.getByLabel("E-mail (opcional)").fill("iris@");
    await f.getByLabel("WhatsApp").fill("1234");
    await f.getByRole("button", { name: "Quero ser chamado" }).click();
    await expect(f).toContainText("Informe um e-mail válido.");
    await expect(f).toContainText("Informe DDD e número");
    expect(await audit(page), "[1b] formulário").toEqual(CLEAN);

    await f.getByLabel("E-mail (opcional)").fill("");
    await f.getByLabel("WhatsApp").fill("(79) 99999-0000");
    await f.getByRole("button", { name: "Quero ser chamado" }).click();
    await expect(page.getByTestId("lead-sent")).toHaveText(
      "Recebemos seu interesse. A equipe CajuGo vai te chamar no WhatsApp.",
    );

    const owner = await ownerPage(browser);
    await expect(owner.getByText(name)).toHaveCount(0);
    await expect(cards(owner).first()).toContainText("Interessado");
    await owner.context().close();

    const admin = await browser.newPage();
    await enterAs(admin, accounts.admin.email, "/atendimento");
    await admin.goto("/atendimento?visao=all");
    await expect(
      admin.getByTestId("desk-card").filter({ hasText: name }),
    ).toHaveCount(1);
    await admin.close();
  });

  test("[LED-FR-005] [LED-FR-006] [LED-FR-009] [LED-FR-010] [LED-FR-011] [LED-NFR-003] [ATD-FR-009] tela Leads só de acompanhamento, sem contato nem ações", async ({
    page,
  }) => {
    await enterAs(page, accounts.showcaseOwner.email, "/painel/leads");
    await expect(heading(page)).toHaveText("Leads");
    await expect(page.getByTestId("kpi-new-leads")).not.toHaveText("0");
    await expect(page.getByTestId("kpi-cajugo-share")).toHaveText(/%$/);

    const nav = page.getByRole("navigation", {
      name: "Menu do painel (celular)",
    });
    await expect(
      nav.getByRole("link", { name: /Leads/ }).getByTestId("nav-count"),
    ).toBeVisible();

    const html = await page.content();
    expect(html).not.toContain(L.newName);
    expect(html).not.toContain("5579990000010");
    await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /→/ })).toHaveCount(0);
    await expect(page.locator('[data-highlight="true"]').first()).toBeVisible();

    const gone = cards(page).filter({ hasText: "Fiat UNO · Veículo excluído" });
    await expect(gone).toHaveCount(1);
    await expect(gone.getByRole("link", { name: /UNO/ })).toHaveCount(0);
    expect(await audit(page), "[3a]").toEqual(CLEAN);

    await page
      .getByRole("navigation", { name: "Filtrar leads" })
      .getByRole("link", { name: /^Novo/ })
      .click();
    await expect(page).toHaveURL(/status=new/);

    await page.goto("/painel/leads");
    await cards(page)
      .filter({ hasText: "Argo" })
      .first()
      .getByRole("link", { name: /Argo/i })
      .click();
    await page.waitForURL(/\/painel\/veiculos\//);
    await expect(page.getByText("Desempenho do anúncio")).toBeVisible();
  });

  test("[LED-SEC-003] vitrine e catálogo não mostram o contato de quem enviou lead", async ({
    page,
  }) => {
    for (const path of ["/", `/loja/${S.slug}`, `/v/${S.fullId}`]) {
      await page.goto(path);
      const html = await page.content();
      expect(html, path).not.toContain(L.newName);
      expect(html, path).not.toContain("5579990000010");
    }
  });
});

test.describe("leads no desktop (1280 px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("[LED-NFR-001] formulário em [1b] e tela Leads no desktop", async ({
    page,
  }) => {
    await page.goto(`/v/${S.fullId}`);
    await expect(form(page)).toBeVisible();
    expect(await audit(page), "[1b] desktop").toEqual(CLEAN);

    await enterAs(page, accounts.showcaseOwner.email, "/painel/leads");
    await expect(heading(page)).toHaveText("Leads");
    await expect(
      page
        .getByRole("navigation", { name: "Menu do painel" })
        .getByRole("link", { name: /Leads/ }),
    ).toBeVisible();
    expect(await audit(page), "[3a] desktop").toEqual(CLEAN);
  });
});
