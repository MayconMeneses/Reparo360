ALTER TABLE "test_checks" DROP CONSTRAINT "test_checks_round_item_key";--> statement-breakpoint
ALTER TABLE "quote_items" DROP CONSTRAINT "quote_items_values_ck";--> statement-breakpoint
ALTER TABLE "quote_versions" DROP CONSTRAINT "quote_versions_days_ck";--> statement-breakpoint
ALTER TABLE "quote_versions" DROP CONSTRAINT "quote_versions_diagnostic_fk";
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_membership_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_uploaded_by_membership_fk" FOREIGN KEY ("tenant_id","uploaded_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_deleted_by_membership_fk" FOREIGN KEY ("tenant_id","deleted_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_inspections" ADD CONSTRAINT "intake_received_by_membership_fk" FOREIGN KEY ("tenant_id","received_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_order_events" ADD CONSTRAINT "events_actor_membership_fk" FOREIGN KEY ("tenant_id","actor_user_id") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_opened_by_membership_fk" FOREIGN KEY ("tenant_id","opened_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diagnostics" ADD CONSTRAINT "diagnostics_author_membership_fk" FOREIGN KEY ("tenant_id","author_id") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_decisions" ADD CONSTRAINT "quote_decisions_decided_by_membership_fk" FOREIGN KEY ("tenant_id","decided_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_created_by_membership_fk" FOREIGN KEY ("tenant_id","created_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_submitted_by_membership_fk" FOREIGN KEY ("tenant_id","submitted_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_suspicion_by_membership_fk" FOREIGN KEY ("tenant_id","suspicion_authorized_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_diagnostic_fk" FOREIGN KEY ("tenant_id","work_order_id","based_on_diagnostic_id") REFERENCES "public"."diagnostics"("tenant_id","work_order_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_delivered_by_membership_fk" FOREIGN KEY ("tenant_id","delivered_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_tasks" ADD CONSTRAINT "repair_tasks_author_membership_fk" FOREIGN KEY ("tenant_id","author_id") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_checks" ADD CONSTRAINT "test_checks_recorded_by_membership_fk" FOREIGN KEY ("tenant_id","recorded_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_access_grants" ADD CONSTRAINT "grants_created_by_membership_fk" FOREIGN KEY ("tenant_id","created_by") REFERENCES "public"."memberships"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_events_tenant_action_outcome_idx" ON "audit_events" USING btree ("tenant_id","action","outcome");--> statement-breakpoint
CREATE INDEX "quote_decisions_decided_at_idx" ON "quote_decisions" USING btree ("decided_at");--> statement-breakpoint
CREATE INDEX "quote_decisions_verification_idx" ON "quote_decisions" USING btree ("verification_id");--> statement-breakpoint
CREATE INDEX "repair_tasks_created_at_idx" ON "repair_tasks" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "test_checks_order_round_idx" ON "test_checks" USING btree ("tenant_id","work_order_id","round");--> statement-breakpoint
CREATE INDEX "verifications_quote_version_idx" ON "customer_verifications" USING btree ("quote_version_id");--> statement-breakpoint
CREATE INDEX "password_tokens_purpose_idx" ON "password_tokens" USING btree ("purpose");--> statement-breakpoint
ALTER TABLE "diagnostics" ADD CONSTRAINT "diagnostics_tenant_order_id_unique" UNIQUE("tenant_id","work_order_id","id");--> statement-breakpoint
ALTER TABLE "test_checks" ADD CONSTRAINT "test_checks_round_item_key" UNIQUE("tenant_id","work_order_id","cycle","round","item");--> statement-breakpoint
ALTER TABLE "customer_verifications" ADD CONSTRAINT "verifications_tenant_version_id_unique" UNIQUE("tenant_id","quote_version_id","id");--> statement-breakpoint
ALTER TABLE "quote_decisions" DROP CONSTRAINT IF EXISTS "quote_decisions_verification_fk";--> statement-breakpoint
ALTER TABLE "quote_decisions" ADD CONSTRAINT "quote_decisions_verification_fk" FOREIGN KEY ("tenant_id","quote_version_id","verification_id") REFERENCES "public"."customer_verifications"("tenant_id","quote_version_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_outcome_ck" CHECK ("audit_events"."outcome" in ('ok', 'negado'));--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_admin_email_ck" CHECK ("tenants"."admin_email" = lower("tenants"."admin_email"));--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_phone_ck" CHECK ("tenants"."phone" is null or "tenants"."phone" ~ '^[0-9]{10,11}$');--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_ck" CHECK ("users"."email" = lower("users"."email"));--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_size_ck" CHECK ("attachments"."size_bytes" > 0 and "attachments"."size_bytes" <= 8388608);--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_sha256_ck" CHECK ("attachments"."sha256" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_phone_ck" CHECK ("customers"."phone" ~ '^[0-9]{10,11}$');--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_email_ck" CHECK ("customers"."email" is null or "customers"."email" = lower("customers"."email"));--> statement-breakpoint
ALTER TABLE "quote_decisions" ADD CONSTRAINT "quote_decisions_part_unavailable_ck" CHECK (not ("quote_decisions"."part_unavailable" and "quote_decisions"."decision" = 'recusado'));--> statement-breakpoint
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_values_ck" CHECK ("quote_items"."quantity" > 0 and "quote_items"."quantity" <= 1000 and "quote_items"."unit_price_cents" >= 0 and "quote_items"."unit_price_cents" <= 10000000);--> statement-breakpoint
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_days_ck" CHECK ("quote_versions"."estimated_days" is null or ("quote_versions"."estimated_days" >= 1 and "quote_versions"."estimated_days" <= 365));--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_items_returned_ck" CHECK (case when jsonb_typeof("deliveries"."items_returned") = 'array' then jsonb_array_length("deliveries"."items_returned") <= 20 else false end);--> statement-breakpoint
ALTER TABLE "platform_admins" ADD CONSTRAINT "platform_admins_email_ck" CHECK ("platform_admins"."email" = lower("platform_admins"."email"));
--> statement-breakpoint

-- Usuários e sessões: separar leitura, inserção e atualização. A atualização de
-- users fica restrita à própria conta; a de sessions, ao próprio usuário no tenant
-- ativo. Os fluxos de troca de senha, convite, login e logout continuam cobertos.
DROP POLICY IF EXISTS users_visibility ON users;--> statement-breakpoint
CREATE POLICY users_select ON users FOR SELECT
  USING (id = app_user_id() OR EXISTS (
    SELECT 1 FROM memberships m WHERE m.user_id = users.id AND m.tenant_id = app_tenant_id()));--> statement-breakpoint
CREATE POLICY users_insert ON users FOR INSERT
  WITH CHECK (id = app_user_id() OR app_tenant_id() IS NOT NULL);--> statement-breakpoint
CREATE POLICY users_update ON users FOR UPDATE
  USING (id = app_user_id()) WITH CHECK (id = app_user_id());--> statement-breakpoint
DROP POLICY IF EXISTS sessions_isolation ON sessions;--> statement-breakpoint
CREATE POLICY sessions_select ON sessions FOR SELECT
  USING ((tenant_id = app_tenant_id() AND user_id = app_user_id())
    OR (app_tenant_id() IS NULL AND token_hash = app_session_hash()));--> statement-breakpoint
CREATE POLICY sessions_insert ON sessions FOR INSERT
  WITH CHECK (tenant_id = app_tenant_id() AND user_id = app_user_id());--> statement-breakpoint
CREATE POLICY sessions_update ON sessions FOR UPDATE
  USING (tenant_id = app_tenant_id() AND (
    user_id = app_user_id()
    OR EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.tenant_id = sessions.tenant_id AND m.user_id = app_user_id()
        AND m.role IN ('proprietario', 'gerente') AND m.status = 'ativo'
    )
  ))
  WITH CHECK (tenant_id = app_tenant_id());--> statement-breakpoint
REVOKE UPDATE ON users, sessions FROM reparo_app;--> statement-breakpoint
GRANT UPDATE (password_hash, must_change_password, updated_at) ON users TO reparo_app;--> statement-breakpoint
GRANT UPDATE (last_seen_at, last_auth_at, revoked_at) ON sessions TO reparo_app;--> statement-breakpoint

-- Contexto do Master por nonce de backend. O papel da aplicação não consegue
-- forjar app.master_token porque não lê a tabela privada que guarda o nonce.
CREATE SCHEMA IF NOT EXISTS app_private;--> statement-breakpoint
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON SCHEMA app_private FROM reparo_app;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS app_private.master_context (
  backend_pid integer PRIMARY KEY,
  token uuid NOT NULL,
  expires_at timestamptz NOT NULL
);--> statement-breakpoint
ALTER TABLE app_private.master_context ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON TABLE app_private.master_context FROM PUBLIC;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_master_begin() RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
DECLARE v_token uuid;
BEGIN
  v_token := gen_random_uuid();
  INSERT INTO app_private.master_context (backend_pid, token, expires_at)
    VALUES (pg_backend_pid(), v_token, now() + interval '30 seconds')
    ON CONFLICT (backend_pid) DO UPDATE
      SET token = EXCLUDED.token, expires_at = EXCLUDED.expires_at;
  PERFORM set_config('app.master_token', v_token::text, true);
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_master_end() RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
BEGIN
  PERFORM set_config('app.master_token', '', true);
  DELETE FROM app_private.master_context WHERE backend_pid = pg_backend_pid();
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_master() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
  SELECT EXISTS (
    SELECT 1 FROM app_private.master_context c
    WHERE c.backend_pid = pg_backend_pid()
      AND c.expires_at > now()
      AND c.token::text = NULLIF(current_setting('app.master_token', true), '')
  ) $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_master_begin(), app_master_end() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_is_master() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_is_master() TO reparo_app;--> statement-breakpoint
DROP POLICY IF EXISTS tenants_master_read ON tenants;--> statement-breakpoint
DROP POLICY IF EXISTS tenants_master_update ON tenants;--> statement-breakpoint
CREATE POLICY tenants_master_read ON tenants FOR SELECT USING (app_is_master());--> statement-breakpoint
CREATE POLICY tenants_master_update ON tenants FOR UPDATE
  USING (app_is_master()) WITH CHECK (app_is_master());--> statement-breakpoint
CREATE POLICY memberships_master_read ON memberships FOR SELECT USING (app_is_master());--> statement-breakpoint
CREATE POLICY work_orders_master_read ON work_orders FOR SELECT USING (app_is_master());--> statement-breakpoint

-- Lista do Master em uma única consulta: as duas contagens são agregadas antes
-- do join, sem consulta por empresa. A atualização de status continua restrita às
-- transições vigentes e registra a trilha da empresa.
CREATE OR REPLACE FUNCTION master_list_tenants(p_hash text, p_now timestamptz)
  RETURNS TABLE (t_id uuid, t_name text, t_trade_name text, t_status text, t_created_at timestamptz, t_members bigint, t_work_orders bigint)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
BEGIN
  IF master_session_admin(p_hash, p_now) IS NULL THEN RAISE EXCEPTION 'sessao_invalida' USING ERRCODE = '28000'; END IF;
  PERFORM app_master_begin();
  BEGIN
    RETURN QUERY
      WITH member_counts AS (
        SELECT m.tenant_id, count(*)::bigint AS n FROM memberships m WHERE m.status = 'ativo' GROUP BY m.tenant_id
      ), order_counts AS (
        SELECT w.tenant_id, count(*)::bigint AS n FROM work_orders w GROUP BY w.tenant_id
      )
      SELECT t.id, t.name, t.trade_name, t.status, t.created_at,
             COALESCE(mc.n, 0)::bigint, COALESCE(oc.n, 0)::bigint
      FROM tenants t
      LEFT JOIN member_counts mc ON mc.tenant_id = t.id
      LEFT JOIN order_counts oc ON oc.tenant_id = t.id
      ORDER BY t.created_at, t.id;
  EXCEPTION WHEN OTHERS THEN
    PERFORM app_master_end();
    RAISE;
  END;
  PERFORM app_master_end();
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION master_set_tenant_status(p_hash text, p_now timestamptz, p_tenant uuid, p_status text, p_reason text, p_corr text, p_ip text)
  RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
DECLARE v_admin uuid; v_current text;
BEGIN
  v_admin := master_session_admin(p_hash, p_now);
  IF v_admin IS NULL THEN RAISE EXCEPTION 'sessao_invalida' USING ERRCODE = '28000'; END IF;
  IF p_status NOT IN ('ativa', 'suspensa') THEN RETURN 'transicao_invalida'; END IF;
  PERFORM app_master_begin();
  BEGIN
    SELECT x.status INTO v_current FROM tenants x WHERE x.id = p_tenant FOR UPDATE;
    IF NOT FOUND THEN PERFORM app_master_end(); RETURN 'nao_encontrada'; END IF;
    IF v_current = 'cancelada' OR v_current = p_status OR (p_status = 'ativa' AND v_current <> 'suspensa') THEN
      PERFORM app_master_end();
      RETURN 'transicao_invalida';
    END IF;
    UPDATE tenants SET status = p_status, updated_at = p_now WHERE id = p_tenant;
    PERFORM set_config('app.tenant_id', p_tenant::text, true);
    INSERT INTO audit_events (tenant_id, actor_user_id, action, target_type, target_id, outcome, correlation_id, ip, reason)
      VALUES (p_tenant, v_admin, 'master_tenant_' || p_status, 'tenant', p_tenant::text, 'ok', p_corr, p_ip, p_reason);
    PERFORM set_config('app.tenant_id', '', true);
    PERFORM app_master_end();
    RETURN 'ok';
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('app.tenant_id', '', true);
    PERFORM app_master_end();
    RAISE;
  END;
END $$;--> statement-breakpoint

-- Rascunho: identificadores e autoria imutáveis; conteúdo editável até o envio.
-- O envio pode preencher prazo, condições, diagnóstico e metadados de submissão.
CREATE OR REPLACE FUNCTION quote_versions_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.state <> 'rascunho' THEN
      RAISE EXCEPTION 'orçamento já enviado não pode ser removido' USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.work_order_id IS DISTINCT FROM OLD.work_order_id
     OR NEW.number IS DISTINCT FROM OLD.number
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'identidade do orçamento é imutável' USING ERRCODE = '55000';
  END IF;

  IF OLD.state = 'rascunho' THEN
    IF NEW.state NOT IN ('rascunho', 'enviado') THEN
      RAISE EXCEPTION 'rascunho só pode virar enviado' USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.subtotal_cents IS DISTINCT FROM OLD.subtotal_cents
     OR NEW.discount_cents IS DISTINCT FROM OLD.discount_cents
     OR NEW.total_cents IS DISTINCT FROM OLD.total_cents
     OR NEW.payment_terms IS DISTINCT FROM OLD.payment_terms
     OR NEW.estimated_days IS DISTINCT FROM OLD.estimated_days
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.valid_until IS DISTINCT FROM OLD.valid_until
     OR NEW.based_on_diagnostic_id IS DISTINCT FROM OLD.based_on_diagnostic_id
     OR NEW.suspicion_authorized_by IS DISTINCT FROM OLD.suspicion_authorized_by
     OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
     OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
    RAISE EXCEPTION 'conteúdo de orçamento enviado é imutável' USING ERRCODE = '55000';
  END IF;

  IF NEW.state <> OLD.state AND NOT (OLD.state = 'enviado' AND NEW.state IN ('aprovado', 'recusado', 'expirado', 'substituido')) THEN
    RAISE EXCEPTION 'transição de estado do orçamento não permitida: % -> %', OLD.state, NEW.state USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION quote_versions_insert_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state IS DISTINCT FROM 'rascunho' THEN
    RAISE EXCEPTION 'orçamento nasce em rascunho' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS quote_versions_insert_guard ON quote_versions;--> statement-breakpoint
CREATE TRIGGER quote_versions_insert_guard BEFORE INSERT ON quote_versions
  FOR EACH ROW EXECUTE FUNCTION quote_versions_insert_guard();--> statement-breakpoint

-- Decisão só sobre versão enviada; o código remoto precisa ser da mesma versão e OS.
CREATE OR REPLACE FUNCTION quote_decisions_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_state text; v_quote_order uuid; v_verification_order uuid;
BEGIN
  SELECT q.state, q.work_order_id INTO v_state, v_quote_order
    FROM quote_versions q WHERE q.tenant_id = NEW.tenant_id AND q.id = NEW.quote_version_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF v_state IS DISTINCT FROM 'enviado' THEN
    RAISE EXCEPTION 'só orçamento enviado pode ser decidido' USING ERRCODE = '23514';
  END IF;
  IF NEW.verification_id IS NOT NULL THEN
    SELECT g.work_order_id INTO v_verification_order
      FROM customer_verifications v
      JOIN customer_access_grants g ON g.tenant_id = v.tenant_id AND g.id = v.grant_id
     WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.verification_id AND v.quote_version_id = NEW.quote_version_id;
    IF FOUND AND v_verification_order IS DISTINCT FROM v_quote_order THEN
      RAISE EXCEPTION 'código pertence a outra OS' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS quote_decisions_guard ON quote_decisions;--> statement-breakpoint
CREATE TRIGGER quote_decisions_guard BEFORE INSERT ON quote_decisions
  FOR EACH ROW EXECUTE FUNCTION quote_decisions_guard();--> statement-breakpoint

-- O código do consumidor precisa ligar um link e uma versão da MESMA OS.
CREATE OR REPLACE FUNCTION customer_verifications_scope_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_grant_order uuid; v_quote_order uuid;
BEGIN
  SELECT g.work_order_id, q.work_order_id INTO v_grant_order, v_quote_order
    FROM customer_access_grants g
    JOIN quote_versions q ON q.tenant_id = g.tenant_id AND q.id = NEW.quote_version_id
   WHERE g.tenant_id = NEW.tenant_id AND g.id = NEW.grant_id;
  IF FOUND AND v_grant_order IS DISTINCT FROM v_quote_order THEN
    RAISE EXCEPTION 'link e orçamento pertencem a OS diferentes' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS customer_verifications_scope_guard ON customer_verifications;--> statement-breakpoint
CREATE TRIGGER customer_verifications_scope_guard BEFORE INSERT OR UPDATE OF tenant_id, grant_id, quote_version_id ON customer_verifications
  FOR EACH ROW EXECUTE FUNCTION customer_verifications_scope_guard();--> statement-breakpoint

-- A trilha tem dois tipos de ator: usuário de empresa e administrador da plataforma.
-- Um FK simples para users quebraria o Master; o gatilho valida o vínculo correto.
CREATE OR REPLACE FUNCTION audit_events_actor_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.actor_user_id IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM platform_admins pa WHERE pa.id = NEW.actor_user_id) THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM users u WHERE u.id = NEW.actor_user_id) THEN
    RAISE EXCEPTION 'ator de auditoria inexistente' USING ERRCODE = '23503';
  END IF;
  IF NEW.tenant_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM memberships m WHERE m.tenant_id = NEW.tenant_id AND m.user_id = NEW.actor_user_id
  ) THEN
    RAISE EXCEPTION 'ator não pertence à empresa do evento' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS audit_events_actor_guard ON audit_events;--> statement-breakpoint
CREATE TRIGGER audit_events_actor_guard BEFORE INSERT ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_actor_guard();--> statement-breakpoint

-- Tokens de senha: emissão serializada pela linha do usuário, consumo com purpose
-- validado e funções fechadas para a aplicação.
CREATE OR REPLACE FUNCTION pw_token_issue(p_email text, p_hash text, p_expires timestamptz, p_now timestamptz, p_max_per_hour integer)
  RETURNS TABLE (out_name text, out_email text)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
DECLARE v_user uuid; v_count integer;
BEGIN
  SELECT u.id, u.name, u.email INTO v_user, out_name, out_email
    FROM users u WHERE u.email = lower(p_email) AND u.status = 'ativo'
    FOR UPDATE;
  IF v_user IS NULL THEN RETURN; END IF;
  SELECT count(*) INTO v_count FROM password_tokens t
    WHERE t.user_id = v_user AND t.purpose = 'redefinicao' AND t.created_at > p_now - interval '1 hour';
  IF v_count >= p_max_per_hour THEN RETURN; END IF;
  INSERT INTO password_tokens (user_id, token_hash, purpose, expires_at, created_at)
    VALUES (v_user, p_hash, 'redefinicao', p_expires, p_now);
  RETURN NEXT;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_invalidate_password_tokens(p_user_id uuid) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
DECLARE v_count integer;
BEGIN
  UPDATE password_tokens SET used_at = now() WHERE user_id = p_user_id AND used_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_revoke_other_user_sessions(p_user_id uuid, p_keep_session_id uuid) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
DECLARE v_count integer := 0; v_batch integer; v_prev_tenant text; r record;
BEGIN
  IF app_user_id() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'usuario_invalido' USING ERRCODE = '28000';
  END IF;
  v_prev_tenant := current_setting('app.tenant_id', true);
  PERFORM set_config('app.tenant_id', '', true);
  FOR r IN SELECT DISTINCT m.tenant_id AS tid FROM memberships m WHERE m.user_id = p_user_id LOOP
    PERFORM set_config('app.tenant_id', r.tid::text, true);
    UPDATE sessions SET revoked_at = now()
      WHERE user_id = p_user_id AND revoked_at IS NULL
        AND (p_keep_session_id IS NULL OR id <> p_keep_session_id);
    GET DIAGNOSTICS v_batch = ROW_COUNT;
    v_count := v_count + v_batch;
  END LOOP;
  PERFORM set_config('app.tenant_id', COALESCE(v_prev_tenant, ''), true);
  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.tenant_id', COALESCE(v_prev_tenant, ''), true);
  RAISE;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION pw_token_consume(p_hash text, p_new_hash text, p_now timestamptz) RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
  AS $$
DECLARE v_user uuid; v_purpose text; v_prev_user text;
BEGIN
  UPDATE password_tokens SET used_at = p_now
    WHERE token_hash = p_hash AND used_at IS NULL AND expires_at > p_now
      AND purpose IN ('redefinicao', 'convite')
    RETURNING user_id, purpose INTO v_user, v_purpose;
  IF v_user IS NULL THEN RETURN NULL; END IF;
  IF v_purpose NOT IN ('redefinicao', 'convite') THEN RETURN NULL; END IF;
  v_prev_user := current_setting('app.user_id', true);
  PERFORM set_config('app.user_id', v_user::text, true);
  UPDATE users SET password_hash = p_new_hash, must_change_password = false, updated_at = p_now
    WHERE id = v_user AND status = 'ativo';
  IF NOT FOUND THEN RAISE EXCEPTION 'usuario_inativo' USING ERRCODE = 'P0001'; END IF;
  PERFORM app_invalidate_password_tokens(v_user);
  PERFORM app_revoke_other_user_sessions(v_user, NULL);
  PERFORM set_config('app.user_id', COALESCE(v_prev_user, ''), true);
  RETURN v_user;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.user_id', COALESCE(v_prev_user, ''), true);
  RAISE;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_invalidate_password_tokens(uuid), app_revoke_other_user_sessions(uuid, uuid),
  pw_token_issue(text, text, timestamptz, timestamptz, integer), pw_token_consume(text, text, timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_invalidate_password_tokens(uuid), app_revoke_other_user_sessions(uuid, uuid),
  pw_token_issue(text, text, timestamptz, timestamptz, integer), pw_token_consume(text, text, timestamptz) TO reparo_app;--> statement-breakpoint

-- O CHECK antigo não previa convite pendente. Mantém o mesmo nome para o snapshot.
ALTER TABLE memberships DROP CONSTRAINT IF EXISTS memberships_status_ck;--> statement-breakpoint
ALTER TABLE memberships ADD CONSTRAINT memberships_status_ck
  CHECK (status IN ('pendente', 'ativo', 'desativado'));
