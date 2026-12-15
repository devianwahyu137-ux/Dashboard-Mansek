-- ============================================================================
-- Migration 0002: Security Triggers, Least-Privilege Grants & Row Level Security
-- PostgreSQL 17 / Supabase Compatible
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Security-Definer RBAC & Scope Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_profile(target_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = target_user_id
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_has_role(target_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE p.id = auth.uid()
      AND p.status = 'active'
      AND ur.is_active = true
      AND r.code = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_review_scope(
  target_region_id uuid,
  target_team_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE p.id = auth.uid()
      AND p.status = 'active'
      AND ur.is_active = true
      AND (
        r.code = 'ADMIN'
        OR (
          r.code = 'REVIEWER'
          AND COALESCE(ur.region_id, p.region_id) = target_region_id
          AND (
            ur.team_id IS NULL
            OR (target_team_id IS NOT NULL AND ur.team_id = target_team_id)
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_campaign_eligible(
  target_campaign_id uuid,
  target_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaigns c
    JOIN public.profiles p ON p.id = target_user_id
    WHERE c.id = target_campaign_id
      AND p.status = 'active'
      AND NOT EXISTS (
        SELECT 1
        FROM public.campaign_participants cp_excl
        WHERE cp_excl.campaign_id = c.id
          AND cp_excl.user_id = p.id
          AND cp_excl.eligibility_status IN ('ineligible', 'withdrawn')
      )
      AND (
        (
          c.eligibility_mode = 'open_all'
          AND (c.target_region_id IS NULL OR c.target_region_id = p.region_id)
        )
        OR EXISTS (
          SELECT 1
          FROM public.campaign_participants cp
          WHERE cp.campaign_id = c.id
            AND cp.user_id = p.id
            AND cp.eligibility_status = 'eligible'
        )
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. Domain Integrity & Anti-Tampering Trigger Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.current_user_has_role('ADMIN') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.employee_code IS DISTINCT FROM OLD.employee_code
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.region_id IS DISTINCT FROM OLD.region_id
      OR NEW.team_id IS DISTINCT FROM OLD.team_id
      OR NEW.job_title IS DISTINCT FROM OLD.job_title
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.invited_by IS DISTINCT FROM OLD.invited_by
      OR NEW.activated_at IS DISTINCT FROM OLD.activated_at
    THEN
      RAISE EXCEPTION 'Non-admin users may only update full_name and preferred_locale.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_admin_fields ON public.profiles;
CREATE TRIGGER trg_profiles_protect_admin_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_admin_fields();

CREATE OR REPLACE FUNCTION public.protect_notification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.current_user_has_role('ADMIN') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.type IS DISTINCT FROM OLD.type
      OR NEW.title IS DISTINCT FROM OLD.title
      OR NEW.body IS DISTINCT FROM OLD.body
      OR NEW.entity_type IS DISTINCT FROM OLD.entity_type
      OR NEW.entity_id IS DISTINCT FROM OLD.entity_id
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Recipients may only update notification read state (is_read, read_at).';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_protect_fields ON public.notifications;
CREATE TRIGGER trg_notifications_protect_fields
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.protect_notification_fields();

CREATE OR REPLACE FUNCTION public.enforce_submission_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_category_submittable boolean;
  v_category_active boolean;
  v_activity_active boolean;
  v_rule record;
  v_campaign record;
  v_owner record;
  v_effective_submit_at timestamptz;
BEGIN
  SELECT cat.is_submittable, cat.is_active, act.is_active
    INTO v_category_submittable, v_category_active, v_activity_active
  FROM public.activities act
  JOIN public.categories cat ON cat.id = act.category_id
  WHERE act.id = NEW.activity_id;

  IF NOT FOUND OR v_category_submittable IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Target activity category is not submittable (Master Leaderboard cannot accept direct submissions).';
  END IF;

  SELECT pr.id, pr.is_active, pr.max_points, pr.effective_from, pr.effective_to
    INTO v_rule
  FROM public.point_rules pr
  WHERE pr.id = NEW.point_rule_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced point rule does not exist.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF v_category_active IS DISTINCT FROM true
      OR v_activity_active IS DISTINCT FROM true
      OR v_rule.is_active IS DISTINCT FROM true
    THEN
      RAISE EXCEPTION 'Cannot submit against an inactive category, activity, or point rule.';
    END IF;

    IF NEW.status NOT IN ('draft', 'submitted') THEN
      RAISE EXCEPTION 'New submissions must start in draft or submitted status.';
    END IF;

    SELECT region_id, team_id, status
      INTO v_owner
    FROM public.profiles
    WHERE id = NEW.user_id;

    IF NOT FOUND OR v_owner.status <> 'active' OR v_owner.region_id IS NULL THEN
      RAISE EXCEPTION 'Participant must have an active profile with an assigned region.';
    END IF;

    IF NEW.region_id IS DISTINCT FROM v_owner.region_id
      OR NEW.team_id IS DISTINCT FROM v_owner.team_id
    THEN
      RAISE EXCEPTION 'Submission region_id and team_id must match participant profile scope.';
    END IF;

    IF auth.uid() IS NOT NULL AND NOT public.current_user_has_role('ADMIN') THEN
      IF NEW.awarded_points <> 0 OR NEW.reviewed_at IS NOT NULL THEN
        RAISE EXCEPTION 'Participants cannot set awarded_points or reviewed_at.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.campaign_id IS DISTINCT FROM OLD.campaign_id
      OR NEW.region_id IS DISTINCT FROM OLD.region_id
      OR NEW.team_id IS DISTINCT FROM OLD.team_id
    THEN
      RAISE EXCEPTION 'Submission owner, campaign, region, and team cannot be reassigned.';
    END IF;

    IF (NEW.activity_id IS DISTINCT FROM OLD.activity_id OR NEW.point_rule_id IS DISTINCT FROM OLD.point_rule_id)
      AND (v_category_active IS DISTINCT FROM true OR v_activity_active IS DISTINCT FROM true OR v_rule.is_active IS DISTINCT FROM true)
    THEN
      RAISE EXCEPTION 'Cannot switch to an inactive category, activity, or point rule.';
    END IF;

    IF OLD.status IN ('approved', 'rejected', 'withdrawn') AND NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Terminal submission status (%) cannot transition to %.', OLD.status, NEW.status;
    END IF;

    IF OLD.status = 'draft' AND NEW.status NOT IN ('draft', 'submitted', 'withdrawn') THEN
      RAISE EXCEPTION 'Invalid submission transition from draft to %.', NEW.status;
    ELSIF OLD.status = 'submitted'
      AND NEW.status NOT IN ('submitted', 'under_review', 'approved', 'rejected', 'revision_requested', 'withdrawn')
    THEN
      RAISE EXCEPTION 'Invalid submission transition from submitted to %.', NEW.status;
    ELSIF OLD.status = 'under_review'
      AND NEW.status NOT IN ('under_review', 'approved', 'rejected', 'revision_requested')
    THEN
      RAISE EXCEPTION 'Invalid submission transition from under_review to %.', NEW.status;
    ELSIF OLD.status = 'revision_requested'
      AND NEW.status NOT IN ('revision_requested', 'submitted', 'withdrawn')
    THEN
      RAISE EXCEPTION 'Invalid submission transition from revision_requested to %.', NEW.status;
    END IF;

    IF auth.uid() IS NOT NULL THEN
      -- Nobody (including ADMIN) may self-review or self-approve their own submission.
      IF NEW.status IN ('under_review', 'approved', 'rejected', 'revision_requested')
        AND NEW.status IS DISTINCT FROM OLD.status
      THEN
        IF auth.uid() = NEW.user_id THEN
          RAISE EXCEPTION 'Participants cannot review or approve their own submission.';
        END IF;
        IF NOT public.current_user_can_review_scope(NEW.region_id, NEW.team_id) THEN
          RAISE EXCEPTION 'Reviewer is outside authorized regional/team scope.';
        END IF;
      END IF;

      -- Non-owner reviewer updates may only modify review decision fields, not submission payload.
      IF auth.uid() <> NEW.user_id AND NOT public.current_user_has_role('ADMIN') THEN
        IF NEW.activity_id IS DISTINCT FROM OLD.activity_id
          OR NEW.point_rule_id IS DISTINCT FROM OLD.point_rule_id
          OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
          OR NEW.title IS DISTINCT FROM OLD.title
          OR NEW.description IS DISTINCT FROM OLD.description
          OR NEW.occurred_at IS DISTINCT FROM OLD.occurred_at
          OR NEW.declared_metric_value IS DISTINCT FROM OLD.declared_metric_value
          OR NEW.claimed_points IS DISTINCT FROM OLD.claimed_points
          OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
        THEN
          RAISE EXCEPTION 'Reviewers cannot alter participant-submitted achievement details.';
        END IF;
      END IF;

      -- Owners in submitted state can only withdraw; owners cannot modify awarded_points or reviewed_at.
      IF NOT public.current_user_has_role('ADMIN') THEN
        IF auth.uid() = NEW.user_id AND OLD.status = 'submitted' THEN
          IF NEW.status IS DISTINCT FROM 'withdrawn'
            OR NEW.activity_id IS DISTINCT FROM OLD.activity_id
            OR NEW.point_rule_id IS DISTINCT FROM OLD.point_rule_id
            OR NEW.title IS DISTINCT FROM OLD.title
            OR NEW.description IS DISTINCT FROM OLD.description
            OR NEW.occurred_at IS DISTINCT FROM OLD.occurred_at
            OR NEW.declared_metric_value IS DISTINCT FROM OLD.declared_metric_value
            OR NEW.claimed_points IS DISTINCT FROM OLD.claimed_points
          THEN
            RAISE EXCEPTION 'Submitted entries are locked for editing; participants may only withdraw them.';
          END IF;
        END IF;

        IF (NEW.awarded_points IS DISTINCT FROM OLD.awarded_points OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at)
          AND (auth.uid() = NEW.user_id OR NOT public.current_user_can_review_scope(NEW.region_id, NEW.team_id))
        THEN
          RAISE EXCEPTION 'Only an authorized non-author reviewer or admin may update awarded_points or reviewed_at.';
        END IF;
      END IF;
    END IF;
  END IF;

  IF NEW.awarded_points > v_rule.max_points THEN
    RAISE EXCEPTION 'awarded_points (%) exceeds point_rule max_points (%).',
      NEW.awarded_points, v_rule.max_points;
  END IF;

  IF NEW.status = 'submitted' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'submitted') THEN
    IF v_category_active IS DISTINCT FROM true
      OR v_activity_active IS DISTINCT FROM true
      OR v_rule.is_active IS DISTINCT FROM true
    THEN
      RAISE EXCEPTION 'Cannot submit against an inactive category, activity, or point rule.';
    END IF;

    -- Prevent authenticated clients from backdating submitted_at past campaign deadlines.
    IF auth.uid() IS NOT NULL THEN
      NEW.submitted_at := now();
    ELSE
      NEW.submitted_at := COALESCE(NEW.submitted_at, now());
    END IF;
    v_effective_submit_at := NEW.submitted_at;

    SELECT id, status, starts_at, submission_deadline_at
      INTO v_campaign
    FROM public.campaigns
    WHERE id = NEW.campaign_id;

    IF v_campaign.status <> 'active' THEN
      RAISE EXCEPTION 'Campaign is not active for submissions.';
    END IF;

    IF v_effective_submit_at < v_campaign.starts_at
      OR v_effective_submit_at > v_campaign.submission_deadline_at
    THEN
      RAISE EXCEPTION 'Submission timestamp is outside campaign window / submission_deadline_at.';
    END IF;

    IF v_effective_submit_at < v_rule.effective_from
      OR (v_rule.effective_to IS NOT NULL AND v_effective_submit_at > v_rule.effective_to)
    THEN
      RAISE EXCEPTION 'Selected point rule is outside its effective date range.';
    END IF;

    IF NOT public.is_campaign_eligible(NEW.campaign_id, NEW.user_id) THEN
      RAISE EXCEPTION 'Participant is not eligible for this campaign.';
    END IF;
  END IF;

  IF NEW.status IN ('approved', 'rejected', 'revision_requested')
    AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
  THEN
    NEW.reviewed_at := COALESCE(NEW.reviewed_at, now());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_submissions_integrity ON public.submissions;
CREATE TRIGGER trg_submissions_integrity
  BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_submission_integrity();

CREATE OR REPLACE FUNCTION public.enforce_submission_review_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub record;
  v_max_points integer;
BEGIN
  SELECT s.id, s.user_id, s.region_id, s.team_id, pr.max_points
    INTO v_sub
  FROM public.submissions s
  JOIN public.point_rules pr ON pr.id = s.point_rule_id
  WHERE s.id = NEW.submission_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced submission not found.';
  END IF;

  IF NEW.reviewer_id = v_sub.user_id THEN
    RAISE EXCEPTION 'Self-review and self-approval are strictly prohibited.';
  END IF;

  v_max_points := v_sub.max_points;
  IF NEW.points_decided IS NOT NULL AND NEW.points_decided > v_max_points THEN
    RAISE EXCEPTION 'points_decided (%) exceeds point_rule max_points (%).',
      NEW.points_decided, v_max_points;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    IF NEW.reviewer_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'reviewer_id must match the authenticated user.';
    END IF;
    IF NOT public.current_user_can_review_scope(v_sub.region_id, v_sub.team_id) THEN
      RAISE EXCEPTION 'User lacks reviewer authorization for submission region/team.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_submission_reviews_integrity ON public.submission_reviews;
CREATE TRIGGER trg_submission_reviews_integrity
  BEFORE INSERT ON public.submission_reviews
  FOR EACH ROW EXECUTE FUNCTION public.enforce_submission_review_integrity();

CREATE OR REPLACE FUNCTION public.enforce_point_ledger_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_orig record;
  v_sub record;
  v_rev record;
BEGIN
  IF NEW.entry_type = 'reversal' THEN
    SELECT id, user_id, campaign_id, region_id, points_delta
      INTO v_orig
    FROM public.point_ledger
    WHERE id = NEW.reverses_entry_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Target ledger entry for reversal does not exist.';
    END IF;

    IF NEW.points_delta <> -v_orig.points_delta THEN
      RAISE EXCEPTION 'Reversal points_delta (%) must negate original points_delta (%).',
        NEW.points_delta, v_orig.points_delta;
    END IF;

    IF NEW.user_id IS DISTINCT FROM v_orig.user_id
      OR NEW.campaign_id IS DISTINCT FROM v_orig.campaign_id
      OR NEW.region_id IS DISTINCT FROM v_orig.region_id
    THEN
      RAISE EXCEPTION 'Reversal must match original entry user, campaign, and region.';
    END IF;
  ELSIF NEW.entry_type = 'submission_award' THEN
    SELECT s.id, s.user_id, s.campaign_id, s.region_id, s.team_id, s.status, s.awarded_points,
           act.category_id, pr.max_points
      INTO v_sub
    FROM public.submissions s
    JOIN public.activities act ON act.id = s.activity_id
    JOIN public.point_rules pr ON pr.id = s.point_rule_id
    WHERE s.id = NEW.submission_id;

    IF NOT FOUND OR v_sub.status <> 'approved' THEN
      RAISE EXCEPTION 'submission_award requires an approved submission.';
    END IF;

    IF NEW.submission_review_id IS NULL THEN
      RAISE EXCEPTION 'submission_award requires a valid submission_review_id.';
    END IF;

    SELECT id, submission_id, reviewer_id, decision, points_decided
      INTO v_rev
    FROM public.submission_reviews
    WHERE id = NEW.submission_review_id;

    IF NOT FOUND
      OR v_rev.submission_id IS DISTINCT FROM v_sub.id
      OR v_rev.decision <> 'approved'
      OR v_rev.reviewer_id = v_sub.user_id
    THEN
      RAISE EXCEPTION 'submission_award requires an approved non-author submission_review record.';
    END IF;

    IF NEW.user_id IS DISTINCT FROM v_sub.user_id
      OR NEW.campaign_id IS DISTINCT FROM v_sub.campaign_id
      OR NEW.region_id IS DISTINCT FROM v_sub.region_id
      OR NEW.category_id IS DISTINCT FROM v_sub.category_id
    THEN
      RAISE EXCEPTION 'submission_award must match submission user, campaign, region, and category.';
    END IF;

    IF NEW.points_delta <> v_sub.awarded_points
      OR NEW.points_delta <> v_rev.points_decided
      OR NEW.points_delta > v_sub.max_points
    THEN
      RAISE EXCEPTION 'submission_award points_delta must match approved submission/review points within rule max_points.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_point_ledger_integrity ON public.point_ledger;
CREATE TRIGGER trg_point_ledger_integrity
  BEFORE INSERT ON public.point_ledger
  FOR EACH ROW EXECUTE FUNCTION public.enforce_point_ledger_integrity();

CREATE OR REPLACE FUNCTION public.enforce_audit_log_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('app.rpc_context', true) = 'area3_trusted_rpc' THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL AND NOT public.current_user_has_role('ADMIN') THEN
    IF NEW.actor_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Non-admin audit inserts must attribute actor_id to auth.uid().';
    END IF;
    IF NEW.action NOT IN ('auth.login', 'auth.logout') THEN
      RAISE EXCEPTION 'Client-side direct audit log insertion is limited to auth telemetry.';
    END IF;
    IF NEW.actor_role IS NOT NULL AND NOT public.current_user_has_role(NEW.actor_role) THEN
      RAISE EXCEPTION 'Cannot spoof actor_role not held by the authenticated user.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_integrity ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_integrity
  BEFORE INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_audit_log_integrity();

-- ----------------------------------------------------------------------------
-- 3. Least-Privilege Function & Table Grants (Supabase Cloud Safe)
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_append_only_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_active_profile(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_has_role(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_can_review_scope(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_campaign_eligible(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_profile_admin_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_notification_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_submission_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_submission_review_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_point_ledger_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_audit_log_integrity() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_active_profile(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_has_role(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_can_review_scope(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_campaign_eligible(uuid, uuid) TO authenticated;

REVOKE ALL ON TABLE
  public.regions,
  public.teams,
  public.profiles,
  public.roles,
  public.user_roles,
  public.campaigns,
  public.campaign_participants,
  public.categories,
  public.activities,
  public.point_rules,
  public.submissions,
  public.submission_attachments,
  public.submission_reviews,
  public.point_ledger,
  public.v_user_point_balances,
  public.rewards,
  public.reward_awards,
  public.notifications,
  public.leaderboard_snapshots,
  public.audit_logs
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.regions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.teams TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.roles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.campaigns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_participants TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.activities TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.point_rules TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.submissions TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.submission_attachments TO authenticated;
GRANT SELECT, INSERT ON public.submission_reviews TO authenticated;

-- Point ledger and audit logs NEVER grant UPDATE or DELETE
GRANT SELECT, INSERT ON public.point_ledger TO authenticated;
GRANT SELECT ON public.v_user_point_balances TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.rewards TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.reward_awards TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.leaderboard_snapshots TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Enable Row Level Security Across All 19 Entities
-- ----------------------------------------------------------------------------
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 5. RLS Policies (Fail-Closed, Role & Region Scoped)
-- ----------------------------------------------------------------------------

-- regions & teams
DROP POLICY IF EXISTS regions_select_authenticated ON public.regions;
CREATE POLICY regions_select_authenticated ON public.regions
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS regions_write_admin ON public.regions;
CREATE POLICY regions_write_admin ON public.regions
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS teams_select_authenticated ON public.teams;
CREATE POLICY teams_select_authenticated ON public.teams
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS teams_write_admin ON public.teams;
CREATE POLICY teams_write_admin ON public.teams
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- profiles
DROP POLICY IF EXISTS profiles_select_scoped ON public.profiles;
CREATE POLICY profiles_select_scoped ON public.profiles
  FOR SELECT TO authenticated
  USING (
    (id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (
      public.current_user_has_role('REVIEWER')
      AND region_id IS NOT NULL
      AND public.current_user_can_review_scope(region_id, team_id)
    )
  );

DROP POLICY IF EXISTS profiles_update_self_or_admin ON public.profiles;
CREATE POLICY profiles_update_self_or_admin ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    (id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
  )
  WITH CHECK (
    (id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
  );

DROP POLICY IF EXISTS profiles_insert_admin ON public.profiles;
CREATE POLICY profiles_insert_admin ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- roles & user_roles
DROP POLICY IF EXISTS roles_select_authenticated ON public.roles;
CREATE POLICY roles_select_authenticated ON public.roles
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS user_roles_select_self_or_privileged ON public.user_roles;
CREATE POLICY user_roles_select_self_or_privileged ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
  );

DROP POLICY IF EXISTS user_roles_manage_admin ON public.user_roles;
CREATE POLICY user_roles_manage_admin ON public.user_roles
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- campaigns & campaign_participants
DROP POLICY IF EXISTS campaigns_select_scoped ON public.campaigns;
CREATE POLICY campaigns_select_scoped ON public.campaigns
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (
      public.is_active_profile()
      AND status IN ('active', 'closed')
      AND (
        public.current_user_has_role('REVIEWER')
        OR public.is_campaign_eligible(id, auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS campaigns_manage_admin ON public.campaigns;
CREATE POLICY campaigns_manage_admin ON public.campaigns
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS campaign_participants_select_scoped ON public.campaign_participants;
CREATE POLICY campaign_participants_select_scoped ON public.campaign_participants
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR public.current_user_can_review_scope(region_id, team_id)
  );

DROP POLICY IF EXISTS campaign_participants_manage_admin ON public.campaign_participants;
CREATE POLICY campaign_participants_manage_admin ON public.campaign_participants
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- categories, activities, point_rules
DROP POLICY IF EXISTS categories_select_authenticated ON public.categories;
CREATE POLICY categories_select_authenticated ON public.categories
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS categories_manage_admin ON public.categories;
CREATE POLICY categories_manage_admin ON public.categories
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS activities_select_authenticated ON public.activities;
CREATE POLICY activities_select_authenticated ON public.activities
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS activities_manage_admin ON public.activities;
CREATE POLICY activities_manage_admin ON public.activities
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS point_rules_select_authenticated ON public.point_rules;
CREATE POLICY point_rules_select_authenticated ON public.point_rules
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS point_rules_manage_admin ON public.point_rules;
CREATE POLICY point_rules_manage_admin ON public.point_rules
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- submissions (only EMPLOYEE or ADMIN may create; MANAGEMENT remains strictly read-only)
DROP POLICY IF EXISTS submissions_select_scoped ON public.submissions;
CREATE POLICY submissions_select_scoped ON public.submissions
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (
      status <> 'draft'
      AND public.current_user_can_review_scope(region_id, team_id)
    )
  );

DROP POLICY IF EXISTS submissions_insert_own ON public.submissions;
CREATE POLICY submissions_insert_own ON public.submissions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_active_profile()
    AND (public.current_user_has_role('EMPLOYEE') OR public.current_user_has_role('ADMIN'))
    AND status IN ('draft', 'submitted')
  );

DROP POLICY IF EXISTS submissions_update_scoped ON public.submissions;
CREATE POLICY submissions_update_scoped ON public.submissions
  FOR UPDATE TO authenticated
  USING (
    (public.current_user_has_role('ADMIN') AND user_id <> auth.uid())
    OR (
      user_id = auth.uid()
      AND public.is_active_profile()
      AND (public.current_user_has_role('EMPLOYEE') OR public.current_user_has_role('ADMIN'))
      AND status IN ('draft', 'revision_requested', 'submitted')
    )
    OR (
      user_id <> auth.uid()
      AND status IN ('submitted', 'under_review')
      AND public.current_user_can_review_scope(region_id, team_id)
    )
  )
  WITH CHECK (
    (public.current_user_has_role('ADMIN') AND user_id <> auth.uid())
    OR (
      user_id = auth.uid()
      AND public.is_active_profile()
      AND (public.current_user_has_role('EMPLOYEE') OR public.current_user_has_role('ADMIN'))
    )
    OR (
      user_id <> auth.uid()
      AND public.current_user_can_review_scope(region_id, team_id)
    )
  );

-- submission_attachments
DROP POLICY IF EXISTS submission_attachments_select_scoped ON public.submission_attachments;
CREATE POLICY submission_attachments_select_scoped ON public.submission_attachments
  FOR SELECT TO authenticated
  USING (
    public.is_active_profile()
    AND EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND (
          s.user_id = auth.uid()
          OR public.current_user_has_role('ADMIN')
          OR public.current_user_has_role('MANAGEMENT')
          OR (s.status <> 'draft' AND public.current_user_can_review_scope(s.region_id, s.team_id))
        )
    )
  );

DROP POLICY IF EXISTS submission_attachments_insert_own ON public.submission_attachments;
CREATE POLICY submission_attachments_insert_own ON public.submission_attachments
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND public.is_active_profile()
    AND (public.current_user_has_role('EMPLOYEE') OR public.current_user_has_role('ADMIN'))
    AND EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND s.user_id = auth.uid()
        AND s.status IN ('draft', 'revision_requested')
    )
  );

DROP POLICY IF EXISTS submission_attachments_delete_own_draft ON public.submission_attachments;
CREATE POLICY submission_attachments_delete_own_draft ON public.submission_attachments
  FOR DELETE TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR (
      public.is_active_profile()
      AND EXISTS (
        SELECT 1
        FROM public.submissions s
        WHERE s.id = submission_id
          AND s.user_id = auth.uid()
          AND s.status IN ('draft', 'revision_requested')
      )
    )
  );

-- submission_reviews
DROP POLICY IF EXISTS submission_reviews_select_scoped ON public.submission_reviews;
CREATE POLICY submission_reviews_select_scoped ON public.submission_reviews
  FOR SELECT TO authenticated
  USING (
    public.is_active_profile()
    AND EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND (
          s.user_id = auth.uid()
          OR public.current_user_has_role('ADMIN')
          OR public.current_user_has_role('MANAGEMENT')
          OR public.current_user_can_review_scope(s.region_id, s.team_id)
        )
    )
  );

DROP POLICY IF EXISTS submission_reviews_insert_reviewer ON public.submission_reviews;
CREATE POLICY submission_reviews_insert_reviewer ON public.submission_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid()
    AND public.is_active_profile()
    AND EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND s.user_id <> auth.uid()
        AND public.current_user_can_review_scope(s.region_id, s.team_id)
    )
  );

-- point_ledger (append-only; UPDATE/DELETE never allowed)
DROP POLICY IF EXISTS point_ledger_select_scoped ON public.point_ledger;
CREATE POLICY point_ledger_select_scoped ON public.point_ledger
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR EXISTS (
      SELECT 1
      FROM public.profiles owner_p
      WHERE owner_p.id = point_ledger.user_id
        AND public.current_user_can_review_scope(owner_p.region_id, owner_p.team_id)
    )
  );

DROP POLICY IF EXISTS point_ledger_insert_authorized ON public.point_ledger;
CREATE POLICY point_ledger_insert_authorized ON public.point_ledger
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_profile()
    AND created_by = auth.uid()
    AND (
      (
        public.current_user_has_role('ADMIN')
        AND (entry_type <> 'submission_award' OR user_id <> auth.uid())
      )
      OR (
        entry_type = 'submission_award'
        AND user_id <> auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.submissions s
          WHERE s.id = submission_id
            AND s.user_id <> auth.uid()
            AND public.current_user_can_review_scope(s.region_id, s.team_id)
        )
      )
    )
  );

-- rewards & reward_awards
DROP POLICY IF EXISTS rewards_select_authenticated ON public.rewards;
CREATE POLICY rewards_select_authenticated ON public.rewards
  FOR SELECT TO authenticated
  USING (public.is_active_profile());

DROP POLICY IF EXISTS rewards_manage_admin ON public.rewards;
CREATE POLICY rewards_manage_admin ON public.rewards
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS reward_awards_select_scoped ON public.reward_awards;
CREATE POLICY reward_awards_select_scoped ON public.reward_awards
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR EXISTS (
      SELECT 1
      FROM public.profiles owner_p
      WHERE owner_p.id = reward_awards.user_id
        AND public.current_user_can_review_scope(owner_p.region_id, owner_p.team_id)
    )
  );

DROP POLICY IF EXISTS reward_awards_manage_admin ON public.reward_awards;
CREATE POLICY reward_awards_manage_admin ON public.reward_awards
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- notifications
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated
  USING ((user_id = auth.uid() AND public.is_active_profile()) OR public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated
  USING ((user_id = auth.uid() AND public.is_active_profile()) OR public.current_user_has_role('ADMIN'))
  WITH CHECK ((user_id = auth.uid() AND public.is_active_profile()) OR public.current_user_has_role('ADMIN'));

DROP POLICY IF EXISTS notifications_insert_privileged ON public.notifications;
CREATE POLICY notifications_insert_privileged ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_has_role('ADMIN')
    OR EXISTS (
      SELECT 1
      FROM public.profiles target_p
      WHERE target_p.id = notifications.user_id
        AND target_p.status = 'active'
        AND target_p.region_id IS NOT NULL
        AND public.current_user_can_review_scope(target_p.region_id, target_p.team_id)
    )
  );

-- leaderboard_snapshots
DROP POLICY IF EXISTS leaderboard_snapshots_select_authenticated ON public.leaderboard_snapshots;
CREATE POLICY leaderboard_snapshots_select_authenticated ON public.leaderboard_snapshots
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (
      public.is_active_profile()
      AND (
        scope_type = 'master_overall'
        OR (scope_type = 'category' AND region_id IS NULL)
        OR (
          region_id IS NOT NULL
          AND (
            EXISTS (
              SELECT 1
              FROM public.profiles p
              WHERE p.id = auth.uid()
                AND p.region_id = leaderboard_snapshots.region_id
            )
            OR public.current_user_can_review_scope(region_id, NULL)
          )
        )
      )
    )
  );

DROP POLICY IF EXISTS leaderboard_snapshots_manage_admin ON public.leaderboard_snapshots;
CREATE POLICY leaderboard_snapshots_manage_admin ON public.leaderboard_snapshots
  FOR ALL TO authenticated
  USING (public.current_user_has_role('ADMIN'))
  WITH CHECK (public.current_user_has_role('ADMIN'));

-- audit_logs
DROP POLICY IF EXISTS audit_logs_select_privileged ON public.audit_logs;
CREATE POLICY audit_logs_select_privileged ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
  );

DROP POLICY IF EXISTS audit_logs_insert_authenticated ON public.audit_logs;
CREATE POLICY audit_logs_insert_authenticated ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_has_role('ADMIN')
    OR (
      public.is_active_profile()
      AND actor_id = auth.uid()
      AND action IN ('auth.login', 'auth.logout')
    )
  );
