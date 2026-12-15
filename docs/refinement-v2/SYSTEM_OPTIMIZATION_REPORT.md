# SYSTEM_OPTIMIZATION_REPORT.md — Sprint 04 Engine, Security & Query Hardening

**Sprint:** Refinement V2 — Sprint 04  
**Database Target:** Local OrbStack PostgreSQL 17 + Supabase Auth/PostgREST (`202612150002_sprint04_optimization.sql`)  
**Verification Basis:** Live SQL/RLS/RPC assertions (`verify_rls_live.sql` + `verify_sprint04_live.sql`), Vitest migration/unit suites, and Next.js production integration runs.

---

## 1. Point Engine, Concurrency & Database Fixes Applied ([202612150002_sprint04_optimization.sql](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/migrations/202612150002_sprint04_optimization.sql))

| Confirmed Issue Identified                                                             | Resolution Implemented                                                                                                                                                                                                                                                                                     |
| :------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Finalization race condition with concurrent reviews/adjustments (`READ COMMITTED`)** | Locked `campaigns` rows `FOR SHARE` inside `process_submission_review` & `admin_adjust_point_ledger` and `FOR UPDATE` inside `finalize_campaign` to serialize ledger commits against finalization.                                                                                                         |
| **Lock collisions & reversed awards consuming claim limits**                           | Upgraded advisory locks to 64-bit `hashtextextended(..., 0)` and excluded reversed `submission_award` entries from `max_submissions_per_user` & `claim_frequency_limit` active counts.                                                                                                                     |
| **Negative ledger floor bypass on reversals & category negative drift**                | Re-enabled `FOR UPDATE` on reversal source rows, blocked self-reversal and category spoofing, disallowed adjustments in `draft`/`paused`, and enforced `>= 0` balance on BOTH adjustments & reversals (campaign & category).                                                                               |
| **PostgREST bypass / regression in triggers from Migration `0005`**                    | Restored server `now()` forcing on `submitted_at` (no backdating), active profile `region_id`/`team_id` match on `INSERT`, immutable ownership/context on `UPDATE`, payload immutability on non-owner reviews, and rule effective-date window checks.                                                      |
| **Team-scoped reviewer `team_id IS NULL` bypass**                                      | Added strict `current_user_can_review_submission(region_id, team_id)` requiring matching `team_id` when reviewer is team-scoped, applied across `submissions`, `submission_reviews`, `submission_attachments`, and `process_submission_review`.                                                            |
| **Cross-campaign / zero-point / tie-break leaderboard & finalization mismatches**      | Aligned `get_campaign_leaderboard` and `finalize_campaign` to `DENSE_RANK()`, excluded reversed awards from `approved_submission_count`, included `0`-pt eligible participants via `campaign_eligible_participants`, read frozen snapshots on `finalized` campaigns, and rejected mismatched scope params. |
| **Unenforced reward rank, finalization & status transitions**                          | Added `max_rank_required` & `requires_finalized_campaign` to `rewards`; enforced finalized rank snapshot matching, `is_campaign_eligible`, self-reward block, and forward-only `reward_awards` transitions at DB trigger + Server Action layers.                                                           |
| **Campaign & Admin privilege safety gaps in direct DB access**                         | Added `enforce_campaign_integrity`, `enforce_activity_integrity`, `enforce_campaign_participant_integrity`, `enforce_profile_admin_safety`, `enforce_user_role_safety`, self-ADMIN / last-ADMIN protection, `notifications` trusted-RPC insert policy, and revoked `DELETE` on `campaign_participants`.    |
| **Lacking database indexes on reporting & immutability triggers**                      | Added `idx_point_ledger_created_desc`, `idx_point_ledger_campaign_category`, `idx_submissions_point_rule`, `idx_submissions_user_activity_status`, `idx_submissions_user_rule_status`, `idx_submissions_created_desc`, and `idx_audit_logs_created_desc`.                                                  |

---

## 2. Backend Loader, Eligibility & Reporting Optimizations

1. **SQL Filter Pushdown in `getReportingData` ([reporting/server.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/reporting/server.ts)):**
   - Pushed `campaignId`, `regionId`, `categoryId`, `status`, and Asia/Jakarta `dateFrom`/`dateTo` bounds directly into Supabase SQL queries (`.eq()`, `.gte()`, `.lte()`, `nullsFirst: false`) before limit caps, eliminating pre-filter truncation and `NULLS FIRST` draft skewing.
   - Added role re-verification inside reporting and governance loaders (`ADMIN` / `MANAGEMENT` / `REVIEWER`) as defense-in-depth beyond layout guards.
2. **Accurate Eligibility & Approval Rate Metrics ([reporting/metrics.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/reporting/metrics.ts)):**
   - Implemented `resolveEligibleCampaignPairs` handling both `open_all` (active `EMPLOYEE` profiles matching region minus exclusions, without counting non-employee `ADMIN`/`MANAGEMENT` accounts or double-counting users across multiple campaigns) and `enrolled_only`.
   - Clarified `approvalRate` (`approved / (approved + rejected)`) over decided claims alongside `revisionRequestedSubmissions` and `averageTurnaroundHours: number | null`.
3. **Human-Readable Formula-Safe CSV Export ([csv.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/reporting/csv.ts), [route.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/reports/submissions/route.ts)):**
   - Preserved original CSV column prefix (`submission_id..reviewed_at`) and appended human-readable `campaign_title,region_name,category_name,activity_name,status_label` with spreadsheet formula escaping and zero password/evidence fields.
4. **Pagination Across Operational Lists ([governance/server.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/governance/server.ts)):**
   - Added page slicing (`page`, `pageSize`) across Reviewer Queue, Participant Management, Audit/Ledger, and Reporting Submissions tables alongside `Dialog` row management to reduce mobile/desktop DOM weight.

---

## 3. Live PostgreSQL Test Evidence

- `npx supabase db reset`: Applied `202612140001` through `202612150002_sprint04_optimization.sql` + `seed.sql` cleanly (`exit 0`).
- `verify_rls_live.sql`: Returned `ALL_LIVE_DB_AND_RLS_ASSERTIONS_PASSED` & `SPRINT01_ALL_HARDENING_ASSERTIONS_PASSED` (`exit 0`).
- `verify_sprint04_live.sql`: Returned `SPRINT04_ALL_SQL_OPTIMIZATION_CHECKS_PASSED` (`exit 0`), verifying strict team reviewer blocking, `0`-pt eligible leaderboard entries, invalid scope rejection, negative balance floor on reversals, admin self-role guard, finalized snapshot reads, rank-gated reward checks, and `fulfilled -> revoked` blocking.
