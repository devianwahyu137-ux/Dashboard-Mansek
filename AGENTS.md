# AGENTS.md — Governance & Engineering Playbook

Project: **AREA 3 — Performance & Rewards Hub**
Tagline: _One Team. One Challenge. One Achievement._

This document is the binding operational standard for every human developer and AI agent working across all five development phases.

---

## 1. Coding Conventions

- **Language & Types**: TypeScript with `strict: true` and `noUncheckedIndexedAccess: true`. Never use `any`, `@ts-ignore`, or `@ts-expect-error` without an explicit justifying comment.
- **Formatting & Linting**: Prettier (`semi: true`, `singleQuote: true`, `printWidth: 100`) and ESLint (`eslint-config-next/core-web-vitals` + `eslint-config-next/typescript` + `eslint-config-prettier`). Zero warnings/errors before completion.
- **Feature-Based Modular Monolith**:
  - `src/app/` contains routing, layouts, loading/error boundaries, and Route Handlers only (thin adapters).
  - `src/features/<domain>/` contains domain types, Zod schemas, server services, and feature UI components.
  - `src/lib/` contains cross-cutting infrastructure (`supabase/`, `auth/`, `env.ts`, `time/`, `utils.ts`).
  - `src/components/` contains shared `ui/` primitives (`shadcn/ui`) and `layout/` shell components.
- **Validation**: Validate all external inputs (forms, API payloads, search params, environment variables) with Zod at trust boundaries.
- **Naming & Language**:
  - Code identifiers, database columns, and docs in clear English.
  - User-facing UI copy in natural Indonesian with familiar English business terminology (e.g., _Leaderboard_, _Campaign_, _Point Ledger_, _Reviewer_).
- **Comments**: Explain the _why_ when non-obvious; preserve existing unrelated comments and docstrings.

---

## 2. Architecture Rules

- **Standalone Modular Monolith**: AREA 3 — Performance & Rewards Hub is an independent application, not a tab inside any legacy dashboard.
- **Configurable Domain Model**: Campaigns, categories (`Trading Saham`, `General Event`, `Rating Racing`), activities, and scoring rules MUST be database-driven. Never hardcode category scoring formulas or campaign rules as irreversible business logic in source code.
- **Master Leaderboard Rule**: `Master Leaderboard` is an aggregate ranking across verified points, NEVER a submittable activity category.
- **Point Ledger Integrity**: `point_ledger` is the single authoritative source of awarded points. Direct updates/deletes to ledger entries or direct manual overrides of total points are prohibited; reversals happen via compensating `reversal` rows.
- **Timezone Contract**: Persist all database timestamps in **UTC** (`timestamptz`). Render user-facing dates and evaluate campaign deadlines against **Asia/Jakarta** (`WIB`, UTC+7).
- **Next.js 16 Boundaries**: Use `src/proxy.ts` (`proxy` export) for session cookie refresh and coarse route protection, AND always re-verify authentication and authorization inside Server Components, Server Actions, and Route Handlers.

---

## 3. Security Requirements

- **Fail-Closed Authorization**: Enforce RBAC and regional boundaries at **both** the Next.js server layer and PostgreSQL RLS layer. Hiding frontend UI elements is never authorization.
- **No Unrestricted Public Registration**: Accounts are invitation-based or administrator-provisioned (`enable_signup = false` in Supabase Auth config).
- **Zero Passwords in App Tables**: `public.profiles` MUST NEVER store passwords or password hashes; Supabase Auth (`auth.users`) owns credentials.
- **Reviewer Conflict of Interest**: Reviewers MUST NEVER approve, reject, or review their own submissions (enforced in service layer and database trigger/RLS).
- **Secret Isolation**:
  - Never prefix `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` with `NEXT_PUBLIC_`.
  - Never import `src/lib/supabase/admin.ts` inside Client Components (`'use client'`).
  - Never commit `.env` or real secrets; only `.env.example` with placeholders may be tracked.
- **Auditability**: Security-sensitive actions (auth events, role grants, submission reviews, ledger adjustments, campaign/rule changes) must emit structured `audit_logs` records.

---

## 4. Testing Requirements

- **Unit & Integration Tests (Vitest)**: Cover environment validation, RBAC role resolution and redirects, Asia/Jakarta date/deadline evaluation, Zod validation schemas, state-transition/ledger rules, and static schema/RLS policy invariants.
- **End-to-End Tests (Playwright)**: Smoke and critical-path coverage for login page, unauthenticated protection redirects, health endpoint, and role-gated navigation.
- **Database Verification**: Whenever local Docker/Supabase (`supabase start` / `supabase db reset`) or PostgreSQL is available, run migrations, seed scripts, and RLS policy tests before claiming database verification.
- **Honesty Rule**: Never claim a test, migration, or check passed unless it actually ran after the last edit and every reported assertion succeeded.

---

## 5. Multidisciplinary Team / Agent Responsibilities

- **Technical Lead / Orchestrator**: Scope control, phase handoff (`docs/PROJECT_STATUS.md`), dependency compatibility, and verification discipline.
- **Senior Product Manager**: Scope alignment, PRD clarity, non-invention of unconfirmed official policies.
- **Business Analyst**: Category/campaign configurability, acceptance criteria, edge-case & open-question tracking (`docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`).
- **Software Architect**: Modular monolith boundaries, Next.js 16 App Router patterns, API contracts, `docs/DECISION_LOG.md`.
- **PostgreSQL Database Engineer**: Normalized schema, constraints, idempotency keys, UTC/WIB handling, immutable ledger, RLS policies.
- **Security Engineer**: Least-privilege grants, auth boundaries, secret isolation, self-approval blocks, audit trail.
- **Senior Full-Stack Developer**: Clean TypeScript/React implementation, accessible design tokens, maintainable minimal code, automated tests.

---

## 6. Prohibited Operations

- **Never** silently substitute `localStorage`, in-memory fakes, or insecure mock auth for Supabase/PostgreSQL.
- **Never** expose `SUPABASE_SERVICE_ROLE_KEY` or database admin credentials to browser bundles.
- **Never** run destructive migrations (`DROP TABLE`, `TRUNCATE`, irreversible data removal) on existing databases without explicit human approval.
- **Never** invent or hardcode official Mandiri Sekuritas compliance policies, financial calculations, or reward monetary values.
- **Never** use real employee records, client data, account numbers, securities transactions, or confidential screenshots in seeds, tests, or external services.
- **Never** create external cloud accounts, paid services, or production deployments without explicit human approval.
- **Never** overwrite existing documentation without first reading and preserving confirmed decisions and context.

---

## 7. Definition of Done (Per Phase)

A phase is complete only when:

1. All phase deliverables are implemented within scope without spilling into unapproved future phases.
2. `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` pass after the final edit (plus Playwright E2E and DB migrations when infrastructure is available).
3. Any unavailable infrastructure or unexecuted verification is explicitly documented in `docs/PROJECT_STATUS.md` and the phase report.
4. No secrets or real data exist in tracked files.
5. `docs/PROJECT_STATUS.md` and `docs/DECISION_LOG.md` are updated accurately for handoff.

---

## 8. Rules for Continuing Subsequent Project Phases

Before starting Phase 02+:

1. Read `AGENTS.md`, `docs/PROJECT_STATUS.md`, `docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`, and `docs/DECISION_LOG.md`.
2. Confirm whether open business questions (scoring formulas, approval hierarchy, reward rules) have stakeholder answers before locking business logic.
3. Verify local tooling (`docker`, `supabase status`) and run pending migrations/RLS tests first if Phase 01 recorded an infrastructure blocker.
4. Preserve all earlier security invariants (RLS, ledger immutability, self-review prevention, server-side RBAC).
5. End each phase with an updated `docs/PROJECT_STATUS.md` and stop at the phase boundary unless authorized to continue.

---

## 9. AREA 3 V3 Integrated Platform Rules

When working on V3 Sprints (`docs/v3/PROJECT_STATE.md`), follow these additive governance invariants alongside Sections 1–8:

- **Two-Module Integrated Monolith:** Host **Module 1 (Command Center)** and **Module 2 (Gamification)** under one login and one shared `AppShell`. Keep them structurally independent from the legacy standalone `.html` file while preserving all working V2.1 Gamification features and routes.
- **Permission-Driven Task Navigation:** Determine sidebar, drawer, and mobile navigation strictly from server-verified roles (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`) and operational permissions (`cc_user_permissions` / `PIC` scope). Do NOT require multi-role users to manually switch workspace modes to perform authorized tasks.
- **Adaptive Entry Point:** Route single-module users directly to their relevant dashboard (`/employee` or `/command-center`), and route multi-module users to the adaptive `/home` overview.
- **Zero Auto-Coupling Between Command Center & Points:** Operational checklist completions (`cc_program_statuses`) and KPI updates (`cc_kpi_metrics`) MUST NEVER automatically insert `point_ledger` rows, create `submissions`, or grant `reward_awards`.
- **Legacy KPI Semantic Preservation:** Keep `Pre Eligible Margin` (`sum(actual) / sum(target) * 100%`), `Mass to Pareto` / `Dormant Activation` / `DayTrade` (`unweighted 3-region arithmetic mean`), and `Executive Scorecard` (`checklist execution rate, not business KPI or points`) faithful to legacy semantics unless stakeholders explicitly sign off changes.
- **Legacy HTML & Asset Hygiene:** Keep `AREA3_COMMAND_CENTER_V1.00.html` out of `public/`, client bundles, seeds, and tracked git files. Never copy internal pipeline figures, named colleague notes, embedded portraits, external `Tesseract.js` CDNs, or untrusted stock/karaoke endpoints (`halosky.dedyn.io`, `proxy.cors.dev`, `api.co.id`, SoundCloud) into the V3 app.
- **Cross-Device Web Native:** Replace `localStorage`/`IndexedDB`/OneDrive `showDirectoryPicker` sync with Supabase PostgreSQL + RLS; never port legacy desktop pixel-tiling or browser-only sync locks. Ensure full Mobile (`320px+`), iPad (`768px–1024px`), and Desktop (`1280px+`) usability.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
