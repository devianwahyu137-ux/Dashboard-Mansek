# EMPLOYEE_UX_REPORT.md — Sprint 03 Employee Experience & Gamification Hub

**Audit Date:** 2026-12-15 (Asia/Jakarta)  
**Scope:** Participant Hub (`Beranda`, `Kompetisi`, `Klasemen`, `Aktivitas Saya`, `Ajukan Pencapaian`, `Reward`, `Profil & Preferensi`) backed by local OrbStack PostgreSQL 17 and synthetic Area 3 data.

---

## 1. Employee Experience Summary

Sprint 03 transformed the employee-facing routes from functional phase screens into a streamlined, low-friction Participant Hub aligned with Sprint 02's **Corporate Performance Arena** design system:

1. **Beranda Peserta (`/employee`):**
   - Places the active competition (`FeaturedCampaignHero`) at the top across mobile, tablet, and desktop with competition period (`01 Okt 2026 – 31 Des 2026`), submission deadline (`31 Des 2026, 23.59 WIB`), **Personal Verified Points**, reward milestone progress, primary `Ajukan Pencapaian` CTA, and `Detail Kompetisi` link.
   - Eliminates Hero metric duplication below the Hero; compact metric strip tracks non-redundant signals (`Peringkat Anda` scoped to active campaign, `Menunggu Verifikasi`, `Perlu Perbaikan` / `Pencapaian Disetujui`, and `Progres Reward %`).
   - Surfaces actionable **3 Category Cards (`Trading Saham`, `General Event`, `Rating Racing`)** directly on Home for 1-click entry into category-aware submission.
   - Replaces raw engineering terms (`Point Ledger`, `Workspace Aktif`) with user-friendly Indonesian copy while keeping the synthetic `Demo Sintetis` badge clearly visible.
2. **Kompetisi (`/employee/campaigns` & `/employee/campaigns/[id]`):**
   - Uses `getCompetitionCatalog` to inspect live eligibility (`open_all` vs `campaign_participants`) and campaign lifecycle grouping (`Berjalan`, `Akan Datang`, `Selesai & Difinalisasi`).
   - When 1 active competition exists, renders a rich featured showcase with all 3 categories, configured point ranges, reward terms, and category-specific context (`Trading Saham` clarifies bursa `Open/Closed` is distinct from claim approval).
   - Removed raw internal codes (`YEC-2026`, `rule_type` enums) from employee competition UI.
3. **Ajukan Pencapaian & Revisi (`SubmissionForm`, `RevisionForm`):**
   - Added pure metadata resolver `getActivityFormFieldMeta` ([scoring.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/submissions/scoring.ts)).
   - Carries `?campaign=` & `?category=` into preselected pills/dropdowns; collapses single-campaign selection into an informative card; hides `declaredMetricValue` for `fixed` activities while keeping metric inputs dynamic & labeled for `points_per_quantity` / `threshold` / `milestone` / `RATING_RACING`; auto-fills a clean title (`<Aktivitas> (YYYY-MM-DD)`) for simple `fixed` participation; adapts placeholders per category so Townhall examples never appear under `Trading Saham`; defaults WIB date to today; shows `"Estimasi belum dapat dihitung"` when metric is still missing; states `"Poin akan masuk ke klasemen setelah pengajuan disetujui."`; and redirects with `highlight=<uuid>` so the success banner links straight to the created submission detail.
   - Upgraded `RevisionForm` with live point recalculation preview (`computeEstimatedPoints`), optional supplementary evidence reference, and explicit Reviewer revision reason banner.
4. **Aktivitas Saya (`/employee/submissions`, `[id]`, Slide-Over Detail `Sheet`):**
   - Simplified filter tabs into **4 clear groups** (`Semua`, `Diproses`, `Perlu Tindakan`, `Selesai`) while retaining an optional secondary `Filter Rinci` dropdown so no backend status is lost.
   - Replaced ambiguous `"Est. 50 / Award 0"` shorthand with clear labels (`+100 poin diperoleh / Resmi masuk klasemen`, `Estimasi 50 poin / Menunggu verifikasi`, `Perlu diperbaiki`).
   - Added slide-over quick Detail `Sheet` (`Ringkas`) alongside the full detail route, highlighting Reviewer feedback and direct `Perbaiki` CTAs on `revision_requested` items.
5. **Klasemen (`/employee/leaderboard`):**
   - Defaults strictly to the active (or selected) competition rather than combining unrelated campaigns by default; synchronizes all sections (header badge, category tabs, personal position callout, podium, search, and paginated table) to the same campaign + authorized regional scope.
   - Styled Gold / Silver / Bronze accents on `ResponsivePodium` (adapting cleanly to 1, 2, or 3 participants without inventing phantom rank #3, profile photos, or fabricated trend arrows).
   - Displays `"0 poin · Peserta Eligible"` with a prompt to submit for eligible participants not yet on the `> 0` leaderboard (verified with Kalimantan demo employee Citra Lestari).
6. **Reward & Pencapaian (`/employee/rewards`):**
   - Added lightweight custom inline SVG emblems ([reward-badge-svg.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/reward-badge-svg.tsx)), linked campaign title & period, removed raw internal `reward.code`, and enforced 6 explicit reward statuses (`Target Belum Tercapai`, `Target Poin Tercapai — Menunggu Finalisasi Peringkat`, `Target Tercapai — Memenuhi Syarat Evaluasi`, `Reward Resmi Ditetapkan`, `Reward Didistribusikan`, `Penghargaan Dicabut`) so completed progress bars never falsely imply an awarded prize.

---

## 2. Live 11-Step Employee Journey Verification & Timing

Executed via `sprint03_employee_qa.mjs` against Next.js `next start -p 3100` + reset local OrbStack PostgreSQL 17:

| Journey Step                                            | Verified Result (Observed Tool Output)                                                                                                                                                                                                                 |
| :------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Employee Login (`employee.jabar@area3-demo.invalid`) | Landed cleanly on `/employee`, verified Hero (`100` poin), `#2` rank, `1` pending, `1` approved, zero horizontal overflow across `1440x900`, `768x1024`, `1024x768`, `390x844`                                                                         |
| 2. View Active Competition & Detail                     | Viewed featured showcase (`/employee/campaigns`) & `/employee/campaigns/[id]` with 3 categories & reward terms                                                                                                                                         |
| 3. Category Selection -> Form Carry-Through             | Clicked `General Event` CTA (`?campaign=...&category=60000000-0000-4000-8000-000000000002`); form hid irrelevant metric field (`metricHidden=true`) and auto-populated `"Partisipasi Event Area 3 (2026-12-15)"`                                       |
| 4. Measured Simple Fixed Submission (`General Event`)   | **3 interactions** (category CTA -> optional note -> `Kirim untuk Review`), completed in **2,294 ms (`2.29 detik`)** automated headless Playwright runtime against local Supabase (`submitted=1`, `highlight` created cleanly)                         |
| 5. Activity History & Detail Sheet                      | Tested simplified filter pills (`Diproses`, `Selesai`), clear labels (`Estimasi 50 poin`, `+100 poin diperoleh`), and interactive slide-over `Sheet` drawer                                                                                            |
| 6. Live Revision Loop (Reviewer -> Employee)            | Reviewer requested revision (`Minta Revisi`) -> Employee Home surfaced revision banner (`homeBanner=true`), opened `/employee/submissions/[id]/revision`, edited title + reference, verified live `50 poin` preview, and resubmitted (`resubmitted=1`) |
| 7. Verified Points Balance Consistency                  | Home (`100`), Leaderboard (`#2 · 100 poin`), and Rewards (`100 / 100 poin`) remained synchronized; pending/revised claims added `0` official points                                                                                                    |
| 8. Campaign-Scoped Leaderboard & 0-Point Eligibility    | Primary employee ranked `#2`; Kalimantan `0`-point eligible employee (`employee.kalimantan`) verified explicit `"0 poin · Peserta Eligible"` callout                                                                                                   |
| 9. Reward Progress Honesty                              | `Sinta Maharani` (`100/100` points) saw `"Target Poin Tercapai — Menunggu Finalisasi Peringkat"` without fake official assignment                                                                                                                      |
| 10. Theme Switch                                        | Toggled Light -> Dark -> Light cleanly (`isDarkAfterClick=true`)                                                                                                                                                                                       |
| 11. Account Menu Logout                                 | Clicked `Menu akun` -> `Keluar dari Sesi`, cleanly terminated session to `/login`                                                                                                                                                                      |

> **Target Benchmark Note:** Automated headless browser execution completed in ~2.29 seconds / 3 interactions once navigated to category CTA; real human completion times (~60s target) require user observation during mentor/UAT sessions.

---

## 3. Captured Sprint 03 Screenshots (`docs/refinement-v2/screenshots/sprint-03/`)

- **Employee Home:** `home-desktop.png`, `home-ipad-portrait.png`, `home-ipad-landscape.png`, `home-mobile-390.png`
- **Competitions:** `competitions-desktop.png`, `competitions-detail-desktop.png`
- **Submission & Revision:** `submit-category-desktop.png`, `submit-category-mobile.png`, `revision-form-desktop.png`
- **Activity History:** `history-desktop.png`, `history-drawer-desktop.png`
- **Leaderboard, Rewards & Profile:** `leaderboard-desktop.png`, `leaderboard-mobile.png`, `rewards-desktop.png`, `profile-desktop.png`
