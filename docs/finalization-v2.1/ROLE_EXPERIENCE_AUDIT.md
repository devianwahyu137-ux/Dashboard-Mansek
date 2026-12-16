# ROLE_EXPERIENCE_AUDIT.md — Multi-Role UX & Flow Inspection (V2.1 Sprint 02)

**Audit Scope:** All 4 authorized workspaces (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`) plus shared Authentication & Profile experiences verified against live local PostgreSQL 17.

---

## 1. Shared Entry & Account Surfaces

- **Login (`/login`):** Desktop splits clean branding proposition (`LoginArenaIllustration` desktop-only so mobile opens directly onto the login form — `03-login-mobile-390.png`) and credential card (`autocomplete`, visibility toggle, `<StateBanner>` validation, invitation-only disclosure). Verified Light & Dark (`01`, `02`).
- **AppShell Header & Menus (`app-shell.tsx`):** Removed duplicated workspace switcher when desktop sidebar is expanded; top header houses subtle `Demo` tag, regional badge (`RegionalAccentMark`), Notification Popover with deep links (`submission` / `campaign` / `reward`) and `Tandai semua` mark-read action, `ThemeToggle`, and Account Dropdown showing real account status (`StatusBadge`).
- **Profile (`/profile` & `/employee/profile`):** Preserved theme preferences (`Light`/`Dark`) and added interactive `<MotionPreferenceToggle />` alongside account status badge.

---

## 2. Participant Hub (`EMPLOYEE`)

- **Employee Overview (`/employee`):** Eliminated duplicate `+ Ajukan Pencapaian` CTA in `PageHeader` and removed redundant unread-notification `StateBanner` (moving unread notifications solely to the Notification Popover). Revision-required alert banner remains visible cleanly only when `revisionCount > 0`. Compact `222px` Hero, 4 balanced KPI cards (`Peringkat Saat Ini`, `Menunggu Verifikasi`, `Pencapaian Disetujui`, `Target Reward`), 3 SVG-backed Category Cards, `Aktivitas Saya Terbaru`, compact `Klasemen Ringkas`, and stacked `RewardRecognitionCard` (`04`–`08`).
- **Competitions (`/employee/campaigns`, `/employee/campaigns/[id]`):** Active competition hero summary, `StatusBadge`, non-submittable Master Leaderboard note preserved cleanly, full category rule cards, and clear qualification indicator on `/campaigns/[id]` (`09`).
- **Submit & Revision (`/employee/submissions/new`, `/employee/submissions/[id]/revision`):** Enforces Asia/Jakarta `min`/`max` bounds on `<input type="date">`, displays inline reason if no submittable campaign/activity exists, auto-calculates rule preview (`SubmissionPointPreview`) while keeping official score locked on the server, preserves inputs on server errors, and disables double-submits via `useActionState` pending state (`14`).
- **Activity History (`/employee/submissions`):** Simplified tab buckets (`Semua`, `Diproses`, `Perlu Tindakan`, `Selesai`) + optional detailed status filter, explicit submission feedback banner after submit (`15`), chronological drawer (`Sheet`) review log displaying `points_decided`, and live pending `<ConfirmDialog>` withdrawal guard.
- **Leaderboard (`/employee/leaderboard`):** Mobile renders `#1` first via CSS order (`md:order-2` desktop podium centering, mobile natural DOM order `#1 -> #2 -> #3`), supports empty podium SVG fallback (`empty-queue.svg`), explicit `(Seri)` tie labels (`10`–`11`), synchronized campaign/category/region scope tabs with `aria-current="page"`, filter reset button, and `<TablePagination>`.
- **Rewards (`/employee/rewards`):** Clean visual separation between milestone-based rewards (with exceedance support when points > threshold) and rank-based Top-N rewards requiring campaign finalization (`12`).

---

## 3. Control Center (`REVIEWER`, `ADMIN`, `MANAGEMENT`)

- **Reviewer Overview & Approval Center (`/reviewer`, `/reviewer/queue`):** Scrollable desktop sticky split workbench (`16`), collapsible mobile/iPad filter accordion (`<details>` on `< lg` screens, `17`–`18`), explicit `Metadata saja` evidence indicator (no arbitrary uploaded files), removed technical `"Aturan Demo"`/`"sesuai ketentuan demo."` phrasing from reviewer quick presets, `<ConfirmDialog>` locking button states during `pending` submission, and focused textarea return on missing reviewer reason. Verified end-to-end claim submission -> approval -> DB persistence.
- **Admin Overview & Governance (`/admin`, `/admin/campaigns`, `/admin/participants`, `/admin/rewards`, `/admin/audit`):** Removed redundant bottom module shortcut tiles on `/admin` (`19`); replaced inline nested forms in `/admin/participants` with a clean right-hand `Sheet` drawer (`21`, `21b`) + destructive `<ConfirmDialog>` on role revocation; hid irrelevant `maxPoints` input when rule type is `fixed` and clamped campaign deadlines (`endsAt`) cleanly (`20`); filtered `getAdminRewardsData()` rank lookup strictly to latest `snapshot_key` and showed candidate points/rank context before assignment (`22`); translated raw DB audit keys (`seed.initialized`, `ledger.reversed`, `submission.review.*`) cleanly to Indonesian across `19` and `23`; revalidated `/admin/reports`, `/management`, `/management/reports` on `adjustLedgerAction`.
- **Management Executive Intelligence & Reports (`/management`, `/management/reports`):** Read-only Executive Hub (`24`, `26`) synchronizing Campaign & Region selectors across KPIs, Regional Executive Scorecards (`Adopsi peserta` progress bar + `Rata-rata poin/pengaju`), unclipped Recharts regional/category comparisons, Leaderboard top preview, and operational ratios. Reports page (`25`) accurately explains unique vs active-membership denominators, prevents inverted date range crashes cleanly, and adds `<TablePagination>` without adding heavy client dependencies.
