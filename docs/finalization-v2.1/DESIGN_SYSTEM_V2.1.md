# DESIGN_SYSTEM_V2.1.md — Refined Token, Typography & Component Reference

**Applies To:** `AREA 3 — Performance & Rewards Hub` (`0.2.0-demo` -> V2.1 Sprint 02)  
**Primary Stylesheets:** [src/app/globals.css](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/globals.css), [src/app/layout.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/layout.tsx)

---

## 1. Theme Strategy & Tokens

- **Default Theme:** **Light Mode** on initial visit via synchronous inline `THEME_INIT_SCRIPT` in `src/app/layout.tsx`. User selection persists cleanly in `localStorage` (`area3-theme`).
- **Dark Mode:** Equally complete high-contrast token parity (`.dark`), verified visually on Login and Employee Overview (`02-login-desktop-dark.png`, `05-employee-home-desktop-dark.png`).

| Role                       | Light Token | Dark Token | Purpose                                                                    |
| :------------------------- | :---------- | :--------- | :------------------------------------------------------------------------- |
| `--background`             | `#F3F6FA`   | `#0B1422`  | Page canvas behind cards & workspaces                                      |
| `--card` / `--popover`     | `#FFFFFF`   | `#142237`  | Elevated card, dialog, sheet, and popover containers                       |
| `--elevated`               | `#F8FAFC`   | `#1C3048`  | Nested metric strips, table header bands, active menu items                |
| `--primary`                | `#173758`   | `#2A5A8C`  | Primary buttons, active navigation state, focus controls                   |
| `--brand-muted-gold`       | `#C7A15A`   | `#E7BD73`  | Selective accent for podium ranks, reward progress, and competition UI     |
| `--foreground`             | `#14283E`   | `#F1F5F9`  | Primary high-contrast body and heading text                                |
| `--muted-foreground`       | `#586A82`   | `#A8B9CB`  | Secondary helper labels, timestamps, metadata (`>= 4.9:1` calibrated)      |
| `--brand-success` / status | `#16816A`   | `#46B89B`  | Approved claims, verified progress, met milestone badges                   |
| `--border` / `--input`     | `#E0E7EF`   | `#233853`  | Hairline card separation and accessible form input outlines                |
| `--destructive`            | `#B93836`   | `#E06C6A`  | Rejected claims, error banners, role revocation & destructive confirmation |

---

## 2. Typography & Numerals

- **Primary Font (`--font-jakarta`):** `Plus Jakarta Sans` loaded via `next/font/google`.
- **Numeric Precision:** `tabular-nums` applied on KPI counters, point totals, ranking deltas, progress ratios, and WIB timestamps via `Intl.NumberFormat('id-ID')` (`formatPoints` in `src/lib/utils.ts`).
- **Monospace Containment:** `JetBrains Mono` (`--font-mono`) restricted solely to formal entity codes (`SYN-EMP-001`, activity codes).
- **Scale:**
  - Page Heading (`h1`): `26px` mobile -> `30px` desktop (`font-semibold tracking-[-0.02em]`)
  - Section / Hero Heading (`h2`): `18px`–`22px`
  - Card Title: `15px`–`17px`
  - Body Copy: `14px`–`15px`
  - Metadata / Labels: `12px`–`13px`

---

## 3. Shared Component Upgrades Delivered in Sprint 02

- **Navigation Shell (`src/components/layout/app-shell.tsx`):** `max-w-[1600px]` fluid content workspace, top header drawer trigger for `< lg` (`md` iPad Portrait), subtle `Demo` header pill, regional diamond badge (`RegionalAccentMark`), single-location workspace switcher, clickable deep-linked Notifications Popover with `Tandai semua` mark-read action, and real account status badge inside Account Menu.
- **Radix Overlay Primitives (`src/components/ui/`):**
  - `sheet.tsx` + exported `SheetDescription` powering slide-over mobile nav, Activity History inspection drawer, and Admin Participant editor (`ParticipantSheet`).
  - `confirm-dialog.tsx`: Async live `pending` busy-lock indicator and crimson alert styling on `destructive` actions (submission withdrawal, reviewer approval/rejection/revision, role revocation).
  - `progress-bar.tsx`: Visual width capped safely at `100%` while calculating true completion % and rendering exceedance callout (`Target terlampaui +X poin (capaian aktual Y%)`).
  - `data-table.tsx`: Tablet-safe `min-w-[540px]` table baseline, structured empty-state fallback slot, and exported reusable `<TablePagination>` (`employee/leaderboard`, `reporting-dashboard`).
  - `skeleton.tsx`: Added composable `<FormSkeleton>` and `<TableSkeleton>` used across newly added route `loading.tsx` boundaries (`employee/leaderboard`, `employee/submissions/new`, `reviewer/queue`, `admin/reports`, `management/reports`).
  - `status-badge.tsx` + `src/lib/presentation/labels.ts`: Centralized Indonesian status/audit label mapping including `'seed.initialized'` and `'ledger.reversed'`.
  - `charts/comparison-bar-chart.tsx`: Unclipped Y-axis (`width={48}`, `left: 4`), adaptive X-axis ticks (`fontSize: 11`, truncation >11 chars + untruncated metric strip below at `min-w-[168px]`), `<ReferenceLine y={0} />`, and SVG empty chart fallback (`empty-chart.svg`).
