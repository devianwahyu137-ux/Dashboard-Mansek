# TEST_PLAN.md

## 1. Testing Strategy

Testing follows the pyramid across **Static Validation**, **Vitest Unit & Integration**, **PostgreSQL/RLS Verification**, and **Playwright E2E Smoke & Workflow Journeys**.

---

## 2. Test Layers

### A. Static & Build Gates

- `npm run typecheck`: `tsc --noEmit` (`strict: true`, `noUncheckedIndexedAccess: true`)
- `npm run lint`: ESLint (`core-web-vitals`, `typescript`, no `any`, no unused vars)
- `npm run format:check`: Prettier consistency check
- `npm run build`: Full Next.js 16 production compilation (`output: 'standalone'`)

### B. Unit & Integration Suite (`npm run test` via Vitest — 9 Files, 38 Tests)

- **Environment & Secret Guards (`tests/unit/env.test.ts` — 4 tests):**
  - Verifies public vs server-only env schema parsing and confirms server secrets throw immediately if accessed in browser context.
- **RBAC & Route Redirect Logic (`tests/unit/rbac.test.ts` — 6 tests):**
  - Verifies multi-role resolution priority (`ADMIN > MANAGEMENT > REVIEWER > EMPLOYEE`), control-character / spoofed-origin redirect sanitization, route-level role authorization, and self-review prevention.
- **Asia/Jakarta Timezone & Deadline Logic (`tests/unit/jakarta-time.test.ts` — 4 tests):**
  - Verifies UTC <-> `Asia/Jakarta` (`WIB`) formatting, `jakartaWallTimeToUtcIso` rollover rejection (e.g. invalid Feb 30), and campaign deadline evaluation.
- **Domain Rules & Scoring Engine (`tests/unit/domain-rules.test.ts` — 5 tests):**
  - Verifies login validation, submission state machine transitions, Master Leaderboard non-submittable guard, shared client/server rule scoring (`fixed`, `per_quantity`, `threshold`, `milestone`), and ledger reversal delta balancing.
- **Reporting & CSV Neutralization (`tests/unit/reporting.test.ts` — 4 tests):**
  - Verifies Excel/CSV formula injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), CSV quoting, bounded unique participation rate calculation, and exclusion of private evidence/secrets.
- **UI & Client Auth Components (`tests/unit/ui-components.test.tsx` — 4 tests & `tests/unit/login-form.test.tsx` — 2 tests):**
  - Renders `StatusBadge`, `ProgressBar`, `ConfirmDialog`, `ComparisonBarChart`, and `LoginForm` (password visibility toggle, validation feedback).
- **Database Migration & RLS Static Invariants (`tests/integration/migrations.test.ts` — 7 tests)** and **Auth Proxy Tests (`tests/integration/auth-proxy.test.ts` — 2 tests):**
  - Verifies all 19 tables, `ENABLE ROW LEVEL SECURITY`, non-superuser Cloud-safe grants (zero schema-wide `REVOKE USAGE ON SCHEMA public` or wildcard `REVOKE ALL ON ALL FUNCTIONS`), immutable triggers on `point_ledger` & `audit_logs`, self-review prevention, Phase 03/04 RPCs (`process_submission_review`, `admin_adjust_point_ledger`, `finalize_campaign`, `get_campaign_leaderboard`), and Next.js proxy protection redirects.

### C. Playwright E2E Smoke Suite (`npm run test:e2e` — 8 Tests in Chromium)

- `tests/e2e/auth-protection.spec.ts`:
  - Verifies `GET /api/health` returns `200 OK` without exposing secrets.
  - Verifies unauthenticated visits to `/`, `/dashboard`, `/employee`, `/employee/submissions/new`, `/employee/submissions`, `/employee/leaderboard`, `/employee/rewards`, `/employee/profile`, `/reviewer`, `/admin`, `/admin/reports`, and `/management` redirect to `/login`, and `/api/reports/submissions` returns `401`.
  - Verifies `/login` renders Indonesian/English corporate UI, password visibility toggle, Light/Dark theme persistence, client-side validation, zero public sign-up option, and zero unintended horizontal overflow across `320x568`, `390x844`, `768x1024`, `1024x768`, and `1440x900`.

### D. PostgreSQL / Supabase Live RLS Verification (Requires Docker)

Run when Docker + `supabase start` is available:

- Apply migrations (`supabase db reset`) and verify zero SQL errors.
- Verify seed data integrity (`Year-End Championship 2026`, 3 regions, 3 categories).
- Execute cross-role RLS assertions:
  - Employee A (`Jabar Juara`) cannot read Employee B's private draft/submitted rows in `Jateng DIY`.
  - Reviewer (`Jabar Juara`) cannot approve own submission or review `Kalimantan` submissions.
  - `UPDATE`/`DELETE` on `point_ledger` fails with trigger exception even as authenticated admin.
  - `MANAGEMENT` user can `SELECT` authorized views/tables and fails on `INSERT`/`UPDATE`/`DELETE`.

---

## 3. Phase 01 Execution Policy

All tests and checks are recorded honestly in `docs/PROJECT_STATUS.md`. Any check blocked by absent local Docker/Postgres is explicitly reported as **NOT RUN (Blocked by missing Docker runtime)** rather than simulated.

---

## 4. Phase 03 Verification Matrix

- Static migration test confirms transactional review, ledger adjustment/reversal, campaign finalization RPCs, duplicate reward index, and required migration presence.
- Unit tests must cover fixed/quantity/threshold/milestone calculations, rounding, rule snapshot provenance, and reward duplicate guards.
- Live PostgreSQL tests must verify:
  - one award ledger row for one approval, including concurrent retries;
  - no award for rejected/revision decisions;
  - self-review and cross-region reviewer rejection;
  - approved historical points remain unchanged after rule version edits;
  - reversal exact negation and one reversal per original entry;
  - campaign finalization writes master/category/regional snapshots;
  - duplicate reward assignment fails safely;
  - campaign deadline and review deadline enforcement.
- Playwright tests must verify authenticated Admin and Reviewer workflows once synthetic credentials and Supabase runtime are available.

## 5. Phase 04 Verification Matrix

- CSV unit tests verify formula injection prefixes, quoting, and exclusion of evidence/secrets.
- Reporting tests must verify metric denominators: eligible membership, participation, approval rate, turnaround, reward fulfillment, and ledger totals.
- Browser checks must cover login, Employee, Reviewer, Admin, Reporting, and Management routes at mobile, tablet, laptop, desktop, and wide viewport widths.
- Management route tests must confirm read-only behavior at both application and RLS layers.
- Export tests must confirm Admin/Management-only access, filter propagation, formula neutralization, and no private evidence fields.
- Physical-device and WebKit verification remain explicitly separate from Chromium emulation evidence.
