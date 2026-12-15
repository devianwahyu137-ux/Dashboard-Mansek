# VISUAL_AUDIT.md — Sprint 02 Visual QA & Responsive Matrix Report

**Audit Date:** 2026-12-15  
**Environment:** Local Next.js `16.5.1` production server (`next start -p 3100`) + headless Chromium browser emulation + local OrbStack PostgreSQL 17 synthetic dataset. Physical iOS/Android hardware was not tested directly.

---

## 1. Before-and-After Summary

| Surface                         | Before (Phase 05 / Sprint 01)                                                                                                             | After (Sprint 02 Corporate Performance Arena)                                                                                                                                                                                                    |
| :------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Theme & Color Tokens**        | OS dark preference forced dark mode on new Mac sessions; `.dark` set `--primary` to gold `#E7BD73` causing every button/nav to turn gold. | Strict **Light Mode default** (`#F3F6FA` canvas / `#FFFFFF` card); calibrated AA contrast; `--primary` uses Corporate Navy (`#173758`) / Blue (`#2A5A8C`), reserving gold selectively for ranks, milestones, and rewards.                        |
| **Application Shell**           | Static `256px` sidebar overloaded with duplicate profile box, duplicate WIB clock, and logout block; non-collapsible.                     | Collapsible `232px <-> 68px` sidebar with tooltips, `68px` adaptive tablet portrait rail, mobile `Sheet` drawer, fixed bottom bar (`< 768px`), interactive Header **Notification Popover**, and **Account Avatar DropdownMenu**.                 |
| **Login Page**                  | Functional card over flat canvas; dark-accented info panel blended with generic borders.                                                  | Executive Deep Navy narrative panel (`3px` gold top bar, pill tags, structured pillars) paired with focused `44px`-input `LoginForm` in both light and dark modes.                                                                               |
| **Employee Overview Pilot**     | Identical plain cards, nested sub-card campaign box, raw `Point Ledger` text, buried notifications inside Reward card.                    | Asymmetric arena grid with prominent `FeaturedCampaignHero`, clean `ActivityTimeline`, `LeaderboardRowItem` with initials avatar, `RewardRecognitionCard`, and top notification banner/popover.                                                  |
| **Admin Representative Page**   | 8 repetitive stacked KPI boxes + table-name developer jargon in subtitle + raw mono audit timestamps.                                     | 4 primary KPIs + 4-metric subtle operational strip, themed Recharts (`navy` & `success`), 6 Lucide module cards, and clean `ActivityTimeline`.                                                                                                   |
| **Forms, Tables & Leaderboard** | `SubmissionForm` stretched wide; generic bordered lists on `/employee/leaderboard` & `/admin/reports`.                                    | Purpose-width `ContentContainer` (`form`/`wide`/`dashboard`), styled `Select`/`Textarea`, adaptive 1/2/3-card `ResponsivePodium`, unified responsive `DataTable` (`md+` table / `< md` cards), and semantic `StateBanner` / `DashboardSkeleton`. |

---

## 2. Visual Defects Caught & Fixed During Browser Inspection

Visual review of the initial Playwright screenshots (`docs/refinement-v2/screenshots/sprint-02/`) revealed 6 concrete UI/interaction defects fixed before closing Sprint 02:

1. **`DropdownMenu` Logout Submit Reliability & Role:** Radix `DropdownMenuItem asChild` applies `role="menuitem"` and unmounts its portal on selection. Moved the hidden `signOutAction` form outside the portal (`#area3-signout-form`) and triggered `requestSubmit()` cleanly on `onSelect`.
2. **Hero CTA Two-Line Wrapping (`employee-overview-desktop-light`, `768px`):** Added `whitespace-nowrap shrink-0` to `Lihat Aturan` and `Ajukan Pencapaian` inside `FeaturedCampaignHero`.
3. **1024px iPad Landscape Rail Width Cramping:** Shifted the asymmetric overview breakpoint from `lg:` (`1024px`) to `xl:` (`1280px`) with a `md:grid-cols-2 xl:grid-cols-1` aside layout so `Klasemen Ringkas` never truncates participant names on iPad Landscape.
4. **320px Small Mobile Header Clipping (`Participa...`):** Added compact responsive header label (`AREA 3` below `360px`, `Participant Hub` / `Control Center` from `360px+`).
5. **2-Participant Podium Asymmetry (`shared-leaderboard-desktop`):** Updated `ResponsivePodium` to dynamically render `1` (`max-w-md`), `2` (`md:grid-cols-2`), or `3` (`md:grid-cols-3` centered `#1`) columns without an empty 3rd slot when fewer than 3 participants are ranked.
6. **Chart Metric Chip Truncation (`Trading Saha...`):** Changed `ComparisonBarChart` summary chips from rigid `sm:grid-cols-3` to responsive wrapping `flex-wrap` pills (`min-w-[145px] flex-1`) so full category names remain readable.

---

## 3. Responsive Viewport & State Matrix Verification

Tested **32** viewport, route, and zoom assertions in headless Chromium (`sprint02_visual_qa.mjs`):

| Viewport Group                    | Dimensions Tested                                                                               | Horizontal Overflow | Header / H1 Overlap | Notes                                                                             |
| :-------------------------------- | :---------------------------------------------------------------------------------------------- | :-----------------: | :-----------------: | :-------------------------------------------------------------------------------- |
| Small Mobile                      | `320x568`, `360x800`                                                                            |         `0`         |         `0`         | Bottom bar crisp, header shows compact `AREA 3` at `320px`                        |
| Standard & Large Mobile           | `390x844`, `430x932`                                                                            |         `0`         |         `0`         | `Admin` & `Employee` mobile views, `DataTable` stacked cards                      |
| Tablet Portrait                   | `768x1024`, `820x1180`, `834x1194`, `1024x1366`                                                 |         `0`         |         `0`         | Adaptive `68px` icon rail active at `768–834px`; zero bottom bar overlap          |
| Tablet Landscape                  | `1024x768`, `1194x834`, `1366x1024`                                                             |         `0`         |         `0`         | Full `232px` sidebar collapsible cleanly; balanced arena & admin charts           |
| Desktop & Wide                    | `1280x720`, `1366x768`, `1440x900`, `1920x1080`, `2560x1440`                                    |         `0`         |         `0`         | Focused `max-w-3xl` form, balanced `1400px` hub, `1520px` reporting table         |
| Browser Zoom & Interactive States | `125%` zoom, `150%` zoom, sidebar collapse, Notification Popover, Account Menu, `/unauthorized` |         `0`         |         `0`         | Default session verified Light (`defaultThemeWasLight: true`); JS/5xx errors: `0` |

---

## 4. Captured Screenshots (`docs/refinement-v2/screenshots/sprint-02/`)

- **Auth:** `login-light.png`, `login-dark.png`
- **Employee Pilot:** `employee-overview-desktop-light.png`, `employee-overview-desktop-dark.png`, `employee-overview-ipad-portrait.png`, `employee-overview-ipad-landscape.png`, `employee-overview-mobile-390.png`, `employee-overview-mobile-320.png`
- **Representative Admin:** `admin-overview-desktop.png`, `admin-overview-mobile.png`
- **Shared Navigation, Forms, Tables & States:** `shared-header-menus.png`, `shared-account-menu.png`, `shared-submission-form-desktop.png`, `shared-leaderboard-desktop.png`, `shared-reports-desktop.png`, `shared-states-denied.png`

---

## 5. Remaining Visual Issues & Deferred Scope

- Secondary Employee routes (`/employee/campaigns`, `/employee/campaigns/[id]`, `/employee/submissions/[id]`, `/employee/rewards`) and secondary Control Center screens (`/admin/campaigns`, `/admin/rewards`, `/admin/audit`) inherit the updated typography, color tokens, inputs, buttons, cards, and navigation shell automatically, while their Sprint 03 task-flow reorganizations (category-aware form adaptation, `RevisionForm` live point preview, and `/admin/campaigns` tab decomposition) are scheduled for **Sprint 03**.
- Verification ran on headless Chromium emulation; real iOS Safari / Android Chrome / Windows physical-device testing remains required before corporate production sign-off.
