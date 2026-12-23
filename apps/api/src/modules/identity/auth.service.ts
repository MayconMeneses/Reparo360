import { randomUUID } from "node:crypto";
import { schema, withContext, type Db } from "@reparo360/database";
import { tenantCanOperate, type TenantRole, type TenantStatus } from "@reparo360/domain";
import { eq, sql } from "drizzle-orm";
import type pg from "pg";
import { recordAudit } from "../../audit.js";
import type { AuthContext } from "../../auth-context.js";
import type { Config } from "../../config.js";
import { HttpError, isUniqueViolation } from "../../http-error.js";
import { hashPassword, verifyPassword } from "../../security/password.js";
import { accountKey, type FailureThrottle } from "../../security/throttle.js";
import { hashToken, newToken } from "../../security/tokens.js";

export interface AuthServiceDeps {
  config: Config;
  pool: pg.Pool;
  /** Falhas de login por IP e conta. Opcional só para chamadas internas de teste. */
  loginThrottle?: FailureThrottle;
  /** Falhas de confirmação/troca de senha por conta. Opcional só para chamadas internas de teste. */
  reauthThrottle?: FailureThrottle;
  clock?: () => Date;
}

export interface RequestMeta {
  ip: string;
  userAgent?: string;
  correlationId: string;
}

export interface LoginResult {
  token: string;
  csrfToken: string;
  expiresAt: Date;
  tenant: { id: string; name: string };
  role: TenantRole;
}

interface LoginLookupRow {
  id: string;
  password_hash: string;
  status: string;
}

const invalidCredentials = () => new HttpError(401, "CREDENCIAIS_INVALIDAS", "E-mail ou senha incorretos.");

export async function login(
  deps: AuthServiceDeps,
  input: { email: string; password: string; tenantId?: string },
  meta: RequestMeta,
): Promise<LoginResult> {
  const key = accountKey(meta.ip, input.email);
  // Bloqueado antes de qualquer trabalho caro (hash de senha): a resposta é igual à de um excesso de tentativas por IP.
  if (deps.loginThrottle?.isBlocked(key)) {
    throw new HttpError(429, "MUITAS_TENTATIVAS", "Muitas tentativas. Aguarde e tente novamente.");
  }
  const lookup = await deps.pool.query<LoginLookupRow>("SELECT * FROM app_login_lookup($1)", [input.email]);
  const found = lookup.rows[0];
  const passwordOk = await verifyPassword(found?.password_hash ?? null, input.password);

  if (!found || !passwordOk || found.status !== "ativo") {
    deps.loginThrottle?.fail(key);
    await withContext(deps.pool, {}, (db) =>
      recordAudit(db, { action: "login", outcome: "negado", correlationId: meta.correlationId, ip: meta.ip }));
    throw invalidCredentials();
  }

  const userId = found.id;
  deps.loginThrottle?.reset(key);
  const memberships = await withContext(deps.pool, { userId }, (db) =>
    db
      .select({
        tenantId: schema.memberships.tenantId,
        role: schema.memberships.role,
        status: schema.memberships.status,
        tenantName: schema.tenants.name,
        tenantStatus: schema.tenants.status,
      })
      .from(schema.memberships)
      .innerJoin(schema.tenants, eq(schema.tenants.id, schema.memberships.tenantId))
      .where(eq(schema.memberships.userId, userId)));
  const usable = memberships.filter((m) => m.status === "ativo" && tenantCanOperate(m.tenantStatus as TenantStatus));

  let chosen = usable.length === 1 ? usable[0] : undefined;
  if (input.tenantId) chosen = usable.find((m) => m.tenantId === input.tenantId);
  if (!chosen && usable.length > 1 && !input.tenantId) {
    throw new HttpError(409, "SELECAO_DE_EMPRESA_NECESSARIA", "Informe a empresa para entrar.", {
      tenants: usable.map((m) => ({ id: m.tenantId, name: m.tenantName })),
    });
  }
  if (!chosen) throw invalidCredentials();

  const token = newToken();
  const csrfToken = newToken();
  const expiresAt = new Date((deps.clock?.() ?? new Date()).getTime() + deps.config.sessionTtlMs);
  const tenantId = chosen.tenantId;
  await withContext(deps.pool, { tenantId, userId }, async (db) => {
    await db.insert(schema.sessions).values({
      tokenHash: hashToken(token),
      userId,
      tenantId,
      csrfToken,
      expiresAt,
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 200),
    });
    await recordAudit(db, { tenantId, actorUserId: userId, action: "login", outcome: "ok", correlationId: meta.correlationId, ip: meta.ip });
  });
  return { token, csrfToken, expiresAt, tenant: { id: tenantId, name: chosen.tenantName }, role: chosen.role as TenantRole };
}

export async function logout(deps: AuthServiceDeps, auth: AuthContext, meta: RequestMeta): Promise<void> {
  await withContext(deps.pool, { tenantId: auth.tenantId, userId: auth.userId }, async (db) => {
    await db.update(schema.sessions).set({ revokedAt: new Date() }).where(eq(schema.sessions.id, auth.sessionId));
    await recordAudit(db, { tenantId: auth.tenantId, actorUserId: auth.userId, action: "logout", outcome: "ok", correlationId: meta.correlationId, ip: meta.ip });
  });
}

/** Reconfirma a senha e renova a janela de autenticação recente da sessão. */
export async function reauthenticate(deps: AuthServiceDeps, auth: AuthContext, password: string, meta: RequestMeta): Promise<void> {
  const key = `reauth|${auth.userId}`;
  if (deps.reauthThrottle?.isBlocked(key)) {
    throw new HttpError(429, "MUITAS_TENTATIVAS", "Muitas tentativas. Aguarde e tente novamente.");
  }
  const ok = await withContext(deps.pool, { tenantId: auth.tenantId, userId: auth.userId }, async (db) => {
    const [user] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1);
    const valid = await verifyPassword(user?.hash ?? null, password);
    await recordAudit(db, {
      tenantId: auth.tenantId,
      actorUserId: auth.userId,
      action: "reauth",
      outcome: valid ? "ok" : "negado",
      correlationId: meta.correlationId,
      ip: meta.ip,
    });
    if (valid) await db.update(schema.sessions).set({ lastAuthAt: deps.clock?.() ?? new Date() }).where(eq(schema.sessions.id, auth.sessionId));
    return valid;
  });
  if (!ok) {
    deps.reauthThrottle?.fail(key);
    throw new HttpError(401, "SENHA_INVALIDA", "Senha incorreta.");
  }
  deps.reauthThrottle?.reset(key);
}

/** Troca a própria senha. Encerra as outras sessões da conta e tira a marca de senha temporária. */
export async function changePassword(deps: AuthServiceDeps, auth: AuthContext, input: { currentPassword: string; newPassword: string }, meta: RequestMeta): Promise<void> {
  if (input.newPassword === input.currentPassword) {
    throw new HttpError(422, "SENHA_IGUAL", "A nova senha precisa ser diferente da atual.");
  }
  const key = `reauth|${auth.userId}`;
  if (deps.reauthThrottle?.isBlocked(key)) {
    throw new HttpError(429, "MUITAS_TENTATIVAS", "Muitas tentativas. Aguarde e tente novamente.");
  }
  const newHash = await hashPassword(input.newPassword);
  const ok = await withContext(deps.pool, { tenantId: auth.tenantId, userId: auth.userId }, async (db) => {
    const [user] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1);
    const valid = await verifyPassword(user?.hash ?? null, input.currentPassword);
    if (valid) {
      const now = deps.clock?.() ?? new Date();
      await db.update(schema.users).set({ passwordHash: newHash, mustChangePassword: false, updatedAt: now }).where(eq(schema.users.id, auth.userId));
      // A função revoga em TODOS os tenants (a RLS sozinha limitaria ao atual) e mantém esta sessão.
      await db.execute(sql`SELECT app_revoke_other_user_sessions(${auth.userId}::uuid, ${auth.sessionId}::uuid)`);
      // Um link de convite/redefinição pendente não pode reabrir a conta depois da troca.
      await db.execute(sql`SELECT app_invalidate_password_tokens(${auth.userId}::uuid)`);
    }
    await recordAudit(db, {
      tenantId: auth.tenantId, actorUserId: auth.userId, action: "password_changed", outcome: valid ? "ok" : "negado",
      correlationId: meta.correlationId, ip: meta.ip,
    });
    return valid;
  });
  if (!ok) {
    deps.reauthThrottle?.fail(key);
    throw new HttpError(401, "SENHA_INVALIDA", "Senha atual incorreta.");
  }
  deps.reauthThrottle?.reset(key);
}

export interface ProvisionInput {
  tenantName: string;
  tradeName?: string;
  phone?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
  /** Conta criada pelo Master: a senha dada é temporária. */
  mustChangePassword?: boolean;
}

export interface ProvisionHooks {
  /** Roda DENTRO da transação do provisionamento (ex.: auditoria do Master). */
  afterProvision?: (db: Db, ids: { tenantId: string; userId: string }) => Promise<void>;
}

/** Cria empresa, proprietário e vínculo numa única transação: nunca fica empresa pela metade. */
export async function provisionTenant(deps: AuthServiceDeps, input: ProvisionInput, meta: RequestMeta, hooks?: ProvisionHooks) {
  const tenantId = randomUUID();
  const userId = randomUUID();
  const passwordHash = await hashPassword(input.ownerPassword);
  try {
    await withContext(deps.pool, { tenantId, userId }, async (db) => {
      await db.insert(schema.tenants).values({
        id: tenantId,
        name: input.tenantName,
        tradeName: input.tradeName,
        adminEmail: input.ownerEmail,
        phone: input.phone,
      });
      await db.insert(schema.users).values({ id: userId, email: input.ownerEmail, name: input.ownerName, passwordHash, mustChangePassword: input.mustChangePassword ?? false });
      await db.insert(schema.memberships).values({ tenantId, userId, role: "proprietario" });
      await recordAudit(db, {
        tenantId,
        actorUserId: userId,
        action: "tenant_provisioned",
        targetType: "tenant",
        targetId: tenantId,
        outcome: "ok",
        correlationId: meta.correlationId,
        ip: meta.ip,
      });
      await hooks?.afterProvision?.(db, { tenantId, userId });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "EMAIL_JA_CADASTRADO", "Este e-mail já está cadastrado.");
    throw error;
  }
  return { tenantId, userId };
}
