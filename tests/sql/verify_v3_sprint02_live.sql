-- V3 Sprint 02 Live SQL Security, Concurrency, KPI & Gamification Regression Suite
-- Run against LOCAL Supabase only after `supabase db reset`:
--   docker exec -i supabase_db_area3-performance-hub psql -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/sql/verify_v3_sprint02_live.sql
-- Runs cleanly inside an isolated transaction and rolls back.
BEGIN;

-- 1. Pure EMPLOYEE (Sinta) cannot read or mutate Command Center tables/RPCs.
DO $$
DECLARE v_cnt int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}', true);

  SELECT count(*) INTO v_cnt FROM public.cc_programs;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: pure EMPLOYEE read % Command Center programs', v_cnt;
  END IF;

  BEGIN
    PERFORM public.cc_update_program_status(
      'a3000000-0000-4000-8000-000000000001', 'JABAR_JUARA', 'approved', 'Unauthorized employee', '', 1
    );
    RAISE EXCEPTION 'SECURITY FAIL: pure EMPLOYEE mutated Command Center status';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- 2. MANAGEMENT-only (Nadia) is strictly read-only across Command Center & cannot be escalated.
DO $$
DECLARE v_cnt int;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated"}', true);

  SELECT count(*) INTO v_cnt FROM public.cc_programs;
  IF v_cnt < 10 THEN
    RAISE EXCEPTION 'SECURITY FAIL: MANAGEMENT should read Command Center programs (got %)', v_cnt;
  END IF;

  BEGIN
    PERFORM public.cc_update_program_status(
      'a3000000-0000-4000-8000-000000000001', 'JABAR_JUARA', 'open', 'Mgmt tamper', '', 1
    );
    RAISE EXCEPTION 'SECURITY FAIL: MANAGEMENT mutated status';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.cc_update_kpi_observation('pre_eligible_margin', 'JABAR_JUARA', 99, 'manual', 'Mgmt tamper', 1);
    RAISE EXCEPTION 'SECURITY FAIL: MANAGEMENT mutated KPI';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  BEGIN
    INSERT INTO public.cc_radar_archives (archive_key, item_title, archive_kind, reason)
    VALUES ('mgmt-illegal', 'Illegal', 'rule', 'manual');
    RAISE EXCEPTION 'SECURITY FAIL: MANAGEMENT inserted radar archive';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
END $$;

-- Admin cannot grant PIC or manager to Management-only account (Nadia)
DO $$
BEGIN
  BEGIN
    INSERT INTO public.cc_user_permissions (user_id, access_level, region_id, is_active)
    VALUES ('40000000-0000-4000-8000-000000000002', 'pic', NULL, true);
    RAISE EXCEPTION 'SECURITY FAIL: Management-only account was granted PIC write level';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;
END $$;

-- 3. Scoped PIC (Dimas: REVIEWER + EMPLOYEE + PIC Jabar) enforces regional boundaries, anti-self-approval & non-escalation.
DO $$
DECLARE
  v_ledger_before int;
  v_ledger_after int;
  v_subs_before int;
  v_subs_after int;
  v_res jsonb;
BEGIN
  SELECT count(*) INTO v_ledger_before FROM public.point_ledger;
  SELECT count(*) INTO v_subs_before FROM public.submissions;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

  -- Cannot approve own pending item (a3000000-...0002 JABAR_JUARA was set pending by Dimas)
  BEGIN
    PERFORM public.cc_update_program_status(
      'a3000000-0000-4000-8000-000000000002', 'JABAR_JUARA', 'approved', 'Self approve test', '', 1
    );
    RAISE EXCEPTION 'SECURITY FAIL: PIC self-approved own pending operational status';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  -- Cannot edit cross-region (Jateng DIY), AREA_3, or BUDDY
  BEGIN
    PERFORM public.cc_update_program_status(
      'a3000000-0000-4000-8000-000000000001', 'JATENG_DIY', 'approved', 'Cross-region bypass', '', 1
    );
    RAISE EXCEPTION 'SECURITY FAIL: Jabar PIC edited Jateng DIY';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.cc_update_program_status(
      'a3000000-0000-4000-8000-000000000003', 'AREA_3', 'approved', 'Area bypass', '', 1
    );
    RAISE EXCEPTION 'SECURITY FAIL: Jabar PIC edited AREA_3 without allow_area_scope';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  -- Cannot update KPI of Jateng DIY or KPI targets
  BEGIN
    PERFORM public.cc_update_kpi_observation('pre_eligible_margin', 'JATENG_DIY', 12, 'manual', 'Cross-region KPI', 1);
    RAISE EXCEPTION 'SECURITY FAIL: Jabar PIC updated Jateng DIY KPI';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.cc_update_kpi_target('pre_eligible_margin', 'JABAR_JUARA', 10, 1);
    RAISE EXCEPTION 'SECURITY FAIL: PIC updated monthly KPI target';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'SECURITY FAIL%' THEN RAISE; END IF;
  END;

  -- Valid scoped Jabar PIC update succeeds and bumps version from 1 -> 2
  v_res := public.cc_update_program_status(
    'a3000000-0000-4000-8000-000000000008', 'JABAR_JUARA', 'pending', 'Verifikasi berkas cabang selesai', 'REF-PIC-01', 1
  );
  IF (v_res ->> 'version')::int <> 2 THEN
    RAISE EXCEPTION 'LOGIC FAIL: expected version 2 after update, got %', v_res;
  END IF;

  -- Stale version (1) fails cleanly with CONFLICT_VERSION
  BEGIN
    PERFORM public.cc_update_program_status(
      'a3000000-0000-4000-8000-000000000008', 'JABAR_JUARA', 'revision', 'Stale write', '', 1
    );
    RAISE EXCEPTION 'CONCURRENCY FAIL: stale version 1 overwrite was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'CONFLICT_VERSION%' THEN
      RAISE EXCEPTION 'Expected CONFLICT_VERSION error, got: %', SQLERRM;
    END IF;
  END;

  -- Valid scoped Jabar KPI update succeeds (version 1 -> 2)
  v_res := public.cc_update_kpi_observation('pre_eligible_margin', 'JABAR_JUARA', 8, 'manual', 'Update Jabar PIC', 1);
  IF (v_res ->> 'version')::int <> 2 THEN
    RAISE EXCEPTION 'LOGIC FAIL: expected KPI version 2, got %', v_res;
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_ledger_after FROM public.point_ledger;
  SELECT count(*) INTO v_subs_after FROM public.submissions;
  IF v_ledger_after <> v_ledger_before OR v_subs_after <> v_subs_before THEN
    RAISE EXCEPTION 'COUPLING FAIL: Command Center updates touched point_ledger or submissions';
  END IF;
END $$;

-- 4. ADMIN (Raka) can approve Dimas's pending operational status, capture centralized KPI snapshot, & import synthetic legacy items.
DO $$
DECLARE
  v_snap jsonb;
  v_imp1 jsonb;
  v_imp2 jsonb;
  v_hist_cnt int;
  v_ledger_before int;
  v_ledger_after int;
BEGIN
  SELECT count(*) INTO v_ledger_before FROM public.point_ledger;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

  PERFORM public.cc_update_program_status(
    'a3000000-0000-4000-8000-000000000002', 'JABAR_JUARA', 'approved', 'Disetujui Admin', 'REF-ADM-01', 1
  );

  SELECT count(*) INTO v_hist_cnt
  FROM public.cc_program_status_history
  WHERE program_id = 'a3000000-0000-4000-8000-000000000002'
    AND scope_code = 'JABAR_JUARA'
    AND new_status = 'approved';
  IF v_hist_cnt < 1 THEN
    RAISE EXCEPTION 'AUDIT FAIL: status history row missing after update';
  END IF;

  v_snap := public.cc_capture_kpi_snapshot('2026-12', 'manual', 'Verifikasi snapshot terpusat');
  IF NOT COALESCE((v_snap ->> 'ok')::boolean, false) THEN
    RAISE EXCEPTION 'KPI FAIL: snapshot capture failed';
  END IF;

  -- Legacy import batch creates new synthetic item, second run skips duplicate cleanly
  v_imp1 := public.cc_import_legacy_batch('[{"portfolioCode":"trader","importKey":"trader:uji impor sintetis","title":"Uji Impor Sintetis","statuses":{"JABAR_JUARA":"open","JATENG_DIY":"na","KALIMANTAN":"na","BUDDY":"na","AREA_3":"na"}}]'::jsonb);
  IF (v_imp1 ->> 'createdCount')::int <> 1 THEN
    RAISE EXCEPTION 'IMPORT FAIL: expected 1 created item, got %', v_imp1;
  END IF;

  v_imp2 := public.cc_import_legacy_batch('[{"portfolioCode":"trader","importKey":"trader:uji impor sintetis","title":"Uji Impor Sintetis","statuses":{"JABAR_JUARA":"open","JATENG_DIY":"na","KALIMANTAN":"na","BUDDY":"na","AREA_3":"na"}}]'::jsonb);
  IF (v_imp2 ->> 'skippedDuplicates')::int <> 1 THEN
    RAISE EXCEPTION 'IMPORT FAIL: expected duplicate skipped on repeat import, got %', v_imp2;
  END IF;

  -- Gamification regression: duplicate approval / duplicate point award blocked
  PERFORM public.process_submission_review(
    '90000000-0000-4000-8000-000000000002', 'approved', 'Approve pending claim', 'v3-reg-dup-1'
  );
  BEGIN
    PERFORM public.process_submission_review(
      '90000000-0000-4000-8000-000000000002', 'approved', 'Duplicate approval check', 'v3-reg-dup-2'
    );
    RAISE EXCEPTION 'GAMIFICATION FAIL: duplicate approval succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'GAMIFICATION FAIL%' THEN RAISE; END IF;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_ledger_after FROM public.point_ledger;
  IF v_ledger_after <> v_ledger_before + 1 THEN
    RAISE EXCEPTION 'GAMIFICATION FAIL: expected +1 ledger row from 1 approved claim, got delta %', v_ledger_after - v_ledger_before;
  END IF;
END $$;

SELECT 'V3_SPRINT02_ALL_SQL_ASSERTIONS_PASSED' AS v3_sprint02_result;
ROLLBACK;
