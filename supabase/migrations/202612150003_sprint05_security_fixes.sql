-- ============================================================================
-- Migration 0007 (Refinement V2 - Sprint 05): Security, Draft RLS, Strict
-- Team Isolation, Revision Rule Provenance & Global Leaderboard Guards
-- Additive, idempotent, non-destructive PostgreSQL 17 / Supabase hardening
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Lock Down Internal Helper Functions & Pin Trigger search_path
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.campaign_eligible_participants(uuid) FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.enforce_append_only_immutability() SET search_path = public;

-- ----------------------------------------------------------------------------
-- 2. Restore Draft Confidentiality & Strict Team Reviewer Scope Across RLS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS submissions_select_scoped ON public.submissions;
CREATE POLICY submissions_select_scoped ON public.submissions
  FOR SELECT TO authenticated
  USING (
    (public.is_active_profile() AND user_id = auth.uid())
    OR (
      status <> 'draft'
      AND (
        public.current_user_has_role('ADMIN')
        OR public.current_user_has_role('MANAGEMENT')
        OR public.current_user_can_review_submission(region_id, team_id)
      )
    )
  );

DROP POLICY IF EXISTS submission_attachments_select_scoped ON public.submission_attachments;
CREATE POLICY submission_attachments_select_scoped ON public.submission_attachments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = submission_id
        AND (
          (public.is_active_profile() AND s.user_id = auth.uid())
          OR (
            s.status <> 'draft'
            AND (
              public.current_user_has_role('ADMIN')
              OR public.current_user_has_role('MANAGEMENT')
              OR public.current_user_can_review_submission(s.region_id, s.team_id)
            )
          )
        )
    )
  );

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
      AND public.current_user_can_review_submission(region_id, team_id)
    )
  );

DROP POLICY IF EXISTS campaign_participants_select_scoped ON public.campaign_participants;
CREATE POLICY campaign_participants_select_scoped ON public.campaign_participants
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_active_profile())
    OR public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR public.current_user_can_review_submission(region_id, team_id)
  );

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
        AND public.current_user_can_review_submission(region_id, owner_p.team_id)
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
        AND public.current_user_can_review_submission(region_id, owner_p.team_id)
    )
  );

DROP POLICY IF EXISTS leaderboard_snapshots_select_authenticated ON public.leaderboard_snapshots;
CREATE POLICY leaderboard_snapshots_select_authenticated ON public.leaderboard_snapshots
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (
      public.is_active_profile()
      AND EXISTS (
        SELECT 1
        FROM public.campaigns c
        WHERE c.id = leaderboard_snapshots.campaign_id
          AND c.status IN ('active', 'closed', 'finalized')
          AND (
            (
              public.current_user_has_role('REVIEWER')
              AND (
                c.target_region_id IS NULL
                OR public.current_user_can_review_scope(c.target_region_id, NULL)
              )
            )
            OR public.is_campaign_eligible(c.id, auth.uid())
          )
      )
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

-- ----------------------------------------------------------------------------
-- 3. Prevent Activity / Rule Swapping on Revision Resubmission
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
-- 4. Enforce Campaign Visibility When p_campaign_id IS NULL in Leaderboard RPC
-- ----------------------------------------------------------------------------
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
      AND (
        p_campaign_id IS NOT NULL
        OR public.current_user_has_role('ADMIN')
        OR public.current_user_has_role('MANAGEMENT')
        OR (
          public.current_user_has_role('REVIEWER')
          AND (
            c.target_region_id IS NULL
            OR public.current_user_can_review_scope(c.target_region_id, NULL)
          )
        )
        OR public.is_campaign_eligible(c.id, auth.uid())
      )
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

COMMIT;
