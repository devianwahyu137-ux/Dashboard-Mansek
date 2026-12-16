# PROJECT_STATUS.md — Persistent Phase Handoff Log

**Project:** AREA 3 — Performance & Rewards Hub  
**Current Phase:** V2.1 Finalization — Sprint 03 Complete Locally (Independent QA, E2E Scenarios A–H, Performance & Mentor Delivery)  
**Release Gate Status:** **`READY FOR LOCAL MENTOR DEMONSTRATION` · CLOUD RELEASE BLOCKED** (Pending owner secret rotation, public signup lock, and Supabase Cloud / Vercel V2.1 parity sync · _Not cleared for Production_)  
**Last Updated:** 2026-12-16 (Asia/Jakarta)

---

## 1. Completed Work Across Phases 01–05

- **Phase 01 (Foundation & Database):** Governance docs (`AGENTS.md`, `docs/*`), 19 normalized PostgreSQL tables + `v_user_point_balances`, immutable `point_ledger` & `audit_logs`, RLS policies, Next.js 16 `src/proxy.ts` + SSR auth foundation, synthetic `seed.sql` (`Year-End Championship 2026`).
- **Phase 02 (Responsive UI/UX & Employee Workspace):** Corporate fintech light/dark design system, responsive `AppShell` (desktop sidebar, mobile slide-over drawer, capped <=5-tab bottom bar, safe-area padding), executive two-column `/login` UI, complete Employee routes (`/employee`, `/campaigns`, `/campaigns/[id]`, `/submissions`, `/submissions/new`, `/submissions/[id]`, `/submissions/[id]/revision`, `/leaderboard`, `/rewards`, `/profile`) with error/loading/empty states, withdrawal confirmation, preserved form state, and dynamic rule-based point previews.
- **Phase 03 (Admin, Reviewer & Gamification Engine):** Atomic PostgreSQL RPCs (`calculate_submission_points`, `process_submission_review`, `admin_adjust_point_ledger`, `finalize_campaign`, `get_campaign_leaderboard`), Reviewer queue with region/category filters + confirmation dialogs, Admin CRUD for campaigns (create/edit draft/status transitions), categories, activities & safe point rules, participant eligibility & role scoping, reward catalog & distribution status updates, and controlled ledger adjustments/reversals.
- **Phase 04 (Integration, Visual Refinement & Reporting):** Recharts regional/category visualizations with accessible tabular summaries, Admin & Management read-only reporting dashboards, formula-injection-hardened CSV export (`/api/reports/submissions`), responsive mobile card layouts for dense tables.
- **Phase 05 (QA, Security Audit & Handover):**
  - Repaired Supabase Cloud & local CLI SQL compatibility (`config.toml` `[auth].enable_signup = false` with `[auth.email].enable_signup = true` for GoTrue email login while keeping public signup blocked, explicit per-object `REVOKE`/`GRANT`, `app.rpc_context` trusted audit bypass for Reviewer RPCs, fixed `calculate_submission_points` multi-table `.*` ambiguity and JSON `null` milestone guard, added `get_campaign_leaderboard` RPC, fixed `seed.sql` trigger order).
  - Verified full SQL execution via OrbStack + `supabase start` / `supabase db reset` (`202612140001`–`0004` + `seed.sql`) on live PostgreSQL 17 and executed adversarial RLS/RPC assertions across all roles (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`, `anon`).
  - Verified live authenticated production UI across all 4 workspaces (30 route/viewport checks, `overflow: false`, instant Recharts bar rendering, `320px` single-column metric grid, bounded unique participation rate, and end-to-end submission/CSV checks), configured `.env.local` for local OrbStack Supabase, and added `docker-compose.yml`, `.github/workflows/ci.yml`, and complete Phase 05 handover documentation.

- **Refinement V2 (Sprints 01–05):** Simplified Participant Hub & Control Center navigation (`src/lib/navigation/`), Corporate Performance Arena light-first design system, master-detail Approval Center, campaign lifecycle & template UX, optimization migration (`202612150002`–`0004`), and multi-viewport QA (`docs/refinement-v2/`).
- **V2.1 Finalization — Sprint 01 (Security, Cloud Deployment & System Hardening):**
  - Assessed cloud credential exposure (`sb_secret_*` pasted in chat) and documented mandatory owner rotation/revocation, log audit, and Vercel redeploy steps (`docs/finalization-v2.1/SECURITY_HARDENING_REPORT.md`); verified `0` exposed secrets in git history, tracked files, and `.next/static/` client bundles, plus `0` vulnerabilities via `npm audit --omit=dev`.
  - Audited Supabase Cloud (`sojwqfzzxcazgsqokkss`) vs Local PG 17 parity (`docs/finalization-v2.1/CLOUD_PARITY_REPORT.md`) and documented P0 public-signup drift and seed/migration sync blockers (`docs/finalization-v2.1/CLOUD_REGRESSION_REPORT.md`).
  - Added migration `202612160001_v21_sprint01_hardening.sql` (closing `user_roles` swap bypass, owner-role RLS check on `submissions`, suspended/ineligible owner approval guard, draft probing via `is_campaign_eligible`, finalized campaign locks, latest `snapshot_key` reward rank check, self-fulfillment block, and atomic `create_activity_with_rule` / `create_point_rule_version` RPCs) + SQL regression suite `tests/sql/verify_v21_sprint01_live.sql`.
  - Hardened application server boundaries: fixed `?category=...&region=...` leaderboard deep-link crash, `.SSS` WIB boundary formatting, server-side evidence/notes/occurrence-window checks, trailing `Referensi Bukti:` regex, `CSP` headers (`next.config.ts`), logout host forwarding, sanitized DB error responses, `dateFrom <= dateTo` API validation (`400`), `assignUserRoleAction` role reactivation, and test fixes.
- **V2.1 Finalization — Sprint 02 (Premium Visual Experience, Interactive UI/UX & Cross-Device Refinement):**
  - Implemented CSS GPU motion tokens & keyframes (`arena-enter`, `arena-float`, `arena-orbit`) with 3-layer reduced-motion safety (`prefers-reduced-motion`, synchronous `area3-reduced-motion` switch in Profile, `IntersectionObserver` + `visibilitychange` + manual Hero pause control).
  - Created `7` lightweight static SVG assets (`public/illustrations/`, `4,762 bytes` raw total) + `4` inline interactive SVG components (`ArenaHeroIllustration`, `LoginArenaIllustration`, `RegionalAccentMark`, `RewardBadgeSvg`).
  - Refined `AppShell` (`max-w-[1600px]`, `< lg` top-header Sheet drawer, Notification Popover deep links + `Tandai semua`, deduplicated header switcher, Account Menu real status badge), `ProgressBar` exceedance indicators, `ConfirmDialog` pending locks, `TablePagination`, and `FormSkeleton` / `TableSkeleton` route loaders.
  - Polished all role workflows: compact `222px` Employee Hero without duplicate CTAs/banners, mobile `#1`-first leaderboard podium + explicit `(Seri)` ties, stacked `RewardRecognitionCard` for narrow columns, bounded WIB claim dates, sticky Reviewer split workbench with collapsible tablet/mobile filters, Admin Sheet participant drawer + Indonesian audit action labels + latest snapshot rank eligibility filtering, and Management Executive Intelligence Hub with synchronized campaign/region Regional Scorecards and unclipped `ComparisonBarChart` visuals.

- **V2.1 Finalization — Sprint 03 (Independent QA, Hardening Closure, Performance & Mentor Delivery):**
  - Hardened PostgreSQL schema/RLS with migration `202612160002_v21_sprint03_finalization.sql` + live SQL regression suite `tests/sql/verify_v21_sprint03_live.sql`: blocked Reviewer direct PostgREST updates on `submissions`, disallowed post-closure claim withdrawals, enforced Asia/Jakarta claim date window (`starts_at`–`ends_at` & `<= todayWIB`), required `finalized` campaigns for rank-based rewards, tightened campaign/activity/rule/snapshot immutability, harmonized `p.status = 'active'` in `get_campaign_leaderboard`, and expanded integration migration tests (`13` tests).
  - Fixed independent QA defects across the app: `ReviewControls` toast inside `useActionState`, scoped Control Center Reviewer queues/region options for dual-role accounts, Leaderboard region reset & search podium highlighting, live-lookup Activity Sheet state, aligned WIB date bounds & `points <= 0` guards, non-placeholder Hero progress rendering, `PG_INT4_MAX` Zod bounds, deduplicated campaign/management server queries, `Map` reward lookup optimization, host-allowlisted `/auth/logout`, and `COPY ./public` in `Dockerfile`.
  - Audited all **30** Next.js compiled routes (`29` route/API files + `/_not-found` + `src/proxy.ts`), verified public Cloud probe on `dashboard-mansek.vercel.app` (confirming V2.1 `CSP` header is not yet deployed remotely), completed full live E2E **Scenarios A–H** + edge cases against PostgreSQL 17, verified lab performance (`CLS = 0`, `LCP < 500ms`), inspected **30** final screenshots under `docs/finalization-v2.1/screenshots/final/`, restored clean demo seed (`reset-demo-db.sh`), and delivered **18** Sprint 03 mentor & operations guides under `docs/finalization-v2.1/`.

---

## 2. Latest Verification Results (2026-12-16 — V2.1 Sprint 03)

- `npm run format:check` — **PASSED**
- `npm run typecheck` (`tsc --noEmit`) — **PASSED** (`0` errors)
- `npx eslint . --max-warnings=0` — **PASSED** (`0` errors, `0` warnings)
- `npm run test` (`vitest run`) — **PASSED** (`10` test files, `55` tests)
- `npm run build` (`next build`) — **PASSED** (`30` compiled routes + `Proxy`, `.next/static/chunks/` `1.7M`, client bundle secret scan clean, `npm audit --omit=dev` `0` vulnerabilities)
- `npm run test:e2e` (`playwright test`) — **PASSED** (`8/8` smoke/CSP/protection checks) + live Sprint 03 QA Scenarios **A–H**, `76` Chromium checks (`19` viewports `320px`–`2560px`), `9` emulated WebKit checks (`390`/`768`/`1440`), `100%/125%/200%` zoom (`overflow: false`, `brokenImages: 0`), and `30` inspected PNGs in `docs/finalization-v2.1/screenshots/final/`.
- **Live PostgreSQL 17 & Supabase Auth (`reset-demo-db.sh` via OrbStack):** **PASSED** (all **10 migrations** `202612140001`–`202612160002` + synthetic `seed.sql` verified cleanly via `verify_sprint05_live.sql`, `verify_v21_sprint01_live.sql`, and `verify_v21_sprint03_live.sql`, then restored to clean demo seed).
- Master Sprint 03 Release Report & Handover: `docs/finalization-v2.1/FINAL_RELEASE_REPORT.md` & `docs/finalization-v2.1/SPRINT_STATUS.md`.

---

## 3. Remaining Blockers & Unverified Checks

- **[P0 CLOUD BLOCKER] Exposed Secret Key (`sojwqfzzxcazgsqokkss`):** Previously shared `sb_secret_*` key must be rotated/revoked in Supabase Cloud API Keys, `SUPABASE_SERVICE_ROLE_KEY` updated in Vercel, Supabase logs audited, and Vercel redeployed before sharing the cloud URL.
- **[P0 CLOUD BLOCKER] Public Signup Enabled on Cloud Auth (`sojwqfzzxcazgsqokkss`):** Turn OFF `Allow new users to sign up` in Supabase Cloud Auth Providers (observed enabled in owner screenshot) to enforce invitation/admin-only access.
- **[P1 CLOUD BLOCKER] Cloud Migration, Seed & Deployment Parity:** Link dedicated cloud project `sojwqfzzxcazgsqokkss` (keep `sakikffbqnupswscpees` / `Food Count` untouched), run `supabase db push` (`202612160001`–`202612160002` included), provision synthetic `seed.sql` cleanly in SQL Editor from line 1, push latest `main` commit, redeploy Vercel (updating live site with V2.1 `CSP`), and run authenticated Cloud E2E regression.
- **Unverified Tools / Environments:** Lighthouse CLI performance/accessibility scores, automated `axe-core` audit, manual screen-reader (VoiceOver/NVDA) testing, Vercel CLI runtime log inspection, and physical iPhone/iPad hardware testing.
- **Unconfirmed Corporate Policies:** `OQ-01` through `Q-12` in `docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md` and `docs/finalization-v2.1/BUSINESS_RULE_GAPS.md`.
