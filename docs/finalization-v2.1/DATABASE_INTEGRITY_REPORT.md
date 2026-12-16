# DATABASE_INTEGRITY_REPORT.md — Schema, Ledger, RLS & Concurrency Audit (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01  
**Date:** 2026-12-16 (Asia/Jakarta)  
**Verified Against:** PostgreSQL 17 (Local OrbStack) after clean `supabase db reset` across all **9 migrations** (`202612140001`–`202612160001`) + `seed.sql`

---

## 1. Migration & Entity Baseline

- **Migrations Verified (`9` files):**
  1. `202612140001_initial_schema.sql` — 19 normalized tables + `v_user_point_balances` view (`WITH (security_invoker = true)`), append-only immutability triggers (`point_ledger`, `audit_logs`).
  2. `202612140002_rls_and_grants.sql` — Least-privilege table/function grants, `anon` zero grants, `ENABLE ROW LEVEL SECURITY` on all 19 tables.
  3. `202612140003_phase03_workflows.sql` — Configurable `rule_type`, deterministic `calculate_submission_points`, transactional RPCs, duplicate reward guard.
  4. `202612140004_phase04_indexes.sql` — Composite reporting indexes.
  5. `202612150001_sprint01_hardening.sql` — `app.rpc_context`, advisory claim-limit locks, rule formula immutability, unique `award:<submission_id>` ledger idempotency, reward integrity trigger.
  6. `202612150002_sprint04_optimization.sql` — Strict team-scoped reviewer check (`current_user_can_review_submission`), `DENSE_RANK()` leaderboard/finalization parity, `max_rank_required`, `FOR SHARE`/`FOR UPDATE` finalization locking, 7 composite indexes.
  7. `202612150003_sprint05_security_fixes.sql` — Revoked `campaign_eligible_participants` RPC exposure, draft confidentiality, revision `activity_id`/`point_rule_id` lock, global leaderboard campaign guard.
  8. `202612150004_sprint05_rpc_context_null_fix.sql` — `COALESCE` NULL-safe session variable checks.
  9. `202612160001_v21_sprint01_hardening.sql` _(NEW in V2.1)_ — Closes remaining role-swap, owner-role RLS, deactivated-owner approval, snapshot immutability, stale snapshot rank, atomic activity/rule creation, and draft-probing defects.

---

## 2. Point Ledger & Transactional Integrity Verification

- **Immutable Ledger:** `UPDATE` and `DELETE` on `point_ledger` and `audit_logs` are revoked at role grant level AND blocked unconditionally by `BEFORE UPDATE OR DELETE` trigger (`trg_point_ledger_immutable`, `trg_audit_logs_immutable`).
- **Pending vs. Approved Isolation:** Pending claims keep `awarded_points = 0` and produce zero `point_ledger` rows until `process_submission_review(..., 'approved', ...)` runs.
- **Exactly-Once & Concurrency Safety:**
  - `process_submission_review` locks the `submissions` row (`FOR UPDATE`), locks `campaigns` (`FOR SHARE`) against `finalize_campaign` (`FOR UPDATE`), acquires 64-bit `pg_advisory_xact_lock(hashtextextended(user_id || ':' || activity_id, 0))` for claim limits, inserts `submission_award` with deterministic `idempotency_key = 'award:' || p_submission_id::text` + unique partial index `uq_point_ledger_single_submission_award`.
  - Self-approval is rejected unconditionally for all users including `ADMIN`.
- **Reversals & Balance Floors (`admin_adjust_point_ledger`):**
  - Ledger entry types in DB: `'submission_award'`, `'admin_adjustment'`, `'reversal'`.
  - Reversals enforce exact `-points_delta`, block reversing a `'reversal'`, block double reversals (`reverses_entry_id` unique check), block admin self-reversals/self-adjustments, and enforce `balance >= 0` at both campaign level and (when `category_id` is set) category level.
  - **Observed Discrepancy / Policy Dependency (`OQ-07`):** Passing `p_category_id = NULL` on a negative `admin_adjustment` enforces the campaign-wide `>= 0` floor while skipping per-category balance checks; reversals leave `submissions.status = 'approved'` and `v_user_point_balances.award_count` unchanged (while `get_campaign_leaderboard` and `finalize_campaign` already exclude reversed awards from `approved_submission_count`).

---

## 3. Confirmed SQL & Application Fixes Applied in V2.1 Sprint 01

1. **`enforce_user_role_safety()` (`202612160001`):** Closed `UPDATE role_id` / `UPDATE user_id` bypass of self-ADMIN revocation and last-ADMIN retention checks.
2. **`submissions_update_scoped` RLS + `enforce_submission_integrity()` (`202612160001`):** Restored active `EMPLOYEE`/`ADMIN` role check on owner updates; protected `reviewed_at` & `duplicate_key`; added submit-time `claimed_points <= max_points` and `max_claim_quantity` trigger bounds.
3. **`process_submission_review()` (`202612160001`):** Blocked approval (`p_decision = 'approved'`) if submission owner became suspended/deactivated or campaign-ineligible.
4. **`enforce_reward_award_integrity()` & `assignRewardAction`:** Fixed stale interim `leaderboard_snapshots` rank lookup by filtering to the campaign's latest `snapshot_key`; blocked admins from updating fulfillment status of their own awards (`OLD.user_id = auth.uid()`).
5. **Finalized Locks & Atomic Governance RPCs (`202612160001` + `governance/actions.ts`):**
   - Replaced 2-step non-atomic activity+rule creation (whose `.delete()` rollback silently failed due to missing `DELETE` grant on `activities`) and non-atomic rule version creation with transactional RPCs `create_activity_with_rule` and `create_point_rule_version`.
   - Locked `activities` `UPDATE`, `point_rules` `INSERT`, and direct `leaderboard_snapshots` writes once campaign reaches `finalized` or `archived`.
   - Fixed `assignUserRoleAction` to reactivate previously revoked `user_roles` rows rather than hitting `23505` unique violation.
6. **Live SQL Suites Executed Post-Migration:**
   - `tests/sql/verify_sprint05_live.sql` -> **`SPRINT05_ALL_SQL_ASSERTIONS_PASSED`** (`exit 0`)
   - `tests/sql/verify_v21_sprint01_live.sql` -> **`V21_SPRINT01_ALL_SQL_ASSERTIONS_PASSED`** (`exit 0`)
   - `tests/integration/migrations.test.ts` -> Fixed broken `profiles` table slice check (`CREATE TABLE IF NOT EXISTS public.profiles`) and added V2.1 migration assertions (`12/12` pass).
