# PERFORMANCE_BASELINE.md — Runtime, Bundle & Query Baseline (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01 (`Security, Cloud Deployment & System Hardening`)  
**Measurement Date:** 2026-12-16 (Asia/Jakarta)  
**Test Environment:** Local Apple Silicon workstation, Node.js `v26.3.0`, Next.js `16.5.1` (`next build` production bundle served locally via `next start -p 3102`), local OrbStack Docker PostgreSQL 17 + Supabase Auth (`127.0.0.1:54321–54322`), Playwright Headless Chromium (`1440x900`).  
**Tooling Note:** Lighthouse CLI and Vercel CLI are **not installed** in this workspace; no Lighthouse score or live Vercel serverless cold-start latency was measured in Sprint 01.

---

## 1. Production Bundle Footprint (`npm run build`)

- **Routes Compiled:** `30` routes (`29` app/API routes + `/_not-found`) + `Proxy (Middleware)`.
- **Client Static Chunks Directory (`.next/static/chunks/`):** **`1.6M` total** (`du -sh`), `NONE_FOUND_IN_CLIENT_BUNDLE` secret scan clean.
- **Largest Static Assets Measured:**
  - `2dattd0ovb3p_.js`: `394K`
  - `2dmw69hv50z9a.js`: `229K`
  - `152zezm_lqpwa.js`: `145K`
  - `0duxshwbwvz0d.js`: `136K`
  - `0cz1d0mv5g_q7.js`: `110K`
  - `1-1ji38bvh7fs.js`: `76K`
  - Stylesheet `1b-4rhsxid0a2.css`: `71K`
- **Standalone Output Note:** `next.config.ts` sets `output: 'standalone'` for `Dockerfile` (`node server.js`), which emits a build warning when invoking `next start` manually during local benchmarks.

---

## 2. Authenticated Page Navigation & E2E Flow Timings (Local Chromium `1440x900`)

Measured using browser Navigation Timing / Paint API on warmed local server (`http://127.0.0.1:3102`):

| Route                   | HTTP | TTFB (ms) | DOM Interactive (ms) | FCP (ms) | Load Complete (ms) | Horizontal Overflow |
| :---------------------- | :--- | --------: | -------------------: | -------: | -----------------: | :------------------ |
| `/login`                | 200  |       386 |                  625 |      652 |                697 | `false`             |
| `/employee`             | 200  |       143 |                  602 |      208 |                603 | `false`             |
| `/employee/leaderboard` | 200  |       128 |                  338 |      164 |                341 | `false`             |
| `/reviewer/queue`       | 200  |        74 |                  299 |      116 |                299 | `false`             |
| `/admin`                | 200  |        95 |                  196 |      136 |                197 | `false`             |
| `/admin/reports`        | 200  |        57 |                  178 |       88 |                178 | `false`             |
| `/management/reports`   | 200  |        66 |                  191 |      112 |                194 | `false`             |

### Critical Mutation Latencies Observed in Live Flow

- **Employee Achievement Submission (`POST` / Server Action):** **`956 ms`** round-trip (`Sinta` pending points confirmed `100` in DB while pending).
- **Reviewer Approval (`process_submission_review` + RSC `revalidatePath`):** **`907 ms`** round-trip (`Sinta` approved ledger points confirmed `150` in DB immediately after approval).
- **Management CSV Report Export (`GET /api/reports/submissions`):** `HTTP 200` (`Content-Type: text/csv`).

---

## 3. PostgreSQL 17 Query Plan Baseline (`EXPLAIN ANALYZE`, Local Seed Dataset)

| Query / RPC                                                                                          | Planning Time | Execution Time | Rows Returned |
| :--------------------------------------------------------------------------------------------------- | ------------: | -------------: | ------------: |
| `get_campaign_leaderboard('50000000-...-0001', 'master_overall', NULL, NULL)`                        |    `0.032 ms` |    `11.947 ms` |      `4 rows` |
| `submissions` reporting (`WHERE status <> 'draft' ORDER BY submitted_at DESC NULLS LAST LIMIT 1000`) |    `0.773 ms` |     `0.042 ms` |      `7 rows` |

---

## 4. Baseline Notes & Next-Sprint Measurement Needs

1. **Seed Dataset Size Caveat:** Current local timings reflect synthetic seed scale (`6` users, `1` active campaign, `7` non-draft submissions). Latency at larger scale (`500+` employees / `5,000+` ledger entries) has not been benchmarked yet.
2. **Chart Chunk Footprint:** The `394K` / `229K` JS chunks reflect charting/UI libraries bundled in client views; evaluate dynamic import or route-level splitting in Sprint 02/03 only where measured beneficial.
3. **Lighthouse & WebKit Profiling:** Install/run Lighthouse and full multi-viewport WebKit benchmarks in V2.1 Sprint 03 once UI/UX refinements and cloud parity stabilization are complete.
