-- ============================================================================
-- Migration 0008 (Refinement V2 - Sprint 05): Fix NULL trusted-RPC flag
-- On a fresh DB session `current_setting('app.rpc_context', true)` is NULL, which made
-- `v_trusted_rpc` NULL and `NOT v_trusted_rpc` NULL, silently skipping integrity guards
-- (e.g. direct edits of submissions.awarded_points / locked payload fields).
-- Additive and idempotent: rewrites affected function bodies with COALESCE().
-- ============================================================================

BEGIN;

DO $$
DECLARE
  r record;
  v_def text;
  v_old constant text := 'current_setting(''app.rpc_context'', true) = ''area3_trusted_rpc''';
  v_new constant text := 'COALESCE(current_setting(''app.rpc_context'', true), '''') = ''area3_trusted_rpc''';
BEGIN
  FOR r IN
    SELECT p.oid
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND position(v_old IN p.prosrc) > 0
  LOOP
    v_def := replace(pg_get_functiondef(r.oid), v_old, v_new);
    EXECUTE v_def;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f' AND position(v_old IN p.prosrc) > 0
  ) THEN
    RAISE EXCEPTION 'rpc_context NULL-safety patch incomplete';
  END IF;
END $$;

-- Defense in depth: new sessions start with an empty (non-NULL) flag.
DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I SET app.rpc_context = %L', current_database(), '');
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped ALTER DATABASE default (insufficient privilege); function-level COALESCE already applied.';
END $$;

COMMIT;
