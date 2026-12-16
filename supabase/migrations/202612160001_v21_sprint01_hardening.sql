-- ============================================================================
-- Migration 0009 (Finalization V2.1 - Sprint 01): Security, Role Integrity,
-- Snapshot Immutability, Atomic Activity/Rule Provisioning & Reward Parity
-- Additive, idempotent, non-destructive PostgreSQL 17 / Supabase hardening.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Close Self-ADMIN / Last-ADMIN Role-Swap Bypass on public.user_roles
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_user_role_safety()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_role_code text;
  v_old_role_code text;
  v_profile record;
  v_remaining_admins integer;
BEGIN
  IF NEW.role_id IS NOT NULL THEN
    SELECT code INTO v_new_role_code FROM public.roles WHERE id = NEW.role_id;
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.role_id IS NOT NULL THEN
    SELECT code INTO v_old_role_code FROM public.roles WHERE id = OLD.role_id;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'User role assignment owner cannot be reassigned.';
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT status, region_id INTO v_profile FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND OR v_profile.status <> 'active' THEN
      RAISE EXCEPTION 'Roles may only be assigned or kept active for active users.';
    END IF;
    IF v_new_role_code = 'REVIEWER' AND NEW.is_active = true AND COALESCE(NEW.region_id, v_profile.region_id) IS NULL THEN
      RAISE EXCEPTION 'Reviewer assignments require an assigned region.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE'
    OR (
      TG_OP = 'UPDATE'
      AND OLD.is_active = true
      AND (
        NEW.is_active = false
        OR NEW.role_id IS DISTINCT FROM OLD.role_id
      )
    )
  THEN
    IF v_old_role_code = 'ADMIN' THEN
      IF auth.uid() IS NOT NULL AND OLD.user_id = auth.uid() THEN
        RAISE EXCEPTION 'Administrators cannot revoke or reassign their own ADMIN role.';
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

-- ----------------------------------------------------------------------------
-- 2. Harden is_campaign_eligible Against Non-Trigger Draft Campaign Probing
-- ----------------------------------------------------------------------------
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
      AND COALESCE(current_setting('app.rpc_context', true), '') <> 'area3_trusted_rpc'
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
        AND (
          pg_trigger_depth() > 0
          OR COALESCE(current_setting('app.rpc_context', true), '') = 'area3_trusted_rpc'
          OR c.status IN ('active', 'closed', 'finalized')
          OR public.current_user_has_role('ADMIN')
          OR public.current_user_has_role('MANAGEMENT')
        )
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
-- 3. Restore EMPLOYEE Role Check on Owner submission UPDATE RLS Policy &
--    Tighten Reviewer Payload Protection + Submit-Time Bound Checks
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS submissions_update_scoped ON public.submissions;
CREATE POLICY submissions_update_scoped ON public.submissions
  FOR UPDATE TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR (
      public.is_active_profile()
      AND (public.current_user_has_role('EMPLOYEE') OR public.current_user_has_role('ADMIN'))
      AND user_id = auth.uid()
      AND status IN ('draft', 'submitted', 'revision_requested')
    )
    OR (user_id <> auth.uid() AND public.current_user_can_review_submission(region_id, team_id))
  )
  WITH CHECK (
    public.current_user_has_role('ADMIN')
    OR (
      public.is_active_profile()
      AND (public.current_user_has_role('EMPLOYEE') OR public.current_user_has_role('ADMIN'))
      AND user_id = auth.uid()
    )
    OR (user_id <> auth.uid() AND public.current_user_can_review_submission(region_id, team_id))
  );

DROP POLICY IF EXISTS notifications_insert_privileged ON public.notifications;
CREATE POLICY notifications_insert_privileged ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    COALESCE(current_setting('app.rpc_context', true), '') = 'area3_trusted_rpc'
    OR (
      public.current_user_has_role('ADMIN')
      AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = user_id AND p.status = 'active')
    )
  );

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
    COALESCE(current_setting('app.rpc_context', true), '') = 'area3_trusted_rpc'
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
          OR NEW.duplicate_key IS DISTINCT FROM OLD.duplicate_key
          OR NEW.title IS DISTINCT FROM OLD.title
          OR NEW.description IS DISTINCT FROM OLD.description
          OR NEW.occurred_at IS DISTINCT FROM OLD.occurred_at
          OR NEW.declared_metric_value IS DISTINCT FROM OLD.declared_metric_value
          OR NEW.claimed_points IS DISTINCT FROM OLD.claimed_points
          OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
          OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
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

      IF OLD.status = 'revision_requested' AND NOT v_is_admin THEN
        IF NEW.activity_id IS DISTINCT FROM OLD.activity_id
          OR NEW.point_rule_id IS DISTINCT FROM OLD.point_rule_id
        THEN
          RAISE EXCEPTION 'Activity and point rule cannot be altered during submission revision.';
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

  IF NOT v_trusted_rpc AND auth.uid() IS NOT NULL AND NEW.status IN ('draft', 'submitted') THEN
    IF NEW.claimed_points > v_rule.max_points THEN
      RAISE EXCEPTION 'claimed_points (%) exceeds point_rule max_points (%).',
        NEW.claimed_points, v_rule.max_points;
    END IF;
    IF v_rule.max_claim_quantity IS NOT NULL
      AND NEW.declared_metric_value IS NOT NULL
      AND NEW.declared_metric_value > v_rule.max_claim_quantity
    THEN
      RAISE EXCEPTION 'declared_metric_value (%) exceeds max_claim_quantity (%).',
        NEW.declared_metric_value, v_rule.max_claim_quantity;
    END IF;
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
    IF NOT v_rule.is_active AND (
      TG_OP = 'INSERT'
      OR OLD.status <> 'revision_requested'
      OR NEW.point_rule_id IS DISTINCT FROM OLD.point_rule_id
    ) THEN
      RAISE EXCEPTION 'Point rule % is inactive.', v_rule.id;
    END IF;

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
    IF (
      TG_OP = 'INSERT'
      OR OLD.status <> 'revision_requested'
      OR NEW.point_rule_id IS DISTINCT FROM OLD.point_rule_id
    ) AND (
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

-- ----------------------------------------------------------------------------
-- 4. Guard Approval Against Deactivated or Ineligible Submission Owners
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
  v_owner_status text;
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
    SELECT status INTO v_owner_status
    FROM public.profiles
    WHERE id = v_submission.user_id;

    PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

    IF v_owner_status IS DISTINCT FROM 'active'
      OR NOT public.is_campaign_eligible(v_submission.campaign_id, v_submission.user_id)
    THEN
      PERFORM set_config('app.rpc_context', '', true);
      RAISE EXCEPTION 'Participant profile is inactive or no longer eligible for this campaign.';
    END IF;

    PERFORM set_config('app.rpc_context', '', true);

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

-- ----------------------------------------------------------------------------
-- 5. Lock Activities, Point Rules & Finalized Leaderboard Snapshots + Atomic RPCs
-- ----------------------------------------------------------------------------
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

  IF v_campaign_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Cannot add or modify activities on a % campaign.', v_campaign_status;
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

CREATE OR REPLACE FUNCTION public.enforce_point_rule_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_status text;
BEGIN
  SELECT c.status INTO v_campaign_status
  FROM public.activities a
  JOIN public.campaigns c ON c.id = a.campaign_id
  WHERE a.id = NEW.activity_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced activity not found.';
  END IF;

  IF TG_OP = 'INSERT' AND v_campaign_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Cannot add point rules to a % campaign.', v_campaign_status;
  END IF;

  IF TG_OP = 'UPDATE'
    AND auth.uid() IS NOT NULL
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
      OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
      OR NEW.effective_to IS DISTINCT FROM OLD.effective_to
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
  BEFORE INSERT OR UPDATE ON public.point_rules
  FOR EACH ROW EXECUTE FUNCTION public.enforce_point_rule_immutability();

CREATE OR REPLACE FUNCTION public.enforce_leaderboard_snapshot_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_status text;
  v_trusted_rpc boolean :=
    COALESCE(current_setting('app.rpc_context', true), '') = 'area3_trusted_rpc'
    OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin', 'service_role'));
BEGIN
  IF v_trusted_rpc THEN
    RETURN NEW;
  END IF;

  SELECT status INTO v_campaign_status
  FROM public.campaigns
  WHERE id = COALESCE(NEW.campaign_id, OLD.campaign_id);

  IF v_campaign_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Finalized or archived campaign leaderboard snapshots are immutable.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leaderboard_snapshots_immutable_finalized ON public.leaderboard_snapshots;
CREATE TRIGGER trg_leaderboard_snapshots_immutable_finalized
  BEFORE INSERT OR UPDATE ON public.leaderboard_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.enforce_leaderboard_snapshot_immutability();

CREATE OR REPLACE FUNCTION public.create_activity_with_rule(
  p_campaign_id uuid,
  p_category_id uuid,
  p_code text,
  p_name text,
  p_description text,
  p_requires_attachment boolean,
  p_max_submissions_per_user integer,
  p_rule_name text,
  p_rule_type text,
  p_rounding_mode text,
  p_base_points integer,
  p_max_points integer,
  p_max_claim_quantity numeric,
  p_claim_frequency_limit integer,
  p_rule_config jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign public.campaigns%ROWTYPE;
  v_category public.categories%ROWTYPE;
  v_activity_id uuid;
  v_rule_id uuid;
  v_scoring_mode text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only an active administrator may create activities.';
  END IF;

  SELECT * INTO v_campaign FROM public.campaigns WHERE id = p_campaign_id FOR SHARE;
  IF NOT FOUND OR v_campaign.status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Target campaign is invalid or locked for new activities.';
  END IF;

  SELECT * INTO v_category FROM public.categories WHERE id = p_category_id;
  IF NOT FOUND OR NOT v_category.is_active OR NOT v_category.is_submittable OR v_category.code = 'MASTER_LEADERBOARD' THEN
    RAISE EXCEPTION 'Target category is inactive or cannot accept submissions.';
  END IF;

  v_scoring_mode := CASE
    WHEN p_rule_type = 'fixed' THEN 'fixed'
    WHEN p_rule_type IN ('threshold', 'milestone') THEN 'tiered_placeholder'
    ELSE 'manual_bounded'
  END;

  INSERT INTO public.activities (
    campaign_id, category_id, code, name, description,
    requires_attachment, max_submissions_per_user, is_active
  ) VALUES (
    p_campaign_id, p_category_id, upper(trim(p_code)), trim(p_name), COALESCE(trim(p_description), ''),
    COALESCE(p_requires_attachment, false), p_max_submissions_per_user, true
  )
  RETURNING id INTO v_activity_id;

  INSERT INTO public.point_rules (
    activity_id, version, rule_name, scoring_mode, rule_type, rounding_mode,
    base_points, max_points, max_claim_quantity, claim_frequency_limit,
    rule_config, is_placeholder_demo, is_active, created_by
  ) VALUES (
    v_activity_id, 1, trim(p_rule_name), v_scoring_mode, p_rule_type, p_rounding_mode,
    p_base_points, p_max_points, p_max_claim_quantity, p_claim_frequency_limit,
    COALESCE(p_rule_config, '{}'::jsonb), true, true, auth.uid()
  )
  RETURNING id INTO v_rule_id;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN', 'activity_and_rule.created', 'activity', v_activity_id,
    jsonb_build_object('campaignId', p_campaign_id, 'code', upper(trim(p_code)), 'ruleType', p_rule_type)
  );

  RETURN jsonb_build_object('ok', true, 'activityId', v_activity_id, 'ruleId', v_rule_id, 'version', 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.create_point_rule_version(
  p_activity_id uuid,
  p_rule_name text,
  p_rule_type text,
  p_rounding_mode text,
  p_base_points integer,
  p_max_points integer,
  p_max_claim_quantity numeric,
  p_claim_frequency_limit integer,
  p_rule_config jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_status text;
  v_next_version integer;
  v_rule_id uuid;
  v_scoring_mode text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only an active administrator may create point rule versions.';
  END IF;

  PERFORM 1 FROM public.activities WHERE id = p_activity_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target activity not found.';
  END IF;

  SELECT c.status INTO v_campaign_status
  FROM public.activities a
  JOIN public.campaigns c ON c.id = a.campaign_id
  WHERE a.id = p_activity_id;

  IF v_campaign_status IN ('finalized', 'archived') THEN
    RAISE EXCEPTION 'Cannot publish rule versions for a % campaign.', v_campaign_status;
  END IF;

  SELECT COALESCE(MAX(version), 0) + 1 INTO v_next_version
  FROM public.point_rules
  WHERE activity_id = p_activity_id;

  UPDATE public.point_rules
  SET is_active = false, updated_at = now()
  WHERE activity_id = p_activity_id
    AND is_active = true;

  v_scoring_mode := CASE
    WHEN p_rule_type = 'fixed' THEN 'fixed'
    WHEN p_rule_type IN ('threshold', 'milestone') THEN 'tiered_placeholder'
    ELSE 'manual_bounded'
  END;

  INSERT INTO public.point_rules (
    activity_id, version, rule_name, scoring_mode, rule_type, rounding_mode,
    base_points, max_points, max_claim_quantity, claim_frequency_limit,
    rule_config, is_placeholder_demo, is_active, created_by
  ) VALUES (
    p_activity_id, v_next_version, trim(p_rule_name), v_scoring_mode, p_rule_type, p_rounding_mode,
    p_base_points, p_max_points, p_max_claim_quantity, p_claim_frequency_limit,
    COALESCE(p_rule_config, '{}'::jsonb), true, true, auth.uid()
  )
  RETURNING id INTO v_rule_id;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN', 'point_rule.version_created', 'point_rule', v_rule_id,
    jsonb_build_object('activityId', p_activity_id, 'version', v_next_version)
  );

  RETURN jsonb_build_object('ok', true, 'ruleId', v_rule_id, 'version', v_next_version);
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Fix Stale Interim Snapshot Rank Lookup & Self-Fulfill Guard on reward_awards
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
  v_latest_snapshot_key text;
  v_actual_rank integer;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF auth.uid() IS NOT NULL AND OLD.user_id = auth.uid() THEN
      RAISE EXCEPTION 'Administrators cannot update fulfillment status of their own reward awards.';
    END IF;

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
  IF auth.uid() IS NOT NULL AND NEW.awarded_by IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'awarded_by must match authenticated administrator.';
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

    SELECT ls.snapshot_key INTO v_latest_snapshot_key
    FROM public.leaderboard_snapshots ls
    WHERE ls.campaign_id = NEW.campaign_id
      AND ls.scope_type = 'master_overall'
    ORDER BY ls.snapshot_at DESC, ls.created_at DESC
    LIMIT 1;

    IF v_latest_snapshot_key IS NOT NULL THEN
      SELECT ls.rank_position INTO v_actual_rank
      FROM public.leaderboard_snapshots ls
      WHERE ls.campaign_id = NEW.campaign_id
        AND ls.scope_type = 'master_overall'
        AND ls.snapshot_key = v_latest_snapshot_key
        AND ls.user_id = NEW.user_id
      LIMIT 1;
    END IF;

    IF v_actual_rank IS NULL OR v_actual_rank > v_reward.max_rank_required THEN
      RAISE EXCEPTION 'Participant final rank (%) does not qualify for top % requirement.',
        COALESCE(v_actual_rank::text, 'unranked'), v_reward.max_rank_required;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Explicit Privilege Hardening on Trigger Functions & New RPCs
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.enforce_point_rule_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_reward_award_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_campaign_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_activity_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_campaign_participant_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_profile_admin_safety() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_user_role_safety() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_leaderboard_snapshot_immutability() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.create_activity_with_rule(
  uuid, uuid, text, text, text, boolean, integer, text, text, text, integer, integer, numeric, integer, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_activity_with_rule(
  uuid, uuid, text, text, text, boolean, integer, text, text, text, integer, integer, numeric, integer, jsonb
) TO authenticated;

REVOKE ALL ON FUNCTION public.create_point_rule_version(
  uuid, text, text, text, integer, integer, numeric, integer, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_point_rule_version(
  uuid, text, text, text, integer, integer, numeric, integer, jsonb
) TO authenticated;

COMMIT;
