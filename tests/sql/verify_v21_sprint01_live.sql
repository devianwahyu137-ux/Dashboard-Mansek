-- Finalization V2.1 Sprint 01 live SQL security & integrity assertions.
-- Run against LOCAL Supabase only:
--   docker exec -i supabase_db_area3-performance-hub psql -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/sql/verify_v21_sprint01_live.sql
-- Runs cleanly inside an isolated transaction and rolls back.
BEGIN;

-- 1. Self-ADMIN / last-ADMIN role_id swap bypass on public.user_roles is blocked.
DO $$
DECLARE
  v_admin_ur_id uuid;
  v_emp_role_id uuid := '30000000-0000-4000-8000-000000000001';
BEGIN
  SELECT ur.id INTO v_admin_ur_id
  FROM public.user_roles ur
  JOIN public.roles r ON r.id = ur.role_id
  WHERE ur.user_id = '40000000-0000-4000-8000-000000000001'
    AND r.code = 'ADMIN'
    AND ur.is_active = true
  LIMIT 1;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
  BEGIN
    UPDATE public.user_roles SET role_id = v_emp_role_id WHERE id = v_admin_ur_id;
    RAISE EXCEPTION 'SECURITY FAIL: ADMIN swapped own role_id without deactivation';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 2. Revoking EMPLOYEE role blocks owner submission UPDATE even while profile remains active.
UPDATE public.user_roles
SET is_active = false
WHERE user_id = '40000000-0000-4000-8000-000000000004'
  AND role_id = '30000000-0000-4000-8000-000000000001';

DO $$
DECLARE v_rows int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  UPDATE public.submissions SET title = 'Should be denied' WHERE id = '90000000-0000-4000-8000-000000000004';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: user without EMPLOYEE role updated submission (% rows)', v_rows;
  END IF;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

UPDATE public.user_roles
SET is_active = true
WHERE user_id = '40000000-0000-4000-8000-000000000004'
  AND role_id = '30000000-0000-4000-8000-000000000001';

-- 3. Non-admin reviewer cannot tamper with reviewed_at or duplicate_key on pending claims.
DO $$
DECLARE v_rows int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  BEGIN
    UPDATE public.submissions SET reviewed_at = now() WHERE id = '90000000-0000-4000-8000-000000000002';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      RAISE EXCEPTION 'SECURITY FAIL: reviewer updated reviewed_at directly (% rows)', v_rows;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 4. process_submission_review blocks approval for deactivated submission owners.
UPDATE public.profiles SET status = 'suspended' WHERE id = '40000000-0000-4000-8000-000000000004';
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  BEGIN
    PERFORM public.process_submission_review(
      '90000000-0000-4000-8000-000000000002',
      'approved',
      'Approving suspended user should fail',
      'v21-suspended-check-01'
    );
    RAISE EXCEPTION 'SECURITY FAIL: approved submission for suspended user';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;
UPDATE public.profiles SET status = 'active' WHERE id = '40000000-0000-4000-8000-000000000004';

-- 4b. Scoped REVIEWER (Dimas) CAN approve active eligible owner (Sinta) via process_submission_review,
-- while direct is_campaign_eligible(campaign, Sinta) probing by REVIEWER remains blocked.
DO $$
DECLARE
  v_probe boolean;
  v_rev jsonb;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

  SELECT public.is_campaign_eligible('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004')
  INTO v_probe;
  IF v_probe THEN
    RAISE EXCEPTION 'SECURITY FAIL: reviewer probed cross-user eligibility outside trusted RPC';
  END IF;

  v_rev := public.process_submission_review(
    '90000000-0000-4000-8000-000000000002',
    'approved',
    'Valid positive reviewer approval parity test',
    'v21-positive-rev-01'
  );
  IF COALESCE((v_rev->>'points')::int, 0) <> 50 THEN
    RAISE EXCEPTION 'Expected 50 approved points, got %', v_rev;
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 5. is_campaign_eligible hides existence of draft campaigns from non-admin non-trigger callers.
INSERT INTO public.campaigns (
  id, code, title, description, status, starts_at, ends_at, submission_deadline_at,
  eligibility_mode, is_placeholder_demo, created_by
) VALUES (
  '50000000-0000-4000-8000-0000000000d9',
  'V21_DRAFT_SECRET', 'Hidden Draft Campaign', 'Internal draft', 'draft',
  '2026-09-30T17:00:00Z', '2026-12-31T16:59:59Z', '2026-12-31T16:59:59Z',
  'open_all', true, '40000000-0000-4000-8000-000000000001'
);

DO $$
DECLARE v_eligible boolean;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  SELECT public.is_campaign_eligible('50000000-0000-4000-8000-0000000000d9', '40000000-0000-4000-8000-000000000004')
  INTO v_eligible;
  IF v_eligible THEN
    RAISE EXCEPTION 'SECURITY FAIL: employee probed draft campaign via is_campaign_eligible';
  END IF;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 6. Atomic activity+rule and point-rule versioning RPCs + finalized snapshot/reward rank parity.
DO $$
DECLARE
  v_res jsonb;
  v_act_id uuid;
  v_ver jsonb;
  v_active_cnt int;
  v_rank_reward_id uuid := 'c0000000-0000-4000-8000-0000000000d2';
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

  v_res := public.create_activity_with_rule(
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000002',
    'V21_ATOMIC_ACT',
    'Atomic Activity V21',
    'Testing atomic activity & rule RPC',
    false,
    NULL,
    'Rule v1',
    'fixed',
    'nearest_integer',
    50,
    100,
    NULL,
    NULL,
    '{"disclaimer":"TEST"}'::jsonb
  );
  v_act_id := (v_res->>'activityId')::uuid;

  v_ver := public.create_point_rule_version(
    v_act_id,
    'Rule v2',
    'points_per_quantity',
    'nearest_integer',
    25,
    250,
    10,
    NULL,
    '{"points_per_unit":25}'::jsonb
  );
  IF (v_ver->>'version')::int <> 2 THEN
    RAISE EXCEPTION 'Expected version 2, got %', v_ver;
  END IF;

  SELECT count(*) INTO v_active_cnt FROM public.point_rules WHERE activity_id = v_act_id AND is_active = true;
  IF v_active_cnt <> 1 THEN
    RAISE EXCEPTION 'Expected exactly 1 active rule after version update, found %', v_active_cnt;
  END IF;

  -- Finalize campaign, test snapshot immutability & latest-snapshot_key rank guard
  PERFORM public.finalize_campaign('50000000-0000-4000-8000-000000000001', 'v21-final-snap');

  BEGIN
    INSERT INTO public.leaderboard_snapshots (
      campaign_id, scope_type, user_id, rank_position, total_points, approved_submission_count, snapshot_key
    ) VALUES (
      '50000000-0000-4000-8000-000000000001', 'master_overall', '40000000-0000-4000-8000-000000000006',
      1, 9999, 10, 'tampered-final-snap'
    );
    RAISE EXCEPTION 'SECURITY FAIL: direct insert into finalized leaderboard_snapshots succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  INSERT INTO public.rewards (
    id, campaign_id, code, title, description, reward_type, max_rank_required,
    requires_finalized_campaign, quota, is_placeholder_demo, is_active, created_by
  ) VALUES (
    v_rank_reward_id, '50000000-0000-4000-8000-000000000001', 'V21_TOP1_TEST', 'Top 1 Recognition',
    'Top 1 test', 'recognition', 1, true, 1, true, true, '40000000-0000-4000-8000-000000000001'
  );

  -- Citra (0006) has 0 pts so rank > 1 in v21-final-snap; rank 1 reward must reject
  BEGIN
    INSERT INTO public.reward_awards (
      reward_id, campaign_id, user_id, region_id, status, awarded_by, notes, idempotency_key
    ) VALUES (
      v_rank_reward_id, '50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000006',
      '10000000-0000-4000-8000-000000000003', 'awarded', '40000000-0000-4000-8000-000000000001',
      'Should fail rank check', 'v21-rank-fail-01'
    );
    RAISE EXCEPTION 'SECURITY FAIL: unranked participant awarded top-1 reward';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

SELECT 'V21_SPRINT01_ALL_SQL_ASSERTIONS_PASSED' AS v21_sprint01_result;
ROLLBACK;