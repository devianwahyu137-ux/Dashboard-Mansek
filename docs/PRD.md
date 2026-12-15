# PRD.md — Product Requirements Document

## 1. Product Goal

Deliver a secure, auditable, standalone internal gamification platform (**AREA 3 — Performance & Rewards Hub**) that motivates regional performance across Area 3 while maintaining strict verification, regional data isolation, and immutable point accounting.

---

## 2. User Personas & Role Matrix

| Role           | Primary Goals                                               | Core Capabilities                                                                                                           | Hard Restrictions                                                                                  |
| :------------- | :---------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| **EMPLOYEE**   | Track campaigns, submit achievements, monitor points & rank | View own profile, eligible campaigns, own submission history, permitted leaderboards, and rewards                           | Cannot view private submissions outside authorized scope, cannot self-approve, cannot alter ledger |
| **REVIEWER**   | Verify team/regional achievement reports fairly             | View submissions in assigned regions/teams; approve, reject, or request revisions                                           | Cannot approve or review own submissions; cannot view/act outside assigned region/team scope       |
| **ADMIN**      | Operate platform configuration and governance               | Manage users, roles, campaigns, categories, activities, point rules, rewards, authorized ledger adjustments, and audit logs | Must leave immutable audit trail; cannot directly delete/overwrite historical ledger transactions  |
| **MANAGEMENT** | Monitor Area 3 performance safely                           | Read-only access to authorized aggregate reports, regional metrics, and leaderboards                                        | Strictly read-only; no submission approval or ledger mutation privileges                           |

Users may hold **multiple roles** simultaneously (e.g., an employee who is also a regional reviewer), governed strictly by server-side RBAC and PostgreSQL RLS policies.

---

## 3. Functional Scope by Phase

### Phase 01 — Project Foundation, Architecture & Database (Current Phase)

- Governance documentation (`AGENTS.md`, `docs/*`) and decision log
- Normalized PostgreSQL schema (19 entities), constraints, triggers, immutable ledger, RLS policies, and synthetic seed (`Year-End Championship 2026`)
- Next.js 16 App Router modular monolith skeleton with TypeScript strict mode
- Supabase Auth SSR integration (`proxy.ts` + server verification), login/logout, role-based workspace redirects (`/employee`, `/reviewer`, `/admin`, `/management`)
- Design system tokens (Deep Navy `#0C192B`, Surface Navy `#14283E`, Muted Gold `#E7BD73`, Success `#36B99B`, Neutral `#DCE5EF`, light & dark modes)
- Initial responsive navigation shell, error/loading states, unit/integration tests, Playwright smoke checks

### Phase 02 — Core Campaign, Submission & Review Workflows (Planned)

- Admin CRUD for campaigns, categories, activities, point rules, and participant eligibility
- Employee submission creation, draft/submit/revision flow, Supabase Storage evidence upload
- Reviewer queue with regional/team filtering, approve/reject/request-revision workflow, automatic atomic ledger crediting

### Phase 03 — Point Ledger Reversals, Leaderboards & Rewards (Planned)

- Admin controlled point reversal and adjustment workflows with audit logging
- Live Master Leaderboard, Regional Leaderboard, Category Leaderboard, and snapshot generation
- Reward catalog management, reward award issuance, and notification center

### Phase 04 — Management Analytics, Reporting & Polish (Planned)

- Management read-only executive dashboards (Recharts visualizations), CSV/report exports (sanitized)
- Enhanced Indonesian/English UI polish, accessibility audits, performance optimization

### Phase 05 — Hardening, Full E2E Verification & Production Readiness (Planned)

- Comprehensive RLS adversarial test suite, Playwright end-to-end role journeys
- Security audit, Docker production hardening, deployment runbook execution

---

## 4. Non-Functional Requirements

- **Security:** Fail-closed server + RLS authorization, invitation/admin-only account provisioning, zero client exposure of service-role keys, audit trail on sensitive operations.
- **Data Integrity:** UTC database timestamps, `Asia/Jakarta` business time interpretation, idempotent submissions/reviews/ledger mutations, immutable ledger history.
- **Configurability:** Categories, activities, campaigns, and versioned scoring rules editable without code deployment.
- **Localization & UX:** Indonesian primary UI with familiar English business terms; accessible contrast in both dark and light themes; corporate fintech visual restraint.
