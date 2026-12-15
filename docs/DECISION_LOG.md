# DECISION_LOG.md — Architecture Decision Records (ADRs)

## ADR-001: Standalone Modular Monolith on Next.js 16 App Router

- **Status:** Accepted (Phase 01)
- **Context:** The application must remain independent from legacy Command Center dashboards while supporting rapid multi-phase evolution across 4 roles and strict transactional rules.
- **Decision:** Build a standalone Next.js 16.5.1 App Router modular monolith with TypeScript (`strict: true`), feature modules in `src/features/*`, and Supabase/PostgreSQL.
- **Consequences:** Single deployable container (`output: 'standalone'`), zero microservice network hops, clean path to extract reporting workers later if needed.

## ADR-002: Next.js 16 `src/proxy.ts` + Defense-in-Depth Server Guards

- **Status:** Accepted (Phase 01)
- **Context:** Next.js 16 supersedes `middleware.ts` with `proxy.ts` (`export async function proxy`).
- **Decision:** Implement session refresh and coarse auth redirects in `src/proxy.ts`, paired with mandatory server-side `supabase.auth.getUser()` + DB role lookup inside protected layouts/pages/actions and PostgreSQL RLS.
- **Consequences:** Complies with Next.js 16 runtime model and prevents relying on edge cookies alone for RBAC.

## ADR-003: PostgreSQL Immutable Append-Only `point_ledger`

- **Status:** Accepted (Phase 01)
- **Context:** Direct point balance edits risk tampering, silent drift, and lost auditability.
- **Decision:** Store every earned, adjusted, and reversed point change as an immutable row in `point_ledger`, block `UPDATE`/`DELETE` via trigger, enforce idempotency keys, and compute balances via `v_user_point_balances`.
- **Consequences:** Full audit trail and exact compensating reversals (`reverses_entry_id`) without altering history.

## ADR-004: Database-Driven Campaigns, Categories, Activities & Versioned `point_rules`

- **Status:** Accepted (Phase 01)
- **Context:** Official Mandiri Sekuritas scoring formulas and future campaigns/categories are unconfirmed and must change without code edits.
- **Decision:** Model `categories`, `activities`, and versioned `point_rules` (`version`, `rule_config jsonb`, `is_placeholder_demo`) in PostgreSQL, linking each `submissions` row to the exact `point_rule_id` active at submission time.
- **Consequences:** Historical submissions retain rule provenance even when point rules evolve in later versions.

## ADR-005: `Master Leaderboard` Excluded from Submittable Categories

- **Status:** Accepted (Phase 01)
- **Context:** Users might mistakenly try to submit achievements directly to "Master Leaderboard".
- **Decision:** Keep `Master Leaderboard` purely as an aggregate ranking view (`leaderboard_snapshots` `scope_type = 'master_overall'` and live ledger aggregations) and guard `categories.is_submittable = true` on submission creation.
- **Consequences:** Prevents invalid submissions and clarifies ranking semantics across UI and database layers.

## ADR-006: Invitation-Only Auth & Multi-Role Scoped `user_roles`

- **Status:** Accepted (Phase 01)
- **Context:** Internal corporate tool requires zero public signups and supports users with multiple roles or regional reviewer scopes.
- **Decision:** Disable public signup (`enable_signup = false` in `supabase/config.toml`), decouple credentials in `auth.users` from `public.profiles`, and allow scoped multi-role records in `user_roles` (`region_id`, `team_id`).
- **Consequences:** Prevents unauthorized registration and supports flexible reviewer boundaries enforced in RLS.

## ADR-007: Tailwind CSS v4 + Corporate Fintech Token Set

- **Status:** Accepted (Phase 01)
- **Context:** Requires cohesive light/dark executive fintech aesthetics without heavy gradients or generic templates.
- **Decision:** Define semantic CSS tokens mapped to Deep Navy (`#0C192B`), Surface Navy (`#14283E`), Muted Gold (`#E7BD73`), Success (`#36B99B`), and Neutral (`#DCE5EF`) in `src/app/globals.css`, paired with `shadcn/ui`-compatible CVA primitives.
- **Consequences:** Consistent theming across both dark and light modes with accessible contrast.

## ADR-008: Deferred Live Database Verification Due to Missing Local Container Runtime

- **Status:** Open / Active Blocker (Phase 01)
- **Context:** Local inspection confirmed `supabase` CLI `2.106.0` is installed, while Docker / OrbStack / Colima / local PostgreSQL server are absent on the workstation.
- **Decision:** Write complete PostgreSQL DDL/RLS/seed SQL and static migration verification tests now, do NOT fake database execution or swap in `localStorage` mocks, and document the blocker prominently in `PROJECT_STATUS.md` and the Phase 01 report.
- **Consequences:** Runtime migration/RLS verification remains pending until Docker or a PostgreSQL test instance is available.

## ADR-009: Server-Rendered Employee Workspace with RLS-Scoped Supabase Reads

- **Status:** Accepted (Phase 02)
- **Context:** Employee workflows require live campaign, submission, ledger, leaderboard, and reward data while preserving regional and ownership boundaries.
- **Decision:** Render Employee routes as dynamic Server Components using the authenticated SSR Supabase client, with server-side role rechecks and every mutation implemented as an authenticated Zod-validated Server Action. Never substitute browser state or localStorage for business data.
- **Consequences:** UI cannot expose data outside RLS; estimated claim points remain separate from immutable ledger awards; live database verification is still required whenever local or hosted PostgreSQL is available.
