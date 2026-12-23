import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, withContext } from "../src/index.js";
import { openPools, resetAndSeed, type Fixture, type Pools } from "./helpers.js";

let pools: Pools;
let f: Fixture;

beforeAll(async () => {
  pools = await openPools();
  f = await resetAndSeed(pools.migrator);
});
afterAll(async () => {
  await pools.app.end();
  await pools.migrator.end();
});

describe("isolamento dos tokens de senha no banco", () => {
  it("a aplicação não tem privilégio algum na tabela de tokens, e a RLS está ligada", async () => {
    const res = await pools.app.query(`
      SELECT c.relrowsecurity,
             has_table_privilege('reparo_app', c.oid, 'SELECT') OR has_table_privilege('reparo_app', c.oid, 'INSERT')
               OR has_table_privilege('reparo_app', c.oid, 'UPDATE') OR has_table_privilege('reparo_app', c.oid, 'DELETE') AS any_priv
      FROM pg_class c WHERE c.relname = 'password_tokens'`);
    expect(res.rows).toHaveLength(1);
    expect(res.rows[0].any_priv).toBe(false);
    expect(res.rows[0].relrowsecurity).toBe(true);
    await expect(pools.app.query("SELECT * FROM password_tokens")).rejects.toMatchObject({ code: "42501" });
  });

  it("toda função pw_* roda como dono, com caminho de busca fixo, e só a aplicação executa (nunca PUBLIC)", async () => {
    const res = await pools.app.query(`
      SELECT p.proname, p.prosecdef, p.proconfig, has_function_privilege('reparo_app', p.oid, 'EXECUTE') AS app_can,
             COALESCE(array_to_string(p.proacl, ','), '') AS acl
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname LIKE 'pw\\_%' ORDER BY p.proname`);
    expect(res.rows.map((r) => r.proname)).toEqual(["pw_token_consume", "pw_token_invite", "pw_token_issue"]);
    for (const row of res.rows) {
      expect(row.prosecdef, row.proname).toBe(true);
      expect((row.proconfig as string[] | null)?.some((c) => c.startsWith("search_path=")), row.proname).toBe(true);
      expect(String(row.acl).split(",").some((item) => item.startsWith("=")), row.proname).toBe(false);
      expect(row.app_can, row.proname).toBe(true);
    }
  });

  it("o tipo do token é limitado a redefinição ou convite", async () => {
    await expect(pools.migrator.query("INSERT INTO password_tokens (user_id, token_hash, purpose, expires_at) VALUES (gen_random_uuid(), 'x', 'qualquer', now())")).rejects.toMatchObject({ code: expect.stringMatching(/23514|23503/) });
  });

  it("funções de invalidação e revogação são SECURITY DEFINER e exclusivas da aplicação", async () => {
    const res = await pools.app.query(`
      SELECT p.proname, p.prosecdef, p.proconfig,
             has_function_privilege('reparo_app', p.oid, 'EXECUTE') AS app_can,
             COALESCE(array_to_string(p.proacl, ','), '') AS acl
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname IN ('app_invalidate_password_tokens', 'app_revoke_other_user_sessions')
      ORDER BY p.proname`);
    expect(res.rows.map((r) => r.proname)).toEqual(["app_invalidate_password_tokens", "app_revoke_other_user_sessions"]);
    for (const row of res.rows) {
      expect(row.prosecdef, row.proname).toBe(true);
      expect((row.proconfig as string[] | null)?.some((c) => c.startsWith("search_path=")), row.proname).toBe(true);
      expect(String(row.acl).split(",").some((item) => item.startsWith("=")), row.proname).toBe(false);
      expect(row.app_can, row.proname).toBe(true);
    }
  });

  it("invalida os tokens pendentes e revoga sessões de todos os tenants, preservando a informada", async () => {
    await pools.migrator.query(
      "INSERT INTO password_tokens (user_id, token_hash, purpose, expires_at) VALUES ($1, $2, 'redefinicao', now() + interval '1 hour'), ($1, $3, 'convite', now() + interval '1 hour')",
      [f.userA, `t-${f.userA}-a`, `t-${f.userA}-b`],
    );
    const invalidated = await pools.app.query("SELECT app_invalidate_password_tokens($1) AS n", [f.userA]);
    expect(invalidated.rows[0].n).toBe(2);
    const pending = await pools.migrator.query("SELECT count(*)::int AS n FROM password_tokens WHERE user_id = $1 AND used_at IS NULL", [f.userA]);
    expect(pending.rows[0].n).toBe(0);

    const sessions: Array<[string, string, string]> = [
      [f.tenantA, f.userBoth, "keep-me"],
      [f.tenantB, f.userBoth, "revoke-me"],
    ];
    let keepId = "";
    for (const [tenantId, userId, tokenHash] of sessions) {
      const inserted = await withContext(pools.migrator, { tenantId, userId }, (db) =>
        db.insert(schema.sessions).values({
          tokenHash, userId, tenantId, csrfToken: "csrf", expiresAt: new Date(Date.now() + 3600_000),
        }).returning({ id: schema.sessions.id }));
      if (tokenHash === "keep-me") keepId = inserted[0]?.id ?? "";
    }
    const revoked = await withContext(pools.app, { userId: f.userBoth }, (db) =>
      db.execute(sql`SELECT app_revoke_other_user_sessions(${f.userBoth}::uuid, ${keepId}::uuid) AS n`));
    expect((revoked.rows[0] as { n?: number } | undefined)?.n).toBe(1);
    const stillOpen = await withContext(pools.migrator, { tenantId: f.tenantA }, (db) =>
      db.select().from(schema.sessions).where(sql`user_id = ${f.userBoth} and revoked_at is null`));
    const stillOpenB = await withContext(pools.migrator, { tenantId: f.tenantB }, (db) =>
      db.select().from(schema.sessions).where(sql`user_id = ${f.userBoth} and revoked_at is null`));
    expect([...stillOpen, ...stillOpenB]).toHaveLength(1);
  });
});
