import {
  accounts,
  audit,
  expect,
  heading,
  password,
  signIn,
  test,
} from "./fixtures";
import type { Page } from "@playwright/test";

async function enterAs(page: Page, email: string, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await signIn(page, email);
}

const group = (page: Page, title: string) =>
  page.locator("form", { has: page.locator("h2", { hasText: title }) });

test.describe("regras configuráveis", () => {
  test("[CFG-FR-001] [CFG-FR-002] [CFG-FR-006] admin altera uma regra, vê o valor novo e o histórico", async ({
    page,
  }) => {
    await enterAs(page, accounts.admin.email, "/admin/conta");
    await expect(heading(page)).toHaveText("Conta");

    const payment = group(page, "Pagamento");
    await payment
      .getByLabel("Tolerância de atraso antes da suspensão (dias)")
      .fill("7");
    await payment.getByRole("button", { name: "Salvar" }).click();
    await expect(payment.getByText("Alterações salvas.")).toBeVisible();

    await page.reload();
    await expect(
      page.getByLabel("Tolerância de atraso antes da suspensão (dias)"),
    ).toHaveValue("7");

    // Os históricos ficam só no Log do admin (012), não na Conta.
    await expect(page.getByText(/Tolerância de atraso antes/)).toHaveCount(1);
    await page.goto("/admin/log");
    const history = page
      .getByRole("region", { name: "Pagamento" })
      .getByTestId("history-past_due_tolerance_days");
    await history.getByText(/Tolerância de atraso/).click();
    await expect(history.locator("ol li").first()).toContainText("5 → 7");
    await expect(history.locator("ol li").first()).toContainText("E2E admin");
  });

  test("[CFG-FR-004] valor fora da faixa mostra o erro e mantém o que foi digitado", async ({
    page,
  }) => {
    await enterAs(page, accounts.admin.email, "/admin/conta");
    const photos = page.getByLabel("Mínimo de fotos por veículo");
    const form = page.locator("form", { has: photos });
    await photos.fill("50");
    await form.getByRole("button", { name: "Salvar" }).click();
    await expect(form.locator("#setting-min_photos-error")).toHaveText(
      "Use um valor entre 1 e 20.",
    );
    await expect(photos).toHaveValue("50");
  });

  test("[CFG-SEC-001] suporte vê as regras sem poder salvar", async ({
    page,
  }) => {
    await enterAs(page, accounts.support.email, "/admin/conta");
    await expect(page.getByRole("note")).toContainText("Somente leitura");
    await expect(page.getByRole("button", { name: "Salvar" })).toHaveCount(0);
    await expect(page.getByLabel("Mínimo de fotos por veículo")).toBeDisabled();
    await expect(page.getByRole("button", { name: /chave Pix/ })).toHaveCount(
      0,
    );
  });

  test("[CFG-SEC-002] lojista não abre as regras", async ({ page }) => {
    await enterAs(page, accounts.owner.email, "/admin/conta");
    await expect(heading(page)).toHaveText("Sem permissão");
    await page.goto("/admin/indica");
    await expect(heading(page)).toHaveText("Sem permissão");
  });

  test("[CFG-FR-008] [CFG-SEC-005] [PIX-FR-004] chave Pix com cidade: senha errada não troca; senha certa troca", async ({
    page,
  }) => {
    await enterAs(page, accounts.admin.email, "/admin/conta");
    await page.getByRole("button", { name: /chave Pix/ }).click();
    await page.getByLabel("Nova chave Pix").fill("pix@cajugo.test");
    await page.getByLabel("Tipo da chave").selectOption("email");
    await page.getByLabel("Favorecido", { exact: true }).fill("CajuGo Testes");
    await page.getByLabel("Cidade do favorecido").fill("Aracaju");
    await page.getByRole("button", { name: "Revisar" }).click();
    await expect(page.getByText("pix@cajugo.test")).toBeVisible();

    await page.getByLabel("Sua senha").fill("senha-errada-123");
    await page.getByRole("button", { name: "Confirmar troca" }).click();
    await expect(page.locator("#pix-password-error")).toHaveText(
      "Senha incorreta.",
    );

    await page.getByLabel("Sua senha").fill(password());
    await page.getByRole("button", { name: "Confirmar troca" }).click();
    await expect(page.getByText("Chave Pix atualizada.")).toBeVisible();
    await expect(
      page.getByText("p***@cajugo.test", { exact: true }),
    ).toBeVisible();
  });

  test("[AUT-FR-013] [HOM-FR-009] recuperar senha vira pedido em Contatos, sem número da equipe", async ({
    page,
  }) => {
    const name = `Pedido E2E ${Date.now()}`;
    await page.goto("/recuperar");
    await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    await page.getByLabel("Nome").fill(name);
    await page.getByLabel("E-mail da sua conta").fill("pedido-e2e@cajugo.test");
    await page.getByLabel("Celular com WhatsApp").fill("(79) 99999-0000");
    await page.getByLabel(/Aceito que a CajuGo/).check();
    await page.getByRole("button", { name: "Pedir nova senha" }).click();
    await expect(page.getByTestId("contact-done")).toBeVisible();

    await enterAs(page, accounts.admin.email, "/admin/contatos");
    const card = page.getByTestId("contact-request").filter({ hasText: name });
    await expect(card).toContainText("Esqueceu a senha");
    await card.getByRole("button", { name: "Marcar como atendido" }).click();
    await expect(card).toHaveCount(0);
  });

  test("[CFG-FR-010] [CFG-SEC-006] troca da própria senha: atual errada recusa; certa troca", async ({
    page,
  }) => {
    const nova = `${password()}-e2e`;
    await enterAs(page, accounts.sellerReferrer.email, "/conta/senha");
    await expect(
      page.getByRole("heading", { name: "Alterar senha", level: 1 }),
    ).toBeVisible();

    await page.getByLabel("Senha atual").fill("senha-errada-123");
    await page.getByLabel("Nova senha", { exact: true }).fill(nova);
    await page.getByLabel("Confirmar nova senha").fill(nova);
    await page.getByRole("button", { name: "Salvar nova senha" }).click();
    await expect(page.locator("#current-password-error")).toHaveText(
      "Senha atual incorreta.",
    );

    await page.getByLabel("Senha atual").fill(password());
    await page.getByLabel("Nova senha", { exact: true }).fill(nova);
    await page.getByLabel("Confirmar nova senha").fill(nova);
    await page.getByRole("button", { name: "Salvar nova senha" }).click();
    await expect(page.getByRole("status")).toContainText("Senha alterada");
    // `pnpm e2e:seed` volta a senha desta conta na próxima rodada.
  });

  for (const path of ["/admin/conta", "/admin/indica", "/conta/senha"]) {
    test(`[CFG-NFR-002] ${path} cabe em 390 px, com toque ≥ 44 px e campos com rótulo`, async ({
      page,
    }) => {
      await enterAs(page, accounts.admin.email, path);
      await expect(page.locator("main h1, h1").last()).toBeVisible();
      expect(await audit(page)).toEqual({
        horizontalScroll: false,
        small: [],
        unlabeled: [],
      });
    });
  }
});
