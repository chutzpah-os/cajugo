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

const PHOTO = path.join(__dirname, "files", "logo.png");
const CLEAN = { horizontalScroll: false, small: [], unlabeled: [] };

/** CPF válido e novo a cada execução (o CPF é único por conta, PFA-SEC-002). */
function randomCpf(): string {
  const base = String(Math.floor(100000000 + Math.random() * 899999999));
  const dv = (d: string, from: number) => {
    const r =
      [...d].reduce((acc, c, i) => acc + Number(c) * (from - i), 0) % 11;
    return r < 2 ? "0" : String(11 - r);
  };
  const first = base + dv(base, 10);
  return first + dv(first, 11);
}

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === next);
}

test.describe("anunciante pessoa física (023)", () => {
  test("[PFA-FR-001] [PFA-FR-002] [PFA-FR-003] [PFA-FR-005] [PFA-SEC-001] cadastro com CPF, documento no painel e a CajuGo vê para aprovar", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const stamp = Date.now().toString(36);
    const name = `E2E Pessoa ${stamp}`;

    await page.goto("/lojistas/cadastro");
    await expect(
      page.getByText("CPF · 1 veículo por vez, sem mensalidade"),
    ).toBeVisible();
    await page.getByRole("radio", { name: "Pessoa física" }).check();
    await page.getByRole("textbox", { name: "CPF" }).fill("111.111.111-11");
    await page.getByLabel("Nome no catálogo").fill(name);
    await expect(page.locator("#slug-status")).toHaveText("Disponível");
    await page.getByRole("combobox", { name: "Cidade" }).fill("Aracaj");
    await page.getByRole("option", { name: /Aracaju\/SE/ }).click();
    await page.getByLabel("Seu WhatsApp").fill("(79) 99876-5432");
    await page.getByLabel("Seu nome").fill("Pessoa E2E");
    await page.getByLabel("E-mail").fill(`e2e-cadastro-${stamp}@cajugo.test`);
    await page.getByLabel("Celular").fill("(79) 98765-4321");
    await page.getByLabel("Senha", { exact: true }).fill(password());
    await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
    await page.getByRole("button", { name: /^Continuar/ }).click();
    await expect(page.getByText("Informe um CPF válido.")).toBeVisible();

    await page.getByRole("textbox", { name: "CPF" }).fill(randomCpf());
    await page.getByRole("button", { name: /^Continuar/ }).click();
    await expect(page).toHaveURL(/\/lojistas\/pagamento$/, { timeout: 20_000 });
    const contract = page.getByTestId("contract-step");
    await contract
      .getByRole("checkbox", { name: /Li e aceito o contrato/ })
      .check();
    await contract.getByRole("button", { name: "Aceitar e continuar" }).click();
    await page.waitForURL(/\/painel\/pagamento$/);

    // Sem pagamento: o passo seguinte é o documento com foto.
    const step = page.getByTestId("document-step");
    await expect(step).toBeVisible();
    expect(await audit(page), "documento").toEqual(CLEAN);
    await step.getByTestId("document-front").setInputFiles(PHOTO);
    await expect(step.getByText("✓ Enviada · toque para trocar")).toHaveCount(
      1,
      { timeout: 20_000 },
    );
    await step.getByTestId("document-back").setInputFiles(PHOTO);
    await expect(step).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByTestId("store-in-review")).toBeVisible();

    // A CajuGo vê o tipo e o documento na fila Aprovações.
    const admin = await (await browser.newContext()).newPage();
    await enterAs(admin, accounts.admin.email, "/admin/aprovacoes");
    await expect(heading(admin)).toHaveText("Aprovações");
    const card = admin.getByTestId("approval-store").filter({ hasText: name });
    await expect(card).toContainText("Pessoa física");
    const front = card.getByRole("link", { name: "Ver frente do documento" });
    const href = await front.getAttribute("href");
    const file = await admin.request.get(href!);
    expect(file.status()).toBe(200);
    expect(file.headers()["cache-control"]).toContain("no-store");
    // O próprio anunciante não abre a foto.
    expect((await page.request.get(href!)).status()).toBe(404);
  });
});
