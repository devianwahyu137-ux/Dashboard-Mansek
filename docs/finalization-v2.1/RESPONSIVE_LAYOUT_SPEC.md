# RESPONSIVE_LAYOUT_SPEC.md — Cross-Device Viewport & Container Architecture

**Measured Target:** `AREA 3 — Performance & Rewards Hub` (`http://127.0.0.1:3104` & `:3106` local production builds)  
**Break Architecture:** Viewport-width driven (`Tailwind CSS` responsive breakpoints + fluid CSS grids), zero browser user-agent sniffing.

---

## 1. Device Class Layout Behavior

| Breakpoint Tier             | Tested Widths (Chromium / WebKit)                                        | Shell & Navigation                                                                       | Content Composition                                                                                  |
| :-------------------------- | :----------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **Small & Large Mobile**    | `320x568`, `360x800`, `375x812`, `390x844`, `430x932`                    | Compact `h-14` top header + left drawer trigger + fixed `BottomNav` w/ `safe-area-inset` | Single-column KPI/Hero stack (`320px` safe), card-mode table fallbacks, center `+ Ajukan` dock CTA   |
| **Tablet / iPad Portrait**  | `768x1024`, `820x1180`, `834x1194`, `1024x1366`                          | `68px` compact left icon rail + top header drawer button (`lg:hidden`)                   | 2-column metric grid (`md:grid-cols-2`), collapsible Reviewer filters (`<details>`), right Sheets    |
| **Tablet / iPad Landscape** | `1024x768`, `1180x820`, `1194x834`, `1366x1024`                          | Full collapsible desktop sidebar (`lg:block`) with active vertical accent bar            | Multi-column KPI/Leaderboard split (`1024px+`); chart X-axis ticks compact (`11px`) to avoid overlap |
| **Desktop & Wide**          | `1280x720`, `1366x768`, `1440x900`, `1536x960`, `1920x1080`, `2560x1440` | Expandable/collapsible `232px` sidebar (`localStorage` persisted)                        | Fluid `max-w-[1600px]` shell wrapper + semantic `<ContentContainer size="form/dashboard/wide" />`    |

---

## 2. Verified Cross-Device Matrix Results (Post-Sprint 02 Polish)

Every check below executed against the compiled Next.js 16.5.1 production build wired to local PostgreSQL 17:

- **Chromium 19-Viewport Matrix:** `76` matrix sweeps (`19 viewports` x `/employee`, `/employee/leaderboard`, `/employee/submissions/new`, `/employee/rewards`) + `15` targeted role/viewport checks (`/login`, `/reviewer/queue`, `/admin*`, `/management*`) = **`91` verified viewport/route pairs**, **`0` horizontal overflows (`overflow: false`)**, **`0` broken images (`brokenImages: 0`)**, `0` console/page/5xx errors.
- **Emulated WebKit Engine Verification (`wk-390`, `wk-768`, `wk-1440`):** **`6` route/viewport checks** (`/employee`, `/employee/leaderboard`) — **`0` horizontal overflows**, **`0` broken SVG/img elements**. _(Note: WebKit was verified using Playwright Desktop/Mobile viewport emulation on macOS; no physical iPhone or physical iPad hardware was used.)_
- **Browser Zoom Verification (`1440x900` on `/employee`):** **`125%` zoom (`overflow: false`)**, **`200%` zoom (`overflow: false`)**.
- **Hero Compactness Measurement:** Featured Competition Hero (`FeaturedCampaignHero`) measured **`222px` tall** at `1440x900` (`04-employee-home-desktop-light.png`), fitting hero + 4 KPI cards + category row comfortably above the desktop fold.
