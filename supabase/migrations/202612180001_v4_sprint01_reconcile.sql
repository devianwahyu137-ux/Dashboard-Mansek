-- AREA 3 V4 Final — Sprint 01: Additive Leaderboard & Negative-Balance Reconciliation
-- Reconciles negative point balances and reversed zero-net ledger rows in
-- public.get_campaign_leaderboard without altering ledger immutability or RBAC.

BEGIN;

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
      AND p.status = 'active'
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
    HAVING COUNT(*) > 0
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
  WHERE (p_include_zero_eligible OR a.total_points > 0)
  ORDER BY rank_position ASC, a.first_award_at ASC NULLS LAST, a.user_id ASC
  LIMIT 500;
END;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_leaderboard(uuid, text, uuid, uuid, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_campaign_leaderboard(uuid, text, uuid, uuid, boolean)
  TO authenticated;

COMMIT;
