# VISUAL_DESIGN_SPEC.md — Refinement V2 Design Specification

**Sprint:** Refinement V2 — Sprint 02  
**Design Theme:** Corporate Performance Arena  
**Primary Sources:** [src/app/globals.css](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/globals.css) · [src/app/layout.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/layout.tsx) · [src/components/layout/app-shell.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/app-shell.tsx)

---

## 1. Visual Problem Statement & Architectural Solution

Sprint 01 established the Two-Hub information architecture (`Participant Hub` vs `Control Center`) and PostgreSQL security hardening. Sprint 02 resolves the visual design issues identified in the audit:

1. **Monotonous Dark/Admin Look -> Light Mode Corporate Fintech Default:** Light Mode (`#F3F6FA` canvas / `#FFFFFF` cards) is now default on fresh sessions, while Dark Mode (`#0B1422` canvas / `#142237` surface / `#1C3048` elevated) preserves saved preferences and switches primary CTAs to Corporate Blue (`#2A5A8C`) instead of turning every primary button gold.
2. **Over-Nested Boxes & Repeated Sidebar Clutter -> Visual Composition:** Removed the heavy sidebar `"AKUN TERVERIFIKASI"` box, duplicate sidebar WIB clock, and duplicate profile buttons. Relocated identity details, workspace switching, and logout into a clean Account Avatar `DropdownMenu`, and moved unread alerts into an interactive Header `Popover`.
3. **Weak Campaign & Arena Presence -> Purpose-Built Domain Primitives:** Added `FeaturedCampaignHero` (deep navy competition card with subtle 3px gold top bar, WIB deadline badge, active categories, embedded milestone bar, and clear primary CTA), `ResponsivePodium` (adaptive 1/2/3-card layout), `ActivityTimeline` (clean horizontal hairline list without box-in-box nesting), and `RewardRecognitionCard`.
4. **Friendly Employee Terminology:** Replaced raw developer strings such as `"Sumber: Point Ledger"` on employee overview KPIs with plain Indonesian copy (`"Akumulasi poin resmi yang disetujui"`, `"Dalam Proses Review"`) without hiding real accounting provenance where appropriate.

---

## 2. Breakpoints & Adaptive Layout Rules

| Breakpoint Band              | Target Devices                                       | Navigation Pattern                                                                   | Content Layout Behavior                                                                                                                                                 |
| :--------------------------- | :--------------------------------------------------- | :----------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `< 768px` (Default / Mobile) | `320x568`, `360x800`, `390x844`, `430x932`           | Compact sticky top bar + `Sheet` left drawer + fixed 5-slot bottom bar (`md:hidden`) | `< 360px` shows `AREA 3` in header to prevent text clipping; KPIs switch `1-col` (`320px`) -> `2-col` (`min-[360px]`); tables stack into mobile cards via `DataTable`.  |
| `768px – 1023px` (`md`)      | `768x1024`, `820x1180`, `834x1194` (Tablet Portrait) | Compact `68px` icon navigation rail + tooltip labels + `Sheet` drawer button         | 2-column KPI grid, full-width `FeaturedCampaignHero`, 2-column side-by-side summary cards (`Klasemen Ringkas` + `Apresiasi & Reward`).                                  |
| `1024px – 1279px` (`lg`)     | `1024x768`, `1194x834`, `1024x1366`, `1280x720`      | Persistent collapsible sidebar (`232px` <-> `68px` rail)                             | 4-column KPI strip; Employee overview keeps Hero full width on `1024px` to avoid squishing leaderboard names, switching to asymmetric 2-col arena at `xl:` (`1280px+`). |
| `1280px+` (`xl` / Wide)      | `1366x768`, `1440x900`, `1920x1080`, `2560x1440`     | Expanded `232px` (or collapsed `68px`) sidebar + spacious header                     | `ContentContainer` keeps forms compact (`max-w-3xl`), single-item views focused (`max-w-4xl`), dashboards `1380px`, and reporting tables `1520px`.                      |

---

## 3. Dependency Decisions

Installed 5 official React-19 compatible Radix UI primitives (`package.json`):

- `@radix-ui/react-dialog` `^1.3.4` -> `Dialog`, `Sheet`, and `ConfirmDialog`
- `@radix-ui/react-dropdown-menu` `^2.2.4` -> Header Account Avatar Menu
- `@radix-ui/react-popover` `^1.3.4` -> Header Notification Menu
- `@radix-ui/react-tabs` `^1.2.4` -> Accessible segmented tabs
- `@radix-ui/react-tooltip` `^1.4.4` -> Collapsed sidebar rail tooltips

Kept native accessible `<select>` styled via `Select` (`src/components/ui/input.tsx`) so FormData GET filters (`/reviewer/queue`, `/employee/leaderboard`, `/admin/reports`) and Server Actions (`SubmissionForm`) work reliably across mobile and desktop without redundant state wrappers.
