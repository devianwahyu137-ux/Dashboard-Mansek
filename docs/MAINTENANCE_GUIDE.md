# MAINTENANCE_GUIDE.md

**Project:** AREA 3 — Performance & Rewards Hub  
**Last Updated:** 2026-12-15 (Asia/Jakarta)

---

## 1. Architecture & Where Changes Belong

Follow `AGENTS.md` modular boundaries strictly:

- `src/app/` — Thin App Router routes, metadata, layouts, error/loading boundaries, Route Handlers (`/api/health`, `/api/reports/submissions`, `/auth/logout`). Avoid putting SQL queries or business logic directly inside `page.tsx`.
- `src/features/<domain>/` — Domain Zod schemas, Server Actions (`actions.ts`), server queries (`server.ts`), and domain UI components:
  - `auth/` — Login form, session profile resolution, role guards, self-service profile preferences.
  - `employee/` — Campaign browsing, employee dashboard, leaderboard (`get_campaign_leaderboard` RPC caller), notifications, reward summary.
  - `submissions/` — Submission & revision forms, client/server preview scoring (`scoring.ts`), withdrawal workflow.
  - `reviews/` — Reviewer queue actions calling `process_submission_review(...)`.
  - `governance/` — Admin campaign/category/activity/rule/participant/reward/ledger management.
  - `reporting/` — Admin/Management filtered reporting & formula-safe CSV export (`csv.ts`).
- `src/lib/` — Environment validation (`env.ts`), Supabase SSR/Admin clients (`supabase/`), RBAC helpers (`auth/rbac.ts`), Jakarta time conversion (`time/jakarta.ts`).
- `supabase/migrations/` — Authoritative database DDL, RLS, triggers, and RPCs (`0001`–`0004`).

---

## 2. Common Maintenance Tasks

### Adding a New Category or Rule Without Code Changes

- **Runtime Method (Preferred):** Use Admin UI `/admin/campaigns` -> **Tambah Kategori** and **Tambah Aktivitas + Aturan** (`createCategoryAction`, `createActivityWithRuleAction`). Rules support `fixed`, `per_quantity`, `threshold`, `milestone`, `bonus`, `penalty`, and `correction` without touching TypeScript source code.
- **Keep `Master Leaderboard` Protected:** Never set `is_submittable = true` on `MASTER_LEADERBOARD`.

### Updating Scoring Preview Rules

- Official points awarded upon approval are always computed inside PostgreSQL `public.calculate_submission_points(p_submission_id)`.
- UI point previews live in `src/features/submissions/scoring.ts`. Any new SQL rule type must update both `calculate_submission_points` and `calculatePreviewPoints` in lockstep, accompanied by matching tests in `tests/unit/domain-rules.test.ts`.

### Secret & Key Rotation

1. Rotate `SUPABASE_SERVICE_ROLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Supabase Dashboard / hosting secret store.
2. Restart the Next.js server / container so `src/lib/env.ts` reads the new environment variables.
3. Verify `GET /api/health` returns `200 OK` and test `/login` + `/admin`.

---

## 3. Quality Gate Workflow (`.github/workflows/ci.yml`)

Every pull request runs:

1. `npm run format:check`
2. `npm run typecheck`
3. `npm run lint`
4. `npm run test` (Vitest)
5. `npm run build` (with non-secret placeholder public env vars)
6. Playwright Chromium smoke test (`npm run test:e2e`) when configured in CI.
