import path from "node:path";
import type { Page } from "@playwright/test";
import {
  accounts,
  audit,
  expect,
  heading,
  password,
  signIn,
  test,
} from "./fixtures";

const LOGO = path.join(__dirname, "files", "logo.png");

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

// Um clique antes da hidratação se perde; tenta de novo só enquanto o menu está fechado.
async function openMenu(page: Page) {
  const menu = page.getByRole("navigation", { name: "Menu principal" });
  await expect(async () => {
    if (!(await menu.isVisible()))
      await page.getByRole("button", { name: "Abrir menu" }).click();
    await expect(menu).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  return menu;
}

async function pickCity(page: Page, text: string, option: RegExp) {
  await page.getByRole("combobox", { name: "Cidade" }).fill(text);
  await page.getByRole("option", { name: option }).click();
}

test.describe("cadastro do lojista e Minha loja", () => {
  test("[STO-FR-001] menu da home: visitante vê Entrar; conectado vê o nome e o painel", async ({
    page,
  }) => {
    await page.goto("/");
    let menu = await openMenu(page);
    // Seções do menu (017): Comprar · Vender · Financiar · Cuidar · Assinar · Descobrir.
    for (const section of ["Comprar", "Vender", "Financiar", "Descobrir"])
      await expect(menu.getByText(section, { exact: true })).toBeVisible();
    await menu.getByText("Vender", { exact: true }).click();
    await expect(
      menu.getByRole("link", { name: "Anunciar meus veículos" }),
    ).toBeVisible();
    await expect(menu.getByRole("link", { name: "Entrar" })).toBeVisible();

    await enterAs(page, accounts.owner.email, "/painel");
    await page.goto("/");
    menu = await openMenu(page);
    await expect(menu).toContainText("Olá,");
    await expect(menu.getByRole("link", { name: "Minha loja" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Entrar" })).toHaveCount(0);
  });

  test("[STO-FR-002] [STO-NFR-001] landing com SEO no HTML do servidor e Anunciar meus veículos para o cadastro", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/lojistas")).text();
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toMatch(/<link rel="canonical" href="[^"]+\/lojistas"/);
    expect(html).toMatch(/<meta property="og:title"/);
    expect(html).toContain('"@type":"FAQPage"');
    // Sem mensalidade (025): o preço do anúncio é R$ 0.
    expect(html).toContain("R$ 0");

    await page.goto("/lojistas");
    await page.getByTestId("plan-cta").click();
    await expect(page).toHaveURL(/\/lojistas\/cadastro$/);
  });

  test("[PFA-FR-001] [EXC-FR-001] [EXC-FR-002] [STO-FR-003] [STO-FR-004] [STO-FR-005] [STO-FR-006] [STO-FR-007] [STO-FR-014] cadastro pelo link de indicação leva ao pagamento", async ({
    page,
  }) => {
    const stamp = Date.now().toString(36);
    // O link abre a landing [8c] (010) e leva ao cadastro com o código.
    await page.goto("/i/lojista10");
    await page
      .getByRole("link", { name: "Quero anunciar meu veículo" })
      .click();
    await expect(page).toHaveURL(/\/lojistas\/cadastro\?codigo=LOJISTA10$/);
    await expect(page.getByLabel("Código de indicação")).toHaveValue(
      "LOJISTA10",
    );
    await expect(page.getByText(/Indicação de .+ aplicada\./)).toBeVisible();

    // Envio vazio: erros nos campos (STO-FR-004).
    await page.getByRole("button", { name: /^Continuar/ }).click();
    await expect(
      page.getByText("Aceite os termos para continuar."),
    ).toBeVisible();
    await expect(
      page.getByText("Escolha pessoa física ou lojista."),
    ).toBeVisible();

    await page.getByRole("radio", { name: /Lojista/ }).check();

    await page
      .getByRole("textbox", { name: "CNPJ" })
      .fill("11.222.333/0001-81");

    await page.getByLabel("Nome da loja").fill(`E2E Autos ${stamp}`);
    await expect(page.getByLabel("Endereço do catálogo")).toHaveValue(
      `e2e-autos-${stamp}`,
    );
    await expect(page.locator("#slug-status")).toHaveText("Disponível");
    await pickCity(page, "Aracaj", /Aracaju\/SE/);
    await page.getByLabel("Seu WhatsApp").fill("(79) 99876-5432");
    await page.getByLabel("Seu nome").fill("Cadastro E2E");
    await page.getByLabel("E-mail").fill(`e2e-cadastro-${stamp}@cajugo.test`);
    await page.getByLabel("Celular").fill("(79) 98765-4321");
    await page.getByLabel("Senha", { exact: true }).fill(password());
    await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
    await page.getByRole("button", { name: /^Continuar/ }).click();

    await expect(page).toHaveURL(/\/lojistas\/pagamento$/, { timeout: 20_000 });
    // Sem mensalidade (025): o passo 2 é o contrato de exclusividade.
    await expect(heading(page)).toHaveText("Contrato");
    const contract = page.getByTestId("contract-step");
    await expect(contract).toContainText("30 dias");
    await contract
      .getByRole("checkbox", { name: /Li e aceito o contrato/ })
      .check();
    await contract.getByRole("button", { name: "Aceitar e continuar" }).click();
    await page.waitForURL(/\/painel\/pagamento$/);
    await expect(page.getByTestId("store-in-review")).toBeVisible();
  });

  test("[STO-FR-005] endereço já usado aparece como Indisponível", async ({
    page,
  }) => {
    await page.goto("/lojistas/cadastro");
    await page.getByLabel("Endereço do catálogo").fill("e2e-loja");
    await expect(page.locator("#slug-status")).toHaveText("Indisponível");
  });

  test("[STO-FR-015] [STO-SEC-002] e-mail de conta existente convida a entrar", async ({
    page,
  }) => {
    await page.goto("/lojistas/cadastro");
    await page.getByRole("radio", { name: /Lojista/ }).check();
    await page
      .getByRole("textbox", { name: "CNPJ" })
      .fill("11.222.333/0001-81");
    await page.getByLabel("Nome da loja").fill("Indicador E2E Veículos");
    await pickCity(page, "Aracaj", /Aracaju\/SE/);
    await page.getByLabel("Seu WhatsApp").fill("(79) 99876-5432");
    await page.getByLabel("Seu nome").fill("Indicador E2E");
    await page.getByLabel("E-mail").fill(accounts.referrer.email);
    await page.getByLabel("Celular").fill("(79) 98765-4321");
    await page.getByLabel("Senha", { exact: true }).fill(password());
    await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
    await page.getByRole("button", { name: /^Continuar/ }).click();

    await expect(
      page.getByText("Se você já tem conta, entre para continuar."),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Entrar e continuar" }),
    ).toBeVisible();
    // O que foi digitado continua no formulário.
    await expect(page.getByLabel("Nome da loja")).toHaveValue(
      "Indicador E2E Veículos",
    );
  });

  test("[STO-FR-008] [STO-FR-009] [STO-FR-012] Minha loja salva dados, horário e divulgação", async ({
    page,
  }) => {
    await enterAs(page, accounts.owner.email, "/painel/loja");
    await expect(heading(page)).toHaveText("Minha loja");

    await page
      .getByLabel("Sobre a loja")
      .fill("Seminovos revisados em Aracaju.");
    await page.getByLabel("Instagram").fill("@lojae2e");
    await page.getByLabel("Rua").fill("Avenida Beira Mar");
    await page.getByLabel("Número").fill("100");
    await page.getByLabel("CEP").fill("49000-000");
    await page.getByLabel("Bairro").fill("Atalaia");
    for (const day of ["mon", "tue", "wed", "thu", "fri", "sat"]) {
      await page.locator(`#hours-${day}-0-from`).fill("08:00");
      await page
        .locator(`#hours-${day}-0-to`)
        .fill(day === "sat" ? "12:00" : "18:00");
    }
    await page.locator('input[name="hours.sun.closed"]').check();
    // O checkbox é sr-only; quem recebe o toque é o rótulo inteiro.
    await page
      .getByRole("switch", { name: /Divulgar novos veículos/ })
      .check({ force: true });
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Alterações salvas.")).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Sobre a loja")).toHaveValue(
      "Seminovos revisados em Aracaju.",
    );
    await expect(page.getByLabel("Bairro")).toHaveValue("Atalaia");
    await expect(page.locator("#hours-mon-0-from")).toHaveValue("08:00");
    await expect(page.locator("#hours-sat-0-to")).toHaveValue("12:00");
    await expect(page.locator('input[name="hours.sun.closed"]')).toBeChecked();
    await expect(
      page.getByRole("switch", { name: /Divulgar novos veículos/ }),
    ).toBeChecked();
  });

  test("[STO-FR-010] [STO-FR-011] [STO-FR-014] logo enviado ao Cloudinary, link copiado e QR code baixado", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await enterAs(page, accounts.owner.email, "/painel/loja");

    await page.locator("#store-logo").setInputFiles(LOGO);
    await expect(page.getByRole("img", { name: "Logo" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole("button", { name: "Trocar logo" }),
    ).toBeVisible();

    const url = await page.getByTestId("catalog-url").textContent();
    expect(url).toMatch(/\/loja\/e2e-loja$/);
    await page.getByRole("button", { name: "Copiar link" }).click();
    await expect(page.getByText("Link copiado.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar QR code" }).click();
    expect((await download).suggestedFilename()).toBe("qrcode-loja-e2e.png");
    await expect(
      page.getByRole("link", { name: "Ver como cliente" }),
    ).toHaveAttribute("href", url!);
    // Código pessoal e link de indicação (STO-FR-014).
    await expect(page.getByTestId("referral-code")).toHaveText("LOJISTA10");
    await expect(page.getByTestId("referral-url")).toHaveText(
      /\/i\/lojista10$/,
    );
  });

  test("[STO-FR-013] troca do endereço: o antigo redireciona e a próxima troca espera 30 dias", async ({
    page,
  }) => {
    const next = `e2e-loja-${Date.now().toString(36)}`;
    await enterAs(page, accounts.owner.email, "/painel/loja");
    await page.getByRole("textbox", { name: "Novo endereço" }).fill(next);
    await expect(page.locator("#new-slug-status")).toHaveText("Disponível");
    await page.getByRole("checkbox", { name: /Entendi/ }).check();
    await page.getByRole("button", { name: "Alterar endereço" }).click();
    await expect(
      page.getByText(/Você poderá trocar de novo a partir de/),
    ).toBeVisible();
    await expect(page.getByTestId("catalog-url")).toHaveText(
      new RegExp(`/loja/${next}$`),
    );

    await page.goto("/loja/e2e-loja");
    await expect(page).toHaveURL(new RegExp(`/loja/${next}$`));
  });

  test("[STO-FR-016] [PFA-SEC-001] termos e privacidade", async ({ page }) => {
    await page.goto("/termos");
    await expect(heading(page)).toHaveText("Termos e privacidade");
    await page.getByRole("link", { name: "Privacidade", exact: true }).click();
    await expect(page).toHaveURL(/#privacidade$/);
    await expect(
      page.getByRole("heading", { name: "Política de privacidade" }),
    ).toBeVisible();
    // Documento da pessoa física: privado e apagado 30 dias depois (PFA-SEC-001).
    await expect(page.getByText("Documento da pessoa física")).toBeVisible();
  });

  test("[STO-SEC-003] usuário da loja não abre Minha loja", async ({
    page,
  }) => {
    await enterAs(page, accounts.staff.email, "/painel/loja");
    await expect(heading(page)).toHaveText("Sem permissão");
    await expect(
      page.getByRole("textbox", { name: "Novo endereço" }),
    ).toHaveCount(0);
  });

  test("[STO-NFR-002] menu, landing, cadastro, termos e Minha loja em 390 px", async ({
    page,
  }) => {
    for (const url of ["/", "/lojistas", "/lojistas/cadastro", "/termos"]) {
      await page.goto(url);
      expect(await audit(page), url).toEqual({
        horizontalScroll: false,
        small: [],
        unlabeled: [],
      });
    }
    await enterAs(page, accounts.owner.email, "/painel/loja");
    expect(await audit(page), "/painel/loja").toEqual({
      horizontalScroll: false,
      small: [],
      unlabeled: [],
    });
  });
});
