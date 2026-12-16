-- ============================================================================
-- Migration 0011 (AREA 3 V3 — Sprint 02): Command Center Backend, Permissions,
-- Concurrency Control & Audit Foundation
-- Additive, idempotent, non-destructive PostgreSQL 17 / Supabase migration.
-- Preserves all 19 existing Gamification tables & invariants untouched.
-- Strictly zero automatic coupling between Command Center & point_ledger.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Command Center Permissions & Scope Assignments (PIC / Viewer / Manager)
--    Preserves the 4 canonical roles in public.roles untouched.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cc_user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  access_level text NOT NULL CHECK (access_level IN ('viewer', 'pic', 'manager')),
  region_id uuid REFERENCES public.regions(id) ON DELETE RESTRICT,
  allow_area_scope boolean NOT NULL DEFAULT false,
  allow_buddy_scope boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_cc_user_permissions_scope UNIQUE NULLS NOT DISTINCT (user_id, region_id)
);

CREATE INDEX IF NOT EXISTS idx_cc_user_permissions_user_active
  ON public.cc_user_permissions(user_id, is_active);

DROP TRIGGER IF EXISTS trg_cc_user_permissions_updated_at ON public.cc_user_permissions;
CREATE TRIGGER trg_cc_user_permissions_updated_at
  BEFORE UPDATE ON public.cc_user_permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Portfolios & Operational Programs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cc_portfolios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9_]{2,40}$'),
  name text NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
  description text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_cc_portfolios_updated_at ON public.cc_portfolios;
CREATE TRIGGER trg_cc_portfolios_updated_at
  BEFORE UPDATE ON public.cc_portfolios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cc_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id uuid NOT NULL REFERENCES public.cc_portfolios(id) ON DELETE RESTRICT,
  external_collab_id uuid UNIQUE,
  import_key text UNIQUE,
  title text NOT NULL CHECK (length(trim(title)) >= 2 AND length(trim(title)) <= 240),
  original_title text,
  deadline_label text NOT NULL DEFAULT 'Belum tercantum',
  deadline_date date,
  rhythm_label text NOT NULL DEFAULT '',
  schedule_repeat text NOT NULL DEFAULT 'none'
    CHECK (schedule_repeat IN ('none', 'daily', 'weekly', 'monthly')),
  schedule_time_wib text
    CHECK (schedule_time_wib IS NULL OR schedule_time_wib ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  schedule_reminder text NOT NULL DEFAULT 'off'
    CHECK (schedule_reminder IN ('off', '0', '1', '3', '7')),
  schedule_until date,
  routine_key text,
  notes text NOT NULL DEFAULT '',
  next_action text NOT NULL DEFAULT '',
  pic_name text NOT NULL DEFAULT '',
  target_summary text NOT NULL DEFAULT '',
  priority_rank integer NOT NULL DEFAULT 0 CHECK (priority_rank >= 0),
  is_kpi_protected boolean NOT NULL DEFAULT false,
  ho_notes text NOT NULL DEFAULT '',
  ho_action text NOT NULL DEFAULT '',
  ho_pic text NOT NULL DEFAULT '',
  ho_target text NOT NULL DEFAULT '',
  ho_source text NOT NULL DEFAULT '',
  ho_updated_at timestamptz,
  archived_at timestamptz,
  archived_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (schedule_until IS NULL OR deadline_date IS NULL OR schedule_until >= deadline_date)
);

CREATE INDEX IF NOT EXISTS idx_cc_programs_portfolio_rank
  ON public.cc_programs(portfolio_id, archived_at, priority_rank);
CREATE INDEX IF NOT EXISTS idx_cc_programs_deadline
  ON public.cc_programs(deadline_date) WHERE archived_at IS NULL;

DROP TRIGGER IF EXISTS trg_cc_programs_updated_at ON public.cc_programs;
CREATE TRIGGER trg_cc_programs_updated_at
  BEFORE UPDATE ON public.cc_programs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Regional, Buddy & Area Assignments + Program Statuses & Append-Only History
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cc_program_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.cc_programs(id) ON DELETE CASCADE,
  scope_code text NOT NULL
    CHECK (scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3')),
  region_id uuid REFERENCES public.regions(id) ON DELETE RESTRICT,
  assigned_pic_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'na'
    CHECK (status IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy')),
  status_note text NOT NULL DEFAULT '',
  evidence_ref text NOT NULL DEFAULT '',
  ho_result text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program_id, scope_code),
  CHECK (
    (scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN') AND region_id IS NOT NULL)
    OR (scope_code IN ('BUDDY', 'AREA_3') AND region_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_cc_program_scopes_program
  ON public.cc_program_scopes(program_id, scope_code);
CREATE INDEX IF NOT EXISTS idx_cc_program_scopes_status
  ON public.cc_program_scopes(scope_code, status);

DROP TRIGGER IF EXISTS trg_cc_program_scopes_updated_at ON public.cc_program_scopes;
CREATE TRIGGER trg_cc_program_scopes_updated_at
  BEFORE UPDATE ON public.cc_program_scopes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cc_program_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.cc_programs(id) ON DELETE CASCADE,
  program_scope_id uuid NOT NULL REFERENCES public.cc_program_scopes(id) ON DELETE CASCADE,
  scope_code text NOT NULL
    CHECK (scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3')),
  previous_status text
    CHECK (previous_status IS NULL OR previous_status IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy')),
  new_status text NOT NULL
    CHECK (new_status IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy')),
  note text NOT NULL DEFAULT '',
  evidence_ref text NOT NULL DEFAULT '',
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cc_status_history_program
  ON public.cc_program_status_history(program_id, changed_at DESC);

DROP TRIGGER IF EXISTS trg_cc_program_status_history_immutable ON public.cc_program_status_history;
CREATE TRIGGER trg_cc_program_status_history_immutable
  BEFORE UPDATE OR DELETE ON public.cc_program_status_history
  FOR EACH ROW EXECUTE FUNCTION public.enforce_append_only_immutability();

-- ----------------------------------------------------------------------------
-- 4. KPI Definitions, Regional Targets, Observations & Monthly Snapshots
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cc_kpi_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE
    CHECK (code IN ('pre_eligible_margin', 'mass_to_pareto', 'dormant_activation', 'daytrade')),
  name text NOT NULL UNIQUE CHECK (length(trim(name)) >= 2),
  program_id uuid REFERENCES public.cc_programs(id) ON DELETE SET NULL,
  unit text NOT NULL CHECK (unit IN ('count', 'percent')),
  area_aggregation text NOT NULL CHECK (area_aggregation IN ('target_ratio', 'unweighted_mean')),
  default_target numeric(12, 2) CHECK (default_target IS NULL OR default_target > 0),
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_cc_kpi_definitions_updated_at ON public.cc_kpi_definitions;
CREATE TRIGGER trg_cc_kpi_definitions_updated_at
  BEFORE UPDATE ON public.cc_kpi_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cc_kpi_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kpi_id uuid NOT NULL REFERENCES public.cc_kpi_definitions(id) ON DELETE CASCADE,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  target_value numeric(12, 2) NOT NULL CHECK (target_value >= 1 AND target_value <= 999999),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kpi_id, region_id)
);

DROP TRIGGER IF EXISTS trg_cc_kpi_targets_updated_at ON public.cc_kpi_targets;
CREATE TRIGGER trg_cc_kpi_targets_updated_at
  BEFORE UPDATE ON public.cc_kpi_targets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cc_kpi_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kpi_id uuid NOT NULL REFERENCES public.cc_kpi_definitions(id) ON DELETE CASCADE,
  region_id uuid NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  actual_value numeric(12, 2) NOT NULL CHECK (actual_value >= 0 AND actual_value <= 999999999),
  source_kind text NOT NULL DEFAULT 'seed' CHECK (source_kind IN ('seed', 'manual', 'ho_verified')),
  source_note text NOT NULL DEFAULT '',
  observed_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kpi_id, region_id)
);

DROP TRIGGER IF EXISTS trg_cc_kpi_observations_updated_at ON public.cc_kpi_observations;
CREATE TRIGGER trg_cc_kpi_observations_updated_at
  BEFORE UPDATE ON public.cc_kpi_observations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cc_kpi_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month text NOT NULL CHECK (period_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  capture_mode text NOT NULL CHECK (capture_mode IN ('manual', 'auto_eom', 'ho_sync')),
  note text NOT NULL DEFAULT '',
  snapshot_payload jsonb NOT NULL,
  captured_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cc_kpi_snapshots_month
  ON public.cc_kpi_snapshots(period_month, captured_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Radar Agenda Archives, Evidence References & Workspace Preferences
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cc_radar_archives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  archive_key text NOT NULL UNIQUE,
  program_id uuid REFERENCES public.cc_programs(id) ON DELETE SET NULL,
  item_title text NOT NULL CHECK (length(trim(item_title)) >= 1),
  agenda_date date,
  archive_kind text NOT NULL CHECK (archive_kind IN ('event', 'rule')),
  reason text NOT NULL CHECK (reason IN ('manual', 'historis_done')),
  archived_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  restored_at timestamptz,
  restored_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_cc_radar_archives_updated_at ON public.cc_radar_archives;
CREATE TRIGGER trg_cc_radar_archives_updated_at
  BEFORE UPDATE ON public.cc_radar_archives
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cc_evidence_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.cc_programs(id) ON DELETE CASCADE,
  scope_code text
    CHECK (scope_code IS NULL OR scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3')),
  evidence_kind text NOT NULL CHECK (evidence_kind IN ('status_evidence', 'ho_sync_ref')),
  reference_label text NOT NULL CHECK (length(trim(reference_label)) >= 1 AND length(trim(reference_label)) <= 160),
  reference_note text NOT NULL DEFAULT '',
  source_type text NOT NULL DEFAULT 'manual_text'
    CHECK (source_type IN ('manual_text', 'ho_verified_summary', 'storage_deferred')),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cc_evidence_references_program
  ON public.cc_evidence_references(program_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_workspace_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  preset_type text NOT NULL CHECK (preset_type IN ('priority_workspace', 'matrix_filter', 'radar_view', 'ui_shell')),
  name text NOT NULL CHECK (length(trim(name)) >= 1 AND length(trim(name)) <= 80),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, preset_type, name)
);

DROP TRIGGER IF EXISTS trg_user_workspace_preferences_updated_at ON public.user_workspace_preferences;
CREATE TRIGGER trg_user_workspace_preferences_updated_at
  BEFORE UPDATE ON public.user_workspace_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Security-Definer Command Center RBAC & Scope Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_is_management_only(
  target_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_active_profile(target_user_id)
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = target_user_id
        AND ur.is_active = true
        AND r.code = 'MANAGEMENT'
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = target_user_id
        AND ur.is_active = true
        AND r.code IN ('ADMIN', 'REVIEWER', 'EMPLOYEE')
    );
$$;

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
        AND cp.access_level = 'manager'
    ) THEN 'manager'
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

CREATE OR REPLACE FUNCTION public.current_user_can_view_cc()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_cc_access_level(auth.uid()) IN ('viewer', 'pic', 'manager');
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_edit_cc_scope(
  target_scope_code text,
  target_region_id uuid,
  target_assigned_pic_user_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN false
    WHEN public.current_user_is_management_only(auth.uid()) THEN false
    WHEN public.current_user_cc_access_level(auth.uid()) = 'manager' THEN true
    WHEN EXISTS (
      SELECT 1
      FROM public.cc_user_permissions cp
      WHERE cp.user_id = auth.uid()
        AND cp.is_active = true
        AND cp.access_level = 'pic'
        AND (
          (
            target_scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN')
            AND target_region_id IS NOT NULL
            AND (
              cp.region_id IS NULL
              OR cp.region_id = target_region_id
              OR target_assigned_pic_user_id = auth.uid()
            )
          )
          OR (target_scope_code = 'AREA_3' AND cp.allow_area_scope = true)
          OR (target_scope_code = 'BUDDY' AND cp.allow_buddy_scope = true)
        )
    ) THEN true
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_edit_cc_region_kpi(
  target_region_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN false
    WHEN public.current_user_is_management_only(auth.uid()) THEN false
    WHEN public.current_user_cc_access_level(auth.uid()) = 'manager' THEN true
    WHEN EXISTS (
      SELECT 1
      FROM public.cc_user_permissions cp
      WHERE cp.user_id = auth.uid()
        AND cp.is_active = true
        AND cp.access_level = 'pic'
        AND (cp.region_id IS NULL OR cp.region_id = target_region_id)
    ) THEN true
    ELSE false
  END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Permission & Domain Integrity Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_cc_permission_safety()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_status text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Command Center permission owner cannot be reassigned.';
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT status INTO v_profile_status FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND OR v_profile_status <> 'active' THEN
      RAISE EXCEPTION 'Command Center permissions may only be assigned to active profiles.';
    END IF;

    -- Management-only users MUST remain strictly read-only.
    IF NEW.is_active = true
      AND NEW.access_level IN ('pic', 'manager')
      AND public.current_user_is_management_only(NEW.user_id)
    THEN
      RAISE EXCEPTION 'Management-only accounts must remain read-only (viewer only).';
    END IF;

    -- Prevent non-admin users from holding manager escalation via cc_user_permissions alone.
    IF NEW.is_active = true
      AND NEW.access_level = 'manager'
      AND NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        WHERE ur.user_id = NEW.user_id
          AND ur.is_active = true
          AND r.code = 'ADMIN'
      )
    THEN
      RAISE EXCEPTION 'Manager access level requires the ADMIN role.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cc_user_permissions_safety ON public.cc_user_permissions;
CREATE TRIGGER trg_cc_user_permissions_safety
  BEFORE INSERT OR UPDATE ON public.cc_user_permissions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_cc_permission_safety();

CREATE OR REPLACE FUNCTION public.enforce_cc_program_scope_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expected_region_code text;
  v_trusted_rpc boolean :=
    COALESCE(current_setting('app.rpc_context', true), '') = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
BEGIN
  IF NEW.scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN') THEN
    SELECT code INTO v_expected_region_code FROM public.regions WHERE id = NEW.region_id;
    IF v_expected_region_code IS DISTINCT FROM NEW.scope_code THEN
      RAISE EXCEPTION 'Scope code % does not match region_id.', NEW.scope_code;
    END IF;
  ELSIF NEW.region_id IS NOT NULL THEN
    RAISE EXCEPTION 'Scope code % must have NULL region_id.', NEW.scope_code;
  END IF;

  IF NOT v_trusted_rpc THEN
    RAISE EXCEPTION 'Command Center program scope mutations must execute through trusted RPCs.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cc_program_scopes_integrity ON public.cc_program_scopes;
CREATE TRIGGER trg_cc_program_scopes_integrity
  BEFORE INSERT OR UPDATE ON public.cc_program_scopes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_cc_program_scope_integrity();

-- ----------------------------------------------------------------------------
-- 8. Concurrency-Safe, Audited Command Center RPCs (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cc_update_program_status(
  p_program_id uuid,
  p_scope_code text,
  p_status text,
  p_note text DEFAULT '',
  p_evidence_ref text DEFAULT '',
  p_expected_version integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_program public.cc_programs%ROWTYPE;
  v_scope public.cc_program_scopes%ROWTYPE;
  v_prev_status text;
  v_actor_role text;
  v_next_version integer;
  v_note text := COALESCE(trim(p_note), '');
  v_evidence text := COALESCE(trim(p_evidence_ref), '');
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF public.current_user_is_management_only(auth.uid()) THEN
    RAISE EXCEPTION 'Management-only accounts are strictly read-only.';
  END IF;

  IF p_scope_code NOT IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3') THEN
    RAISE EXCEPTION 'Invalid Command Center scope code: %.', p_scope_code;
  END IF;

  IF p_status NOT IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy') THEN
    RAISE EXCEPTION 'Invalid Command Center status: %.', p_status;
  END IF;

  SELECT * INTO v_program
  FROM public.cc_programs
  WHERE id = p_program_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Program % not found.', p_program_id;
  END IF;

  IF v_program.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Archived program cannot be updated before restoring.';
  END IF;

  SELECT * INTO v_scope
  FROM public.cc_program_scopes
  WHERE program_id = p_program_id
    AND scope_code = p_scope_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Scope % is not initialized for program %.', p_scope_code, p_program_id;
  END IF;

  IF NOT public.current_user_can_edit_cc_scope(
    v_scope.scope_code,
    v_scope.region_id,
    v_scope.assigned_pic_user_id
  ) THEN
    RAISE EXCEPTION 'Caller is not authorized to update scope %.', p_scope_code;
  END IF;

  -- Prevent self-approval when an item is awaiting verification ('pending').
  IF v_scope.status = 'pending'
    AND p_status = 'approved'
    AND v_scope.updated_by = auth.uid()
  THEN
    RAISE EXCEPTION 'Self-approval of a pending verification status is prohibited.';
  END IF;

  IF p_expected_version IS NOT NULL AND v_scope.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_VERSION: Status scope % telah diubah pengguna lain (versi server %, versi dikirim %).',
      p_scope_code, v_scope.version, p_expected_version;
  END IF;

  v_prev_status := v_scope.status;
  v_next_version := v_scope.version + 1;
  v_actor_role := CASE
    WHEN public.current_user_has_role('ADMIN') THEN 'ADMIN'
    ELSE 'PIC'
  END;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  UPDATE public.cc_program_scopes
  SET
    status = p_status,
    status_note = v_note,
    evidence_ref = v_evidence,
    version = v_next_version,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = v_scope.id;

  INSERT INTO public.cc_program_status_history (
    program_id, program_scope_id, scope_code, previous_status, new_status,
    note, evidence_ref, changed_by
  ) VALUES (
    p_program_id, v_scope.id, p_scope_code, v_prev_status, p_status,
    v_note, v_evidence, auth.uid()
  );

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    v_actor_role,
    'cc.status_updated',
    'cc_program_scope',
    v_scope.id,
    v_scope.region_id,
    jsonb_build_object(
      'programId', p_program_id,
      'scopeCode', p_scope_code,
      'previousStatus', v_prev_status,
      'newStatus', p_status,
      'version', v_next_version
    )
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'programId', p_program_id,
    'scopeId', v_scope.id,
    'scopeCode', p_scope_code,
    'previousStatus', v_prev_status,
    'status', p_status,
    'version', v_next_version
  );
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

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
      priority_rank, version, created_by, updated_by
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
      1,
      auth.uid(),
      auth.uid()
    );

    FOR v_scope_code IN SELECT unnest(ARRAY['JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3'])
    LOOP
      v_region_id := NULL;
      IF v_scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN') THEN
        SELECT id INTO v_region_id FROM public.regions WHERE code = v_scope_code;
      END IF;
      v_scope_status := COALESCE(p_scope_statuses ->> v_scope_code, 'na');
      IF v_scope_status NOT IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy') THEN
        RAISE EXCEPTION 'Invalid initial scope status % for %.', v_scope_status, v_scope_code;
      END IF;

      INSERT INTO public.cc_program_scopes (
        id, program_id, scope_code, region_id, status, updated_by
      ) VALUES (
        gen_random_uuid(), v_program_id, v_scope_code, v_region_id, v_scope_status, auth.uid()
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
          SELECT id, status INTO v_scope_id, v_prev_status
          FROM public.cc_program_scopes
          WHERE program_id = v_program_id AND scope_code = v_scope_code
          FOR UPDATE;
          IF FOUND AND v_prev_status IS DISTINCT FROM v_scope_status THEN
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

CREATE OR REPLACE FUNCTION public.cc_archive_or_restore_program(
  p_program_id uuid,
  p_archive boolean,
  p_expected_version integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.cc_programs%ROWTYPE;
  v_next_version integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only administrators may archive or restore Command Center programs.';
  END IF;

  SELECT * INTO v_existing FROM public.cc_programs WHERE id = p_program_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Program % not found.', p_program_id;
  END IF;

  IF p_expected_version IS NOT NULL AND v_existing.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_VERSION: Program telah diubah pengguna lain (versi server %, versi dikirim %).',
      v_existing.version, p_expected_version;
  END IF;

  v_next_version := v_existing.version + 1;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  UPDATE public.cc_programs
  SET
    archived_at = CASE WHEN p_archive THEN COALESCE(archived_at, now()) ELSE NULL END,
    archived_by = CASE WHEN p_archive THEN auth.uid() ELSE NULL END,
    version = v_next_version,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = p_program_id;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(),
    'ADMIN',
    CASE WHEN p_archive THEN 'cc.program_archived' ELSE 'cc.program_restored' END,
    'cc_program',
    p_program_id,
    jsonb_build_object('isKpiProtected', v_existing.is_kpi_protected, 'version', v_next_version)
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object('ok', true, 'programId', p_program_id, 'archived', p_archive, 'version', v_next_version);
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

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

  SELECT * INTO v_obs
  FROM public.cc_kpi_observations
  WHERE kpi_id = v_kpi_id AND region_id = v_region_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'KPI observation row missing for % / %.', p_kpi_code, p_region_code;
  END IF;

  IF p_expected_version IS NOT NULL AND v_obs.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_VERSION: Nilai KPI % (%) telah diubah pengguna lain (versi server %, versi dikirim %).',
      p_kpi_code, p_region_code, v_obs.version, p_expected_version;
  END IF;

  v_next_version := v_obs.version + 1;
  v_actor_role := CASE WHEN public.current_user_has_role('ADMIN') THEN 'ADMIN' ELSE 'PIC' END;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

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

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    v_actor_role,
    'cc.kpi_updated',
    'cc_kpi_observation',
    v_obs.id,
    v_region_id,
    jsonb_build_object(
      'kpiCode', p_kpi_code,
      'regionCode', p_region_code,
      'previousValue', v_obs.actual_value,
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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'KPI target row missing for % / %.', p_kpi_code, p_region_code;
  END IF;

  IF p_expected_version IS NOT NULL AND v_target.version <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_VERSION: Target KPI telah diubah pengguna lain (versi server %, versi dikirim %).',
      v_target.version, p_expected_version;
  END IF;

  v_next_version := v_target.version + 1;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  UPDATE public.cc_kpi_targets
  SET
    target_value = p_target_value,
    version = v_next_version,
    updated_by = auth.uid(),
    updated_at = now()
  WHERE id = v_target.id;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    'ADMIN',
    'cc.kpi_target_updated',
    'cc_kpi_target',
    v_target.id,
    v_region_id,
    jsonb_build_object(
      'kpiCode', p_kpi_code,
      'regionCode', p_region_code,
      'previousTarget', v_target.target_value,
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
    RAISE EXCEPTION 'Caller is not authorized to capture KPI snapshots.';
  END IF;

  IF p_capture_mode NOT IN ('manual', 'auto_eom', 'ho_sync') THEN
    RAISE EXCEPTION 'Invalid snapshot capture mode: %.', p_capture_mode;
  END IF;

  v_month := COALESCE(
    NULLIF(trim(COALESCE(p_period_month, '')), ''),
    to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')
  );

  IF v_month !~ '^\d{4}-(0[1-9]|1[0-2])$' THEN
    RAISE EXCEPTION 'Invalid period_month format (%). Expected YYYY-MM.', v_month;
  END IF;

  -- Compute centralized Area 3 KPI snapshot directly from authoritative tables.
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
          WHEN d.area_aggregation = 'target_ratio' THEN
            CASE WHEN SUM(t.target_value) > 0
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
    'periodMonth', v_month,
    'rows', COALESCE(v_payload, '[]'::jsonb)
  );
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

CREATE OR REPLACE FUNCTION public.cc_reorder_programs(
  p_program_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_idx integer;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only administrators may save global priority ordering.';
  END IF;

  IF p_program_ids IS NULL OR array_length(p_program_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'Program list cannot be empty.';
  END IF;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  FOR v_idx IN 1..array_length(p_program_ids, 1)
  LOOP
    v_id := p_program_ids[v_idx];
    UPDATE public.cc_programs
    SET priority_rank = v_idx - 1, updated_by = auth.uid(), updated_at = now()
    WHERE id = v_id;
  END LOOP;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN', 'cc.priority_reordered', 'cc_program', NULL,
    jsonb_build_object('count', array_length(p_program_ids, 1))
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object('ok', true, 'count', array_length(p_program_ids, 1));
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

CREATE OR REPLACE FUNCTION public.cc_import_legacy_batch(
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_portfolio_id uuid;
  v_program_id uuid;
  v_collab_id uuid;
  v_import_key text;
  v_title text;
  v_portfolio_code text;
  v_next_rank integer;
  v_created_count integer := 0;
  v_skipped_count integer := 0;
  v_scope_code text;
  v_region_id uuid;
  v_scope_status text;
  v_scope_id uuid;
  v_statuses jsonb;
  v_exists boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile(auth.uid()) THEN
    RAISE EXCEPTION 'Active authentication is required.';
  END IF;

  IF NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only administrators may import legacy Command Center records.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Import payload must be a non-empty JSON array.';
  END IF;

  IF jsonb_array_length(p_items) > 500 THEN
    RAISE EXCEPTION 'Import batch exceeds 500 programs limit.';
  END IF;

  SELECT COALESCE(MAX(priority_rank), -1) + 1 INTO v_next_rank FROM public.cc_programs;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_portfolio_code := COALESCE(v_item ->> 'portfolioCode', '');
    v_title := trim(COALESCE(v_item ->> 'title', ''));
    v_import_key := NULLIF(trim(COALESCE(v_item ->> 'importKey', '')), '');
    v_collab_id := NULLIF(trim(COALESCE(v_item ->> 'externalCollabId', '')), '')::uuid;
    v_statuses := COALESCE(v_item -> 'statuses', '{}'::jsonb);

    SELECT id INTO v_portfolio_id
    FROM public.cc_portfolios
    WHERE code = v_portfolio_code AND is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid portfolioCode in import item: %.', v_portfolio_code;
    END IF;

    IF length(v_title) < 2 THEN
      RAISE EXCEPTION 'Import item title must be at least 2 characters.';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM public.cc_programs p
      WHERE (v_collab_id IS NOT NULL AND p.external_collab_id = v_collab_id)
        OR (v_import_key IS NOT NULL AND p.import_key = v_import_key)
    ) INTO v_exists;

    IF v_exists THEN
      v_skipped_count := v_skipped_count + 1;
      CONTINUE;
    END IF;

    v_program_id := gen_random_uuid();

    INSERT INTO public.cc_programs (
      id, portfolio_id, external_collab_id, import_key, title, original_title,
      deadline_label, deadline_date, rhythm_label, schedule_repeat,
      schedule_time_wib, schedule_reminder, schedule_until, notes, next_action,
      pic_name, target_summary, priority_rank, is_kpi_protected,
      ho_notes, ho_action, ho_pic, ho_target, ho_source, archived_at,
      version, created_by, updated_by
    ) VALUES (
      v_program_id,
      v_portfolio_id,
      v_collab_id,
      v_import_key,
      v_title,
      v_title,
      COALESCE(NULLIF(trim(COALESCE(v_item ->> 'deadlineLabel', '')), ''), 'Belum tercantum'),
      NULLIF(trim(COALESCE(v_item ->> 'deadlineDate', '')), '')::date,
      COALESCE(trim(COALESCE(v_item ->> 'rhythmLabel', '')), ''),
      COALESCE(NULLIF(v_item ->> 'scheduleRepeat', ''), 'none'),
      NULLIF(trim(COALESCE(v_item ->> 'scheduleTimeWib', '')), ''),
      COALESCE(NULLIF(v_item ->> 'scheduleReminder', ''), 'off'),
      NULLIF(trim(COALESCE(v_item ->> 'scheduleUntil', '')), '')::date,
      COALESCE(trim(COALESCE(v_item ->> 'notes', '')), ''),
      COALESCE(trim(COALESCE(v_item ->> 'nextAction', '')), ''),
      COALESCE(trim(COALESCE(v_item ->> 'picName', '')), ''),
      COALESCE(trim(COALESCE(v_item ->> 'targetSummary', '')), ''),
      v_next_rank,
      COALESCE((v_item ->> 'isKpiProtected')::boolean, false),
      COALESCE(trim(COALESCE(v_item ->> 'hoNotes', '')), ''),
      COALESCE(trim(COALESCE(v_item ->> 'hoAction', '')), ''),
      COALESCE(trim(COALESCE(v_item ->> 'hoPic', '')), ''),
      COALESCE(trim(COALESCE(v_item ->> 'hoTarget', '')), ''),
      COALESCE(NULLIF(trim(COALESCE(v_item ->> 'hoSource', '')), ''), 'Legacy JSON Import'),
      NULLIF(trim(COALESCE(v_item ->> 'archivedAt', '')), '')::timestamptz,
      1,
      auth.uid(),
      auth.uid()
    );

    v_next_rank := v_next_rank + 1;
    v_created_count := v_created_count + 1;

    FOR v_scope_code IN SELECT unnest(ARRAY['JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN', 'BUDDY', 'AREA_3'])
    LOOP
      v_region_id := NULL;
      IF v_scope_code IN ('JABAR_JUARA', 'JATENG_DIY', 'KALIMANTAN') THEN
        SELECT id INTO v_region_id FROM public.regions WHERE code = v_scope_code;
      END IF;
      v_scope_status := COALESCE(v_statuses ->> v_scope_code, 'na');
      IF v_scope_status NOT IN ('na', 'open', 'pending', 'revision', 'approved', 'legacy') THEN
        RAISE EXCEPTION 'Invalid status % for scope % during import.', v_scope_status, v_scope_code;
      END IF;

      INSERT INTO public.cc_program_scopes (
        id, program_id, scope_code, region_id, status, updated_by
      ) VALUES (
        gen_random_uuid(), v_program_id, v_scope_code, v_region_id, v_scope_status, auth.uid()
      )
      RETURNING id INTO v_scope_id;

      IF v_scope_status <> 'na' THEN
        INSERT INTO public.cc_program_status_history (
          program_id, program_scope_id, scope_code, previous_status, new_status, note, changed_by
        ) VALUES (
          v_program_id, v_scope_id, v_scope_code, NULL, v_scope_status, 'Impor data tervalidasi', auth.uid()
        );
      END IF;
    END LOOP;
  END LOOP;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN', 'cc.legacy_imported', 'cc_program', NULL,
    jsonb_build_object('createdCount', v_created_count, 'skippedDuplicates', v_skipped_count)
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'createdCount', v_created_count,
    'skippedDuplicates', v_skipped_count
  );
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. Least-Privilege Grants & RLS Policies
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.current_user_is_management_only(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_cc_access_level(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_can_view_cc() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_can_edit_cc_scope(text, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_can_edit_cc_region_kpi(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_cc_permission_safety() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_cc_program_scope_integrity() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.cc_update_program_status(uuid, text, text, text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_upsert_program(uuid, text, text, text, date, text, text, text, text, date, text, text, text, text, jsonb, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_archive_or_restore_program(uuid, boolean, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_update_kpi_observation(text, text, numeric, text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_update_kpi_target(text, text, numeric, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_capture_kpi_snapshot(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_reorder_programs(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_import_legacy_batch(jsonb) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.current_user_is_management_only(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_cc_access_level(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_can_view_cc() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_can_edit_cc_scope(text, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_can_edit_cc_region_kpi(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.cc_update_program_status(uuid, text, text, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_upsert_program(uuid, text, text, text, date, text, text, text, text, date, text, text, text, text, jsonb, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_archive_or_restore_program(uuid, boolean, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_update_kpi_observation(text, text, numeric, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_update_kpi_target(text, text, numeric, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_capture_kpi_snapshot(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_reorder_programs(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cc_import_legacy_batch(jsonb) TO authenticated;

REVOKE ALL ON TABLE
  public.cc_user_permissions,
  public.cc_portfolios,
  public.cc_programs,
  public.cc_program_scopes,
  public.cc_program_status_history,
  public.cc_kpi_definitions,
  public.cc_kpi_targets,
  public.cc_kpi_observations,
  public.cc_kpi_snapshots,
  public.cc_radar_archives,
  public.cc_evidence_references,
  public.user_workspace_preferences
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cc_user_permissions TO authenticated;
GRANT SELECT ON public.cc_portfolios TO authenticated;
GRANT SELECT ON public.cc_programs TO authenticated;
GRANT SELECT ON public.cc_program_scopes TO authenticated;
GRANT SELECT ON public.cc_program_status_history TO authenticated;
GRANT SELECT ON public.cc_kpi_definitions TO authenticated;
GRANT SELECT ON public.cc_kpi_targets TO authenticated;
GRANT SELECT ON public.cc_kpi_observations TO authenticated;
GRANT SELECT, DELETE ON public.cc_kpi_snapshots TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.cc_radar_archives TO authenticated;
GRANT SELECT, INSERT ON public.cc_evidence_references TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_workspace_preferences TO authenticated;

ALTER TABLE public.cc_user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_program_scopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_program_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_kpi_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_kpi_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_kpi_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_kpi_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_radar_archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_evidence_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_workspace_preferences ENABLE ROW LEVEL SECURITY;

-- cc_user_permissions: Users can read their own permissions; ADMIN can manage all.
DROP POLICY IF EXISTS cc_user_permissions_select_scoped ON public.cc_user_permissions;
CREATE POLICY cc_user_permissions_select_scoped ON public.cc_user_permissions
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (user_id = auth.uid() AND public.is_active_profile())
  );

DROP POLICY IF EXISTS cc_user_permissions_manage_admin ON public.cc_user_permissions;
CREATE POLICY cc_user_permissions_manage_admin ON public.cc_user_permissions
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- Read-scoped operational tables (all writes flow through SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS cc_portfolios_select_cc ON public.cc_portfolios;
CREATE POLICY cc_portfolios_select_cc ON public.cc_portfolios
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_programs_select_cc ON public.cc_programs;
CREATE POLICY cc_programs_select_cc ON public.cc_programs
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_program_scopes_select_cc ON public.cc_program_scopes;
CREATE POLICY cc_program_scopes_select_cc ON public.cc_program_scopes
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_program_status_history_select_cc ON public.cc_program_status_history;
CREATE POLICY cc_program_status_history_select_cc ON public.cc_program_status_history
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_kpi_definitions_select_cc ON public.cc_kpi_definitions;
CREATE POLICY cc_kpi_definitions_select_cc ON public.cc_kpi_definitions
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_kpi_targets_select_cc ON public.cc_kpi_targets;
CREATE POLICY cc_kpi_targets_select_cc ON public.cc_kpi_targets
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_kpi_observations_select_cc ON public.cc_kpi_observations;
CREATE POLICY cc_kpi_observations_select_cc ON public.cc_kpi_observations
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_kpi_snapshots_select_cc ON public.cc_kpi_snapshots;
CREATE POLICY cc_kpi_snapshots_select_cc ON public.cc_kpi_snapshots
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_kpi_snapshots_delete_admin ON public.cc_kpi_snapshots;
CREATE POLICY cc_kpi_snapshots_delete_admin ON public.cc_kpi_snapshots
  FOR DELETE TO authenticated
  USING (public.current_user_has_role('ADMIN'));

-- cc_radar_archives: CC users read; PIC / ADMIN (never Management-only) may archive/restore
DROP POLICY IF EXISTS cc_radar_archives_select_cc ON public.cc_radar_archives;
CREATE POLICY cc_radar_archives_select_cc ON public.cc_radar_archives
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

DROP POLICY IF EXISTS cc_radar_archives_write_authorized ON public.cc_radar_archives;
CREATE POLICY cc_radar_archives_write_authorized ON public.cc_radar_archives
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_management_only(auth.uid())
    AND public.current_user_cc_access_level(auth.uid()) IN ('pic', 'manager')
  );

DROP POLICY IF EXISTS cc_radar_archives_update_authorized ON public.cc_radar_archives;
CREATE POLICY cc_radar_archives_update_authorized ON public.cc_radar_archives
  FOR UPDATE TO authenticated
  USING (
    NOT public.current_user_is_management_only(auth.uid())
    AND public.current_user_cc_access_level(auth.uid()) IN ('pic', 'manager')
  )
  WITH CHECK (
    NOT public.current_user_is_management_only(auth.uid())
    AND public.current_user_cc_access_level(auth.uid()) IN ('pic', 'manager')
  );

-- cc_evidence_references: CC users read; PIC / ADMIN (never Management-only) may insert own ref
DROP POLICY IF EXISTS cc_evidence_references_select_cc ON public.cc_evidence_references;
CREATE POLICY cc_evidence_references_select_cc ON public.cc_evidence_references
  FOR SELECT TO authenticated
  USING (public.current_user_can_view_cc());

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
        AND (
          scope_code IS NULL
          OR public.current_user_can_edit_cc_scope(
            scope_code,
            (SELECT r.id FROM public.regions r WHERE r.code = cc_evidence_references.scope_code),
            NULL
          )
        )
      )
    )
  );

-- user_workspace_preferences: strictly owner-scoped for active profiles
DROP POLICY IF EXISTS user_workspace_preferences_own ON public.user_workspace_preferences;
CREATE POLICY user_workspace_preferences_own ON public.user_workspace_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_active_profile())
  WITH CHECK (user_id = auth.uid() AND public.is_active_profile());

COMMIT;
