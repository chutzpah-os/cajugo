import { and, arrayOverlaps, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { leads, profiles, stores } from "@/platform/db/schema";
import { logActivity } from "@/platform/http/activity-log";
import { AppError, fieldErrorsFromZod } from "@/platform/http/errors";
import type { Role, Session } from "@/platform/http/session";
import { ROLE_BADGE } from "./admin-users";
import { authorizeTo, can } from "./permissions";
import { grantRole, TEAM_ROLES } from "./roles";
import { generateTemporaryPassword, type AuthDeps } from "./service";

const DAY_MS = 24 * 60 * 60 * 1000;

export type TeamMember = {
  profileId: string;
  name: string;
  email: string;
  role: TeamRole;
  roleLabel: string;
  /** Vínculo do vendedor interno: CLT, autônomo (CPF) ou PJ (025, EXC-FR-007). */
  employmentLabel: string | null;
  isSelf: boolean;
  canRemove: boolean;
};

export type TeamRole = "admin" | "support" | "sales";

const teamRoleOf = (roles: Role[]): TeamRole =>
  roles.includes("admin")
    ? "admin"
    : roles.includes("support")
      ? "support"
      : "sales";

/** Equipe CajuGo [4c] (ADM-FR-012, ATD-FR-002): admins, suportes e vendedores internos; Remover só para o admin. */
export async function teamView(
  deps: { db: AuthDeps["db"] },
  session: Session | null,
): Promise<{ members: TeamMember[]; canManage: boolean }> {
  const s = authorizeTo(session, "admin.read");
  const canManage = can(s, "team.manage");
  const rows = await deps.db
    .select({
      id: profiles.id,
      name: profiles.name,
      email: profiles.email,
      roles: profiles.roles,
      employment: profiles.employment,
    })
    .from(profiles)
    .where(arrayOverlaps(profiles.roles, [...TEAM_ROLES]))
    .orderBy(asc(profiles.name));
  const admins = rows.filter((r) => r.roles.includes("admin")).length;
  return {
    canManage,
    members: rows.map((r) => {
      const role = teamRoleOf(r.roles);
      const isSelf = r.id === s.userId;
      return {
        profileId: r.id,
        name: r.name,
        email: r.email,
        role,
        roleLabel: ROLE_BADGE[role],
        employmentLabel: r.employment ? EMPLOYMENT_LABEL[r.employment] : null,
        isSelf,
        canRemove: canManage && !isSelf && !(role === "admin" && admins <= 1),
      };
    }),
  };
}

export const EMPLOYMENT_LABEL = {
  clt: "CLT",
  cpf: "Autônomo (CPF)",
  pj: "PJ",
} as const;

const inviteSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome.").max(80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Informe um e-mail válido."))
      .pipe(z.string().max(254)),
    role: z.enum(["admin", "support", "sales"], {
      error: "Escolha Admin, Suporte ou Vendedor interno.",
    }),
    employment: z.enum(["clt", "cpf", "pj"]).optional(),
  })
  .strict()
  .refine((v) => v.role !== "sales" || !!v.employment, {
    path: ["employment"],
    message: "Informe o vínculo do vendedor interno.",
  });

const emailError = (message: string) =>
  AppError.validation([{ field: "email", code: "account_exists", message }]);

/**
 * Convidar para a Equipe CajuGo (ADM-FR-012): conta nova com senha temporária (24 h,
 * troca no 1º login), devolvida uma única vez e nunca registrada (ADM-SEC-003).
 * Conta que já existe sem papel recebe o papel e segue com a própria senha; conta de
 * cliente (loja, vendedor, indicador) não entra na equipe (AUT-SEC-009). Só admin.
 */
export async function inviteTeamMember(
  deps: AuthDeps,
  session: Session | null,
  input: unknown,
): Promise<{ profileId: string; temporaryPassword: string | null }> {
  const admin = authorizeTo(session, "team.manage");
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success)
    throw AppError.validation(fieldErrorsFromZod(parsed.error));
  const { name, email, role, employment } = parsed.data;
  const now = deps.now?.() ?? new Date();

  const [existing] = await deps.db
    .select({ id: profiles.id, roles: profiles.roles })
    .from(profiles)
    .where(eq(profiles.email, email));
  if (existing) {
    if (existing.roles.some((r) => TEAM_ROLES.includes(r)))
      throw emailError("Essa pessoa já está na equipe.");
    if (existing.roles.length)
      throw emailError(
        "Esse e-mail é de uma conta de cliente. Use outro e-mail.",
      );
    await deps.db.transaction(async (tx) => {
      await grantRole(tx, existing.id, role, "admin");
      await logInvite(tx, admin.userId, existing.id, role);
    });
    return { profileId: existing.id, temporaryPassword: null };
  }

  const temporaryPassword = generateTemporaryPassword();
  const user = await deps.auth.adminCreateUser(email, temporaryPassword);
  try {
    await deps.db.transaction(async (tx) => {
      await tx.insert(profiles).values({
        id: user.id,
        name,
        email,
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(now.getTime() + DAY_MS),
        employment: role === "sales" ? employment : null,
      });
      await grantRole(tx, user.id, role, "admin");
      await logInvite(tx, admin.userId, user.id, role);
    });
  } catch (error) {
    await deps.auth.adminDeleteUser(user.id);
    throw error;
  }
  return { profileId: user.id, temporaryPassword };
}

function logInvite(
  tx: AuthDeps["db"],
  by: string,
  profileId: string,
  role: string,
) {
  return logActivity(tx, {
    userId: by,
    action: "team.invited",
    entity: "profile",
    entityId: profileId,
    data: { role },
  });
}

/**
 * Remover da equipe (ADM-FR-012): a pessoa perde o papel e todas as sessões dela são
 * encerradas. Ninguém remove a si mesmo, e o último admin fica. Só admin.
 */
export async function removeTeamMember(
  deps: AuthDeps,
  session: Session | null,
  input: unknown,
): Promise<void> {
  const admin = authorizeTo(session, "team.manage");
  const id = z.object({ profileId: z.uuid() }).safeParse(input);
  if (!id.success) throw AppError.notFound();
  const { profileId } = id.data;
  if (profileId === admin.userId)
    throw new AppError("conflict", "Você não pode remover a si mesmo.", 409);

  await deps.db.transaction(async (tx) => {
    const [target] = await tx
      .select({ roles: profiles.roles })
      .from(profiles)
      .where(
        and(
          eq(profiles.id, profileId),
          arrayOverlaps(profiles.roles, [...TEAM_ROLES]),
        ),
      )
      .for("update");
    if (!target) throw AppError.notFound();
    if (target.roles.includes("admin")) {
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(profiles)
        .where(arrayOverlaps(profiles.roles, ["admin"]));
      if (n <= 1)
        throw new AppError(
          "conflict",
          "O último admin não pode ser removido.",
          409,
        );
    }
    await tx
      .update(profiles)
      .set({
        roles: sql`array_remove(array_remove(array_remove(${profiles.roles}, 'admin'::user_role), 'support'::user_role), 'sales'::user_role)`,
      })
      .where(eq(profiles.id, profileId));
    // Vendedor interno desligado (021, ATD-FR-002): atendimentos abertos voltam para a
    // fila geral e os anunciantes dele ficam sem responsável.
    await tx
      .update(leads)
      .set({ assignedTo: null, assignedAt: null })
      .where(
        and(
          eq(leads.assignedTo, profileId),
          inArray(leads.status, [
            "new",
            "contacting",
            "qualified",
            "negotiating",
          ]),
        ),
      );
    await tx
      .update(stores)
      .set({ accountManagerId: null })
      .where(eq(stores.accountManagerId, profileId));
    await logActivity(tx, {
      userId: admin.userId,
      action: "team.removed",
      entity: "profile",
      entityId: profileId,
    });
  });
  await deps.auth.adminSignOutAll(profileId);
}
