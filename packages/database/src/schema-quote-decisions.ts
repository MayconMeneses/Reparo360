// Decisão do orçamento em arquivo próprio para as FKs compostas poderem apontar
// tanto para a versão quanto para a verificação sem criar ciclo de módulos.
import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { oneOf } from "./columns.js";
import { customerVerifications } from "./schema-portal.js";
import { quoteVersions } from "./schema-quotes.js";
import { memberships, users } from "./schema.js";

/** Decisão sobre uma versão específica. Uma por versão: dá idempotência real. */
export const quoteDecisions = pgTable(
  "quote_decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull(),
    quoteVersionId: uuid("quote_version_id").notNull(),
    decision: text("decision").notNull().$type<"aprovado" | "recusado">(),
    /** "remoto" existe no esquema desde a aprovação por código do consumidor. */
    channel: text("channel").notNull().$type<"presencial" | "remoto">(),
    /** Funcionário que registrou a decisão presencial. Nulo na decisão remota (vale `verificationId`). */
    decidedBy: uuid("decided_by").references(() => users.id),
    /** Código do consumidor consumido nesta decisão (canal remoto). */
    verificationId: uuid("verification_id"),
    /** Nome de quem decidiu pelo cliente (aprovação presencial). */
    confirmedByName: text("confirmed_by_name").notNull(),
    note: text("note"),
    partUnavailable: boolean("part_unavailable").notNull().default(false),
    decidedAt: timestamp("decided_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ name: "quote_decisions_version_fk", columns: [t.tenantId, t.quoteVersionId], foreignColumns: [quoteVersions.tenantId, quoteVersions.id] }),
    foreignKey({ name: "quote_decisions_decided_by_membership_fk", columns: [t.tenantId, t.decidedBy], foreignColumns: [memberships.tenantId, memberships.userId] }),
    foreignKey({ name: "quote_decisions_verification_fk", columns: [t.tenantId, t.quoteVersionId, t.verificationId], foreignColumns: [customerVerifications.tenantId, customerVerifications.quoteVersionId, customerVerifications.id] }),
    unique("quote_decisions_one_per_version").on(t.tenantId, t.quoteVersionId),
    index("quote_decisions_decided_at_idx").on(t.decidedAt),
    index("quote_decisions_verification_idx").on(t.verificationId),
    check("quote_decisions_decision_ck", oneOf(t.decision, ["aprovado", "recusado"])),
    check("quote_decisions_channel_ck", oneOf(t.channel, ["presencial", "remoto"])),
    check("quote_decisions_who_ck", sql`(${t.channel} = 'presencial' and ${t.decidedBy} is not null and ${t.verificationId} is null) or (${t.channel} = 'remoto' and ${t.decidedBy} is null and ${t.verificationId} is not null)`),
    check("quote_decisions_part_unavailable_ck", sql`not (${t.partUnavailable} and ${t.decision} = 'recusado')`),
  ],
);
