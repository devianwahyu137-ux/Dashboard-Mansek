-- Phase 03: Atomic review, campaign lifecycle, corrections, live leaderboard RPC, rewards

BEGIN;

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS review_deadline_at timestamptz,
  ADD COLUMN IF NOT EXISTS finalized_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.campaigns
  DROP CONSTRAINT IF EXISTS campaigns_status_check,
  ADD CONSTRAINT campaigns_status_check
    CHECK (status IN ('draft', 'active', 'paused', 'closed', 'finalized', 'archived'));

UPDATE public.campaigns
SET review_deadline_at = COALESCE(review_deadline_at, ends_at)
WHERE review_deadline_at IS NULL;

-- Ensure employees and reviewers can view finalized campaigns and rankings
DROP POLICY IF EXISTS campaigns_select_scoped ON public.campaigns;
CREATE POLICY campaigns_select_scoped ON public.campaigns
  FOR SELECT TO authenticated
  USING (
    public.current_user_has_role('ADMIN')
    OR public.current_user_has_role('MANAGEMENT')
    OR (
      public.is_active_profile()
      AND status IN ('active', 'closed', 'finalized')
      AND (
        public.current_user_has_role('REVIEWER')
        OR public.is_campaign_eligible(id, auth.uid())
      )
    )
  );

ALTER TABLE public.point_rules
  ADD COLUMN IF NOT EXISTS rule_type text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS rounding_mode text NOT NULL DEFAULT 'nearest_integer',
  ADD COLUMN IF NOT EXISTS max_claim_quantity numeric(14, 2),
  ADD COLUMN IF NOT EXISTS claim_frequency_limit integer;

ALTER TABLE public.point_rules
  DROP CONSTRAINT IF EXISTS point_rules_rule_type_check,
  ADD CONSTRAINT point_rules_rule_type_check
    CHECK (
      rule_type IN (
        'fixed',
        'points_per_quantity',
        'threshold',
        'milestone',
        'authorized_bonus',
        'authorized_penalty',
        'correction'
      )
    );

ALTER TABLE public.point_rules
  DROP CONSTRAINT IF EXISTS point_rules_rounding_mode_check,
  ADD CONSTRAINT point_rules_rounding_mode_check
    CHECK (rounding_mode IN ('nearest_integer', 'floor', 'ceiling'));

ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS duplicate_key text;

CREATE INDEX IF NOT EXISTS idx_submissions_duplicate_key
  ON public.submissions(user_id, campaign_id, activity_id, duplicate_key)
  WHERE duplicate_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_awards_user_reward_campaign
  ON public.reward_awards(reward_id, campaign_id, user_id)
  WHERE campaign_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.calculate_submission_points(p_submission_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_quantity numeric;
  v_points integer;
  v_threshold record;
  v_milestones jsonb;
BEGIN
  SELECT
    s.declared_metric_value,
    pr.base_points,
    pr.max_points,
    pr.rule_type,
    pr.rounding_mode,
    pr.rule_config,
    pr.max_claim_quantity
  INTO v_row
  FROM public.submissions s
  JOIN public.point_rules pr ON pr.id = s.point_rule_id
  WHERE s.id = p_submission_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission or point rule not found.';
  END IF;

  v_quantity := COALESCE(v_row.declared_metric_value, 0);
  v_points := v_row.base_points;

  IF v_row.rule_type = 'points_per_quantity' THEN
    v_points := CASE
      WHEN COALESCE(v_row.rounding_mode, 'nearest_integer') = 'floor'
        THEN floor(v_quantity * COALESCE((v_row.rule_config->>'points_per_unit')::numeric, 0))::integer
      WHEN v_row.rounding_mode = 'ceiling'
        THEN ceiling(v_quantity * COALESCE((v_row.rule_config->>'points_per_unit')::numeric, 0))::integer
      ELSE round(v_quantity * COALESCE((v_row.rule_config->>'points_per_unit')::numeric, 0))::integer
    END;
  ELSIF v_row.rule_type IN ('threshold', 'milestone') THEN
    v_points := v_row.base_points;
    v_milestones := CASE
      WHEN jsonb_typeof(v_row.rule_config->'milestones') = 'array'
        THEN v_row.rule_config->'milestones'
      ELSE '[]'::jsonb
    END;
    FOR v_threshold IN
      SELECT threshold, points
      FROM jsonb_to_recordset(v_milestones) AS x(threshold numeric, points integer)
      WHERE threshold <= v_quantity
      ORDER BY threshold DESC
      LIMIT 1
    LOOP
      v_points := v_threshold.points;
    END LOOP;
  ELSIF v_row.rule_type = 'authorized_bonus' THEN
    v_points := v_row.base_points;
  ELSIF v_row.rule_type = 'authorized_penalty' THEN
    v_points := 0;
  END IF;

  IF v_row.max_claim_quantity IS NOT NULL AND v_quantity > v_row.max_claim_quantity THEN
    RAISE EXCEPTION 'Declared quantity exceeds configured maximum claim quantity.';
  END IF;

  v_points := GREATEST(0, LEAST(v_points, v_row.max_points));
  RETURN v_points;
END;
$$;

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
  v_existing_review record;
  v_category_id uuid;
  v_points integer;
  v_review_id uuid;
  v_ledger_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected', 'revision_requested') THEN
    RAISE EXCEPTION 'Invalid review decision.';
  END IF;
  IF p_notes IS NULL OR length(trim(p_notes)) < 3 THEN
    RAISE EXCEPTION 'Review reason is required.';
  END IF;

  -- Idempotent short-circuit if same idempotency_key already completed
  SELECT id, decision, COALESCE(points_decided, 0) AS points_decided
    INTO v_existing_review
  FROM public.submission_reviews
  WHERE submission_id = p_submission_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'submissionId', p_submission_id,
      'status', v_existing_review.decision,
      'points', v_existing_review.points_decided
    );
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
  IF NOT public.current_user_has_role('ADMIN')
     AND NOT public.current_user_can_review_scope(v_submission.region_id, v_submission.team_id)
  THEN
    RAISE EXCEPTION 'Reviewer is outside the authorized regional/team scope.';
  END IF;
  IF v_submission.status NOT IN ('submitted', 'under_review') THEN
    RAISE EXCEPTION 'Submission is not pending review.';
  END IF;

  IF p_decision = 'approved' THEN
    v_points := public.calculate_submission_points(p_submission_id);
  ELSE
    v_points := 0;
  END IF;

  INSERT INTO public.submission_reviews(
    submission_id, reviewer_id, decision, points_decided, notes, idempotency_key
  ) VALUES (
    p_submission_id,
    auth.uid(),
    p_decision,
    CASE WHEN p_decision = 'approved' THEN v_points ELSE NULL END,
    p_notes,
    p_idempotency_key
  )
  RETURNING id INTO v_review_id;

  IF p_decision = 'approved' THEN
    IF v_points <= 0 THEN
      RAISE EXCEPTION 'Approved points must be greater than zero.';
    END IF;

    UPDATE public.submissions
    SET status = 'approved', awarded_points = v_points, reviewed_at = now(), updated_at = now()
    WHERE id = p_submission_id;

    SELECT category_id INTO v_category_id
    FROM public.activities
    WHERE id = v_submission.activity_id;

    INSERT INTO public.point_ledger(
      user_id, campaign_id, region_id, category_id, submission_id, submission_review_id,
      entry_type, points_delta, reason, idempotency_key, created_by
    ) VALUES (
      v_submission.user_id,
      v_submission.campaign_id,
      v_submission.region_id,
      v_category_id,
      p_submission_id,
      v_review_id,
      'submission_award',
      v_points,
      'Verified submission approval: ' || p_notes,
      'approval-' || p_idempotency_key,
      auth.uid()
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING id INTO v_ledger_id;

    INSERT INTO public.notifications(
      user_id, type, title, body, entity_type, entity_id, is_read
    ) VALUES (
      v_submission.user_id,
      'submission_approved',
      'Pengajuan Pencapaian Disetujui',
      'Pengajuan Anda memperoleh ' || v_points || ' poin terverifikasi.',
      'submission',
      p_submission_id,
      false
    );
  ELSE
    UPDATE public.submissions
    SET status = p_decision, reviewed_at = now(), updated_at = now()
    WHERE id = p_submission_id;

    INSERT INTO public.notifications(
      user_id, type, title, body, entity_type, entity_id, is_read
    ) VALUES (
      v_submission.user_id,
      'submission_' || p_decision,
      CASE p_decision
        WHEN 'rejected' THEN 'Pengajuan Pencapaian Ditolak'
        ELSE 'Pengajuan Pencapaian Perlu Revisi'
      END,
      p_notes,
      'submission',
      p_submission_id,
      false
    );
  END IF;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);
  INSERT INTO public.audit_logs(
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(),
    CASE WHEN public.current_user_has_role('ADMIN') THEN 'ADMIN' ELSE 'REVIEWER' END,
    'submission.review.' || p_decision,
    'submission',
    p_submission_id,
    v_submission.region_id,
    jsonb_build_object(
      'idempotencyKey', p_idempotency_key,
      'points', CASE WHEN p_decision = 'approved' THEN v_points ELSE 0 END,
      'ledgerId', v_ledger_id,
      'note', p_notes
    )
  );
  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'submissionId', p_submission_id,
    'status', p_decision,
    'points', CASE WHEN p_decision = 'approved' THEN v_points ELSE 0 END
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
  v_reversal public.point_ledger%ROWTYPE;
  v_delta integer;
  v_region_id uuid;
  v_entry_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only an active administrator may adjust the point ledger.';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'Adjustment reason is required.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id AND status = 'active';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active participant profile not found.';
  END IF;

  IF p_reverses_entry_id IS NOT NULL THEN
    SELECT * INTO v_reversal FROM public.point_ledger WHERE id = p_reverses_entry_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Ledger entry to reverse not found.';
    END IF;
    v_delta := -v_reversal.points_delta;
    v_region_id := v_reversal.region_id;
  ELSE
    IF p_delta = 0 THEN
      RAISE EXCEPTION 'Ledger delta cannot be zero.';
    END IF;
    v_delta := p_delta;
    v_region_id := v_profile.region_id;
  END IF;

  IF v_region_id IS NULL THEN
    RAISE EXCEPTION 'Participant profile requires a valid region_id for ledger entries.';
  END IF;

  INSERT INTO public.point_ledger(
    user_id, campaign_id, region_id, category_id, entry_type, points_delta,
    reason, reverses_entry_id, idempotency_key, created_by
  ) VALUES (
    COALESCE(v_reversal.user_id, p_user_id),
    COALESCE(v_reversal.campaign_id, p_campaign_id),
    v_region_id,
    COALESCE(v_reversal.category_id, p_category_id),
    CASE WHEN p_reverses_entry_id IS NULL THEN 'admin_adjustment' ELSE 'reversal' END,
    v_delta,
    p_reason,
    p_reverses_entry_id,
    p_idempotency_key,
    auth.uid()
  )
  RETURNING id INTO v_entry_id;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);
  INSERT INTO public.audit_logs(
    actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN',
    CASE WHEN p_reverses_entry_id IS NULL THEN 'ledger.admin_adjustment' ELSE 'ledger.reversal' END,
    'point_ledger', v_entry_id, v_region_id,
    jsonb_build_object('userId', p_user_id, 'campaignId', p_campaign_id, 'delta', v_delta,
      'reason', p_reason, 'reversesEntryId', p_reverses_entry_id)
  );
  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object('ok', true, 'ledgerId', v_entry_id, 'delta', v_delta);
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_campaign(p_campaign_id uuid, p_snapshot_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_snapshot_count integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.current_user_has_role('ADMIN') THEN
    RAISE EXCEPTION 'Only an active administrator may finalize campaigns.';
  END IF;

  UPDATE public.campaigns
  SET status = 'finalized', finalized_at = now(), updated_at = now()
  WHERE id = p_campaign_id
    AND status IN ('closed', 'active');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign is not eligible for finalization.';
  END IF;

  INSERT INTO public.leaderboard_snapshots(
    campaign_id, scope_type, region_id, category_id, user_id,
    rank_position, total_points, approved_submission_count, snapshot_key
  )
  SELECT
    p_campaign_id,
    'master_overall',
    NULL,
    NULL,
    ledger.user_id,
    row_number() OVER (
      ORDER BY sum(ledger.points_delta) DESC,
      count(*) FILTER (WHERE ledger.entry_type = 'submission_award') DESC,
      min(ledger.created_at) ASC,
      ledger.user_id ASC
    )::integer,
    sum(ledger.points_delta)::integer,
    count(*) FILTER (WHERE ledger.entry_type = 'submission_award')::integer,
    p_snapshot_key
  FROM public.point_ledger ledger
  WHERE ledger.campaign_id = p_campaign_id
  GROUP BY ledger.user_id
  HAVING sum(ledger.points_delta) > 0
  ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

  GET DIAGNOSTICS v_snapshot_count = ROW_COUNT;

  INSERT INTO public.leaderboard_snapshots(
    campaign_id, scope_type, region_id, category_id, user_id,
    rank_position, total_points, approved_submission_count, snapshot_key
  )
  SELECT p_campaign_id, 'category', NULL, ledger.category_id, ledger.user_id,
    row_number() OVER (
      PARTITION BY ledger.category_id
      ORDER BY sum(ledger.points_delta) DESC,
      count(*) FILTER (WHERE ledger.entry_type = 'submission_award') DESC,
      min(ledger.created_at) ASC,
      ledger.user_id ASC
    )::integer,
    sum(ledger.points_delta)::integer,
    count(*) FILTER (WHERE ledger.entry_type = 'submission_award')::integer,
    p_snapshot_key
  FROM public.point_ledger ledger
  WHERE ledger.campaign_id = p_campaign_id AND ledger.category_id IS NOT NULL
  GROUP BY ledger.category_id, ledger.user_id
  HAVING sum(ledger.points_delta) > 0
  ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

  INSERT INTO public.leaderboard_snapshots(
    campaign_id, scope_type, region_id, category_id, user_id,
    rank_position, total_points, approved_submission_count, snapshot_key
  )
  SELECT p_campaign_id, 'regional', ledger.region_id, NULL, ledger.user_id,
    row_number() OVER (
      PARTITION BY ledger.region_id
      ORDER BY sum(ledger.points_delta) DESC,
      count(*) FILTER (WHERE ledger.entry_type = 'submission_award') DESC,
      min(ledger.created_at) ASC,
      ledger.user_id ASC
    )::integer,
    sum(ledger.points_delta)::integer,
    count(*) FILTER (WHERE ledger.entry_type = 'submission_award')::integer,
    p_snapshot_key
  FROM public.point_ledger ledger
  WHERE ledger.campaign_id = p_campaign_id
  GROUP BY ledger.region_id, ledger.user_id
  HAVING sum(ledger.points_delta) > 0
  ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);
  INSERT INTO public.audit_logs(
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), 'ADMIN', 'campaign.finalized', 'campaign', p_campaign_id,
    jsonb_build_object('snapshotKey', p_snapshot_key, 'snapshotCount', v_snapshot_count)
  );
  PERFORM set_config('app.rpc_context', '', true);

  RETURN jsonb_build_object('ok', true, 'campaignId', p_campaign_id, 'snapshotCount', v_snapshot_count);
END;
$$;

-- Safe live leaderboard aggregation RPC (never exposes raw ledger rows of other employees)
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
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_profile() THEN
    RAISE EXCEPTION 'Authenticated active profile required.';
  END IF;

  IF p_scope_type NOT IN ('master_overall', 'regional', 'category') THEN
    RAISE EXCEPTION 'Invalid leaderboard scope.';
  END IF;

  SELECT p.region_id INTO v_viewer_region
  FROM public.profiles p
  WHERE p.id = auth.uid();

  -- Regional scope check for non-admin/non-management callers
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

REVOKE ALL ON FUNCTION public.calculate_submission_points(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.process_submission_review(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_adjust_point_ledger(uuid, uuid, uuid, integer, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finalize_campaign(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_campaign_leaderboard(uuid, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.calculate_submission_points(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.process_submission_review(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_point_ledger(uuid, uuid, uuid, integer, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_campaign(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_campaign_leaderboard(uuid, text, uuid, uuid) TO authenticated;

COMMIT;
