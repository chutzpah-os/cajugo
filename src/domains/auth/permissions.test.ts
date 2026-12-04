import { describe, expect, it } from "vitest";
import type { Role, Session } from "@/platform/http/session";
import {
  authorizeArea,
  authorizeTo,
  can,
  type Permission,
} from "./permissions";

function sessionWith(...roles: Role[]): Session {
  return {
    userId: "u1",
    roles,
    activeRole: roles[0],
    storeId: roles.some((r) => r === "store_owner" || r === "store_staff")
      ? "s1"
      : null,
    mustChangePassword: false,
  };
}

describe("áreas", () => {
  it("[AUT-FR-012] indicador abrindo o admin recebe 403", () => {
    expect(() => authorizeArea(sessionWith("referrer"), "admin")).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });

  it("[AUT-FR-012] cada papel entra na sua área", () => {
    expect(authorizeArea(sessionWith("store_owner"), "painel")).toBeTruthy();
    expect(authorizeArea(sessionWith("store_staff"), "painel")).toBeTruthy();
    // Ex-vendedor da Rede Caju (024) indica pelo Caju Indica.
    expect(authorizeArea(sessionWith("seller"), "indica")).toBeTruthy();
    expect(authorizeArea(sessionWith("referrer"), "indica")).toBeTruthy();
    expect(authorizeArea(sessionWith("admin"), "admin")).toBeTruthy();
    expect(authorizeArea(sessionWith("support"), "admin")).toBeTruthy();
  });

  it("[AUT-FR-012] sem sessão responde 401", () => {
    expect(() => authorizeArea(null, "painel")).toThrow(
      expect.objectContaining({ status: 401 }),
    );
  });
});

describe("ações do painel da loja", () => {
  const staffAllowed: Permission[] = [
    "vehicles.manage",
    "leads.view",
    "leads.manage",
    "sales.confirm",
  ];
  const ownerOnly: Permission[] = [
    "store.edit",
    "billing.manage",
    "sellers.manage",
    "store.referral",
  ];

  it("[AUT-SEC-007] usuário da loja usa veículos, leads e confirmar venda", () => {
    const staff = sessionWith("store_staff");
    for (const p of staffAllowed) expect(can(staff, p)).toBe(true);
  });

  it("[AUT-SEC-007] usuário da loja não acessa conta, Minha loja, vendedores nem Caju Indica da loja", () => {
    const staff = sessionWith("store_staff");
    for (const p of ownerOnly) {
      expect(can(staff, p)).toBe(false);
      expect(() => authorizeTo(staff, p)).toThrow(
        expect.objectContaining({ status: 403 }),
      );
    }
  });

  it("[AUT-SEC-007] lojista faz tudo no painel da loja", () => {
    const owner = sessionWith("store_owner");
    for (const p of [...staffAllowed, ...ownerOnly])
      expect(can(owner, p)).toBe(true);
  });
});

describe("ações do admin", () => {
  const adminOnly: Permission[] = [
    "payments.review",
    "stores.suspend",
    "sellers.review",
    "users.temporaryPassword",
    "payouts.markPaid",
    "settings.edit",
    "team.manage",
    "laudos.manage",
  ];

  it("[AUT-SEC-008] suporte lê o admin e modera, sem outras ações", () => {
    const support = sessionWith("support");
    expect(can(support, "admin.read")).toBe(true);
    expect(can(support, "admin.moderate")).toBe(true);
    for (const p of adminOnly) expect(can(support, p)).toBe(false);
  });

  it("[AUT-SEC-008] admin faz todas as ações do admin", () => {
    const admin = sessionWith("admin");
    for (const p of [...adminOnly, "admin.read", "admin.moderate"] as const)
      expect(can(admin, p)).toBe(true);
  });

  it("[AUT-SEC-008] lojista não tem nenhuma ação do admin", () => {
    const owner = sessionWith("store_owner");
    for (const p of [...adminOnly, "admin.read", "admin.moderate"] as const)
      expect(can(owner, p)).toBe(false);
  });

  it("[PIX-SEC-003] suporte e admin veem a fila de comprovantes; só o admin confere", () => {
    expect(can(sessionWith("support"), "payments.view")).toBe(true);
    expect(can(sessionWith("admin"), "payments.view")).toBe(true);
    expect(can(sessionWith("support"), "payments.review")).toBe(false);
    for (const role of [
      "store_owner",
      "store_staff",
      "seller",
      "referrer",
    ] as const)
      expect(can(sessionWith(role), "payments.view")).toBe(false);
  });

  it("[SUB-SEC-003] suporte e admin veem as assinaturas; só o admin suspende e reativa", () => {
    expect(can(sessionWith("support"), "subscriptions.view")).toBe(true);
    expect(can(sessionWith("admin"), "subscriptions.view")).toBe(true);
    expect(can(sessionWith("support"), "stores.suspend")).toBe(false);
    for (const role of [
      "store_owner",
      "store_staff",
      "seller",
      "referrer",
    ] as const) {
      expect(can(sessionWith(role), "subscriptions.view")).toBe(false);
      expect(can(sessionWith(role), "stores.suspend")).toBe(false);
    }
  });

  it("[EXT-SEC-002] só o vendedor marca o Recebi da comissão", () => {
    expect(can(sessionWith("seller"), "commission.receive")).toBe(true);
    for (const role of [
      "store_owner",
      "store_staff",
      "admin",
      "support",
      "referrer",
    ] as const)
      expect(can(sessionWith(role), "commission.receive")).toBe(false);
  });

  it("[IND-FR-002] vendedor também abre o painel do Caju Indica; lojista usa o dele", () => {
    expect(authorizeArea(sessionWith("seller"), "indica")).toBeTruthy();
    expect(() => authorizeArea(sessionWith("store_owner"), "indica")).toThrow();
  });
});

describe("admin (012b)", () => {
  it("[ADM-SEC-001] [ADM-SEC-002] admin e suporte veem o admin; só o admin cria loja, edita e mexe na equipe", () => {
    const admin = sessionWith("admin");
    const support = sessionWith("support");

    expect(can(admin, "admin.read")).toBe(true);
    expect(can(support, "admin.read")).toBe(true);
    for (const p of ["stores.manage", "team.manage"] as Permission[]) {
      expect(can(admin, p)).toBe(true);
      expect(can(support, p)).toBe(false);
      expect(can(sessionWith("store_owner"), p)).toBe(false);
    }
    expect(() => authorizeTo(sessionWith("store_owner"), "admin.read")).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });
});
