-- ============================================================================
-- Migration 0013 (AREA 3 V4 — Comprehensive Audit Hardening)
-- Additive, idempotent, non-destructive PostgreSQL 17 / Supabase migration.
-- 1. Seeds canonical Command Center reference rows (cc_portfolios,
--    cc_kpi_definitions) so freshly migrated cloud/production databases work
--    immediately without requiring demo seed.sql.
-- 2. Aligns current_user_cc_access_level() with TypeScript RBAC so revoking
--    ADMIN immediately revokes manager-level DB privileges.
-- 3. Hardens cc_evidence_references RLS (blocks PIC program-level inserts and
--    honors assigned_pic_user_id on cc_program_scopes).
-- 4. Hardens cc_upsert_program (blocks editing archived programs and enforces
--    anti-self-approval on scope status transitions).
-- 5. Makes cc_update_kpi_observation and cc_update_kpi_target upsert-safe when
--    initializing observations/targets on freshly migrated databases.
-- 6. Aligns cc_capture_kpi_snapshot area aggregation with calculations.ts
--    (requires all 3 regions before computing Area 3 aggregate percentage).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Canonical Reference Data (idempotent, compatible with seed.sql IDs)
-- ----------------------------------------------------------------------------
INSERT INTO public.cc_portfolios (id, code, name, description, display_order, is_active) VALUES
  ('a2000000-0000-4000-8000-000000000001', 'hnw', 'HNW / Mandatory HO', 'Program wajib kantor pusat dan pengelolaan segmen prioritas.', 1, true),
  ('a2000000-0000-4000-8000-000000000002', 'trader', 'Trader Community', 'Inisiatif komunitas trader dan aktivasi transaksi regional.', 2, true),
  ('a2000000-0000-4000-8000-000000000003', 'aspirasi', 'Aspirasi Wilayah', 'Kebutuhan dan eskalasi operasional dari kantor cabang wilayah.', 3, true),
  ('a2000000-0000-4000-8000-000000000004', 'strategic', 'Strategic Issues', 'Agenda strategis lintas wilayah Area 3.', 4, true),
  ('a2000000-0000-4000-8000-000000000005', 'eskalasi', 'Form Eskalasi', 'Pelacakan tindak lanjut tiket eskalasi regional.', 5, true),
  ('a2000000-0000-4000-8000-000000000006', 'pipeline', 'Potensi FU Pipeline/Akuisisi', 'Monitoring tindak lanjut pipeline akuisisi regional.', 6, true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.cc_kpi_definitions (
  id, code, name, program_id, unit, area_aggregation, default_target, display_order, is_active
) VALUES
  ('a4000000-0000-4000-8000-000000000001', 'pre_eligible_margin', 'Pre Eligible Margin', NULL, 'count', 'target_ratio', 5, 1, true),
  ('a4000000-0000-4000-8000-000000000002', 'mass_to_pareto', 'Mass to Pareto', NULL, 'percent', 'unweighted_mean', NULL, 2, true),
  ('a4000000-0000-4000-8000-000000000003', 'dormant_activation', 'Dormant Activation', NULL, 'percent', 'unweighted_mean', NULL, 3, true),
  ('a4000000-0000-4000-8000-000000000004', 'daytrade', 'DayTrade', NULL, 'percent', 'unweighted_mean', NULL, 4, true)
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Align SQL & TypeScript RBAC: manager access strictly requires ADMIN role
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_cc_access_level(
  target_user_id uuid DEFAULT auth.uid()
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN target_user_id IS NULL OR NOT public.is_active_profile(target_user_id) THEN 'none'
    WHEN EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = target_user_id
        AND ur.is_active = true
        AND r.code = 'ADMIN'
    ) THEN 'manager'
    WHEN public.current_user_is_management_only(target_user_id) THEN 'viewer'
    WHEN EXISTS (
      SELECT 1
      FROM public.cc_user_permissions cp
      WHERE cp.user_id = target_user_id
        AND cp.is_active = true
        AND cp.access_level = 'pic'
    ) THEN 'pic'
    WHEN EXISTS (
      SELECT 1
      FROM public.cc_user_permissions cp
      WHERE cp.user_id = target_user_id
        AND cp.is_active = true
        AND cp.access_level = 'viewer'
    ) OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = target_user_id
        AND ur.is_active = true
        AND r.code IN ('REVIEWER', 'MANAGEMENT')
    ) THEN 'viewer'
    ELSE 'none'
  END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Harden cc_evidence_references INSERT RLS
--    - Program-level evidence (scope_code IS NULL) restricted to manager/ADMIN
--    - Honors cc_program_scopes.assigned_pic_user_id for scoped PICs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS cc_evidence_references_insert_authorized ON public.cc_evidence_references;
CREATE POLICY cc_evidence_references_insert_authorized ON public.cc_evidence_references
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND NOT public.current_user_is_management_only(auth.uid())
    AND (
      public.current_user_cc_access_level(auth.uid()) = 'manager'
      OR (
        public.current_user_cc_access_level(auth.uid()) = 'pic'
        AND scope_code IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.cc_program_scopes s
          WHERE s.program_id = cc_evidence_references.program_id
            AND s.scope_code = cc_evidence_references.scope_code
            AND public.current_user_can_edit_cc_scope(
              s.scope_code,
              s.region_id,
              s.assigned_pic_user_id
            )
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Harden cc_upsert_program (archived guard + anti-self-approval on scopes)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cc_upsert_program(
  p_program_id uuid DEFAULT NULL,
  p_portfolio_code text DEFAULT 'hnw',
  p_title text DEFAULT '',
  p_deadline_label text DEFAULT 'Belum tercantum',
  p_deadline_date date DEFAULT NULL,
  p_rhythm_label text DEFAULT '',
  p_schedule_repeat text DEFAULT 'none',
  p_schedule_time_wib text DEFAULT NULL,
  p_schedule_reminder text DEFAULT 'off',
  p_schedule_until date DEFAULT NULL,
  p_notes text DEFAULT '',
  p_next_action text DEFAULT '',
  p_pic_name text DEFAULT '',
  p_target_summary text DEFAULT '',
  p_scope_statuses jsonb DEFAULT NULL,
  p_expected_version integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_portfolio_id uuid;
  v_existing public.cc_programs%ROWTYPE;
  v_program_id uuid;
  v_next_version integer;
  v_next_rank integer;
  v_scope_code text;
  v_region_id uuid;
  v_scope_status text;
  v_scope_id uuid;
  v_prev_status text;
  v_prev_updated_by uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only administrators may create or configure Command Center programs.';
  END IF;

  SELECT id INTO v_portfolio_id
  FROM public.cc_portfolios
  WHERE code = p_portfolio_code
    AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Portfolio % not found or inactive.', p_portfolio_code;
  END IF;

  IF length(trim(COALESCE(p_title, ''))) < 2 THEN
    RAISE EXCEPTION 'Program title must be at least 2 characters.';
  END IF;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  IF p_program_id IS NULL THEN
    SELECT COALESCE(MAX(priority_rank), -1) + 1 INTO v_next_rank FROM public.cc_programs;
    v_program_id := gen_random_uuid();
    v_next_version := 1;

    INSERT INTO public.cc_programs (
      id, portfolio_id, title, original_title, deadline_label, deadline_date,
      rhythm_label, schedule_repeat, schedule_time_wib, schedule_reminder,
      schedule_until, notes, next_action, pic_name, target_summary,
      priority_rank, created_by, updated_by
    ) VALUES (
      v_program_id,
      v_portfolio_id,
      trim(p_title),
      trim(p_title),
      COALESCE(NULLIF(trim(p_deadline_label), ''), 'Belum tercantum'),
      p_deadline_date,
      COALESCE(trim(p_rhythm_label), ''),
      COALESCE(p_schedule_repeat, 'none'),
      NULLIF(trim(COALESCE(p_schedule_time_wib, '')), ''),
      COALESCE(p_schedule_reminder, 'off'),
      p_schedule_until,
      COALESCE(trim(p_notes), ''),
      COALESCE(trim(p_next_action), ''),
      COALESCE(trim(p_pic_name), ''),
      COALESCE(trim(p_target_summary), ''),
      v_next_rank,
      auth.uid(),
      auth.uid()
    );

    FOREACH v_scope_code IN ARRAY ARRAY['JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3']
    LOOP
      v_region_id := NULL;
      IF v_scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN') THEN
        SELECT id INTO v_region_id FROM public.regions WHERE code = v_scope_code AND is_active = true;
      END IF;
      v_scope_status := COALESCE(p_scope_statuses ->> v_scope_code, 'open');
      IF v_scope_status NOT IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy') THEN
        v_scope_status := 'open';
      END IF;

      INSERT INTO public.cc_program_scopes (
        program_id, scope_code, region_id, status, updated_by
      ) VALUES (
        v_program_id, v_scope_code, v_region_id, v_scope_status, auth.uid()
      )
      RETURNING id INTO v_scope_id;

      IF v_scope_status <> 'na' THEN
        INSERT INTO public.cc_program_status_history (
          program_id, program_scope_id, scope_code, previous_status, new_status, note, changed_by
        ) VALUES (
          v_program_id, v_scope_id, v_scope_code, NULL, v_scope_status, 'Inisialisasi program', auth.uid()
        );
      END IF;
    END LOOP;

    INSERT INTO public.audit_logs (
      actor_id, actor_role, action, entity_type, entity_id, metadata
    ) VALUES (
      auth.uid(), 'ADMIN', 'cc.program_created', 'cc_program', v_program_id,
      jsonb_build_object('portfolio', p_portfolio_code, 'title', trim(p_title))
    );
  ELSE
    SELECT * INTO v_existing FROM public.cc_programs WHERE id = p_program_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Program % not found.', p_program_id;
    END IF;
    IF v_existing.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'Archived program cannot be edited before restoring.';
    END IF;
    IF p_expected_version IS NOT NULL AND v_existing.version <> p_expected_version THEN
      RAISE EXCEPTION 'CONFLICT_VERSION: Detail program telah diubah pengguna lain (versi server %, versi dikirim %).',
        v_existing.version, p_expected_version;
    END IF;

    v_program_id := p_program_id;
    v_next_version := v_existing.version + 1;

    UPDATE public.cc_programs
    SET
      portfolio_id = v_portfolio_id,
      title = trim(p_title),
      deadline_label = COALESCE(NULLIF(trim(p_deadline_label), ''), 'Belum tercantum'),
      deadline_date = p_deadline_date,
      rhythm_label = COALESCE(trim(p_rhythm_label), ''),
      schedule_repeat = COALESCE(p_schedule_repeat, 'none'),
      schedule_time_wib = NULLIF(trim(COALESCE(p_schedule_time_wib, '')), ''),
      schedule_reminder = COALESCE(p_schedule_reminder, 'off'),
      schedule_until = p_schedule_until,
      notes = COALESCE(trim(p_notes), ''),
      next_action = COALESCE(trim(p_next_action), ''),
      pic_name = COALESCE(trim(p_pic_name), ''),
      target_summary = COALESCE(trim(p_target_summary), ''),
      version = v_next_version,
      updated_by = auth.uid(),
      updated_at = now()
    WHERE id = v_program_id;

    IF p_scope_statuses IS NOT NULL THEN
      FOR v_scope_code IN SELECT key FROM jsonb_each_text(p_scope_statuses)
      LOOP
        v_scope_status := p_scope_statuses ->> v_scope_code;
        IF v_scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3')
          AND v_scope_status IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy')
        THEN
          SELECT id, status, updated_by
          INTO v_scope_id, v_prev_status, v_prev_updated_by
          FROM public.cc_program_scopes
          WHERE program_id = v_program_id AND scope_code = v_scope_code
          FOR UPDATE;

          IF FOUND AND v_prev_status IS DISTINCT FROM v_scope_status THEN
            IF v_prev_status = 'pending'
              AND v_scope_status = 'approved'
              AND v_prev_updated_by = auth.uid()
            THEN
              RAISE EXCEPTION 'Self-approval conflict: cannot approve a status you submitted as pending.';
            END IF;

            UPDATE public.cc_program_scopes
            SET status = v_scope_status, version = version + 1, updated_by = auth.uid(), updated_at = now()
            WHERE id = v_scope_id;

            INSERT INTO public.cc_program_status_history (
              program_id, program_scope_id, scope_code, previous_status, new_status, note, changed_by
            ) VALUES (
              v_program_id, v_scope_id, v_scope_code, v_prev_status, v_scope_status, 'Pembaruan detail program', auth.uid()
            );
          END IF;
        END IF;
      END LOOP;
    END IF;

    INSERT INTO public.audit_logs (
      actor_id, actor_role, action, entity_type, entity_id, metadata
    ) VALUES (
      auth.uid(), 'ADMIN', 'cc.program_updated', 'cc_program', v_program_id,
      jsonb_build_object('portfolio', p_portfolio_code, 'version', v_next_version)
    );
  END IF;

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object('ok', true, 'programId', v_program_id, 'version', v_next_version);
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Upsert-safe KPI observation & target updates for fresh cloud DBs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cc_update_kpi_observation(
  p_kpi_code text,
  p_region_code text,
  p_actual_value numeric,
  p_source_kind text DEFAULT 'manual',
  p_source_note text DEFAULT '',
  p_expected_version integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kpi_id uuid;
  v_region_id uuid;
  v_obs public.cc_kpi_observations%ROWTYPE;
  v_obs_id uuid;
  v_prev_val numeric;
  v_next_version integer;
  v_actor_role text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF public.current_user_is_management_only(auth.uid()) THEN
    RAISE EXCEPTION 'Management-only accounts are strictly read-only.';
  END IF;

  IF p_actual_value IS NULL OR p_actual_value < 0 THEN
    RAISE EXCEPTION 'KPI value must be non-negative.';
  END IF;

  IF p_source_kind NOT IN ('seed', 'manual', 'ho_verified') THEN
    RAISE EXCEPTION 'Invalid KPI source kind: %.', p_source_kind;
  END IF;

  SELECT id INTO v_kpi_id FROM public.cc_kpi_definitions WHERE code = p_kpi_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'KPI % not found.', p_kpi_code;
  END IF;

  SELECT id INTO v_region_id FROM public.regions WHERE code = p_region_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Region % not found.', p_region_code;
  END IF;

  IF NOT public.current_user_can_edit_cc_region_kpi(v_region_id) THEN
    RAISE EXCEPTION 'Caller is not authorized to update KPI for region %.', p_region_code;
  END IF;

  v_actor_role := CASE WHEN public.current_user_has_role('ADMIN') THEN 'ADMIN' ELSE 'PIC' END;

  SELECT * INTO v_obs
  FROM public.cc_kpi_observations
  WHERE kpi_id = v_kpi_id AND region_id = v_region_id
  FOR UPDATE;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  IF NOT FOUND THEN
    v_next_version := 1;
    v_prev_val := NULL;
    INSERT INTO public.cc_kpi_observations (
      kpi_id, region_id, actual_value, source_kind, source_note, observed_at, version, updated_by
    ) VALUES (
      v_kpi_id, v_region_id, p_actual_value, p_source_kind, COALESCE(trim(p_source_note), ''), now(), 1, auth.uid()
    )
    RETURNING id INTO v_obs_id;
  ELSE
    IF p_expected_version IS NOT NULL AND v_obs.version <> p_expected_version THEN
      PERFORM set_config('app.rpc_context', '', true);
      RAISE EXCEPTION 'CONFLICT_VERSION: Nilai KPI % (%) telah diubah pengguna lain (versi server %, versi dikirim %).',
        p_kpi_code, p_region_code, v_obs.version, p_expected_version;
    END IF;

    v_obs_id := v_obs.id;
    v_prev_val := v_obs.actual_value;
    v_next_version := v_obs.version + 1;

    UPDATE public.cc_kpi_observations
    SET
      actual_value = p_actual_value,
      source_kind = p_source_kind,
      source_note = COALESCE(trim(p_source_note), ''),
      observed_at = now(),
      version = v_next_version,
      updated_by = auth.uid(),
      updated_at = now()
    WHERE id = v_obs.id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    v_actor_role,
    'cc.kpi_updated',
    'cc_kpi_observation',
    v_obs_id,
    v_region_id,
    jsonb_build_object(
      'kpiCode', p_kpi_code,
      'regionCode', p_region_code,
      'previousValue', v_prev_val,
      'newValue', p_actual_value,
      'sourceKind', p_source_kind,
      'version', v_next_version
    )
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'kpiCode', p_kpi_code,
    'regionCode', p_region_code,
    'actualValue', p_actual_value,
    'version', v_next_version
  );
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

CREATE OR REPLACE FUNCTION public.cc_update_kpi_target(
  p_kpi_code text,
  p_region_code text,
  p_target_value numeric,
  p_expected_version integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kpi_id uuid;
  v_region_id uuid;
  v_target public.cc_kpi_targets%ROWTYPE;
  v_target_id uuid;
  v_prev_target numeric;
  v_next_version integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only administrators may change monthly KPI targets.';
  END IF;

  IF p_target_value IS NULL OR p_target_value < 1 OR p_target_value > 999999 THEN
    RAISE EXCEPTION 'Target value must be between 1 and 999999.';
  END IF;

  SELECT id INTO v_kpi_id FROM public.cc_kpi_definitions WHERE code = p_kpi_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'KPI % not found.', p_kpi_code;
  END IF;

  SELECT id INTO v_region_id FROM public.regions WHERE code = p_region_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Region % not found.', p_region_code;
  END IF;

  SELECT * INTO v_target
  FROM public.cc_kpi_targets
  WHERE kpi_id = v_kpi_id AND region_id = v_region_id
  FOR UPDATE;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  IF NOT FOUND THEN
    v_next_version := 1;
    v_prev_target := NULL;
    INSERT INTO public.cc_kpi_targets (
      kpi_id, region_id, target_value, version, updated_by
    ) VALUES (
      v_kpi_id, v_region_id, p_target_value, 1, auth.uid()
    )
    RETURNING id INTO v_target_id;
  ELSE
    IF p_expected_version IS NOT NULL AND v_target.version <> p_expected_version THEN
      PERFORM set_config('app.rpc_context', '', true);
      RAISE EXCEPTION 'CONFLICT_VERSION: Target KPI telah diubah pengguna lain (versi server %, versi dikirim %).',
        v_target.version, p_expected_version;
    END IF;

    v_target_id := v_target.id;
    v_prev_target := v_target.target_value;
    v_next_version := v_target.version + 1;

    UPDATE public.cc_kpi_targets
    SET
      target_value = p_target_value,
      version = v_next_version,
      updated_by = auth.uid(),
      updated_at = now()
    WHERE id = v_target.id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    'ADMIN',
    'cc.kpi_target_updated',
    'cc_kpi_target',
    v_target_id,
    v_region_id,
    jsonb_build_object(
      'kpiCode', p_kpi_code,
      'regionCode', p_region_code,
      'previousTarget', v_prev_target,
      'newTarget', p_target_value,
      'version', v_next_version
    )
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'kpiCode', p_kpi_code,
    'regionCode', p_region_code,
    'targetValue', p_target_value,
    'version', v_next_version
  );
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Align cc_capture_kpi_snapshot area aggregation with calculations.ts
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cc_capture_kpi_snapshot(
  p_period_month text DEFAULT NULL,
  p_capture_mode text DEFAULT 'manual',
  p_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month text;
  v_payload jsonb;
  v_snapshot_id uuid := gen_random_uuid();
  v_actor_role text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF public.current_user_is_management_only(auth.uid()) THEN
    RAISE EXCEPTION 'Management-only accounts are strictly read-only.';
  END IF;

  IF public.current_user_cc_access_level(auth.uid()) NOT IN ('pic', 'manager') THEN
    RAISE EXCEPTION 'Only administrators or authorized PICs may capture KPI snapshots.';
  END IF;

  IF p_capture_mode NOT IN ('manual', 'auto_eom', 'ho_sync') THEN
    RAISE EXCEPTION 'Invalid snapshot capture mode.';
  END IF;

  v_month := COALESCE(
    NULLIF(trim(COALESCE(p_period_month, '')), ''),
    to_char(timezone('Asia/Jakarta', now()), 'YYYY-MM')
  );
  IF v_month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
    RAISE EXCEPTION 'Invalid period_month format (expected YYYY-MM).';
  END IF;

  SELECT jsonb_agg(row_obj ORDER BY display_order) INTO v_payload
  FROM (
    SELECT
      d.display_order,
      jsonb_build_object(
        'code', d.code,
        'name', d.name,
        'unit', d.unit,
        'areaAggregation', d.area_aggregation,
        'regions', jsonb_agg(
          jsonb_build_object(
            'regionCode', r.code,
            'regionName', r.name,
            'actual', o.actual_value,
            'target', t.target_value
          ) ORDER BY r.code
        ),
        'areaPercent', CASE
          WHEN COUNT(DISTINCT r.code) < 3 THEN NULL
          WHEN d.area_aggregation = 'target_ratio' THEN
            CASE WHEN COUNT(t.target_value) = 3 AND SUM(t.target_value) > 0
              THEN ROUND((SUM(o.actual_value) / SUM(t.target_value)) * 100, 2)
              ELSE NULL
            END
          ELSE ROUND(AVG(o.actual_value), 2)
        END
      ) AS row_obj
    FROM public.cc_kpi_definitions d
    JOIN public.cc_kpi_observations o ON o.kpi_id = d.id
    JOIN public.regions r ON r.id = o.region_id
    LEFT JOIN public.cc_kpi_targets t ON t.kpi_id = d.id AND t.region_id = r.id
    WHERE d.is_active = true
      AND r.code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN')
    GROUP BY d.id, d.display_order, d.code, d.name, d.unit, d.area_aggregation
  ) sub;

  v_actor_role := CASE WHEN public.current_user_has_role('ADMIN') THEN 'ADMIN' ELSE 'PIC' END;
  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  INSERT INTO public.cc_kpi_snapshots (
    id, period_month, capture_mode, note, snapshot_payload, captured_by
  ) VALUES (
    v_snapshot_id, v_month, p_capture_mode, COALESCE(trim(p_note), ''), COALESCE(v_payload, '[]'::jsonb), auth.uid()
  );

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(),
    v_actor_role,
    'cc.kpi_snapshot_captured',
    'cc_kpi_snapshot',
    v_snapshot_id,
    jsonb_build_object('periodMonth', v_month, 'captureMode', p_capture_mode)
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'snapshotId', v_snapshot_id,
    'periodMonth', v_month
  );
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

COMMIT;
