# SYSTEM_BASELINE.md — Verified Repository & Architecture Baseline (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01 (`Security, Cloud Deployment & System Hardening`)  
**Baseline Commit Inspected:** `c59dfb7` (`chore: complete refinement v2 sprints 01-05`)  
**Audit Date:** 2026-12-16 (Asia/Jakarta)

---

## 1. Verified Stack & Runtime Versions

- **Runtime & Package Manager:** Node.js `v26.3.0`, `npm 11.16.0` (Docker target `node:22-alpine`)
- **Framework:** Next.js `16.5.1` (App Router, `src/proxy.ts` request proxy, `output: 'standalone'`), React `19.3.1`, TypeScript `5.9.3` (`strict: true`, `noUncheckedIndexedAccess: true`)
- **UI & Forms:** Tailwind CSS `4.3.5`, Radix UI primitives (`dialog`, `dropdown-menu`, `popover`, `tabs`, `tooltip`), Lucide React `1.91.0`, Recharts `3.11.3`, React Hook Form `7.93.0`, Zod `4.6.7`
- **Data & Auth:** Supabase PostgreSQL 17, `@supabase/ssr` `0.12.7`, `@supabase/supabase-js` `2.120.0`
- **Testing:** Vitest `5.1.2`, Playwright `1.66.0` (Chromium/WebKit installed locally; Lighthouse CLI & Vercel CLI not installed)

---

## 2. Verified Application Structure & Routes (`30` Build Entries + `Proxy`)

- **Public / Auth Routes (`6`):** `/`, `/login`, `/auth/logout` (`POST`), `/unauthorized`, `/api/health` (`GET`), `/_not-found`
- **Participant Hub (`EMPLOYEE`, `9` routes):** `/employee`, `/employee/campaigns`, `/employee/campaigns/[id]`, `/employee/submissions`, `/employee/submissions/new`, `/employee/submissions/[id]`, `/employee/submissions/[id]/revision`, `/employee/leaderboard`, `/employee/rewards`, `/employee/profile` _(+ shared `/dashboard` & `/profile`)_
- **Control Center (`REVIEWER` / `ADMIN` / `MANAGEMENT`, `11` routes):**
  - Reviewer/Admin: `/reviewer`, `/reviewer/queue`, `/reviewer/queue/[id]`
  - Admin only: `/admin`, `/admin/campaigns`, `/admin/participants`, `/admin/rewards`, `/admin/audit`, `/admin/reports`
  - Management (read-only): `/management`, `/management/reports`
  - Reporting CSV Export (`ADMIN` / `MANAGEMENT`): `/api/reports/submissions` (`GET`)
- **Feature Modules (`src/features/`):** `auth`, `campaigns`, `employee`, `governance`, `leaderboards`, `ledger`, `reporting`, `reviews`, `rewards`, `submissions` _(Note: earlier docs referencing `src/features/dashboard/` were outdated)._

---

## 3. Database Footprint Verified Against Repository

- **Entities:** **19 PostgreSQL tables** + **1 `security_invoker = true` balance view** (`v_user_point_balances`).
- **Regions (`3`):** `Jabar Juara`, `Jateng DIY`, `Kalimantan`.
- **Categories (`3` submittable + non-submittable Master Leaderboard):** `Trading Saham`, `General Event`, `Rating Racing`.
- **Roles (`4`):** `EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT` (supports scoped multi-role assignments via `user_roles`).
- **Migrations (`9` files):** `202612140001` through `202612150004` (prior baseline) + `202612160001_v21_sprint01_hardening.sql` (added in V2.1 Sprint 01).
- **Seed:** `supabase/seed.sql` (`6` `@area3-demo.invalid` accounts, `Year-End Championship 2026` running `2026-10-01`–`2026-12-31 WIB`).

---

## 4. Documentation Parity Observations (Non-Code Gaps Found During Audit)

Several earlier Phase 01–V2 documents drifted slightly from implemented code (preserved untouched per governance rules, documented here for clarity):

- `docs/refinement-v2/SPRINT_STATUS.md` ended at `"Sprint 04 COMPLETED"`, whereas `docs/PROJECT_STATUS.md` and `docs/refinement-v2/FINAL_QA_REPORT.md` documented Sprint 05 completion.
- `docs/PROJECT_STATUS.md` simultaneously lists WebKit matrix as passed (line 30) and unverified (line 39).
- `docs/DATABASE_DESIGN.md` & `docs/DEPLOYMENT_GUIDE.md` list only `0001`–`0004` migrations and older rule-type names (`per_quantity`/`bonus`/`penalty` vs SQL `points_per_quantity`/`authorized_bonus`/`authorized_penalty`).
- `docs/API_CONTRACT.md` mentions employee submission audit logs and `'delivered'` reward status whereas audit logs are written by auth & reviewer/admin RPCs (`point_ledger`/triggers) and award status enum is `'pending_fulfillment' | 'awarded' | 'fulfilled' | 'revoked'`.
- `docs/refinement-v2/SYSTEM_OPTIMIZATION_REPORT.md` cited temporary scripts (`verify_rls_live.sql`, `verify_sprint04_live.sql`) not committed in `tests/sql/`; active committed live SQL suites are `tests/sql/verify_sprint05_live.sql` and `tests/sql/verify_v21_sprint01_live.sql`.
