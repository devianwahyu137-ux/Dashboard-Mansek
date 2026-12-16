# SPRINT_STATUS.md — Master Handoff Log (V2.1 Finalization Track)

**Project:** AREA 3 — Performance & Rewards Hub  
**Tagline:** _One Team. One Challenge. One Achievement._  
**Release Track:** **V2.1 — Stable Mentor Demonstration Release**  
**Current Sprint:** **Sprint 03 Complete Locally (Independent QA, E2E Scenarios A–H & Mentor Delivery Handover · Cloud Release Remains Blocked on Owner P0/P1 Security Actions)**  
**Release Status:** **`READY FOR LOCAL MENTOR DEMONSTRATION`** _(Cloud `dashboard-mansek.vercel.app` blocked)_  
**Last Updated:** 2026-12-16 (Asia/Jakarta)

---

## 1. Sprint Tracker (V2.1 Track)

| Sprint        | Focus                                                              | Local Status | Cloud Status                                                                       | Handoff Artifact Summary                                                                                                                                                                                                                                                                                                                                                                      |
| :------------ | :----------------------------------------------------------------- | :----------- | :--------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sprint 01** | **Security, Cloud Deployment & System Hardening**                  | **VERIFIED** | **BLOCKED (P0 Secret Rotation + Auth Lock + Seed/Migration Parity Pending Owner)** | `SYSTEM_BASELINE.md`, `SECURITY_HARDENING_REPORT.md`, `CLOUD_PARITY_REPORT.md`, `DATABASE_INTEGRITY_REPORT.md`, `BUSINESS_RULE_GAPS.md`, `PERFORMANCE_BASELINE.md`, `VISUAL_BASELINE.md`, `CLOUD_REGRESSION_REPORT.md`                                                                                                                                                                        |
| **Sprint 02** | **Premium Visual Experience, Interactive UI/UX & Cross-Device QA** | **VERIFIED** | **Blocked on Sprint 01 Cloud Closure**                                             | `VISUAL_DIRECTION.md`, `DESIGN_SYSTEM_V2.1.md`, `VISUAL_ASSET_MANIFEST.md`, `RESPONSIVE_LAYOUT_SPEC.md`, `ROLE_EXPERIENCE_AUDIT.md`, `UI_UX_REFINEMENT_REPORT.md`, `ACCESSIBILITY_REPORT.md`                                                                                                                                                                                                  |
| **Sprint 03** | **Independent QA, Performance Optimization & Mentor Delivery**     | **VERIFIED** | **Blocked on P0/P1 Owner Security & Cloud Parity Checklist**                       | `FINAL_RELEASE_REPORT.md`, `FINAL_QA_REPORT.md`, `FINAL_SECURITY_REPORT.md`, `CLOUD_VERIFICATION_REPORT.md`, `PERFORMANCE_REPORT.md`, `RESPONSIVE_TEST_REPORT.md`, `ACCESSIBILITY_FINAL_REPORT.md`, `VISUAL_MOTION_QA.md`, `KNOWN_ISSUES.md`, `RELEASE_NOTES_V2.1.md`, `MENTOR_BRIEF.md`, `MENTOR_DEMO_GUIDE.md`, `USER_GUIDE_*` (4), `MENTOR_FEEDBACK_TEMPLATE.md`, `DEPLOYMENT_HANDOVER.md` |

---

## 2. Completed Work in V2.1 Sprint 02

1. **Design Tokens, Restrained Motion & Original Vector Asset Family:**
   - Added GPU CSS motion tokens, keyframe animations (`arena-enter`, `arena-float`, `arena-orbit`), three-layer pausing (`prefers-reduced-motion`, synchronous `area3-reduced-motion` toggle in Profile, `IntersectionObserver` + `visibilitychange` + manual Pause toggle on Hero SVG).
   - Created `7` lightweight static SVGs under `public/illustrations/` (`4,762 bytes` raw total) + `4` dynamic vector React components (`ArenaHeroIllustration`, `LoginArenaIllustration`, `RegionalAccentMark`, `RewardBadgeSvg`).
2. **Global Shell & Primitive Refinements:**
   - Expanded `AppShell` workspace container to `max-w-[1600px]`, added tablet `< lg` top-bar drawer access, clean collapsed active indicator, deduplicated header workspace switcher, Notification `Popover` deep links + `Tandai semua` mark-read action, and real user `StatusBadge` in Account Menu.
   - Enhanced shared UI (`ProgressBar` >100% exceedance callout, `<TablePagination>` & `min-w-[540px]` table widths, `ConfirmDialog` pending state & destructive red icon styling, `<FormSkeleton>` & `<TableSkeleton>`, `formatPoints` `id-ID` formatting, `SheetDescription`, and unclipped/responsive Recharts `ComparisonBarChart`).
3. **Role Experience Refinements:**
   - **Participant Hub (`/employee/*`):** Compact `222px` hero, removed redundant CTA & unread banner clutter above fold, fixed mobile podium `#1` stack order, added tie `(Seri)` & empty podium labels, separated milestone vs rank rewards cleanly (`RewardRecognitionCard` wrapped nicely for narrow viewports), bounded WIB date inputs, and added chronological review log (`points_decided`) in Activity drawer.
   - **Reviewer Control Center (`/reviewer/queue`):** Sticky scrollable master-detail workbench on desktop, collapsible `<details>` filters below `lg`, explicit `Metadata saja` evidence wording, live pending confirmation lock, and removal of demo-jargon quick presets.
   - **Admin & Management Control Center (`/admin/*`, `/management*`):** Cleaned `/admin` overview layout, Sheet drawer participant editor + role revocation confirmation, filtered reward eligibility rank lookups strictly to latest `snapshot_key`, added Indonesian labels for raw audit keys (`seed.initialized`, `ledger.reversed`), transformed `/management` into a synchronized **Executive Intelligence Hub** with **Regional Executive Scorecards**, fixed participation denominators, and added pagination + `dateFrom <= dateTo` guard on reports.
4. **Local Verification & Visual Inspection:**
   - Verified `91` Chromium viewport checks (`19` viewports `320px`–`2560px`), `6` WebKit emulated checks (`390`, `768`, `1440`), `125%`/`200%` zoom checks (`0` overflow, `0` broken images), interactive submit -> approve -> Sheet -> reduced-motion E2E assertions, and `27` inspected PNG screenshots under `docs/finalization-v2.1/screenshots/sprint-02/`.

---

## 2b. Completed Work in V2.1 Sprint 03

1. **PostgreSQL & RLS Hardening (`202612160002_v21_sprint03_finalization.sql` + `tests/sql/verify_v21_sprint03_live.sql`):**
   - Closed Reviewer direct PostgREST `UPDATE` gap on `submissions` (`submissions_update_scoped`); blocked `withdrawn` after campaign closure/finalization; enforced Asia/Jakarta `[starts_at, min(ends_at, todayWIB)]` date checks; locked rank-based awards to `finalized` campaigns; tightened campaign/activity/rule/snapshot immutability triggers; harmonized `p.status = 'active'` on `get_campaign_leaderboard`.
2. **Application & UX Defect Fixes:**
   - Fixed Reviewer toast delivery inside `useActionState`, closed dual-role (`MANAGEMENT + REVIEWER`) queue leakage and Reviewer region dropdown leakage, fixed Leaderboard region Reset + search podium highlight + empty `<option>` guard, switched `ActivityHistoryList` Sheet to live selection, aligned WIB date & `points <= 0` validation across client/server/SQL, replaced `100` placeholder Hero target bar, removed duplicate campaign/management fetches, added `Map` lookup optimization & `PG_INT4_MAX` validation, and added `COPY ./public` to `Dockerfile`.
3. **Full E2E Scenarios A–H, Cross-Device QA & Handover Pack:**
   - Executed live Scenarios **A–H**, invalid-login/back/reload/filter-reset checks, `76` Chromium viewport checks (`19` viewports), `9` WebKit emulated checks, `100%/125%/200%` zoom, inspected `30` final PNG screenshots in `docs/finalization-v2.1/screenshots/final/`, restored clean demo seed (`reset-demo-db.sh`), and delivered `18` mentor & handover documents.

---

## 3. Critical Blockers Remaining (Carried from Sprint 01 — Unchanged)

1. **P0 — Rotate Exposed `sb_secret_*` Key (`sojwqfzzxcazgsqokkss`):** Owner rotation, revocation, Supabase log review, Vercel env update, and redeploy remain mandatory before using or demonstrating the live cloud site.
2. **P0 — Disable Public Self-Signup on Cloud Auth (`sojwqfzzxcazgsqokkss`):** Turn OFF `Allow new users to sign up` in Supabase Cloud Auth Providers.
3. **P1 — Cloud Migration, Seed & Deployment Parity:** Link `sojwqfzzxcazgsqokkss`, push pending migrations (`202612160001` & `202612160002`), verify non-production `seed.sql`, push `main`, redeploy Vercel (verified currently missing V2.1 `CSP`), and run Cloud E2E regression.
4. **Deferred Checks:** Lighthouse CLI / automated `axe-core` audit, manual screen reader walkthrough, physical iOS/iPadOS hardware verification, Vercel CLI logs, and corporate stakeholder decisions (`OQ-01`–`Q-12`).

---

## 4. Final Readiness Assessment (V2.1 Sign-Off)

- **Local Mentor Demonstration Track (`127.0.0.1` + OrbStack PG 17):** **`READY FOR LOCAL MENTOR DEMONSTRATION`**
- **Cloud Mentor URL (`dashboard-mansek.vercel.app`):** **`BLOCKED — HELD BY P0/P1 OWNER ACTIONS ABOVE`**
