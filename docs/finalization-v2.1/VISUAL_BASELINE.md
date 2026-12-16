# VISUAL_BASELINE.md — Rendered UI & Responsive Baseline (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01 (`Security, Cloud Deployment & System Hardening`)  
**Inspection Date:** 2026-12-16 (Asia/Jakarta)  
**Rendered Target:** Local production build (`http://127.0.0.1:3102`) connected to local PostgreSQL 17 / Supabase Auth using Playwright Chromium (`1440x900` desktop & `390x844` mobile emulation).

---

## 1. Captured Baseline Screenshots (`docs/finalization-v2.1/screenshots/baseline/`)

| File                               | Viewport   | Mode  | Verified Rendering Notes                                                                                                            |
| :--------------------------------- | :--------- | :---- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `login-desktop-light.png`          | `1440x900` | Light | Two-column Corporate Performance Arena layout renders cleanly; public signup notice visible; no leaked demo passwords on form.      |
| `employee-home-desktop-light.png`  | `1440x900` | Light | Featured competition hero (`Year-End Championship 2026`), verified points, rank, 3 category cards, and preview table align cleanly. |
| `employee-home-mobile-390.png`     | `390x844`  | Light | Compact mobile header + bottom navigation (`4` items + primary `+` submission action); `hasOverflow: false`; readable contrast.     |
| `employee-leaderboard-desktop.png` | `1440x900` | Light | Top podium cards (`Rank #1`, `#2`, `#3`) + full ranking table + campaign/category/region selectors render without clipping.         |
| `approval-center-desktop.png`      | `1440x900` | Light | Desktop master-detail Approval Center renders searchable queue (`Left`) and inspection panel (`Right`) cleanly.                     |
| `admin-overview-desktop.png`       | `1440x900` | Light | Control Center summary with workspace switcher, actionable counters, regional chart, and priority navigation.                       |
| `management-reports-desktop.png`   | `1440x900` | Light | Read-only Management reporting view with filter bar, summary metrics, and CSV export control; no write actions exposed.             |

---

## 2. Visual & Interaction Observations Identified for V2.1 Sprint 02

1. **Duplicate Submission CTAs Above the Fold (`employee-home-desktop-light.png`):**
   - On desktop Employee Overview, `+ Ajukan Pencapaian` currently appears in three simultaneous locations above the fold: the sidebar primary button, the `PageHeader` action slot, and inside the featured campaign hero card. Functional and aligned, but a clear candidate for Sprint 02 visual consolidation to strengthen hierarchy.
2. **Post-Approval Detail Panel State (`submission-detail-panel.tsx`):**
   - Upon clicking **Setujui Pengajuan** in Approval Center, RSC `revalidatePath` immediately transitions the right-hand inspection pane from interactive decision buttons to the post-decision summary card (`Disetujui` status pill / decision record). Functional behavior is solid; Sprint 02 should verify toast feedback clarity and smooth keyboard focus handoff to the next pending item.
3. **Sprint 01 Scope Boundary:**
   - Per V2.1 Sprint 01 instructions, no full visual redesign, multi-theme sweep, or WebKit/16-viewport screenshot matrix was re-run in this sprint; those checks belong to Sprint 02 / Sprint 03 final visual QA.
