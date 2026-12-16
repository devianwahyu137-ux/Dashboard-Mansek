-- Finalization V2.1 Sprint 03 live SQL security & edge-case assertions.
-- Run against LOCAL Supabase only after `supabase db reset`:
--   docker exec -i supabase_db_area3-performance-hub psql -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/sql/verify_v21_sprint03_live.sql
-- Runs cleanly inside an isolated transaction and rolls back.
BEGIN;

-- 1. Scoped REVIEWER cannot bypass process_submission_review via direct PostgREST UPDATE on submissions (P1 fix).
DO $$
DECLARE v_rows int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  BEGIN
    UPDATE public.submissions
    SET status = 'withdrawn'
    WHERE id = '90000000-0000-4000-8000-000000000002';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      RAISE EXCEPTION 'SECURITY FAIL: reviewer updated submission directly (%)', v_rows;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  BEGIN
    UPDATE public.submissions
    SET status = 'submitted'
    WHERE id = '90000000-0000-4000-8000-000000000004';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      RAISE EXCEPTION 'SECURITY FAIL: reviewer forced revision submission directly (%)', v_rows;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 2. Future WIB activity occurrence date cannot be submitted by authenticated employee.
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  BEGIN
    INSERT INTO public.submissions (
      campaign_id, activity_id, point_rule_id, user_id, region_id, team_id,
      idempotency_key, title, description, occurred_at, claimed_points, awarded_points, status
    ) VALUES (
      '50000000-0000-4000-8000-000000000001',
      '70000000-0000-4000-8000-000000000002',
      '80000000-0000-4000-8000-000000000002',
      '40000000-0000-4000-8000-000000000004',
      '10000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000001',
      'sprint03-future-date-01',
      'Future Date Claim',
      'Should fail future WIB date check',
      (now() + interval '3 days'),
      50,
      0,
      'submitted'
    );
    RAISE EXCEPTION 'SECURITY FAIL: future occurrence date accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 3. Rank-based reward cannot be assigned on non-finalized campaign even if requires_finalized_campaign = false (P2 fix).
INSERT INTO public.rewards (
  id, campaign_id, code, title, description, reward_type,
  min_points_required, max_rank_required, requires_finalized_campaign, quota, is_placeholder_demo, is_active, created_by
) VALUES (
  'c0000000-0000-4000-8000-0000000000e3',
  '50000000-0000-4000-8000-000000000001',
  'S3_RANK_NONFINAL', 'Rank Without Flag', 'Edge test', 'recognition',
  0, 3, false, 3, true, true, '40000000-0000-4000-8000-000000000001'
);

DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
  BEGIN
    INSERT INTO public.reward_awards (
      reward_id, campaign_id, user_id, region_id, status, awarded_by, notes
    ) VALUES (
      'c0000000-0000-4000-8000-0000000000e3',
      '50000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000004',
      '10000000-0000-4000-8000-000000000001',
      'awarded',
      '40000000-0000-4000-8000-000000000001',
      'Should fail on active campaign'
    );
    RAISE EXCEPTION 'SECURITY FAIL: rank reward granted on non-finalized campaign';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 4. Suspended participant is excluded consistently from single-campaign get_campaign_leaderboard (P2 fix).
UPDATE public.profiles SET status = 'suspended' WHERE id = '40000000-0000-4000-8000-000000000004';
DO $$
DECLARE v_cnt int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
  SELECT count(*) INTO v_cnt
  FROM public.get_campaign_leaderboard('50000000-0000-4000-8000-000000000001', 'master_overall', NULL, NULL)
  WHERE user_id = '40000000-0000-4000-8000-000000000004';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: suspended user appeared on campaign leaderboard (%)', v_cnt;
  END IF;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;
UPDATE public.profiles SET status = 'active' WHERE id = '40000000-0000-4000-8000-000000000004';

-- 5. Cross-region unauthorized review & reviewer self-approval & Management write attempts fail cleanly.
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  -- Kalimantan submission reviewed by Jabar Reviewer (Dimas)
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  BEGIN
    PERFORM public.process_submission_review(
      '90000000-0000-4000-8000-000000000007', 'approved', 'Cross-region bypass check', 's3-xreg-01'
    );
    RAISE EXCEPTION 'SECURITY FAIL: Jabar reviewer reviewed Kalimantan claim';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  -- Management user attempts admin RPC
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  BEGIN
    PERFORM public.admin_adjust_point_ledger(
      '40000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000001', NULL, 25, 'Mgmt tamper test', NULL
    );
    RAISE EXCEPTION 'SECURITY FAIL: MANAGEMENT invoked admin_adjust_point_ledger';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

SELECT 'V21_SPRINT03_ALL_SQL_ASSERTIONS_PASSED' AS v21_sprint03_result;
ROLLBACK;
