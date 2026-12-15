# AREA 3 — Performance & Rewards Hub

**Tagline:** _One Team. One Challenge. One Achievement._

Standalone internal employee gamification and performance reward web application inspired by the Area 3 Command Center concept (Regional coverage: **Jabar Juara**, **Jateng DIY**, **Kalimantan**).

> **Important Notice:** All scoring formulas, rewards, users, and campaign metrics currently included in seeds and configuration (`Year-End Championship 2026`) are **synthetic demonstration placeholders**. Official Mandiri Sekuritas policies, reward values, and approval hierarchies remain subject to formal stakeholder confirmation.

---

## Architecture & Tech Stack

- **Architecture:** Modular monolith (Next.js App Router + feature modules + Supabase/PostgreSQL)
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (`strict`), Tailwind CSS v4, `shadcn/ui`-compatible primitives, Lucide React, Recharts, React Hook Form, Zod
- **Backend & Data:** PostgreSQL, Supabase Auth (`@supabase/ssr`), Row Level Security (RLS), Supabase Storage (when authorized)
- **Quality & Ops:** Vitest, Playwright, ESLint, Prettier, Docker multi-stage build

---

## Project Structure

```text
├── docs/                        # Governance, architecture, PRD, DB, security, status docs
├── supabase/
│   ├── config.toml              # Local Supabase config (public signup disabled)
│   ├── migrations/              # Version-controlled PostgreSQL DDL + RLS policies
│   └── seed.sql                 # Synthetic development seed data only
├── src/
│   ├── app/                     # Next.js App Router pages, layouts, API health, auth routes
│   ├── components/              # Shared UI primitives & responsive application shell
│   ├── features/                # Domain feature modules (auth, dashboard, campaigns, etc.)
│   ├── lib/                     # Env validation, Supabase clients, RBAC, Jakarta timezone helpers
│   └── proxy.ts                 # Next.js 16 request proxy (session refresh & route protection)
└── tests/                       # Unit, integration, and Playwright E2E smoke tests
```

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your local Supabase URL, anon key, and server-only service role key (never commit `.env.local`).
3. **Start local Supabase (requires Docker Desktop / OrbStack / Colima):**
   ```bash
   supabase start
   supabase db reset
   ```
4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Verification Commands

```bash
npm run typecheck     # TypeScript strict check
npm run lint          # ESLint check
npm run format:check  # Prettier formatting check
npm run test          # Vitest unit & integration suite
npm run build         # Next.js production build
npm run test:e2e      # Playwright E2E smoke tests
```

---

## Documentation Index

- [AGENTS.md](AGENTS.md) — Engineering & AI governance rules
- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — Vision, scope, regional & category context
- [docs/PRD.md](docs/PRD.md) — Product requirements & Phase roadmap
- [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) — Confirmed invariants vs. placeholder demo rules
- [docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md](docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) — Open stakeholder decisions
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Modular monolith & request boundaries
- [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) — Normalized ERD & PostgreSQL schema specification
- [docs/SECURITY_POLICY.md](docs/SECURITY_POLICY.md) — Auth, RBAC, RLS, secrets, and audit policy
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Brand palette, light/dark tokens, typography
- [docs/API_CONTRACT.md](docs/API_CONTRACT.md) — Phase 01 & planned Phase 02+ API contracts
- [docs/TEST_PLAN.md](docs/TEST_PLAN.md) — Test matrix across Vitest, Playwright, and RLS
- [docs/DECISION_LOG.md](docs/DECISION_LOG.md) — Architecture Decision Records (ADRs)
- [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) — Local, Docker, and production deployment steps
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — Persistent phase handoff log
- [docs/FINAL_QA_REPORT.md](docs/FINAL_QA_REPORT.md) — Phase 05 independent QA gate & defect remediation summary
- [docs/SECURITY_AUDIT_REPORT.md](docs/SECURITY_AUDIT_REPORT.md) — OWASP & PostgreSQL RLS security review
- [docs/PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md) — Index, query, and build characteristics
- [docs/RESPONSIVE_TEST_REPORT.md](docs/RESPONSIVE_TEST_REPORT.md) — Responsive viewport checks & device caveats
- [docs/UAT_CHECKLIST.md](docs/UAT_CHECKLIST.md) — Indonesian supervisor UAT demonstration checklist
- [docs/USER_GUIDE_EMPLOYEE.md](docs/USER_GUIDE_EMPLOYEE.md), [USER_GUIDE_REVIEWER.md](docs/USER_GUIDE_REVIEWER.md), [USER_GUIDE_ADMIN.md](docs/USER_GUIDE_ADMIN.md), [USER_GUIDE_MANAGEMENT.md](docs/USER_GUIDE_MANAGEMENT.md) — Role guides
- [docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md), [docs/MAINTENANCE_GUIDE.md](docs/MAINTENANCE_GUIDE.md), [docs/RELEASE_NOTES.md](docs/RELEASE_NOTES.md), [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md), [docs/PROJECT_HANDOVER.md](docs/PROJECT_HANDOVER.md) — Operations & final handover
