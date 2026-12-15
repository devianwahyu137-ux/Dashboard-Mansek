-- Sprint 05 live assertions. Run against LOCAL Supabase only after `supabase db reset`:
--   docker exec -i supabase_db_area3-performance-hub psql -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/sql/verify_sprint05_live.sql
-- Everything runs inside a transaction and is rolled back.
BEGIN;

-- 1. Seed demo states required for the mentor demonstration are present and consistent.
DO $$
DECLARE
  v_rev int; v_rej int; v_apr int; v_rvl int; v_neg int;
BEGIN
  SELECT count(*) INTO v_rev FROM public.submissions WHERE status = 'revision_requested';
  SELECT count(*) INTO v_rej FROM public.submissions WHERE status = 'rejected';
  SELECT count(*) INTO v_apr FROM public.submissions WHERE status = 'approved';
  SELECT count(*) INTO v_rvl FROM public.point_ledger WHERE entry_type = 'reversal' AND points_delta < 0;
  IF v_rev < 1 OR v_rej < 1 OR v_apr < 2 OR v_rvl < 1 THEN
    RAISE EXCEPTION 'Seed demo states missing: rev=% rej=% apr=% reversal=%', v_rev, v_rej, v_apr, v_rvl;
  END IF;
  -- Rejected / revision claims must never carry official points or ledger awards.
  IF EXISTS (SELECT 1 FROM public.submissions WHERE status IN ('rejected','revision_requested','submitted') AND awarded_points <> 0) THEN
    RAISE EXCEPTION 'Non-approved submission carries awarded points';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.point_ledger pl JOIN public.submissions s ON s.id = pl.submission_id
    WHERE pl.entry_type = 'submission_award' AND s.status NOT IN ('approved')
  ) THEN
    RAISE EXCEPTION 'Ledger award exists for non-approved submission';
  END IF;
  -- Balances must never be negative per user and campaign.
  SELECT count(*) INTO v_neg FROM (
    SELECT user_id, campaign_id FROM public.point_ledger GROUP BY 1,2 HAVING SUM(points_delta) < 0
  ) t;
  IF v_neg <> 0 THEN RAISE EXCEPTION 'Negative balances found: %', v_neg; END IF;
END $$;

-- 2. Internal helper function is no longer callable by authenticated clients (P1 fix).
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  BEGIN
    PERFORM * FROM public.campaign_eligible_participants('50000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'SECURITY FAIL: authenticated can enumerate campaign participants';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RESET ROLE;
END $$;

-- 3. Reviewers cannot read unsubmitted drafts (P2 fix).
INSERT INTO public.submissions (
  id, campaign_id, activity_id, point_rule_id, user_id, region_id, team_id,
  idempotency_key, title, description, occurred_at, claimed_points, awarded_points, status
) VALUES (
  '90000000-0000-4000-8000-0000000000d1',
  '50000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002',
  '80000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000004',
  '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
  'sprint05-draft-0001', 'Draft rahasia', 'Draft belum dikirim', '2026-12-13T04:00:00Z', 50, 0, 'draft'
);

DO $$
DECLARE v_cnt int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  SELECT count(*) INTO v_cnt FROM public.submissions WHERE id = '90000000-0000-4000-8000-0000000000d1';
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'SECURITY FAIL: reviewer can read draft (%)', v_cnt; END IF;
  RESET ROLE;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  SELECT count(*) INTO v_cnt FROM public.submissions WHERE id = '90000000-0000-4000-8000-0000000000d1';
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'Owner cannot read own draft (%)', v_cnt; END IF;
  RESET ROLE;
END $$;

-- 4. Employee cannot swap activity / point rule while resubmitting a revision (P2 fix).
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  BEGIN
    UPDATE public.submissions
    SET activity_id = '70000000-0000-4000-8000-000000000001',
        point_rule_id = '80000000-0000-4000-8000-000000000001',
        status = 'submitted'
    WHERE id = '90000000-0000-4000-8000-000000000004';
    RAISE EXCEPTION 'SECURITY FAIL: revision rule swap allowed';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
END $$;

-- 5. Legitimate revision resubmission (same rule) still works.
DO $$
DECLARE v_status text;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  UPDATE public.submissions SET description = 'Revisi dilengkapi', status = 'submitted'
  WHERE id = '90000000-0000-4000-8000-000000000004';
  SELECT status INTO v_status FROM public.submissions WHERE id = '90000000-0000-4000-8000-000000000004';
  IF v_status <> 'submitted' THEN RAISE EXCEPTION 'Revision resubmission failed: %', v_status; END IF;
  RESET ROLE;
END $$;

-- 5b. Direct tampering with official points / payload on a pending claim is blocked (fresh-session NULL flag fix).
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  BEGIN
    UPDATE public.submissions SET awarded_points = 50 WHERE id = '90000000-0000-4000-8000-000000000002';
    RAISE EXCEPTION 'SECURITY FAIL: employee edited awarded_points';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
END $$;

-- 6. Global leaderboard (no campaign id) only exposes campaigns the caller may see.
DO $$
DECLARE v_cnt int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
  SELECT count(*) INTO v_cnt FROM public.get_campaign_leaderboard(NULL, 'master_overall', NULL, NULL);
  IF v_cnt < 1 THEN RAISE EXCEPTION 'Global leaderboard returned no rows for eligible employee'; END IF;
  RESET ROLE;
END $$;

SELECT 'SPRINT05_ALL_SQL_ASSERTIONS_PASSED' AS sprint05_result;
ROLLBACK;
