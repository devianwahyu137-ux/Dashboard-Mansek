# BASELINE_AUDIT.md — Sprint 01 Repository & Runtime Verification

**Audit Date:** 2026-12-15 (Asia/Jakarta)  
**Scope:** Independent verification of existing repository claims before Sprint 01 refactoring.

---

## 1. Repository Claim Verification

| Existing Claim                                                              | Verification Result                                                                | Observed Evidence                                                                                                                                                                                                                                                                                                                                                       |
| :-------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js App Router + TypeScript strict                                      | **CONFIRMED**                                                                      | `next@16.5.1`, `react@19.3.1`, `typescript@5.9.3` (`package.json`); `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`); `src/proxy.ts` (`proxy` export)                                                                                                                                                                                                 |
| PostgreSQL + Supabase Auth/RLS                                              | **CONFIRMED**                                                                      | `@supabase/ssr@^0.12.7`, `@supabase/supabase-js@^2.120.0`, `supabase/config.toml`, PostgreSQL 17 running locally in OrbStack (`127.0.0.1:54321` / `54322`)                                                                                                                                                                                                              |
| Approximately 29 application routes                                         | **CONFIRMED (Exact: 28 route segments + `/_not-found` = 29 Next.js build routes)** | `/`, `/login`, `/unauthorized`, `/dashboard`, `/api/health`, `/api/reports/submissions`, `/auth/logout`, 10 `/employee/*` routes, 3 `/reviewer/*` routes, 6 `/admin/*` routes, 2 `/management/*` routes                                                                                                                                                                 |
| 19 database tables + 1 view                                                 | **CONFIRMED**                                                                      | `regions`, `teams`, `profiles`, `roles`, `user_roles`, `campaigns`, `campaign_participants`, `categories`, `activities`, `point_rules`, `submissions`, `submission_attachments`, `submission_reviews`, `point_ledger`, `rewards`, `reward_awards`, `notifications`, `leaderboard_snapshots`, `audit_logs` + `v_user_point_balances` (`202612140001_initial_schema.sql`) |
| 4 backend roles & RLS                                                       | **CONFIRMED**                                                                      | `EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT` in `roles`, `src/lib/auth/rbac.ts`, and `202612140002_rls_and_grants.sql`                                                                                                                                                                                                                                                 |
| Campaign, Submission, Review, Ledger, Leaderboard, Reward, Audit, Reporting | **CONFIRMED**                                                                      | Implemented across `src/features/` and `supabase/migrations/202612140001`–`0004`, with confirmed edge-case gaps documented in `TECHNICAL_FINDINGS.md`                                                                                                                                                                                                                   |
| Responsive application shell                                                | **CONFIRMED (with IA redundancy)**                                                 | `src/components/layout/app-shell.tsx` supports desktop sidebar, mobile/tablet drawer, and <=5-item bottom bar; primary navigation is fragmented by role workspace instead of Participant Hub vs Control Center                                                                                                                                                          |

---

## 2. Git & Environment Baseline

- **Initial Git State:** No `.git` repository existed initially (`git status` returned `fatal: not a git repository`).
- **Safe Local Checkpoint Created:** Verified `.gitignore` excludes `.env`, `.env*.local`, `/node_modules`, `/.next/`, and `supabase/.temp`; created local commit checkpoint `55704f3` (`chore: baseline checkpoint before refinement v2 sprint 01`, 189 files) preserving `.env.local` (configured for local OrbStack Supabase) untouched.
- **Active Background Server Note:** Port `3001` held an active user `next-server` (`PID 63362`, `.next/dev/lock`); running `npm run test:e2e` without targeting that port hit Next.js's `.next/dev/lock` conflict, whereas running against `PLAYWRIGHT_PORT=3001` cleanly exercised all 8 smoke tests without interrupting `PID 63362`.

---

## 3. Baseline Test & Build Results (Prior to Sprint 01 Changes)

| Check                                  | Command                                 | Baseline Result                                                                                  |
| :------------------------------------- | :-------------------------------------- | :----------------------------------------------------------------------------------------------- |
| Formatting                             | `npm run format:check`                  | **PASSED** (all matched files clean)                                                             |
| Type Check                             | `npm run typecheck`                     | **PASSED** (0 errors)                                                                            |
| Linting                                | `npm run lint`                          | **PASSED** (0 errors, 0 warnings)                                                                |
| Unit & Integration                     | `npm run test`                          | **PASSED** (`vitest run`: 9 test files, 38 tests)                                                |
| Production Build                       | `npm run build`                         | **PASSED** (29 compiled routes + Proxy)                                                          |
| Playwright E2E (isolated webServer)    | `npm run test:e2e`                      | **BLOCKED BY PORT LOCK** (`.next/dev/lock` held by active `next dev` `PID 63362` on port `3001`) |
| Playwright E2E (reusing active server) | `PLAYWRIGHT_PORT=3001 npm run test:e2e` | **PASSED** (8/8 checks)                                                                          |
| Local Supabase Stack                   | `supabase status` / OrbStack            | **RUNNING** (local PostgreSQL 17, GoTrue, PostgREST, Studio)                                     |
