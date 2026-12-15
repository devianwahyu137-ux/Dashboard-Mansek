-- ============================================================================
-- Migration 0006 (Refinement V2 - Sprint 04): Point Engine, Finalization,
-- Reward Ranking Enforcement, Strict Team Scope, Triggers & Performance Indexes
-- Additive, idempotent, non-destructive PostgreSQL 17 / Supabase hardening
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Reward Rank / Finalization Requirements & Campaign Deadline Integrity
-- ----------------------------------------------------------------------------
ALTER TABLE public.rewards
  ADD COLUMN IF NOT EXISTS max_rank_required integer
    CHECK (max_rank_required IS NULL OR max_rank_required > 0),
  ADD COLUMN IF NOT EXISTS requires_finalized_campaign boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_campaigns_review_deadline'
      AND conrelid = 'public.campaigns'::regclass
  ) THEN
    ALTER TABLE public.campaigns
      ADD CONSTRAINT chk_campaigns_review_deadline
      CHECK (review_deadline_at IS NULL OR review_deadline_at >= submission_deadline_at);
  END IF;
END $$;

REVOKE DELETE ON TABLE public.campaign_participants FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Strict Team-Scoped Reviewer Helper + Campaign/Activity/Profile/Role Guards
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_can_review_submission(
  target_region_id uuid,
  target_team_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.current_user_has_role('ADMIN') THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.profiles p ON p.id = auth.uid()
      WHERE ur.user_id = auth.uid()
        AND ur.is_active = true
        AND p.status = 'active'
        AND r.code = 'REVIEWER'
        AND COALESCE(ur.region_id, p.region_id) = target_region_id
        AND (
          ur.team_id IS NULL
          OR (target_team_id IS NOT NULL AND ur.team_id = target_team_id)
        )
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.current_user_can_review_submission(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_can_review_submission(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.campaign_eligible_participants(p_campaign_id uuid)
RETURNS TABLE (
  user_id uuid,
  full_name text,
  employee_code text,
  region_id uuid,
  region_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id AS user_id,
    p.full_name,
    p.employee_code,
    p.region_id,
    COALESCE(r.name, 'Area 3') AS region_name
  FROM public.campaigns c
  JOIN public.profiles p ON p.status = 'active' AND p.region_id IS NOT NULL
  LEFT JOIN public.regions r ON r.id = p.region_id
  LEFT JOIN public.campaign_participants cp
    ON cp.campaign_id = c.id
   AND cp.user_id = p.id
  WHERE c.id = p_campaign_id
    AND (c.target_region_id IS NULL OR c.target_region_id = p.region_id)
    AND (
      (
        c.eligibility_mode = 'open_all'
        AND COALESCE(cp.eligibility_status, 'eligible') = 'eligible'
        AND (
          cp.eligibility_status = 'eligible'
          OR EXISTS (
            SELECT 1
            FROM public.user_roles ur
            JOIN public.roles rl ON rl.id = ur.role_id
            WHERE ur.user_id = p.id
              AND ur.is_active = true
              AND rl.code = 'EMPLOYEE'
          )
        )
      )
      OR (
        c.eligibility_mode = 'enrolled_only'
        AND cp.eligibility_status = 'eligible'
      )
    );
$$;

REVOKE ALL ON FUNCTION public.campaign_eligible_participants(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.campaign_eligible_participants(uuid) TO authenticated;

-- Tighten RLS policies for submissions, reviews, and attachments to strict team scope
DROP POLICY IF EXISTS submissions_select_scoped ON public.submissions;
CREATE POLICY submissions_select_scoped ON public.submissions
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (public.is_active_profile() AND user_id = auth.uid())
    OR public.current_user_can_review_submission(region_id, team_id)
  );

DROP POLICY IF EXISTS submissions_update_scoped ON public.submissions;
CREATE POLICY submissions_update_scoped ON public.submissions
  FOR UPDATE TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR (public.is_active_profile() AND user_id = auth.uid() AND status IN ('draft', 'submitted', 'revision_requested'))
    OR (user_id <> auth.uid() AND public.current_user_can_review_submission(region_id, team_id))
  )
  WITH CHECK (
    public.current_user_has_role('ADMIN')
    OR (public.is_active_profile() AND user_id = auth.uid())
    OR (user_id <> auth.uid() AND public.current_user_can_review_submission(region_id, team_id))
  );

DROP POLICY IF EXISTS submission_attachments_select_scoped ON public.submission_attachments;
CREATE POLICY submission_attachments_select_scoped ON public.submission_attachments
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND (
          (public.is_active_profile() AND s.user_id = auth.uid())
          OR public.current_user_can_review_submission(s.region_id, s.team_id)
        )
    )
  );

DROP POLICY IF EXISTS submission_reviews_select_scoped ON public.submission_reviews;
CREATE POLICY submission_reviews_select_scoped ON public.submission_reviews
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND (
          (public.is_active_profile() AND s.user_id = auth.uid())
          OR public.current_user_can_review_submission(s.region_id, s.team_id)
        )
    )
  );

-- Restrict direct PostgREST notifications insert by reviewers outside trusted RPCs
DROP POLICY IF EXISTS notifications_insert_privileged ON public.notifications;
CREATE POLICY notifications_insert_privileged ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (
      public.current_user_has_role('ADMIN')
      AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = user_id AND p.status = 'active')
    )
  );

-- Campaign lifecycle & immutability protection at DB layer
CREATE OR REPLACE FUNCTION public.enforce_campaign_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trusted_rpc boolean :=
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
BEGIN
  IF OLD.status = 'archived' THEN
    RAISE EXCEPTION 'Archived campaigns are immutable.';
  END IF;

  IF OLD.status = 'finalized' THEN
    IF NEW.status <> 'archived'
      OR NEW.code IS DISTINCT FROM OLD.code
      OR NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
      OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
      OR NEW.submission_deadline_at IS DISTINCT FROM OLD.submission_deadline_at
      OR NEW.review_deadline_at IS DISTINCT FROM OLD.review_deadline_at
      OR NEW.eligibility_mode IS DISTINCT FROM OLD.eligibility_mode
      OR NEW.target_region_id IS DISTINCT FROM OLD.target_region_id
    THEN
      RAISE EXCEPTION 'Finalized campaigns can only transition to archived without modifying configuration.';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'finalized' AND NOT v_trusted_rpc THEN
      RAISE EXCEPTION 'Campaign finalization must execute through finalize_campaign RPC.';
    END IF;

    IF OLD.status = 'draft' AND NEW.status NOT IN ('active', 'archived') THEN
      RAISE EXCEPTION 'Invalid campaign status transition from draft to %.', NEW.status;
    ELSIF OLD.status = 'active' AND NEW.status NOT IN ('paused', 'closed', 'finalized') THEN
      RAISE EXCEPTION 'Invalid campaign status transition from active to %.', NEW.status;
    ELSIF OLD.status = 'paused' AND NEW.status NOT IN ('active', 'closed') THEN
      RAISE EXCEPTION 'Invalid campaign status transition from paused to %.', NEW.status;
    ELSIF OLD.status = 'closed' AND NEW.status NOT IN ('finalized', 'archived') THEN
      RAISE EXCEPTION 'Invalid campaign status transition from closed to %.', NEW.status;
    END IF;
  END IF;

  IF OLD.status <> 'draft' AND auth.uid() IS NOT NULL AND NOT v_trusted_rpc THEN
    IF NEW.code IS DISTINCT FROM OLD.code
      OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
      OR NEW.eligibility_mode IS DISTINCT FROM OLD.eligibility_mode
      OR NEW.target_region_id IS DISTINCT FROM OLD.target_region_id
      OR NEW.is_placeholder_demo IS DISTINCT FROM OLD.is_placeholder_demo
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
    THEN
      RAISE EXCEPTION 'Core campaign configuration is locked once campaign leaves draft status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_campaigns_integrity ON public.campaigns;
CREATE TRIGGER trg_campaigns_integrity
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_campaign_integrity();

CREATE OR REPLACE FUNCTION public.enforce_activity_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_status text;
BEGIN
  SELECT status INTO v_campaign_status FROM public.campaigns WHERE id = NEW.campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found.';
  END IF;

  IF TG_OP = 'INSERT' AND v_campaign_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Cannot add activities to a % campaign.', v_campaign_status;
  END IF;

  IF TG_OP = 'UPDATE' AND EXISTS (
    SELECT 1 FROM public.submissions s WHERE s.activity_id = OLD.id
  ) THEN
    IF NEW.campaign_id IS DISTINCT FROM OLD.campaign_id
      OR NEW.category_id IS DISTINCT FROM OLD.category_id
      OR NEW.code IS DISTINCT FROM OLD.code
    THEN
      RAISE EXCEPTION 'Activity campaign, category, and code are immutable once submissions exist.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_activities_integrity ON public.activities;
CREATE TRIGGER trg_activities_integrity
  BEFORE INSERT OR UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_activity_integrity();

CREATE OR REPLACE FUNCTION public.enforce_campaign_participant_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_status text;
  v_profile_status text;
BEGIN
  SELECT status INTO v_campaign_status FROM public.campaigns WHERE id = NEW.campaign_id;
  IF NOT FOUND OR v_campaign_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Cannot change participant eligibility for a % campaign.', COALESCE(v_campaign_status, 'missing');
  END IF;

  SELECT status INTO v_profile_status FROM public.profiles WHERE id = NEW.user_id;
  IF NOT FOUND OR v_profile_status <> 'active' THEN
    RAISE EXCEPTION 'Only active participant profiles may be enrolled in campaigns.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_campaign_participants_integrity ON public.campaign_participants;
CREATE TRIGGER trg_campaign_participants_integrity
  BEFORE INSERT OR UPDATE ON public.campaign_participants
  FOR EACH ROW EXECUTE FUNCTION public.enforce_campaign_participant_integrity();

-- Admin self-deactivation and last-admin protection triggers
CREATE OR REPLACE FUNCTION public.enforce_profile_admin_safety()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND OLD.id = auth.uid() AND NEW.status <> 'active' THEN
    RAISE EXCEPTION 'Users cannot suspend or deactivate their own active profile.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_admin_safety ON public.profiles;
CREATE TRIGGER trg_profiles_admin_safety
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_admin_safety();

CREATE OR REPLACE FUNCTION public.enforce_user_role_safety()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_code text;
  v_profile record;
  v_remaining_admins integer;
BEGIN
  SELECT code INTO v_role_code FROM public.roles WHERE id = COALESCE(NEW.role_id, OLD.role_id);

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT status, region_id INTO v_profile FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND OR v_profile.status <> 'active' THEN
      RAISE EXCEPTION 'Roles may only be assigned or kept active for active users.';
    END IF;
    IF v_role_code = 'REVIEWER' AND NEW.is_active = true AND COALESCE(NEW.region_id, v_profile.region_id) IS NULL THEN
      RAISE EXCEPTION 'Reviewer assignments require an assigned region.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND OLD.is_active = true AND NEW.is_active = false) THEN
    IF v_role_code = 'ADMIN' THEN
      IF auth.uid() IS NOT NULL AND OLD.user_id = auth.uid() THEN
        RAISE EXCEPTION 'Administrators cannot revoke their own ADMIN role.';
      END IF;
      SELECT count(*) INTO v_remaining_admins
      FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      JOIN public.profiles p ON p.id = ur.user_id
      WHERE r.code = 'ADMIN'
        AND ur.is_active = true
        AND p.status = 'active'
        AND ur.id <> OLD.id;
      IF v_remaining_admins < 1 THEN
        RAISE EXCEPTION 'Platform must retain at least one active administrator.';
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_user_roles_safety ON public.user_roles;
CREATE TRIGGER trg_user_roles_safety
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_user_role_safety();

-- Prevent ADMIN actor_id spoofing on audit_logs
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

  IF auth.uid() IS NOT NULL THEN
    IF NEW.actor_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Audit entries must attribute actor_id to authenticated caller.';
    END IF;
    IF NOT public.current_user_has_role('ADMIN') THEN
      IF NEW.action NOT IN ('auth.login', 'auth.logout') THEN
        RAISE EXCEPTION 'Direct audit insertion is limited to auth telemetry.';
      END IF;
      IF NEW.actor_role IS NOT NULL AND NOT public.current_user_has_role(NEW.actor_role) THEN
        RAISE EXCEPTION 'Cannot spoof actor_role not held by caller.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Restore Full Integrity Checks on Submissions, Reviews & Point Ledger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_submission_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign public.campaigns%ROWTYPE;
  v_activity public.activities%ROWTYPE;
  v_category public.categories%ROWTYPE;
  v_rule public.point_rules%ROWTYPE;
  v_owner record;
  v_trusted_rpc boolean :=
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
  v_is_admin boolean := public.current_user_has_role('ADMIN');
  v_claimed_count integer;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('approved', 'rejected', 'withdrawn') THEN
      RAISE EXCEPTION 'Terminal submission status (%) cannot be modified.', OLD.status;
    END IF;

    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.campaign_id IS DISTINCT FROM OLD.campaign_id
      OR NEW.region_id IS DISTINCT FROM OLD.region_id
      OR NEW.team_id IS DISTINCT FROM OLD.team_id
    THEN
      RAISE EXCEPTION 'Submission owner, campaign, region, and team cannot be reassigned.';
    END IF;

    IF auth.uid() IS NOT NULL AND NOT v_trusted_rpc THEN
      IF auth.uid() <> NEW.user_id AND NOT v_is_admin THEN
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
          RAISE EXCEPTION 'Reviewers cannot alter participant submission payload.';
        END IF;
      END IF;

      IF auth.uid() = NEW.user_id AND OLD.status IN ('submitted', 'under_review') THEN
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
    END IF;
  END IF;

  IF NOT v_trusted_rpc THEN
    IF NEW.status IN ('under_review', 'approved', 'rejected', 'revision_requested') THEN
      RAISE EXCEPTION 'Submission review decisions must execute through process_submission_review.';
    END IF;
    IF (TG_OP = 'INSERT' AND COALESCE(NEW.awarded_points, 0) <> 0)
      OR (TG_OP = 'UPDATE' AND NEW.awarded_points IS DISTINCT FROM OLD.awarded_points)
    THEN
      RAISE EXCEPTION 'Official awarded points cannot be set or edited directly.';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'draft' AND NEW.status NOT IN ('submitted', 'withdrawn') THEN
      RAISE EXCEPTION 'Invalid transition from draft to %.', NEW.status;
    ELSIF OLD.status = 'submitted' AND NEW.status NOT IN ('under_review', 'approved', 'rejected', 'revision_requested', 'withdrawn') THEN
      RAISE EXCEPTION 'Invalid transition from submitted to %.', NEW.status;
    ELSIF OLD.status = 'under_review' AND NEW.status NOT IN ('approved', 'rejected', 'revision_requested') THEN
      RAISE EXCEPTION 'Invalid transition from under_review to %.', NEW.status;
    ELSIF OLD.status = 'revision_requested' AND NEW.status NOT IN ('submitted', 'withdrawn') THEN
      RAISE EXCEPTION 'Invalid transition from revision_requested to %.', NEW.status;
    END IF;
  END IF;

  IF NEW.status IN ('under_review', 'approved', 'rejected', 'revision_requested') THEN
    IF auth.uid() IS NOT NULL AND auth.uid() = NEW.user_id THEN
      RAISE EXCEPTION 'Self-review and self-approval are strictly prohibited.';
    END IF;
    IF auth.uid() IS NOT NULL AND NOT public.current_user_can_review_submission(NEW.region_id, NEW.team_id) THEN
      RAISE EXCEPTION 'Reviewer is outside authorized region or team scope.';
    END IF;
  END IF;

  IF NEW.status = 'approved' AND NEW.awarded_points <= 0 THEN
    RAISE EXCEPTION 'Approved submission must carry positive awarded_points.';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns WHERE id = NEW.campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign % not found.', NEW.campaign_id;
  END IF;

  SELECT * INTO v_activity FROM public.activities WHERE id = NEW.activity_id AND campaign_id = NEW.campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity % does not belong to campaign %.', NEW.activity_id, NEW.campaign_id;
  END IF;

  SELECT * INTO v_category FROM public.categories WHERE id = v_activity.category_id;
  IF NOT FOUND OR v_category.is_submittable = false OR v_category.code = 'MASTER_LEADERBOARD' THEN
    RAISE EXCEPTION 'Master Leaderboard cannot accept direct submissions.';
  END IF;

  SELECT * INTO v_rule FROM public.point_rules WHERE id = NEW.point_rule_id AND activity_id = NEW.activity_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Point rule % is invalid for activity %.', NEW.point_rule_id, NEW.activity_id;
  END IF;

  IF NEW.awarded_points > v_rule.max_points THEN
    RAISE EXCEPTION 'awarded_points (%) exceeds point_rule max_points (%).',
      NEW.awarded_points, v_rule.max_points;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT region_id, team_id, status INTO v_owner FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND OR v_owner.status <> 'active' OR v_owner.region_id IS NULL THEN
      RAISE EXCEPTION 'Participant must have an active profile with an assigned region.';
    END IF;
    IF auth.uid() IS NOT NULL AND (
      NEW.region_id IS DISTINCT FROM v_owner.region_id
      OR NEW.team_id IS DISTINCT FROM v_owner.team_id
    ) THEN
      RAISE EXCEPTION 'Submission region_id and team_id must match participant profile scope.';
    END IF;
  END IF;

  IF (
    TG_OP = 'INSERT'
    OR (TG_OP = 'UPDATE' AND OLD.status IN ('draft', 'revision_requested') AND NEW.status = 'submitted')
  ) AND NEW.status = 'submitted' THEN
    IF v_campaign.status <> 'active' THEN
      RAISE EXCEPTION 'Campaign % is not active for submissions.', v_campaign.code;
    END IF;
    IF NOT v_activity.is_active OR NOT v_category.is_active THEN
      RAISE EXCEPTION 'Activity or category is inactive.';
    END IF;
    IF NOT v_rule.is_active AND NOT (TG_OP = 'UPDATE' AND OLD.status = 'revision_requested') THEN
      RAISE EXCEPTION 'Point rule % is inactive.', v_rule.id;
    END IF;

    -- Prevent backdating past campaign submission deadline
    IF auth.uid() IS NOT NULL THEN
      NEW.submitted_at := now();
    ELSE
      NEW.submitted_at := COALESCE(NEW.submitted_at, now());
    END IF;

    IF NEW.submitted_at < v_campaign.starts_at AND auth.uid() IS NOT NULL THEN
      RAISE EXCEPTION 'Campaign submission window has not started yet (WIB/UTC check).';
    END IF;
    IF NEW.submitted_at > v_campaign.submission_deadline_at THEN
      RAISE EXCEPTION 'Submission deadline for campaign % has passed.', v_campaign.code;
    END IF;
    IF NOT (TG_OP = 'UPDATE' AND OLD.status = 'revision_requested') AND (
      NEW.submitted_at < v_rule.effective_from
      OR (v_rule.effective_to IS NOT NULL AND NEW.submitted_at > v_rule.effective_to)
    ) THEN
      RAISE EXCEPTION 'Selected point rule is outside its effective date range.';
    END IF;
    IF NOT public.is_campaign_eligible(NEW.campaign_id, NEW.user_id) THEN
      RAISE EXCEPTION 'User % is not eligible for campaign %.', NEW.user_id, v_campaign.code;
    END IF;

    IF v_activity.max_submissions_per_user IS NOT NULL OR v_rule.claim_frequency_limit IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text || ':' || NEW.activity_id::text, 0));

      IF v_activity.max_submissions_per_user IS NOT NULL THEN
        SELECT count(*) INTO v_claimed_count
        FROM public.submissions s
        WHERE s.user_id = NEW.user_id
          AND s.activity_id = NEW.activity_id
          AND s.id <> NEW.id
          AND s.status IN ('submitted', 'under_review', 'revision_requested', 'approved')
          AND NOT EXISTS (
            SELECT 1
            FROM public.point_ledger pl
            JOIN public.point_ledger rev ON rev.reverses_entry_id = pl.id
            WHERE pl.submission_id = s.id
              AND pl.entry_type = 'submission_award'
          );
        IF v_claimed_count >= v_activity.max_submissions_per_user THEN
          RAISE EXCEPTION 'Activity submission limit (%) reached for user.', v_activity.max_submissions_per_user;
        END IF;
      END IF;

      IF v_rule.claim_frequency_limit IS NOT NULL THEN
        SELECT count(*) INTO v_claimed_count
        FROM public.submissions s
        WHERE s.user_id = NEW.user_id
          AND s.point_rule_id = NEW.point_rule_id
          AND s.id <> NEW.id
          AND s.status IN ('submitted', 'under_review', 'revision_requested', 'approved')
          AND NOT EXISTS (
            SELECT 1
            FROM public.point_ledger pl
            JOIN public.point_ledger rev ON rev.reverses_entry_id = pl.id
            WHERE pl.submission_id = s.id
              AND pl.entry_type = 'submission_award'
          );
        IF v_claimed_count >= v_rule.claim_frequency_limit THEN
          RAISE EXCEPTION 'Rule claim frequency limit (%) reached for user.', v_rule.claim_frequency_limit;
        END IF;
      END IF;
    END IF;
  END IF;

  IF NEW.status IN ('approved', 'rejected', 'revision_requested') AND NEW.reviewed_at IS NULL THEN
    NEW.reviewed_at := now();
  END IF;

  IF NOT v_is_admin AND NOT v_trusted_rpc AND auth.uid() IS NOT NULL THEN
    IF TG_OP = 'UPDATE' AND NEW.claimed_points IS DISTINCT FROM OLD.claimed_points AND OLD.status NOT IN ('draft', 'revision_requested') THEN
      RAISE EXCEPTION 'Claimed points can only change while draft or revision_requested.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_submission_review_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub record;
  v_trusted_rpc boolean :=
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
BEGIN
  IF NOT v_trusted_rpc THEN
    RAISE EXCEPTION 'Submission review rows must be recorded via process_submission_review.';
  END IF;

  SELECT s.id, s.user_id, s.region_id, s.team_id, s.status, pr.max_points
    INTO v_sub
  FROM public.submissions s
  JOIN public.point_rules pr ON pr.id = s.point_rule_id
  WHERE s.id = NEW.submission_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced submission % not found.', NEW.submission_id;
  END IF;

  IF v_sub.status NOT IN ('submitted', 'under_review') THEN
    RAISE EXCEPTION 'Submission % is not open for review decisions.', NEW.submission_id;
  END IF;

  IF v_sub.user_id = NEW.reviewer_id THEN
    RAISE EXCEPTION 'Self-review and self-approval are strictly prohibited.';
  END IF;

  IF NEW.points_decided IS NOT NULL AND NEW.points_decided > v_sub.max_points THEN
    RAISE EXCEPTION 'points_decided (%) exceeds point_rule max_points (%).',
      NEW.points_decided, v_sub.max_points;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    IF NEW.reviewer_id <> auth.uid() THEN
      RAISE EXCEPTION 'Reviewer identifier must match authenticated caller.';
    END IF;
    IF NOT public.current_user_can_review_submission(v_sub.region_id, v_sub.team_id) THEN
      RAISE EXCEPTION 'Reviewer is outside authorized region or team scope.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_point_ledger_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_orig public.point_ledger%ROWTYPE;
  v_sub record;
  v_rev record;
  v_trusted_rpc boolean :=
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
BEGIN
  IF NOT v_trusted_rpc THEN
    RAISE EXCEPTION 'Direct point_ledger writes are prohibited; use approved transaction RPCs.';
  END IF;

  IF NEW.entry_type = 'reversal' THEN
    SELECT * INTO v_orig FROM public.point_ledger WHERE id = NEW.reverses_entry_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Original ledger entry % not found for reversal.', NEW.reverses_entry_id;
    END IF;
    IF v_orig.entry_type = 'reversal' THEN
      RAISE EXCEPTION 'A reversal entry cannot itself be reversed.';
    END IF;
    IF NEW.points_delta <> -v_orig.points_delta THEN
      RAISE EXCEPTION 'Reversal delta (%) must equal exact negation (-%) of original entry.',
        NEW.points_delta, v_orig.points_delta;
    END IF;
    IF NEW.user_id <> v_orig.user_id
      OR NEW.campaign_id <> v_orig.campaign_id
      OR NEW.region_id <> v_orig.region_id
      OR NEW.category_id IS DISTINCT FROM v_orig.category_id
    THEN
      RAISE EXCEPTION 'Reversal entry scope must match original ledger entry.';
    END IF;
  ELSIF NEW.entry_type = 'submission_award' THEN
    SELECT s.id, s.user_id, s.campaign_id, s.region_id, s.status, s.awarded_points,
           act.category_id, pr.max_points
      INTO v_sub
    FROM public.submissions s
    JOIN public.activities act ON act.id = s.activity_id
    JOIN public.point_rules pr ON pr.id = s.point_rule_id
    WHERE s.id = NEW.submission_id;

    IF NOT FOUND OR v_sub.status <> 'approved' THEN
      RAISE EXCEPTION 'Points may only be awarded for approved submissions.';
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
    IF v_sub.user_id = NEW.created_by THEN
      RAISE EXCEPTION 'Author cannot trigger own point award.';
    END IF;
    IF NEW.user_id <> v_sub.user_id
      OR NEW.campaign_id <> v_sub.campaign_id
      OR NEW.region_id <> v_sub.region_id
      OR NEW.category_id IS DISTINCT FROM v_sub.category_id
    THEN
      RAISE EXCEPTION 'Ledger award ownership, campaign, region, or category mismatch.';
    END IF;
    IF NEW.points_delta <> v_sub.awarded_points
      OR NEW.points_delta <> v_rev.points_decided
      OR NEW.points_delta > v_sub.max_points
    THEN
      RAISE EXCEPTION 'submission_award delta must match approved review points within max_points.';
    END IF;
  ELSIF NEW.entry_type = 'admin_adjustment' THEN
    IF auth.uid() IS NOT NULL AND NOT public.current_user_has_role('ADMIN') THEN
      RAISE EXCEPTION 'Only an active ADMIN can record admin adjustments.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Lock Serialization & Harden Review, Adjustment & Finalization RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_submission_review(
  p_submission_id uuid,
  p_decision text,
  p_notes text,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_submission public.submissions%ROWTYPE;
  v_campaign public.campaigns%ROWTYPE;
  v_activity public.activities%ROWTYPE;
  v_rule public.point_rules%ROWTYPE;
  v_existing_review record;
  v_points integer;
  v_review_id uuid;
  v_ledger_id uuid;
  v_approved_count integer;
  v_ledger_key text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected', 'revision_requested') THEN
    RAISE EXCEPTION 'Invalid review decision.';
  END IF;
  IF p_notes IS NULL OR length(trim(p_notes)) < 3 THEN
    RAISE EXCEPTION 'Review reason must contain at least 3 characters.';
  END IF;
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'Valid idempotency key is required.';
  END IF;

  SELECT * INTO v_submission
  FROM public.submissions
  WHERE id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found.';
  END IF;

  IF v_submission.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Self-review and self-approval are prohibited.';
  END IF;
  IF NOT (
    public.current_user_has_role('ADMIN')
    OR public.current_user_can_review_submission(v_submission.region_id, v_submission.team_id)
  ) THEN
    RAISE EXCEPTION 'Caller is outside authorized reviewer scope.';
  END IF;

  SELECT id, decision, points_decided INTO v_existing_review
  FROM public.submission_reviews
  WHERE submission_id = p_submission_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'submissionId', p_submission_id,
      'status', v_existing_review.decision,
      'points', COALESCE(v_existing_review.points_decided, 0)
    );
  END IF;

  IF v_submission.status NOT IN ('submitted', 'under_review') THEN
    RAISE EXCEPTION 'Submission is not pending review.';
  END IF;

  -- Lock campaign row FOR SHARE to serialize cleanly against finalize_campaign()
  SELECT * INTO v_campaign
  FROM public.campaigns
  WHERE id = v_submission.campaign_id
  FOR SHARE;

  IF v_campaign.status NOT IN ('active', 'closed') THEN
    RAISE EXCEPTION 'Campaign status (%) does not allow review decisions.', v_campaign.status;
  END IF;
  IF v_campaign.review_deadline_at IS NOT NULL AND now() > v_campaign.review_deadline_at THEN
    RAISE EXCEPTION 'Campaign review deadline has passed.';
  END IF;

  SELECT * INTO v_activity FROM public.activities WHERE id = v_submission.activity_id;
  SELECT * INTO v_rule FROM public.point_rules WHERE id = v_submission.point_rule_id;

  IF p_decision = 'approved' THEN
    IF v_activity.max_submissions_per_user IS NOT NULL OR v_rule.claim_frequency_limit IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(v_submission.user_id::text || ':' || v_submission.activity_id::text, 0));

      IF v_activity.max_submissions_per_user IS NOT NULL THEN
        SELECT count(*) INTO v_approved_count
        FROM public.submissions s
        WHERE s.user_id = v_submission.user_id
          AND s.activity_id = v_submission.activity_id
          AND s.id <> p_submission_id
          AND s.status = 'approved'
          AND NOT EXISTS (
            SELECT 1
            FROM public.point_ledger pl
            JOIN public.point_ledger rev ON rev.reverses_entry_id = pl.id
            WHERE pl.submission_id = s.id
              AND pl.entry_type = 'submission_award'
          );
        IF v_approved_count >= v_activity.max_submissions_per_user THEN
          RAISE EXCEPTION 'Approved activity claim limit (%) reached.', v_activity.max_submissions_per_user;
        END IF;
      END IF;

      IF v_rule.claim_frequency_limit IS NOT NULL THEN
        SELECT count(*) INTO v_approved_count
        FROM public.submissions s
        WHERE s.user_id = v_submission.user_id
          AND s.point_rule_id = v_submission.point_rule_id
          AND s.id <> p_submission_id
          AND s.status = 'approved'
          AND NOT EXISTS (
            SELECT 1
            FROM public.point_ledger pl
            JOIN public.point_ledger rev ON rev.reverses_entry_id = pl.id
            WHERE pl.submission_id = s.id
              AND pl.entry_type = 'submission_award'
          );
        IF v_approved_count >= v_rule.claim_frequency_limit THEN
          RAISE EXCEPTION 'Approved rule claim frequency limit (%) reached.', v_rule.claim_frequency_limit;
        END IF;
      END IF;
    END IF;

    v_points := public.calculate_submission_points(p_submission_id);
    IF v_points <= 0 THEN
      RAISE EXCEPTION 'Approved points must be greater than zero.';
    END IF;
  ELSE
    v_points := NULL;
  END IF;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  INSERT INTO public.submission_reviews (
    submission_id, reviewer_id, decision, points_decided, notes, idempotency_key
  ) VALUES (
    p_submission_id, auth.uid(), p_decision, v_points, trim(p_notes), p_idempotency_key
  )
  RETURNING id INTO v_review_id;

  IF p_decision = 'approved' THEN
    UPDATE public.submissions
    SET status = 'approved', awarded_points = v_points, reviewed_at = now(), updated_at = now()
    WHERE id = p_submission_id;

    v_ledger_key := 'award:' || p_submission_id::text;
    INSERT INTO public.point_ledger (
      user_id, campaign_id, region_id, category_id, submission_id, submission_review_id,
      entry_type, points_delta, reason, idempotency_key, created_by
    ) VALUES (
      v_submission.user_id, v_submission.campaign_id, v_submission.region_id,
      v_activity.category_id, p_submission_id, v_review_id,
      'submission_award', v_points,
      format('Pengajuan disetujui: %s', v_submission.title),
      v_ledger_key, auth.uid()
    )
    ON CONFLICT (submission_id) WHERE entry_type = 'submission_award' AND submission_id IS NOT NULL DO NOTHING
    RETURNING id INTO v_ledger_id;

    IF v_ledger_id IS NULL THEN
      RAISE EXCEPTION 'Point ledger award already exists for submission %.', p_submission_id;
    END IF;
  ELSE
    UPDATE public.submissions
    SET status = p_decision, awarded_points = 0, reviewed_at = now(), updated_at = now()
    WHERE id = p_submission_id;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
  VALUES (
    v_submission.user_id,
    CASE
      WHEN p_decision = 'approved' THEN 'submission_approved'
      WHEN p_decision = 'rejected' THEN 'submission_rejected'
      ELSE 'revision_requested'
    END,
    CASE
      WHEN p_decision = 'approved' THEN 'Pencapaian Disetujui'
      WHEN p_decision = 'rejected' THEN 'Pencapaian Ditolak'
      ELSE 'Pengajuan Perlu Revisi'
    END,
    CASE
      WHEN p_decision = 'approved' THEN format('"%s" disetujui dengan %s poin resmi.', v_submission.title, v_points)
      ELSE format('"%s": %s', v_submission.title, trim(p_notes))
    END,
    'submission',
    p_submission_id
  );

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    CASE WHEN public.current_user_has_role('ADMIN') THEN 'ADMIN' ELSE 'REVIEWER' END,
    'submission.' || p_decision,
    'submission',
    p_submission_id,
    v_submission.region_id,
    jsonb_build_object('reviewId', v_review_id, 'ledgerId', v_ledger_id, 'points', COALESCE(v_points, 0))
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'submissionId', p_submission_id,
    'status', p_decision,
    'points', COALESCE(v_points, 0)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_adjust_point_ledger(
  p_user_id uuid,
  p_campaign_id uuid,
  p_category_id uuid,
  p_delta integer,
  p_reason text,
  p_idempotency_key text,
  p_reverses_entry_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_campaign public.campaigns%ROWTYPE;
  v_reversal public.point_ledger%ROWTYPE;
  v_existing record;
  v_target_user_id uuid;
  v_target_campaign_id uuid;
  v_target_category_id uuid;
  v_delta integer;
  v_region_id uuid;
  v_entry_id uuid;
  v_current_balance bigint;
  v_cat_balance bigint;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only an active administrator may adjust the point ledger.';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'Adjustment reason must contain at least 3 characters.';
  END IF;
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'Valid idempotency key is required.';
  END IF;

  SELECT id, points_delta INTO v_existing
  FROM public.point_ledger
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'ledgerId', v_existing.id, 'delta', v_existing.points_delta);
  END IF;

  IF p_reverses_entry_id IS NOT NULL THEN
    SELECT * INTO v_reversal
    FROM public.point_ledger
    WHERE id = p_reverses_entry_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Original ledger entry not found.';
    END IF;
    IF v_reversal.entry_type = 'reversal' THEN
      RAISE EXCEPTION 'Cannot reverse a reversal ledger entry.';
    END IF;
    IF v_reversal.user_id = auth.uid() THEN
      RAISE EXCEPTION 'Administrators cannot reverse their own ledger entries.';
    END IF;
    IF p_user_id IS NOT NULL AND p_user_id <> v_reversal.user_id THEN
      RAISE EXCEPTION 'Target user does not match original ledger entry.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.point_ledger WHERE reverses_entry_id = p_reverses_entry_id) THEN
      RAISE EXCEPTION 'Original ledger entry has already been reversed.';
    END IF;

    v_target_user_id := v_reversal.user_id;
    v_target_campaign_id := v_reversal.campaign_id;
    v_target_category_id := v_reversal.category_id;
    v_delta := -v_reversal.points_delta;
    v_region_id := v_reversal.region_id;
  ELSE
    IF p_user_id = auth.uid() THEN
      RAISE EXCEPTION 'Administrators cannot grant self-adjustments.';
    END IF;
    SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
    IF NOT FOUND OR v_profile.status <> 'active' THEN
      RAISE EXCEPTION 'Active participant profile not found.';
    END IF;
    IF p_delta = 0 THEN
      RAISE EXCEPTION 'Adjustment delta cannot be zero.';
    END IF;
    v_target_user_id := p_user_id;
    v_target_campaign_id := p_campaign_id;
    v_target_category_id := p_category_id;
    v_delta := p_delta;
    v_region_id := v_profile.region_id;
  END IF;

  IF v_region_id IS NULL THEN
    RAISE EXCEPTION 'Participant must belong to a valid region before ledger entry.';
  END IF;

  SELECT * INTO v_campaign
  FROM public.campaigns
  WHERE id = v_target_campaign_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found.';
  END IF;
  IF v_campaign.status NOT IN ('active', 'closed') THEN
    RAISE EXCEPTION 'Campaign status (%) cannot accept ledger adjustments.', v_campaign.status;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_target_user_id::text || ':' || v_target_campaign_id::text, 0));

  IF v_delta < 0 THEN
    SELECT COALESCE(SUM(pl.points_delta), 0)::bigint INTO v_current_balance
    FROM public.point_ledger pl
    WHERE pl.user_id = v_target_user_id
      AND pl.campaign_id = v_target_campaign_id;
    IF v_current_balance + v_delta < 0 THEN
      RAISE EXCEPTION 'Negative ledger entry cannot reduce campaign balance below zero (current: %).', v_current_balance;
    END IF;

    IF v_target_category_id IS NOT NULL THEN
      SELECT COALESCE(SUM(pl.points_delta), 0)::bigint INTO v_cat_balance
      FROM public.point_ledger pl
      WHERE pl.user_id = v_target_user_id
        AND pl.campaign_id = v_target_campaign_id
        AND pl.category_id = v_target_category_id;
      IF v_cat_balance + v_delta < 0 THEN
        RAISE EXCEPTION 'Negative ledger entry cannot reduce category balance below zero (current: %).', v_cat_balance;
      END IF;
    END IF;
  END IF;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  INSERT INTO public.point_ledger (
    user_id, campaign_id, region_id, category_id, entry_type, points_delta,
    reason, reverses_entry_id, idempotency_key, created_by
  ) VALUES (
    v_target_user_id,
    v_target_campaign_id,
    v_region_id,
    v_target_category_id,
    CASE WHEN p_reverses_entry_id IS NULL THEN 'admin_adjustment' ELSE 'reversal' END,
    v_delta,
    trim(p_reason),
    p_reverses_entry_id,
    p_idempotency_key,
    auth.uid()
  )
  RETURNING id INTO v_entry_id;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN',
    CASE WHEN p_reverses_entry_id IS NULL THEN 'ledger.admin_adjustment' ELSE 'ledger.reversal' END,
    'point_ledger', v_entry_id, v_region_id,
    jsonb_build_object('userId', v_target_user_id, 'campaignId', v_target_campaign_id, 'delta', v_delta,
      'reason', trim(p_reason), 'reversesEntryId', p_reverses_entry_id)
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'ledgerId', v_entry_id, 'delta', v_delta);
END;
$$;

-- Align finalize_campaign & get_campaign_leaderboard on DENSE_RANK, reversed-award exclusion,
-- eligible 0-point participants, scope validation, and frozen snapshots
CREATE OR REPLACE FUNCTION public.finalize_campaign(p_campaign_id uuid, p_snapshot_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign public.campaigns%ROWTYPE;
  v_master_count integer := 0;
  v_cat_count integer := 0;
  v_reg_count integer := 0;
  v_total_count integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only an active administrator may finalize campaigns.';
  END IF;
  IF p_snapshot_key IS NULL OR length(trim(p_snapshot_key)) < 3 THEN
    RAISE EXCEPTION 'Valid snapshot key (at least 3 characters) is required.';
  END IF;

  SELECT * INTO v_campaign
  FROM public.campaigns
  WHERE id = p_campaign_id
  FOR UPDATE;

  IF NOT FOUND OR v_campaign.status NOT IN ('closed', 'active') THEN
    RAISE EXCEPTION 'Campaign is not eligible for finalization.';
  END IF;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  UPDATE public.campaigns
  SET status = 'finalized', finalized_at = now(), updated_at = now()
  WHERE id = p_campaign_id;

  -- Master overall standings including eligible 0-point participants at rank bottom
  WITH eligible AS (
    SELECT ep.user_id, ep.region_id FROM public.campaign_eligible_participants(p_campaign_id) ep
  ),
  ledger_agg AS (
    SELECT
      pl.user_id,
      COALESCE(SUM(pl.points_delta), 0)::integer AS total_points,
      COUNT(*) FILTER (
        WHERE pl.entry_type = 'submission_award'
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      )::integer AS approved_submission_count,
      MIN(pl.created_at) FILTER (
        WHERE pl.points_delta > 0
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      ) AS first_award_at
    FROM public.point_ledger pl
    WHERE pl.campaign_id = p_campaign_id
    GROUP BY pl.user_id
  ),
  combined AS (
    SELECT
      COALESCE(la.user_id, e.user_id) AS user_id,
      COALESCE(la.total_points, 0) AS total_points,
      COALESCE(la.approved_submission_count, 0) AS approved_submission_count,
      la.first_award_at
    FROM ledger_agg la
    FULL OUTER JOIN eligible e ON e.user_id = la.user_id
    WHERE COALESCE(la.total_points, 0) > 0 OR e.user_id IS NOT NULL
  )
  INSERT INTO public.leaderboard_snapshots(
    campaign_id, scope_type, region_id, category_id, user_id,
    rank_position, total_points, approved_submission_count, snapshot_key
  )
  SELECT
    p_campaign_id,
    'master_overall',
    NULL,
    NULL,
    c.user_id,
    DENSE_RANK() OVER (
      ORDER BY c.total_points DESC, c.approved_submission_count DESC, c.first_award_at ASC NULLS LAST
    )::integer,
    GREATEST(0, c.total_points),
    c.approved_submission_count,
    trim(p_snapshot_key)
  FROM combined c
  ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

  GET DIAGNOSTICS v_master_count = ROW_COUNT;

  -- Category standings (positive points in category)
  WITH cat_agg AS (
    SELECT
      pl.category_id,
      pl.user_id,
      COALESCE(SUM(pl.points_delta), 0)::integer AS total_points,
      COUNT(*) FILTER (
        WHERE pl.entry_type = 'submission_award'
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      )::integer AS approved_submission_count,
      MIN(pl.created_at) FILTER (
        WHERE pl.points_delta > 0
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      ) AS first_award_at
    FROM public.point_ledger pl
    WHERE pl.campaign_id = p_campaign_id
      AND pl.category_id IS NOT NULL
    GROUP BY pl.category_id, pl.user_id
    HAVING COALESCE(SUM(pl.points_delta), 0) > 0
  )
  INSERT INTO public.leaderboard_snapshots(
    campaign_id, scope_type, region_id, category_id, user_id,
    rank_position, total_points, approved_submission_count, snapshot_key
  )
  SELECT
    p_campaign_id,
    'category',
    NULL,
    ca.category_id,
    ca.user_id,
    DENSE_RANK() OVER (
      PARTITION BY ca.category_id
      ORDER BY ca.total_points DESC, ca.approved_submission_count DESC, ca.first_award_at ASC NULLS LAST
    )::integer,
    ca.total_points,
    ca.approved_submission_count,
    trim(p_snapshot_key)
  FROM cat_agg ca
  ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

  GET DIAGNOSTICS v_cat_count = ROW_COUNT;

  -- Regional standings including eligible 0-point participants per region
  WITH eligible AS (
    SELECT ep.user_id, ep.region_id FROM public.campaign_eligible_participants(p_campaign_id) ep
  ),
  reg_agg AS (
    SELECT
      pl.region_id,
      pl.user_id,
      COALESCE(SUM(pl.points_delta), 0)::integer AS total_points,
      COUNT(*) FILTER (
        WHERE pl.entry_type = 'submission_award'
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      )::integer AS approved_submission_count,
      MIN(pl.created_at) FILTER (
        WHERE pl.points_delta > 0
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      ) AS first_award_at
    FROM public.point_ledger pl
    WHERE pl.campaign_id = p_campaign_id
    GROUP BY pl.region_id, pl.user_id
  ),
  combined_reg AS (
    SELECT
      COALESCE(ra.region_id, e.region_id) AS region_id,
      COALESCE(ra.user_id, e.user_id) AS user_id,
      COALESCE(ra.total_points, 0) AS total_points,
      COALESCE(ra.approved_submission_count, 0) AS approved_submission_count,
      ra.first_award_at
    FROM reg_agg ra
    FULL OUTER JOIN eligible e ON e.user_id = ra.user_id AND e.region_id = ra.region_id
    WHERE COALESCE(ra.total_points, 0) > 0 OR e.user_id IS NOT NULL
  )
  INSERT INTO public.leaderboard_snapshots(
    campaign_id, scope_type, region_id, category_id, user_id,
    rank_position, total_points, approved_submission_count, snapshot_key
  )
  SELECT
    p_campaign_id,
    'regional',
    cr.region_id,
    NULL,
    cr.user_id,
    DENSE_RANK() OVER (
      PARTITION BY cr.region_id
      ORDER BY cr.total_points DESC, cr.approved_submission_count DESC, cr.first_award_at ASC NULLS LAST
    )::integer,
    GREATEST(0, cr.total_points),
    cr.approved_submission_count,
    trim(p_snapshot_key)
  FROM combined_reg cr
  ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

  GET DIAGNOSTICS v_reg_count = ROW_COUNT;
  v_total_count := v_master_count + v_cat_count + v_reg_count;

  INSERT INTO public.audit_logs(
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN', 'campaign.finalized', 'campaign', p_campaign_id,
    jsonb_build_object(
      'snapshotKey', trim(p_snapshot_key),
      'snapshotCount', v_total_count,
      'masterCount', v_master_count,
      'categoryCount', v_cat_count,
      'regionalCount', v_reg_count
    )
  );

  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'campaignId', p_campaign_id,
    'snapshotCount', v_total_count
  );
END;
$$;

DROP FUNCTION IF EXISTS public.get_campaign_leaderboard(uuid, text, uuid, uuid);

CREATE OR REPLACE FUNCTION public.get_campaign_leaderboard(
  p_campaign_id uuid DEFAULT NULL,
  p_scope_type text DEFAULT 'master_overall',
  p_region_id uuid DEFAULT NULL,
  p_category_id uuid DEFAULT NULL,
  p_include_zero_eligible boolean DEFAULT true
)
RETURNS TABLE (
  rank_position integer,
  user_id uuid,
  full_name text,
  employee_code text,
  region_id uuid,
  region_name text,
  total_points bigint,
  approved_submission_count bigint,
  is_current_user boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_viewer_region uuid;
  v_campaign public.campaigns%ROWTYPE;
  v_latest_snapshot_key text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile() THEN
    RAISE EXCEPTION 'Authenticated active profile required.';
  END IF;

  IF p_scope_type NOT IN ('master_overall', 'regional', 'category') THEN
    RAISE EXCEPTION 'Invalid leaderboard scope.';
  END IF;
  IF p_scope_type = 'master_overall' AND (p_region_id IS NOT NULL OR p_category_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Master overall leaderboard cannot accept region or category filter.';
  END IF;
  IF p_scope_type = 'regional' AND (p_region_id IS NULL OR p_category_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Regional leaderboard requires region parameter only.';
  END IF;
  IF p_scope_type = 'category' AND (p_category_id IS NULL OR p_region_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Category leaderboard requires category parameter only.';
  END IF;

  IF p_campaign_id IS NOT NULL THEN
    SELECT * INTO v_campaign FROM public.campaigns WHERE id = p_campaign_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Campaign not found.';
    END IF;
    IF NOT public.current_user_has_role('ADMIN') AND NOT public.current_user_has_role('MANAGEMENT') THEN
      IF v_campaign.status NOT IN ('active', 'closed', 'finalized') THEN
        RAISE EXCEPTION 'Unauthorized campaign leaderboard status.';
      END IF;
      IF public.current_user_has_role('REVIEWER') THEN
        IF v_campaign.target_region_id IS NOT NULL
          AND NOT public.current_user_can_review_scope(v_campaign.target_region_id, NULL)
        THEN
          RAISE EXCEPTION 'Unauthorized regional campaign leaderboard access.';
        END IF;
      ELSIF NOT public.is_campaign_eligible(p_campaign_id, auth.uid()) THEN
        RAISE EXCEPTION 'Unauthorized campaign leaderboard access.';
      END IF;
    END IF;
  END IF;

  SELECT p.region_id INTO v_viewer_region
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF p_region_id IS NOT NULL
    AND NOT public.current_user_has_role('ADMIN')
    AND NOT public.current_user_has_role('MANAGEMENT')
    AND NOT public.current_user_can_review_scope(p_region_id, NULL)
    AND v_viewer_region IS DISTINCT FROM p_region_id
  THEN
    RAISE EXCEPTION 'Unauthorized regional leaderboard scope.';
  END IF;

  -- Reproducible immutable ranking for finalized campaigns when snapshot exists
  IF p_campaign_id IS NOT NULL AND v_campaign.status = 'finalized' THEN
    SELECT ls.snapshot_key INTO v_latest_snapshot_key
    FROM public.leaderboard_snapshots ls
    WHERE ls.campaign_id = p_campaign_id
      AND ls.scope_type = p_scope_type
      AND (p_region_id IS NULL OR ls.region_id = p_region_id)
      AND (p_category_id IS NULL OR ls.category_id = p_category_id)
    ORDER BY ls.snapshot_at DESC, ls.created_at DESC
    LIMIT 1;

    IF v_latest_snapshot_key IS NOT NULL THEN
      RETURN QUERY
      SELECT
        ls.rank_position,
        ls.user_id,
        p.full_name,
        p.employee_code,
        COALESCE(ls.region_id, p.region_id) AS region_id,
        COALESCE(r.name, pr.name, 'Area 3') AS region_name,
        ls.total_points::bigint,
        ls.approved_submission_count::bigint,
        (ls.user_id = auth.uid()) AS is_current_user
      FROM public.leaderboard_snapshots ls
      JOIN public.profiles p ON p.id = ls.user_id
      LEFT JOIN public.regions r ON r.id = ls.region_id
      LEFT JOIN public.regions pr ON pr.id = p.region_id
      WHERE ls.campaign_id = p_campaign_id
        AND ls.snapshot_key = v_latest_snapshot_key
        AND ls.scope_type = p_scope_type
        AND (p_region_id IS NULL OR ls.region_id = p_region_id)
        AND (p_category_id IS NULL OR ls.category_id = p_category_id)
        AND (p_include_zero_eligible OR ls.total_points > 0)
      ORDER BY ls.rank_position ASC, ls.user_id ASC
      LIMIT 500;
      RETURN;
    END IF;
  END IF;

  RETURN QUERY
  WITH ledger_agg AS (
    SELECT
      pl.user_id,
      p.full_name,
      p.employee_code,
      CASE WHEN p_scope_type = 'regional' THEN p_region_id ELSE p.region_id END AS eff_region_id,
      COALESCE(reg_scope.name, reg_prof.name, 'Area 3') AS eff_region_name,
      COALESCE(SUM(pl.points_delta), 0)::bigint AS total_points,
      COUNT(*) FILTER (
        WHERE pl.entry_type = 'submission_award'
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      )::bigint AS approved_submission_count,
      MIN(pl.created_at) FILTER (
        WHERE pl.points_delta > 0
          AND NOT EXISTS (SELECT 1 FROM public.point_ledger rev WHERE rev.reverses_entry_id = pl.id)
      ) AS first_award_at
    FROM public.point_ledger pl
    JOIN public.campaigns c ON c.id = pl.campaign_id
    JOIN public.profiles p ON p.id = pl.user_id
    LEFT JOIN public.regions reg_scope ON reg_scope.id = p_region_id
    LEFT JOIN public.regions reg_prof ON reg_prof.id = p.region_id
    WHERE c.status IN ('active', 'closed', 'finalized')
      AND (p_campaign_id IS NOT NULL OR p.status = 'active')
      AND (p_campaign_id IS NULL OR pl.campaign_id = p_campaign_id)
      AND (p_region_id IS NULL OR pl.region_id = p_region_id)
      AND (p_category_id IS NULL OR pl.category_id = p_category_id)
    GROUP BY pl.user_id, p.full_name, p.employee_code, p.region_id, reg_scope.name, reg_prof.name
    HAVING COALESCE(SUM(pl.points_delta), 0) > 0
  ),
  zero_eligible AS (
    SELECT
      ep.user_id,
      ep.full_name,
      ep.employee_code,
      ep.region_id AS eff_region_id,
      ep.region_name AS eff_region_name,
      0::bigint AS total_points,
      0::bigint AS approved_submission_count,
      NULL::timestamptz AS first_award_at
    FROM public.campaign_eligible_participants(p_campaign_id) ep
    WHERE p_campaign_id IS NOT NULL
      AND p_include_zero_eligible = true
      AND p_scope_type IN ('master_overall', 'regional')
      AND (p_region_id IS NULL OR ep.region_id = p_region_id)
      AND NOT EXISTS (SELECT 1 FROM ledger_agg la WHERE la.user_id = ep.user_id)
  ),
  combined AS (
    SELECT * FROM ledger_agg
    UNION ALL
    SELECT * FROM zero_eligible
  )
  SELECT
    DENSE_RANK() OVER (
      ORDER BY a.total_points DESC, a.approved_submission_count DESC, a.first_award_at ASC NULLS LAST
    )::integer AS rank_position,
    a.user_id,
    a.full_name,
    a.employee_code,
    a.eff_region_id AS region_id,
    a.eff_region_name AS region_name,
    a.total_points,
    a.approved_submission_count,
    (a.user_id = auth.uid()) AS is_current_user
  FROM combined a
  ORDER BY rank_position ASC, a.first_award_at ASC NULLS LAST, a.user_id ASC
  LIMIT 500;
END;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_leaderboard(uuid, text, uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_campaign_leaderboard(uuid, text, uuid, uuid, boolean) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Strengthen Reward Eligibility, Rank & Transition Enforcement
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_reward_award_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reward public.rewards%ROWTYPE;
  v_campaign public.campaigns%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_awarded_count integer;
  v_verified_points bigint;
  v_actual_rank integer;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.reward_id IS DISTINCT FROM OLD.reward_id
      OR NEW.campaign_id IS DISTINCT FROM OLD.campaign_id
      OR NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.region_id IS DISTINCT FROM OLD.region_id
      OR NEW.awarded_by IS DISTINCT FROM OLD.awarded_by
      OR NEW.awarded_at IS DISTINCT FROM OLD.awarded_at
    THEN
      RAISE EXCEPTION 'Reward award ownership and reference fields cannot be modified.';
    END IF;

    IF OLD.status = 'revoked' AND NEW.status <> 'revoked' THEN
      RAISE EXCEPTION 'Revoked reward awards cannot be reactivated; issue a new award instead.';
    END IF;
    IF OLD.status = 'fulfilled' AND NEW.status <> 'fulfilled' THEN
      RAISE EXCEPTION 'Fulfilled reward distributions cannot be reverted or revoked.';
    END IF;
    IF OLD.status = 'awarded' AND NEW.status = 'pending_fulfillment' THEN
      RAISE EXCEPTION 'Awarded reward cannot move backward to pending_fulfillment.';
    END IF;

    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL AND NEW.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Administrators cannot assign rewards to themselves.';
  END IF;

  SELECT * INTO v_reward FROM public.rewards WHERE id = NEW.reward_id FOR UPDATE;
  IF NOT FOUND OR NOT v_reward.is_active THEN
    RAISE EXCEPTION 'Selected reward is inactive or missing.';
  END IF;

  IF v_reward.campaign_id IS NOT NULL AND v_reward.campaign_id IS DISTINCT FROM NEW.campaign_id THEN
    RAISE EXCEPTION 'Reward % only applies to campaign %.', v_reward.title, v_reward.campaign_id;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = NEW.user_id;
  IF NOT FOUND OR v_profile.status <> 'active' OR v_profile.region_id IS NULL THEN
    RAISE EXCEPTION 'Target participant must have an active profile and assigned region.';
  END IF;

  IF NEW.region_id IS DISTINCT FROM v_profile.region_id THEN
    RAISE EXCEPTION 'Reward award region must match participant profile region.';
  END IF;

  IF NEW.campaign_id IS NOT NULL THEN
    SELECT * INTO v_campaign FROM public.campaigns WHERE id = NEW.campaign_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced campaign not found.';
    END IF;
    IF v_reward.requires_finalized_campaign AND v_campaign.status <> 'finalized' THEN
      RAISE EXCEPTION 'Reward % requires campaign % to be finalized first.', v_reward.title, v_campaign.title;
    END IF;
    IF NOT public.is_campaign_eligible(NEW.campaign_id, NEW.user_id) THEN
      RAISE EXCEPTION 'Participant is not eligible for campaign %.', v_campaign.title;
    END IF;
  ELSIF v_reward.requires_finalized_campaign THEN
    RAISE EXCEPTION 'Reward % requires a finalized campaign assignment.', v_reward.title;
  END IF;

  IF v_reward.quota IS NOT NULL THEN
    SELECT count(*) INTO v_awarded_count
    FROM public.reward_awards ra
    WHERE ra.reward_id = NEW.reward_id
      AND ra.status <> 'revoked';
    IF v_awarded_count >= v_reward.quota THEN
      RAISE EXCEPTION 'Reward quota (%) has been reached.', v_reward.quota;
    END IF;
  END IF;

  IF v_reward.min_points_required IS NOT NULL THEN
    SELECT COALESCE(SUM(pl.points_delta), 0)::bigint INTO v_verified_points
    FROM public.point_ledger pl
    WHERE pl.user_id = NEW.user_id
      AND (NEW.campaign_id IS NULL OR pl.campaign_id = NEW.campaign_id);
    IF v_verified_points < v_reward.min_points_required THEN
      RAISE EXCEPTION 'Participant verified points (%) below reward minimum (%).',
        v_verified_points, v_reward.min_points_required;
    END IF;
  END IF;

  IF v_reward.max_rank_required IS NOT NULL THEN
    IF NEW.campaign_id IS NULL THEN
      RAISE EXCEPTION 'Rank-based reward requires a campaign context.';
    END IF;

    SELECT ls.rank_position INTO v_actual_rank
    FROM public.leaderboard_snapshots ls
    WHERE ls.campaign_id = NEW.campaign_id
      AND ls.scope_type = 'master_overall'
      AND ls.user_id = NEW.user_id
    ORDER BY ls.snapshot_at DESC, ls.created_at DESC
    LIMIT 1;

    IF v_actual_rank IS NULL OR v_actual_rank > v_reward.max_rank_required THEN
      RAISE EXCEPTION 'Participant final rank (%) does not qualify for top % requirement.',
        COALESCE(v_actual_rank::text, 'unranked'), v_reward.max_rank_required;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Performance Indexes for Reporting, Claim Limits & Audit
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_point_ledger_created_desc
  ON public.point_ledger(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_point_ledger_campaign_category
  ON public.point_ledger(campaign_id, category_id)
  WHERE category_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_submissions_point_rule
  ON public.submissions(point_rule_id);

CREATE INDEX IF NOT EXISTS idx_submissions_user_activity_status
  ON public.submissions(user_id, activity_id, status);

CREATE INDEX IF NOT EXISTS idx_submissions_user_rule_status
  ON public.submissions(user_id, point_rule_id, status);

CREATE INDEX IF NOT EXISTS idx_submissions_created_desc
  ON public.submissions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_desc
  ON public.audit_logs(created_at DESC);

COMMIT;
