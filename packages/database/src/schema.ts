import { MEMBERSHIP_STATUSES, TENANT_STATUSES, type MembershipStatus, type TenantRole, type TenantStatus } from "@reparo360/domain";
import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, oneOf, updatedAt } from "./columns.js";

type UserStatus = "ativo" | "desativado";

/** Assistência técnica. O próprio id é o tenant. */
export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  tradeName: text("trade_name"),
  adminEmail: text("admin_email").notNull(),
  phone: text("phone"),
  status: text("status").notNull().default("em_configuracao").$type<TenantStatus>(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  check("tenants_status_ck", oneOf(t.status, TENANT_STATUSES)),
  check("tenants_admin_email_ck", sql`${t.adminEmail} = lower(${t.adminEmail})`),
  check("tenants_phone_ck", sql`${t.phone} is null or ${t.phone} ~ '^[0-9]{10,11}$'`),
]);

/** Identidade global. E-mail é guardado em minúsculas. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  /** Senha temporária (conta criada pelo Master): nada funciona até o usuário definir a própria. */
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  status: text("status").notNull().default("ativo").$type<UserStatus>(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  check("users_status_ck", oneOf(t.status, ["ativo", "desativado"])),
  check("users_email_ck", sql`${t.email} = lower(${t.email})`),
]);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
    userId: uuid("user_id").notNull().references(() => users.id),
    role: text("role").notNull().$type<TenantRole>(),
    status: text("status").notNull().default("ativo").$type<MembershipStatus>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("memberships_tenant_user_key").on(t.tenantId, t.userId),
    index("memberships_user_idx").on(t.userId),
    check("memberships_role_ck", oneOf(t.role, ["proprietario", "gerente", "atendente", "tecnico"])),
    check("memberships_status_ck", oneOf(t.status, MEMBERSHIP_STATUSES)),
  ],
);

/** Sessão opaca: o cookie carrega o token; aqui fica só o hash SHA-256. */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id").notNull().references(() => users.id),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
    csrfToken: text("csrf_token").notNull(),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastAuthAt: timestamp("last_auth_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ip: text("ip"),
    userAgent: text("user_agent"),
  },
  (t) => [
    foreignKey({ name: "sessions_membership_fk", columns: [t.tenantId, t.userId], foreignColumns: [memberships.tenantId, memberships.userId] }),
    index("sessions_user_idx").on(t.userId),
  ],
);

/** Trilha append-only. tenant_id nulo = evento sem empresa definida (ex.: login falho). */
export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").references(() => tenants.id),
    actorUserId: uuid("actor_user_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    outcome: text("outcome").notNull().$type<"ok" | "negado">(),
    /** Motivo informado em ações do Master sobre a empresa. */
    reason: text("reason"),
    correlationId: text("correlation_id"),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_events_tenant_created_idx").on(t.tenantId, t.createdAt),
    index("audit_events_tenant_action_outcome_idx").on(t.tenantId, t.action, t.outcome),
    check("audit_events_outcome_ck", oneOf(t.outcome, ["ok", "negado"])),
  ],
);
