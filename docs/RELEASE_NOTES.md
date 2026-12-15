# RELEASE_NOTES.md

**Project:** AREA 3 — Performance & Rewards Hub (`v0.5.0-demo`)  
**Release Date:** 2026-12-15 (Asia/Jakarta)  
**Release Gate Status:** **READY FOR INTERNAL DEMO** (Staging/Production blocked on live Supabase migration repair, RLS runtime execution, and corporate policy sign-off `OQ-01`–`OQ-08`)

---

## Summary of Capabilities (Phases 01–05)

### Foundation, Auth & Database (`0001`–`0004` + `seed.sql`)

- 19 normalized PostgreSQL tables + `v_user_point_balances` with UTC timestamps and `Asia/Jakarta` (WIB) deadline/display logic.
- Supabase Cloud-compatible least-privilege grants (`0002`), immutable `point_ledger` & `audit_logs` triggers, `protect_profile_admin_fields()` & `protect_notification_fields()`, and `is_active_profile()` checks across all RLS policies.
- Atomic PostgreSQL RPCs (`calculate_submission_points`, `process_submission_review`, `admin_adjust_point_ledger`, `finalize_campaign`, `get_campaign_leaderboard`) preventing double-approval races, rule tampering, self-approval, and cross-region reviewer leaks.
- Composite reporting/notification indexes (`0004`) and synthetic trigger-safe seed dataset (`Year-End Championship 2026`).

### Workspaces & Responsive UI

- Executive corporate fintech Light/Dark UI (`#0C192B`, `#14283E`, `#E7BD73`, `#36B99B`, `#DCE5EF`) with responsive `AppShell` (desktop sidebar, mobile slide-over drawer, capped <= 5-tab bottom bar, safe-area inset support, mobile card fallbacks for dense tables).
- **Employee Workspace (`/employee`):** Overview metrics from `point_ledger`, active/upcoming/completed campaigns, submission form with preserved values on error + `idempotencyKey` stability + rule-based preview, revision resubmission & `ConfirmDialog` withdrawal, Master/Category/Region leaderboard with podium, reward progress, notifications, and profile preferences.
- **Reviewer Workspace (`/reviewer`):** Scoped queue with Region/Category filters, confirmation modal, official calculation preview, and mandatory review reasons.
- **Admin Workspace (`/admin`):** Campaign create/edit/lifecycle + snapshot finalization, category & activity/rule configurator, participant enrollment & scoped role management, reward catalog & fulfillment tracking, append-only ledger adjustment/reversal UI, audit logs, Recharts regional/category comparisons, and filtered CSV export.
- **Management Workspace (`/management`):** Strictly read-only executive dashboard and filtered formula-safe CSV reporting (`/api/reports/submissions`).

### DevOps & Documentation

- Production `Dockerfile` (`node:22-alpine`, non-root user, standalone server), `docker-compose.yml`, `.github/workflows/ci.yml`, `/api/health`, and complete Phase 01–05 governance, QA, security, responsive, UAT, user guide, backup/recovery, maintenance, and handover documentation.
