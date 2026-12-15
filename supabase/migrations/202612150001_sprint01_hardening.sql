-- ============================================================================
-- Migration 0005 (Refinement V2 - Sprint 01): Security, Concurrency & Integrity Hardening
-- Additive, idempotent, non-destructive PostgreSQL 17 / Supabase hardening
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Close Cross-User RPC Enumeration on Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_profile(target_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN target_user_id IS NULL THEN false
    WHEN auth.uid() IS NULL
      OR pg_trigger_depth() > 0
      OR target_user_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        JOIN public.profiles admin_p ON admin_p.id = auth.uid()
        WHERE ur.user_id = auth.uid()
          AND ur.is_active = true
          AND admin_p.status = 'active'
          AND r.code IN ('ADMIN', 'MANAGEMENT')
      )
    THEN EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = target_user_id
        AND p.status = 'active'
    )
    ELSE false
  END;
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
  SELECT CASE
    WHEN target_user_id IS NULL THEN false
    WHEN auth.uid() IS NOT NULL
      AND pg_trigger_depth() = 0
      AND target_user_id <> auth.uid()
      AND NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        JOIN public.profiles admin_p ON admin_p.id = auth.uid()
        WHERE ur.user_id = auth.uid()
          AND ur.is_active = true
          AND admin_p.status = 'active'
          AND r.code IN ('ADMIN', 'MANAGEMENT')
      )
    THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.campaigns c
      JOIN public.profiles p ON p.id = target_user_id
      LEFT JOIN public.campaign_participants cp
        ON cp.campaign_id = c.id
       AND cp.user_id = p.id
      WHERE c.id = target_campaign_id
        AND p.status = 'active'
        AND (c.target_region_id IS NULL OR c.target_region_id = p.region_id)
        AND (
          (
            c.eligibility_mode = 'open_all'
            AND COALESCE(cp.eligibility_status, 'eligible') = 'eligible'
          )
          OR (
            c.eligibility_mode = 'enrolled_only'
            AND cp.eligibility_status = 'eligible'
          )
        )
    )
  END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Fix Team-Scoped Reviewer Scope Checks & Historical Ledger/Reward Reads
-- ----------------------------------------------------------------------------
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
          target_team_id IS NULL
          OR ur.team_id IS NULL
          OR ur.team_id = target_team_id
        )
    )
  END;
$$;

DROP POLICY IF EXISTS point_ledger_select_scoped ON public.point_ledger;
CREATE POLICY point_ledger_select_scoped ON public.point_ledger
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (public.is_active_profile() AND user_id = auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.profiles owner_p
      WHERE owner_p.id = user_id
        AND public.current_user_can_review_scope(region_id, owner_p.team_id)
    )
  );

DROP POLICY IF EXISTS reward_awards_select_scoped ON public.reward_awards;
CREATE POLICY reward_awards_select_scoped ON public.reward_awards
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (public.is_active_profile() AND user_id = auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.profiles owner_p
      WHERE owner_p.id = user_id
        AND public.current_user_can_review_scope(region_id, owner_p.team_id)
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Protect Historical Used Point Rules from Retroactive Formula Edits
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_point_rule_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.submissions s WHERE s.point_rule_id = OLD.id
    )
    AND (
      NEW.activity_id IS DISTINCT FROM OLD.activity_id
      OR NEW.version IS DISTINCT FROM OLD.version
      OR NEW.scoring_mode IS DISTINCT FROM OLD.scoring_mode
      OR NEW.base_points IS DISTINCT FROM OLD.base_points
      OR NEW.max_points IS DISTINCT FROM OLD.max_points
      OR NEW.rule_config IS DISTINCT FROM OLD.rule_config
      OR NEW.rule_type IS DISTINCT FROM OLD.rule_type
      OR NEW.rounding_mode IS DISTINCT FROM OLD.rounding_mode
      OR NEW.max_claim_quantity IS DISTINCT FROM OLD.max_claim_quantity
      OR NEW.claim_frequency_limit IS DISTINCT FROM OLD.claim_frequency_limit
      OR NEW.is_placeholder_demo IS DISTINCT FROM OLD.is_placeholder_demo
    )
  THEN
    RAISE EXCEPTION 'Scoring rules referenced by submissions are immutable; create a new rule version instead.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_point_rules_immutable_fields ON public.point_rules;
CREATE TRIGGER trg_point_rules_immutable_fields
  BEFORE UPDATE ON public.point_rules
  FOR EACH ROW EXECUTE FUNCTION public.enforce_point_rule_immutability();

-- ----------------------------------------------------------------------------
-- 4. Close PostgREST Bypass on Submissions, Reviews & Point Ledger + Claim Limits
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
  v_trusted_rpc boolean :=
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
  v_is_admin boolean := public.current_user_has_role('ADMIN');
  v_claimed_count integer;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IN ('approved', 'rejected', 'withdrawn') THEN
    RAISE EXCEPTION 'Terminal submission status (%) cannot be modified.', OLD.status;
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

    IF auth.uid() IS NOT NULL OR NEW.submitted_at IS NULL THEN
      NEW.submitted_at := COALESCE(NEW.submitted_at, now());
    END IF;

    IF now() < v_campaign.starts_at AND auth.uid() IS NOT NULL THEN
      RAISE EXCEPTION 'Campaign submission window has not started yet (WIB/UTC check).';
    END IF;
    IF NEW.submitted_at > v_campaign.submission_deadline_at THEN
      RAISE EXCEPTION 'Submission deadline for campaign % has passed.', v_campaign.code;
    END IF;
    IF NOT public.is_campaign_eligible(NEW.campaign_id, NEW.user_id) THEN
      RAISE EXCEPTION 'User % is not eligible for campaign %.', NEW.user_id, v_campaign.code;
    END IF;

    IF v_activity.max_submissions_per_user IS NOT NULL OR v_rule.claim_frequency_limit IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text || ':' || NEW.activity_id::text));

      IF v_activity.max_submissions_per_user IS NOT NULL THEN
        SELECT count(*) INTO v_claimed_count
        FROM public.submissions s
        WHERE s.user_id = NEW.user_id
          AND s.activity_id = NEW.activity_id
          AND s.id <> NEW.id
          AND s.status IN ('submitted', 'under_review', 'revision_requested', 'approved');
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
          AND s.status IN ('submitted', 'under_review', 'revision_requested', 'approved');
        IF v_claimed_count >= v_rule.claim_frequency_limit THEN
          RAISE EXCEPTION 'Rule claim frequency limit (%) reached for user.', v_rule.claim_frequency_limit;
        END IF;
      END IF;
    END IF;
  END IF;

  IF NEW.status IN ('approved', 'rejected') AND NEW.reviewed_at IS NULL THEN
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
  v_sub public.submissions%ROWTYPE;
  v_trusted_rpc boolean :=
    current_setting('app.rpc_context', true) = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
BEGIN
  IF NOT v_trusted_rpc THEN
    RAISE EXCEPTION 'Submission review rows must be recorded via process_submission_review.';
  END IF;

  SELECT * INTO v_sub FROM public.submissions WHERE id = NEW.submission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced submission % not found.', NEW.submission_id;
  END IF;

  IF v_sub.status NOT IN ('submitted', 'under_review') THEN
    RAISE EXCEPTION 'Submission % is not open for review decisions.', NEW.submission_id;
  END IF;

  IF v_sub.user_id = NEW.reviewer_id THEN
    RAISE EXCEPTION 'Self-review and self-approval are strictly prohibited.';
  END IF;

  IF auth.uid() IS NOT NULL THEN
    IF NEW.reviewer_id <> auth.uid() THEN
      RAISE EXCEPTION 'Reviewer identifier must match authenticated caller.';
    END IF;
    IF NOT public.current_user_can_review_scope(v_sub.region_id, v_sub.team_id) THEN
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
  v_sub public.submissions%ROWTYPE;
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
    IF NEW.user_id <> v_orig.user_id OR NEW.campaign_id <> v_orig.campaign_id OR NEW.region_id <> v_orig.region_id THEN
      RAISE EXCEPTION 'Reversal entry scope must match original ledger entry.';
    END IF;
  ELSIF NEW.entry_type = 'submission_award' THEN
    SELECT * INTO v_sub FROM public.submissions WHERE id = NEW.submission_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced submission % not found for award.', NEW.submission_id;
    END IF;
    IF v_sub.status <> 'approved' THEN
      RAISE EXCEPTION 'Points may only be awarded for approved submissions.';
    END IF;
    IF v_sub.user_id = NEW.created_by THEN
      RAISE EXCEPTION 'Author cannot trigger own point award.';
    END IF;
    IF NEW.user_id <> v_sub.user_id OR NEW.campaign_id <> v_sub.campaign_id OR NEW.region_id <> v_sub.region_id THEN
      RAISE EXCEPTION 'Ledger award ownership/campaign/region mismatch.';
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
-- 5. Harden process_submission_review, admin_adjust_point_ledger & Leaderboard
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

  -- Authorize BEFORE exposing idempotency replay state
  IF v_submission.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Self-review and self-approval are prohibited.';
  END IF;
  IF NOT (
    public.current_user_has_role('ADMIN')
    OR public.current_user_can_review_scope(v_submission.region_id, v_submission.team_id)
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
      'status', v_submission.status,
      'points', COALESCE(v_existing_review.points_decided, 0)
    );
  END IF;

  IF v_submission.status NOT IN ('submitted', 'under_review') THEN
    RAISE EXCEPTION 'Submission is not pending review.';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns WHERE id = v_submission.campaign_id;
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
      PERFORM pg_advisory_xact_lock(hashtext(v_submission.user_id::text || ':' || v_submission.activity_id::text));

      IF v_activity.max_submissions_per_user IS NOT NULL THEN
        SELECT count(*) INTO v_approved_count
        FROM public.submissions s
        WHERE s.user_id = v_submission.user_id
          AND s.activity_id = v_submission.activity_id
          AND s.id <> p_submission_id
          AND s.status = 'approved';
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
          AND s.status = 'approved';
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
  v_target_user_id uuid;
  v_target_campaign_id uuid;
  v_delta integer;
  v_region_id uuid;
  v_entry_id uuid;
  v_current_balance bigint;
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

  IF p_reverses_entry_id IS NOT NULL THEN
    SELECT * INTO v_reversal FROM public.point_ledger WHERE id = p_reverses_entry_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Original ledger entry not found.';
    END IF;
    IF v_reversal.entry_type = 'reversal' THEN
      RAISE EXCEPTION 'Cannot reverse a reversal ledger entry.';
    END IF;
    IF p_user_id IS NOT NULL AND p_user_id <> v_reversal.user_id THEN
      RAISE EXCEPTION 'Target user does not match original ledger entry.';
    END IF;
    v_target_user_id := v_reversal.user_id;
    v_target_campaign_id := v_reversal.campaign_id;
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
    v_delta := p_delta;
    v_region_id := v_profile.region_id;
  END IF;

  IF v_region_id IS NULL THEN
    RAISE EXCEPTION 'Participant must belong to a valid region before ledger entry.';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns WHERE id = v_target_campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found.';
  END IF;
  IF v_campaign.status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Campaign status (%) cannot accept new ledger adjustments.', v_campaign.status;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_target_user_id::text || ':' || v_target_campaign_id::text));

  IF p_reverses_entry_id IS NULL AND v_delta < 0 THEN
    SELECT COALESCE(SUM(pl.points_delta), 0)::bigint INTO v_current_balance
    FROM public.point_ledger pl
    WHERE pl.user_id = v_target_user_id
      AND pl.campaign_id = v_target_campaign_id;
    IF v_current_balance + v_delta < 0 THEN
      RAISE EXCEPTION 'Negative adjustment cannot reduce campaign balance below zero (current: %).', v_current_balance;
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
    COALESCE(v_reversal.category_id, p_category_id),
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

  RETURN jsonb_build_object('ok', true, 'ledgerId', v_entry_id, 'delta', v_delta);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_campaign_leaderboard(
  p_campaign_id uuid DEFAULT NULL,
  p_scope_type text DEFAULT 'master_overall',
  p_region_id uuid DEFAULT NULL,
  p_category_id uuid DEFAULT NULL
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
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile() THEN
    RAISE EXCEPTION 'Authenticated active profile required.';
  END IF;

  IF p_scope_type NOT IN ('master_overall', 'regional', 'category') THEN
    RAISE EXCEPTION 'Invalid leaderboard scope.';
  END IF;
  IF p_scope_type = 'regional' AND p_region_id IS NULL THEN
    RAISE EXCEPTION 'Regional leaderboard requires region parameter.';
  END IF;
  IF p_scope_type = 'category' AND p_category_id IS NULL THEN
    RAISE EXCEPTION 'Category leaderboard requires category parameter.';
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
      IF NOT public.current_user_has_role('REVIEWER')
        AND NOT public.is_campaign_eligible(p_campaign_id, auth.uid())
      THEN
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

  RETURN QUERY
  WITH aggregated AS (
    SELECT
      pl.user_id,
      p.full_name,
      p.employee_code,
      p.region_id,
      COALESCE(r.name, 'Area 3') AS region_name,
      COALESCE(SUM(pl.points_delta), 0)::bigint AS total_points,
      COUNT(*) FILTER (WHERE pl.entry_type = 'submission_award')::bigint AS approved_submission_count,
      MIN(pl.created_at) AS first_award_at
    FROM public.point_ledger pl
    JOIN public.profiles p ON p.id = pl.user_id
    LEFT JOIN public.regions r ON r.id = p.region_id
    WHERE p.status = 'active'
      AND (p_campaign_id IS NULL OR pl.campaign_id = p_campaign_id)
      AND (p_region_id IS NULL OR pl.region_id = p_region_id)
      AND (p_category_id IS NULL OR pl.category_id = p_category_id)
    GROUP BY pl.user_id, p.full_name, p.employee_code, p.region_id, r.name
    HAVING COALESCE(SUM(pl.points_delta), 0) > 0
  )
  SELECT
    DENSE_RANK() OVER (
      ORDER BY a.total_points DESC, a.approved_submission_count DESC, a.first_award_at ASC
    )::integer AS rank_position,
    a.user_id,
    a.full_name,
    a.employee_code,
    a.region_id,
    a.region_name,
    a.total_points,
    a.approved_submission_count,
    (a.user_id = auth.uid()) AS is_current_user
  FROM aggregated a
  ORDER BY rank_position ASC, a.first_award_at ASC, a.user_id ASC
  LIMIT 200;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Reward Award Eligibility, Quota & Revoked Re-Issuance Hardening
-- ----------------------------------------------------------------------------
DROP INDEX IF EXISTS public.uq_reward_awards_user_reward_campaign;
CREATE UNIQUE INDEX uq_reward_awards_user_reward_campaign
  ON public.reward_awards(
    reward_id,
    COALESCE(campaign_id, '00000000-0000-4000-8000-000000000000'::uuid),
    user_id
  )
  WHERE status <> 'revoked';

CREATE OR REPLACE FUNCTION public.enforce_reward_award_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reward public.rewards%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_awarded_count integer;
  v_verified_points bigint;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'revoked' AND NEW.status <> 'revoked' THEN
      RAISE EXCEPTION 'Revoked reward awards cannot be reactivated; issue a new award instead.';
    END IF;
    RETURN NEW;
  END IF;

  SELECT * INTO v_reward FROM public.rewards WHERE id = NEW.reward_id FOR UPDATE;
  IF NOT FOUND OR NOT v_reward.is_active THEN
    RAISE EXCEPTION 'Selected reward is inactive or missing.';
  END IF;

  IF v_reward.campaign_id IS NOT NULL AND v_reward.campaign_id IS DISTINCT FROM NEW.campaign_id THEN
    RAISE EXCEPTION 'Reward % only applies to campaign %.', v_reward.title, v_reward.campaign_id;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = NEW.user_id;
  IF NOT FOUND OR v_profile.status <> 'active' THEN
    RAISE EXCEPTION 'Target participant must have an active profile.';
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

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reward_awards_integrity ON public.reward_awards;
CREATE TRIGGER trg_reward_awards_integrity
  BEFORE INSERT OR UPDATE ON public.reward_awards
  FOR EACH ROW EXECUTE FUNCTION public.enforce_reward_award_integrity();

COMMIT;
