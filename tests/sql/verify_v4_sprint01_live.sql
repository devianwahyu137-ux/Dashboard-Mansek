-- V4 Sprint 01 Live SQL Verification Suite
-- Run against LOCAL Supabase only after `supabase db reset`:
--   docker exec -i supabase_db_area3-performance-hub psql -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/sql/verify_v4_sprint01_live.sql
-- Runs cleanly inside an isolated transaction and rolls back.
BEGIN;

-- 1. Negative point adjustment (-100) & historical approved_submission_count preserved in get_campaign_leaderboard.
DO $$
DECLARE
  v_pts bigint;
  v_approved bigint;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

  -- Admin records a negative manual adjustment (-100) on Sinta (existing +100 -> net 0, while 1 approved row remains in history)
  PERFORM public.admin_adjust_point_ledger(
    '40000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000001',
    NULL,
    -100,
    'V4 Sprint 01 negative adjustment & historical transaction check',
    'v4-neg-adj-01'
  );

  SELECT total_points, approved_submission_count INTO v_pts, v_approved
  FROM public.get_campaign_leaderboard('50000000-0000-4000-8000-000000000001', 'master_overall', NULL, NULL, true)
  WHERE user_id = '40000000-0000-4000-8000-000000000004';

  IF v_pts IS DISTINCT FROM 0 OR v_approved IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'LEADERBOARD FAIL: expected total_points=0 & approved_submission_count=1 for Sinta, got pts=% approved=%', v_pts, v_approved;
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 2. Dimas (REVIEWER Jabar + EMPLOYEE + PIC Jabar) sees Jabar queue claims under RLS,
--    is blocked from reviewing Kalimantan claims, and cannot self-approve own claim.
DO $$
DECLARE
  v_jabar_cnt int;
  v_kal_cnt int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

  SELECT count(*) INTO v_jabar_cnt
  FROM public.submissions
  WHERE id = '90000000-0000-4000-8000-000000000002'
    AND user_id <> auth.uid();

  IF v_jabar_cnt <> 1 THEN
    RAISE EXCEPTION 'RLS FAIL: Dimas could not read Jabar peer submission (got %)', v_jabar_cnt;
  END IF;

  SELECT count(*) INTO v_kal_cnt
  FROM public.submissions
  WHERE id = '90000000-0000-4000-8000-000000000007'
    AND user_id <> auth.uid();

  IF v_kal_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS FAIL: Dimas read Kalimantan submission outside Jabar scope (%)', v_kal_cnt;
  END IF;

  BEGIN
    PERFORM public.process_submission_review(
      '90000000-0000-4000-8000-000000000007', 'approved', 'Cross-region bypass check', 'v4-dimas-xreg'
    );
    RAISE EXCEPTION 'SECURITY FAIL: Dimas approved Kalimantan submission';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  -- Self-review block on Dimas own submission (90000000-...0006)
  BEGIN
    PERFORM public.process_submission_review(
      '90000000-0000-4000-8000-000000000006', 'approved', 'Self-approval check', 'v4-dimas-self'
    );
    RAISE EXCEPTION 'SECURITY FAIL: Dimas self-approved own submission';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

SELECT 'V4_SPRINT01_ALL_SQL_ASSERTIONS_PASSED' AS v4_sprint01_result;
ROLLBACK;
