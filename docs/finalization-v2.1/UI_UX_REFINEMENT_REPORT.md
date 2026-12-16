# UI_UX_REFINEMENT_REPORT.md — Before/After Delta & Runtime Metrics (V2.1 Sprint 02)

**Baseline Comparison:** Sprint 01 baseline (`docs/finalization-v2.1/PERFORMANCE_BASELINE.md`, `VISUAL_BASELINE.md`) -> Sprint 02 Local Verification Build (`next build` + PostgreSQL 17).

---

## 1. Key Product & Visual Friction Resolved

| Area                     | Sprint 01 Baseline State                                                          | Sprint 02 Refined State                                                                           |
| :----------------------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| **Employee Fold**        | Triple `+ Ajukan Pencapaian` CTA on desktop + ordinary notification banner        | Single primary hero/sidebar action flow; compact `222px` hero + Notification Popover              |
| **Theme & Motion**       | Complete dark/light tokens, static SVG absence, no user reduced-motion control    | Light-first polish + custom SVG visual family (`7` static + `4` inline) + 3-layer pause UX        |
| **Podium & Leaderboard** | Rank `#2` stacked above `#1` in mobile DOM; clipped wide tables at 768px          | Mobile `#1` first via `md:order-2`; explicit `(Seri)` ties; `<TablePagination>` & `min-w-[540px]` |
| **Reward Progress**      | Narrow sidebar/tablet badge squished hint text; >100% progress unbounded          | Stacked header row + hint cleanly (`RewardRecognitionCard`); `Target terlampaui` callout          |
| **Chart Readability**    | Negative `margin.left` clipped Y-axis ticks; narrow X labels collided at 1024px   | Clean `width={48}` Y-axis, responsive X ticks (`11px`), untruncated metric comparison strip       |
| **Admin UX & Copy**      | Redundant `/admin` shortcut cards; inline nested participant edits; raw audit IDs | Sheet drawer editor + role revoke dialog; Indonesian audit labels (`seed.initialized` etc.)       |
| **Management Hub**       | Static overview cards disconnected from `/management/reports` insights            | Synchronized Campaign/Region Executive Hub + Regional Scorecard cards                             |

---

## 2. Performance Comparison vs Sprint 01 Baseline

### Client Bundle Footprint (`.next/static/chunks/`)

- **Sprint 01 Baseline:** `1.6M` (`30` routes + `Proxy`, largest chunk `394K`, CSS `71K`).
- **Sprint 02 Local Build:** **`1.7M`** (`30` routes + `Proxy`, largest chunk `399K`, CSS `74K`, **`+~100 KB`** total bundle delta including SVG icon/component refinements, Sheet drawers, Pagination, Regional Scorecards, and skeleton boundaries — **0 heavy third-party animation/3D/spreadsheet libraries added**).
- **`public/illustrations/` Footprint:** `4,762 bytes` across `7` static SVG files (`553–811` bytes each).

### Warmed Page Timings (`1440x900` Chromium on Local PostgreSQL 17)

| Route                   | Sprint 01 Baseline (`FCP / Load`) | Sprint 02 Measured (`TTFB / FCP / Load`) | Horizontal Overflow |
| :---------------------- | :-------------------------------- | :--------------------------------------- | :------------------ |
| `/login`                | `652 ms / 697 ms` _(cold 1st)_    | `16 ms / 64 ms / 45 ms` _(warmed)_       | `false`             |
| `/employee`             | `208 ms / 603 ms`                 | `82 ms / 100 ms / 238 ms`                | `false`             |
| `/employee/leaderboard` | `164 ms / 341 ms`                 | `82 ms / 100 ms / 171 ms`                | `false`             |
| `/reviewer/queue`       | `116 ms / 299 ms`                 | `103 ms / 132 ms / 226 ms`               | `false`             |
| `/admin`                | `136 ms / 197 ms`                 | `87 ms / 116 ms / 193 ms`                | `false`             |
| `/admin/reports`        | `88 ms / 178 ms`                  | `76 ms / 96 ms / 233 ms`                 | `false`             |
| `/management`           | _New Executive Hub_               | `78 ms / 104 ms / 187 ms`                | `false`             |
| `/management/reports`   | `112 ms / 194 ms`                 | `90 ms / 128 ms / 210 ms`                | `false`             |

_(Note: Local single-node Next.js 16.5.1 + PostgreSQL 17 synthetic seed measurements; Lighthouse CLI is not installed in this environment.)_

---

## 3. Verified Screenshot Catalog (`docs/finalization-v2.1/screenshots/sprint-02/`)

All `27` PNGs captured against live PostgreSQL 17 and inspected visually:

- `01-login-desktop-light.png`, `02-login-desktop-dark.png`, `03-login-mobile-390.png`
- `04-employee-home-desktop-light.png`, `05-employee-home-desktop-dark.png`, `06-employee-home-mobile-390.png`, `07-employee-home-ipad-portrait.png`, `08-employee-home-ipad-landscape.png`
- `09-employee-campaigns-desktop.png`, `10-employee-leaderboard-desktop.png`, `11-employee-leaderboard-mobile-390.png`, `12-employee-rewards-desktop.png`, `13-employee-profile-desktop.png`, `14-employee-submit-mobile-390.png`, `15-employee-history-desktop.png`
- `16-reviewer-queue-desktop.png`, `17-reviewer-queue-ipad-portrait.png`, `18-reviewer-queue-mobile-390.png`
- `19-admin-overview-desktop.png`, `20-admin-campaigns-desktop.png`, `21-admin-participants-desktop.png`, `21b-admin-participant-sheet.png`, `22-admin-rewards-desktop.png`, `23-admin-audit-desktop.png`
- `24-management-executive-desktop.png`, `25-management-reports-desktop.png`, `26-management-ipad-landscape.png`
