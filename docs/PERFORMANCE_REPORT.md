# PERFORMANCE_REPORT.md

**Project:** AREA 3 — Performance & Rewards Hub  
**Audit Date:** 2026-12-15 (Asia/Jakarta)  
**Measurement Constraint:** Local workstation lacks Docker/live populated PostgreSQL and headless Lighthouse audit run; measurements below cover production build structure, query/index design, and client/server architecture inspection only. Live query latency benchmarks must be collected on staging with synthetic scale data.

---

## 1. Architecture & Bundle Characteristics

- **App Router Server-First Rendering:** Dashboard data fetching (`src/features/employee/server.ts`, `src/features/governance/server.ts`, `src/features/reporting/server.ts`) executes in Next.js Server Components rather than browser-side waterfall fetches.
- **Build Target:** `next build` uses `output: 'standalone'` (`next.config.ts`) and compiles all 29 routes plus `src/proxy.ts`.
- **Charting Cost Control:** Recharts `ComparisonBarChart` (`src/components/charts/comparison-bar-chart.tsx`) is mounted only on Admin Overview and Reporting routes when non-empty datasets exist, avoiding extra hydration overhead on login, profile, and submission forms.
- **Typography Loading:** Uses `next/font/google` (`Plus Jakarta Sans` + `JetBrains Mono`) built-in font optimization in `src/app/layout.tsx` rather than render-blocking external stylesheet links.
- **Production Container Efficiency:** Multi-stage `Dockerfile` copies only `.next/standalone` and `.next/static` under non-root `nextjs` user.

---

## 2. Database Indexing & Query Optimization

- **`202612140004_phase04_indexes.sql`** defines reporting and cross-workspace indexes:
  - `idx_submissions_status_submitted` (`status`, `submitted_at DESC`)
  - `idx_submissions_reviewed_at` (`reviewed_at DESC` where `reviewed_at IS NOT NULL`)
  - `idx_submissions_campaign_region_status` (`campaign_id`, `region_id`, `status`, `submitted_at DESC`)
  - `idx_point_ledger_region_category_created` (`region_id`, `category_id`, `created_at DESC`)
  - `idx_campaign_participants_campaign_region_status` (`campaign_id`, `region_id`, `eligibility_status`)
  - `idx_reward_awards_campaign_region_status` (`campaign_id`, `region_id`, `status`, `awarded_at DESC`)
- **Leaderboard Query Consolidation (`202612140003_phase03_workflows.sql`):** `public.get_campaign_leaderboard(...)` aggregates `point_ledger` and eligible denominators server-side in PostgreSQL with `DENSE_RANK()`, avoiding shipping full ledger rows to Node.js or client components.
- **Report Query Narrowing:** `getReportingData` and `GET /api/reports/submissions` apply campaign/region/category/status/date filters cleanly in SQL/PostgREST queries.

---

## 3. Identified Optimization Follow-Ups (Post-Staging Benchmark)

- **PERF-01 (P2 — Server Pagination for Large Admin Queues & Audit Logs):** `getAdminAuditRows`, `getParticipantManagementRows`, and `getReviewerQueue` currently enforce bounded query limits rather than cursor/offset pagination. Add page/cursor params before active user/audit volume exceeds several thousand rows.
- **PERF-02 (P2 — Client Bundle Inspection & Lighthouse Pass):** Run `npx lighthouse` or `@next/bundle-analyzer` against an authorized staging deployment with populated synthetic records to measure LCP/INP/TBT and `EXPLAIN ANALYZE` query timings (specifically `get_campaign_leaderboard` on 10k+ ledger rows).
