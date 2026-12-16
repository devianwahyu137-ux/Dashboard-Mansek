# PROJECT_STATE.md — AREA 3 Architecture, Audit & Release Record

**Release Track:** AREA 3 V4 Final — Sprint 03 (Release QA, Security, Deployment & Mentor Handover)  
**Status:** `READY FOR LOCAL MENTOR DEMO` (Cloud: `NOT READY / BLOCKED` — gerbang `BLK-01` belum selesai)  
**Last Updated:** 2026-12-16 (Asia/Jakarta)  
**Baseline Codebase:** `Dashboard Mansek` (`AREA 3 — Performance & Rewards Hub` V4 Final Sprint 02 commit `3a3430e` + Sprint 03 audit & handover, Next.js `16.5.1` + Supabase PostgreSQL 17)  
**Legacy Reference Audited:** `AREA3_COMMAND_CENTER_V1.00.html` (`1,749` lines, ~`5.6 MB` standalone file; local untracked reference only — never bundled or published)

---

## 1. Executive Summary & V3 Product Vision

AREA 3 V3 evolves the verified V2.1 **Performance & Rewards Hub** into **one integrated, easy-to-use AREA 3 platform** for desktop, iPad, and mobile browsers under a single login and shared `AppShell`.

The platform unifies **two strictly decoupled business modules**:

1. **Module 1 — Command Center (`Operational Monitoring`):** Modernizes every active operational capability from `AREA3_COMMAND_CENTER_V1.00.html` (Mission Control Matrix, 4-KPI Performance Monitor, Priority Alerts, Deadline Radar, KPI Editing & Monthly Snapshots, Executive Scorecard, Archives/History, Templates, and clean Guidebook) on top of authenticated PostgreSQL + RLS instead of fragile single-browser `localStorage`, `IndexedDB`, and OneDrive File System Access JSON files.
2. **Module 2 — Gamification (`Achievements, Points & Rewards`):** Preserves all working V2.1 Employee, Reviewer, Admin, and Management workflows (`campaigns`, `categories`, `activities`, `point_rules`, `submissions`, `submission_reviews`, immutable `point_ledger`, `leaderboard_snapshots`, `rewards`, `reward_awards`, and reporting/CSV export).

**Core V3 Simplification Principles:**

- **One Login, Shared Shell:** Users authenticate once through invitation-only Supabase Auth (`/login`) and navigate inside one responsive `AppShell` (`max-w-[1600px]`, mobile bottom bar `<= 5` tabs, tablet icon rail + drawer, desktop collapsible sidebar).
- **Task-Based Navigation by Authorized Permissions:** Navigation is generated directly from a user's authorized module capabilities and RBAC roles—eliminating the mandatory V2.1 `Participant Hub` ↔ `Control Center` mode switch for multi-role accounts.
- **Adaptive Entry Point:**
  - **Single-module users** enter their module dashboard directly (`/employee` for pure Gamification employees; `/command-center` for Command Center-only PIC/viewers).
  - **Multi-module users** land on a unified adaptive `/home` page displaying both operational summary and personal/governance tasks in plain Indonesian.
- **Strict Operational-to-Points Firewall:** Operational progress (`Approved`/`Historis Done`) and KPI actuals in **Command Center** MUST NEVER automatically mint `point_ledger` entries, create `submissions`, or issue `reward_awards`. Gamification points remain exclusively tied to verified employee submissions and audited ledger RPCs.

---

## 2. Existing Repository Audit (V2.1 Baseline Preserved)

Inspection of the existing codebase confirms a solid production-structured foundation that V3 extends incrementally without rewriting:

- **Framework & Security Headers:** Next.js `16.5.1` App Router (`output: 'standalone'`), React `19.3.1`, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), Tailwind CSS `v4`, Radix UI primitives, `recharts`, `zod`. `next.config.ts` enforces strict `CSP` (`script-src 'self' 'unsafe-inline'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`).
- **Auth & RBAC (`src/proxy.ts`, `src/features/auth/server.ts`, `src/lib/auth/rbac.ts`):**
  - `src/proxy.ts` (`proxy` export) refreshes SSR Supabase sessions and redirects unauthenticated requests to `/login`.
  - Server Components, Server Actions, and Route Handlers re-verify `supabase.auth.getUser()`, active `profiles.status = 'active'`, and active `user_roles` rows (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`).
  - Existing multi-role landing (`resolveDefaultRouteForRoles`) and `AppShell` (`src/lib/navigation/config.ts`) currently force dual-role users (e.g. `EMPLOYEE + REVIEWER`) to switch between `Participant Hub` and `Control Center` silos. V3 replaces that mandatory silo switch with unified task navigation.
- **Database Schema (`supabase/migrations/202612140001`–`202612160002`, `supabase/seed.sql`):**
  - `19` normalized PostgreSQL 17 tables + `v_user_point_balances`, full RLS policies, non-recursive `SECURITY DEFINER` helpers, self-review blocks, immutable `point_ledger` & `audit_logs`, atomic RPCs (`process_submission_review`, `admin_adjust_point_ledger`, `finalize_campaign`, `get_campaign_leaderboard`, `create_activity_with_rule`, `create_point_rule_version`).
  - `regions` holds the 3 canonical operational regions (`JABAR_JUARA`, `JATENG_DIY`, `KALIMANTAN`).
  - `categories` holds `Trading Saham`, `General Event`, `Rating Racing`, and non-submittable `Master Leaderboard`.
- **Existing Verified Quality Gates (from V2.1 Sprint 03):**
  - `npm run format:check`, `npm run typecheck`, `npx eslint . --max-warnings=0`, `npm run test` (`10` files / `55` tests), `npm run build` (`30` routes), Playwright E2E smoke + live PG 17 SQL verification scripts passed locally (`docs/PROJECT_STATUS.md`).
  - **Carried Cloud Blocker:** Supabase Cloud project `sojwqfzzxcazgsqokkss` and `dashboard-mansek.vercel.app` still require owner `sb_secret_*` rotation, disabling public signup in Cloud Auth, and pushing V2.1 migrations/build before cloud release.

---

## 3. Legacy HTML & JavaScript Audit (`AREA3_COMMAND_CENTER_V1.00.html`)

Source inspection of `AREA3_COMMAND_CENTER_V1.00.html` (`1,749` lines, ~`5.6 MB`) identified **13 active functional areas**, **3 hidden/superseded legacy areas**, exact KPI math, local storage keys, external dependencies, and severe security/compatibility blockers.

### 3.1 Active Legacy Domain Structure & Exact KPI Formulas

1. **Seeded Data Model (`seed`):** `50` operational items across `6` categories (`hnw`: `12` initial + `Area 3 Weekly Review` = `13`, `trader`: `12`, `aspirasi`: `19`, `strategic`: `6`, `eskalasi`: `0`, `pipeline`: `0`).
2. **Matrix Scopes & Status Semantics:**
   - `5` checklist scopes rendered in column order `[0, 1, 2, 4, 3]`: `Jabar Juara` (`0`), `Jateng DIY` (`1`), `Kalimantan` (`2`), `Buddy` (`4`), `Area 3` (`3`).
   - `6` status states (`apLabels`): `na` (`—` N/A), `open` (`•` Open), `pending` (`◷` Menunggu), `revision` (`↺` Revisi), `approved` (`✓` Disetujui), `legacy` (`✓*` Historis Done).
   - Binary completion mapping: `approved` and `legacy` count as `1` (done); `open`, `pending`, `revision` count as `0` (outstanding); `na` is excluded (`null`).
   - Row progress %: `Math.round(doneCount / applicableCount * 100)`.
3. **Preserved KPI Formulas (Performance Monitor `#win-margin` / `baselinePerformance`):**
   - **Pre Eligible Margin (count vs monthly target):** Default monthly target `5` per region (`15` Area 3 total), editable per region (`1..999999`). Regional `% = actual / target * 100`. **Area 3 total = `sum(actual) / sum(target) * 100%`**.
   - **Mass to Pareto (`%`), Dormant Activation (`%`), DayTrade (`%`):** Regional values are percentages (`0..100+`). **Area 3 aggregate = `areaAverage(vs)` = unweighted arithmetic mean of the 3 regions `(Jabar + JatengDIY + Kalimantan) / 3`** (explicitly documented in legacy source as an unweighted regional mean, not a weighted HO ratio).
   - **Regional Ranking Badges:** Dense-style comparison rank per KPI: `1 + count(otherRegionPct > regionPct)` (shown for the 3 geographic regions, omitted on the `AREA 3` summary card).
4. **Executive Scorecard (`#scorecardPopup`):**
   - `TRACKED ITEMS` = active non-archived programs matching current scope.
   - `CHECKED` = count of `1` cells out of total applicable cells (`0` or `1`).
   - `OUTSTANDING` = count of `0` cells + count of programs with `>= 1` open cell.
   - `EXECUTION RATE` = `done / applicable * 100%` (explicitly labeled _"Checklist, bukan KPI bisnis"_).
   - `NEXT REVIEW · SNAPSHOT` = quick focus shortcut (`01 DES`, weekly review filter).
5. **Deadline Radar (`#win-radar`):**
   - Month (`1M`) / Week (`1W`) calendar in `Asia/Jakarta` (`WIB`), built-in Indonesian National Holidays & Cuti Bersama (`SKB 3 Menteri 2026–2027`), recurring rules (`daily`/`weekly`/`monthly` + `time` WIB + `H-n` reminder + `until`), fixed routine patterns (`Dormant Activation` Tue/Wed, `Profiling HNW + Survey` Thu, `Mass to Pareto` COT `13:30`), historical 2026 date events, source program lookup (`radarSourceModal`), and independent agenda archive (`baselineRadarArchive`, auto-archiving events whose source items are all `Historis Done`).

### 3.2 Storage Mechanisms & External Dependencies Discovered

- **`localStorage` Keys:** `area3ExecutiveBI-v2` (programs/statuses/KPI metadata), `area3.kpi.baseline.history.v1` (monthly KPI snapshots), `area3.radar.nextActions.archive.v1` (agenda archives), `area3ExecutiveBI-personalLayouts-v23` (profiles/tiling layouts/themes), `area3ExecutiveBI-namedPriorityWorkspaces-v1`, `area3-layout-templates-v1:*`, `area3-theme-archive-v1`, `area3-watermark-intensity-v1:*`, `area3.v237.shared.outbox.*`, `area3.v237.name`, plus hidden Trading/Karaoke keys.
- **`IndexedDB` Stores:** `area3-ho-picture-archive-v1` (pasted HO screenshots up to 15 MB) and `area3-approval-evidence-v1` (status approval screenshots up to 12 MB).
- **File System Access API (`area3CollaborativeV237`):** `window.showDirectoryPicker` targeting `AREA3_V237_SHARED` folder (`AREA3_V237_MASTER.json` + append-only `a3master-edit-<uuid>.json` delta files).
- **External Network / CDN Dependencies:**
  - `https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js` (dynamic runtime script injection for HO screenshot OCR).
  - `https://halosky.dedyn.io/ajarika/daily-recommendation.html` (external un-sandboxed `<iframe>` + `postMessage` bridge in hidden `#win-recommendation`).
  - `https://proxy.cors.dev/` -> `https://query1.finance.yahoo.com/v8/finance/chart/` (public CORS proxy in hidden Native Chart).
  - `https://api.co.id/` / `https://use.api.co.id/idx/v2/` (IDX index constituents with user-entered API key).
  - `https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js` (TradingView embed).
  - `https://w.soundcloud.com/player/api.js` & `https://api.soundcloud.com/tracks` (Karaoke player/search).

### 3.3 Hidden / Superseded Legacy Features Discovered

1. **Standalone KPI Tiles (`#win-mass`, `#win-dormant`, `#win-daytrade`):** Explicitly hidden on startup (`L626, L670`) and stripped from taskbar (`L698, L700`) because `#win-margin` (`Performance Monitor`) superseded them with one combined 4-KPI card grid.
2. **Trading Desk (`#win-recommendation`):** Hidden on startup (`hidden` attr + `L626, L670`) — external recommendation iframe + crop modal (`#recCropModal`), WhatsApp Summary notes (`#summaryDialog`), Screener & Personal Watchlist (`#watchAddModal`, Donchian Channel `#dcDialog`), TradingView / Native Chart (`#tvIndexEditor`, `#tvStudiesDialog`), and client-side PIN-gated custom chart indicators (`tvStudiesDialog`).
3. **Orphaned Mobile Hooks (`.a3-mobile`, `#mobileNav`, `#mobileHeadTools`):** Referenced in CSS and Karaoke/Taskbar JS, yet never activated or rendered in DOM (`#mobileNav` does not exist in HTML).
4. **Desktop Tiling Engine & 11 Skins:** Pixel-calculated binary split-tree window manager (`partition()` / `place()`) with drag-docking and 11 CSS skins (`Default`, `Black Dark Mode`, `Soft Mode`, `Matcha`, `Priority Mandiri`, plus 6 archived themes) — fundamentally incompatible with responsive mobile/iPad layouts.

### 3.4 Legacy Security Risks Identified

1. **No Authentication / Self-Declared Identity:** `a3cName` explicitly states _"Nama uji (bukan autentikasi)"_; any user can alter statuses, targets, KPIs, or archive programs locally or in shared JSON without RBAC.
2. **Confidential Internal Data & Employee Photos Embedded in Source:** `seed` contains internal pipeline amounts, customer/system issue notes, and staff names; `L366` and `L1183` embed ~`2.6 MB` of base64 PNG team/leader portraits (`MORMEET`), and `L1741` embeds ~`2.3 MB` of internal guidebook WebP/PDF images.
3. **Client-Side PIN Hashes:** 12-digit PIN SHA-256 hashes + salts (`tvStudiesDialog` custom indicator locks) are embedded in client JS and trivially bypassed via DevTools.
4. **CSP Violations & Supply-Chain/Exfiltration Risks:** Runtime CDN injection (`tesseract.js` without SRI), public third-party CORS proxy (`proxy.cors.dev`), un-sandboxed external iframe (`halosky.dedyn.io`), and SoundCloud API calls violate `next.config.ts` CSP and leak operational/query metadata.
5. **DOM XSS & Inline Handler Surfaces:** Heavy `innerHTML` rendering (`renderFocus` and `baselinePerformance` interpolate metrics/titles without escaping in places) and inline `onclick="..."` handlers violate strict CSP and XSS hygiene.
6. **Unencrypted Local Evidence & Client-Only Privacy Veil:** Sensitive HO screenshots sit in local IndexedDB without retention/masking policy; Privacy Veil / Watermark / `@media print` block are cosmetic deterrents, not security controls.
7. **Browser-Locked Team Sync:** `showDirectoryPicker` fails completely on iOS/iPadOS Safari, Android mobile browsers, and Firefox, blocking cross-device collaboration.

---

## 4. Product Blueprint & Simplified Workflows

### 4.1 Simplified Two-Module Architecture

```
                         ┌─────────────────────────────────────┐
                         │    Single Login (/login, Invite-Only)│
                         └──────────────────┬──────────────────┘
                                            ▼
                         ┌─────────────────────────────────────┐
                         │  Adaptive Landing Resolver (/dashboard)│
                         └───┬──────────────┬──────────────┬───┘
                             │              │              │
        Single Module:       │  Multi-Module│              │ Single Module:
        Gamification Only    │  User        │              │ Command Center Only
                             ▼              ▼              ▼
                     ┌──────────────┐ ┌───────────┐ ┌──────────────────┐
                     │ /employee    │ │ /home     │ │ /command-center  │
                     │ (Direct)     │ │ (Adaptive)│ │ (Direct)         │
                     └──────────────┘ └─────┬─────┘ └──────────────────┘
                                            │
              ┌─────────────────────────────┴─────────────────────────────┐
              ▼                                                           ▼
┌──────────────────────────────┐                           ┌──────────────────────────────┐
│  Module 1: Command Center    │                           │  Module 2: Gamification      │
│  /command-center/*           │  <── STRICTLY DECOUPLED   │  /employee/* /reviewer/*     │
│  • Matrix & Detail           │      NO AUTO POINTS ──>   │  /admin/* /management/*      │
│  • Performance Monitor (4 KPI)│                          │  • Submit Activity & Track   │
│  • Priority Alerts           │                           │  • Reviewer Queue            │
│  • Deadline Radar            │                           │  • Leaderboard & Rewards     │
│  • KPI Edit & Monthly Recap  │                           │  • Campaign/Rule/Ledger Mgmt │
│  • Scorecard & Archives      │                           │  • Executive & CSV Reports   │
└──────────────────────────────┘                           └──────────────────────────────┘
```

### 4.2 Role & Simple User Workflows

| Persona / Role                                      | Primary Goal                                        | Simplified 3–4 Step Workflow in V3                                                                                                                                                                                                                                                                                           |
| :-------------------------------------------------- | :-------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Employee** (`EMPLOYEE`)                           | Ikut kompetisi dan kumpulkan poin terverifikasi     | 1. **Pilih Aktivitas** dari kompetisi aktif (`/employee/campaigns` or `/employee/submissions/new`) → 2. **Ajukan Pencapaian** dengan form sederhana + pratinjau estimasi aturan → 3. **Pantau Status** (`Menunggu`, `Revisi`, `Disetujui`) → 4. **Terima Poin** di _Point Ledger_, naik di _Klasemen_, dan klaim _Reward_.   |
| **Reviewer** (`REVIEWER`)                           | Verifikasi pengajuan wilayah/tim secara objektif    | 1. **Periksa Antrean** (`/reviewer/queue`, otomatis tersaring ke region/tim wewenang, anti-self-review aktif) → 2. **Putuskan** (_Setujui_, _Minta Revisi_, atau _Tolak_ + catatan) → 3. **Lanjut** ke pengajuan berikutnya secara mulus (atau pantau Command Center tanpa pindah mode).                                     |
| **PIC** (`cc_user_permissions = 'pic'`, or `ADMIN`) | Memperbarui status operasional & angka KPI          | 1. **Buka Command Center** (`/command-center`, filter wilayah/program tugasnya) → 2. **Perbarui Status** (`Open`, `Menunggu`, `Revisi`, `Disetujui`, `Historis Done`, `N/A`) atau **Edit KPI** (`/command-center/kpi` dengan pratinjau perubahan) → 3. **Simpan** (tersinkron otomatis ke PostgreSQL + tercatat di Riwayat). |
| **Admin** (`ADMIN`)                                 | Mengatur program, peserta, aturan poin & reward     | 1. **Konfigurasi Program** (Campaign/Kategori/Aturan Poin Gamifikasi di `/admin/campaigns` + Program/Target KPI Command Center) → 2. **Kelola Peserta & Hak Akses** (`/admin/participants`, termasuk penetapan scope `PIC` & role) → 3. **Kelola Reward & Audit** (`/admin/rewards`, `/admin/audit`, `/admin/reports`).      |
| **Management** (`MANAGEMENT`)                       | Memantau eksekusi operasional & performa gamifikasi | 1. **Pantau Ringkasan Terpadu** (`/home` / `/command-center` + `/management`) untuk KPI operasional Area 3, Scorecard, dan metrik Gamification per region → 2. **Telusuri Tren & Radar** (read-only) → 3. **Ekspor Laporan** (`/management/reports`, `/command-center/kpi` JSON/CSV).                                        |

---

## 5. Feature Parity Matrix (Legacy HTML → AREA 3 V3)

| Legacy Function                                                                                                                             | Expected Behavior                                                                                                                                                                                                     | V3 Destination                                                                                                                              | Sprint 05 QA Verdict                            | Verification Method                                                                              |
| :------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| **Mission Control Matrix** (`#win-matrix`)                                                                                                  | Tabel program per 6 kategori & 5 scope (`Jabar`, `JT-DIY`, `Kal`, `Buddy`, `Area 3`), 6 status (`na`–`legacy`), progress bar, pencarian, filter region/kategori/status, urut prioritas, tambah & detail program       | `/command-center` (Tab `Kegiatan` & `Command View`; Popover 6 status, Detail Sheet + riwayat, Mobile Card List)                             | **Passed**                                      | E2E create/status/reload/history/archive/empty state & `320–1920px` verified                     |
| **Performance Monitor** (`#win-margin`, combined 4 KPIs)                                                                                    | 4 KPI (`Pre Eligible Margin`, `Mass to Pareto`, `Dormant Activation`, `DayTrade`), kartu 3 region + `AREA 3` (`sum/target` untuk Margin; rerata tak berbobot untuk 3 KPI `%`), rank badge, edit target bulanan Margin | `/command-center` (Tab `Ringkasan`, `Performa` & `Command View` KPI strip; Target Editor Modal)                                             | **Passed**                                      | Unit tests verified exact formulas + E2E KPI grid & Target Editor verified                       |
| **Priority Alerts** (`#win-alerts`)                                                                                                         | Daftar program dengan status `open` terbanyak; filter independen per region/scope & kategori; klik buka detail program                                                                                                | `/command-center` (Tab `Ringkasan` & panel kanan `Command View`; langsung buka Detail Sheet)                                                | **Passed**                                      | Unit tests sorting/filters + E2E Standard, `/home`, & Command View verified                      |
| **Executive Scorecard** (`#scorecardPopup`)                                                                                                 | 5 ringkasan cepat (`Tracked Items`, `Checked`, `Outstanding`, `Execution Rate` checklist-only, `Next Review`) + filter klik langsung ke Matrix                                                                        | `/command-center` (Tab `Ringkasan` 5 tile klik-filter langsung ke tab `Kegiatan`)                                                           | **Passed**                                      | Unit test math + E2E visual & interactive filter jump verified                                   |
| **Deadline Radar** (`#win-radar`)                                                                                                           | Kalender `1M`/`1W` WIB, highlight libur nasional & cuti bersama 2026–2027, aturan rutin, agenda berulang (`daily`/`weekly`/`monthly` + `H-n` reminder), klik ganda tambah kegiatan, lacak sumber ke Matrix            | `/command-center?tab=agenda` & `/command-center/radar` (Desktop kalender 7-kolom + Next Actions; Mobile daftar agenda; terhubung ke Matrix) | **Passed**                                      | Unit tests recurrence/SKB 3 Menteri + E2E `1M`/`1W` & libur Des 2026 verified                    |
| **KPI Quick Edit & Monthly Summary** (`#baselineQuickKpi`, `#baselineKpiHistory`)                                                           | Edit nilai aktual 4 KPI per region (`manual` flag + catatan sumber), capture snapshot bulanan (`Manual`/`Auto EOM`), filter bulan, hapus capture, export JSON                                                         | `/command-center?tab=performa`, `/command-center/kpi` & `/api/command-center/kpi-export` (mendukung `?month=YYYY-MM`)                       | **Passed**                                      | SQL RPCs + JSON export `401`/`403`/`200` + E2E Quick Edit & snapshot capture/delete verified     |
| **Archives & History** (`#baselineArchiveDialog`, `#baselineRadarArchive`, `#apHistory`, `#a3cHistory`)                                     | Soft-archive & pulihkan program Matrix (melindungi 4 program KPI), arsip/auto-arsip agenda Radar (`Historis Done`), riwayat perubahan status per cell & shared audit history                                          | `/command-center` (`Kegiatan -> Arsip Program`, `Agenda -> Arsip Radar`, Detail Sheet Status History) & `/command-center/archive`           | **Passed**                                      | Immutable history PG 17 + E2E create/status/history/archive & Radar restore verified             |
| **HO Data Update & OCR** (`#hoModal`, `Tesseract.js`, IndexedDB archive)                                                                    | Paste/upload screenshot HO & update terstruktur per program terkunci dengan diff preview & konfirmasi eksplisit                                                                                                       | `/command-center` (Referensi HO pada Detail Sheet + `cc_evidence_references` teks); **Client CDN OCR & Upload Screenshot Ditunda**          | **Blocked (`BLK-04` / `OQ-04`)**                | Text evidence refs verified E2E; image OCR/upload intentionally gated behind compliance sign-off |
| **Status Evidence Images** (`area3-approval-evidence-v1`)                                                                                   | Lampiran bukti teks/referensi & gambar per status program                                                                                                                                                             | Detail Sheet Program → form teks `Referensi Bukti Operasional` (`cc_evidence_references`); unggah berkas gambar gated `OQ-04`               | **Passed (Text) · Blocked (`OQ-04` Images)**    | Text evidence E2E & PG 17 RLS verified; image upload awaits retention/masking policy             |
| **Team Sync** (`area3CollaborativeV237` File System Access)                                                                                 | Sinkronisasi multi-user lintas PC, histori bersama, tanpa bentrok diam-diam, backup JSON                                                                                                                              | **Superseded online:** PostgreSQL + RLS + `CONFLICT_VERSION` + Impor JSON Tervalidasi Admin; **Offline write queue** unconfirmed (`VQ-03`)  | **Passed (Online) · Blocked (Offline `VQ-03`)** | Live PG `CONFLICT_VERSION` & Admin duplicate-skip import E2E verified; offline unconfirmed       |
| **Workspace & Layout Templates** (`#layoutModal`, `#priorityWorkspaceModal`, `#layoutTemplateMenu`)                                         | Simpan/muat urutan prioritas & filter preset per user, theme toggle (Light/Dark)                                                                                                                                      | Tab `Tools & Pengaturan` (Preset Tersimpan PostgreSQL, `Standard`/`Command View`, `ThemeToggle`); desktop drag-dock tiling **Retired**      | **Passed (Presets/Modes) · Retired (Tiling)**   | Save/Delete Preset, Standard/Command View, Light/Dark & `320–1920px` verified                    |
| **User Guidebook** (`#userGuidebookDialog`, `a3UserGuideScript`)                                                                            | Panduan interaktif multi-bab untuk pengguna non-teknis                                                                                                                                                                | Skippable `FirstUseGuide`, Persistent Help Center (`/guidebook` + `?`), & drawer `Guidebook` di Command Center (aset visual sintetis)       | **Passed**                                      | E2E onboarding skip, `/guidebook`, `Escape` drawer close, & asset hygiene verified               |
| **MORMEET Banner, Privacy Veil & Watermark** (`#morMeetBanner`, `#privacyToggle`, `#watermarkToggle`)                                       | Toggle header branding MORMEET, opsional quick privacy veil/watermark sesi                                                                                                                                            | `MorMeetBanner` SVG sintetis, `PrivacyVeilOverlay`, dan `SessionWatermarkOverlay` slider (`5%–45%`)                                         | **Passed**                                      | E2E verified all toggles with zero employee photos / base64 bloat                                |
| **Individual Legacy KPI Tiles** (`#win-mass`, `#win-dormant`, `#win-daytrade`)                                                              | Panel terpisah yang sudah digabung di legacy ke Performance Monitor                                                                                                                                                   | Consolidated inside Performance Monitor (`/command-center`)                                                                                 | **Superseded**                                  | Covered and verified via Performance Monitor                                                     |
| **Trading Desk & Charting** (`#win-recommendation`, `halosky.dedyn.io`, `proxy.cors.dev`, `api.co.id`, TradingView, `tvStudiesDialog` PINs) | Hidden legacy module: external daily stock rec iframe, watchlist, screener, chart, client PINs                                                                                                                        | **Retired / Out of Scope**                                                                                                                  | **Retired**                                     | Confirmed excluded from `.next/static/` bundle, CSP, and navigation                              |
| **Karaoke / Music Player** (`#karaokePanel`, SoundCloud)                                                                                    | Floating SoundCloud karaoke widget                                                                                                                                                                                    | **Retired / Out of Scope**                                                                                                                  | **Retired**                                     | Confirmed excluded from `.next/static/` bundle, CSP, and navigation                              |
| **Orphaned Legacy Mobile Hooks** (`.a3-mobile`, `#mobileNav`)                                                                               | Dead CSS/JS hooks from earlier HTML iteration                                                                                                                                                                         | Superseded by unified V3 responsive `AppShell`                                                                                              | **Superseded**                                  | Chromium & WebKit responsive sweeps (`320px–1920px`)                                             |
| **Gamification Suite** (Campaigns, Submissions, Review Queue, Point Ledger, Leaderboard, Rewards, Reports, CSV)                             | Seluruh alur V2.1 `Participant Hub` + `Control Center` Gamification                                                                                                                                                   | `/home`, `/employee/*`, `/reviewer/*`, `/admin/*`, `/management/*` di bawah satu navigasi tugas (`AppShell` tanpa switcher silo)            | **Passed**                                      | Live E2E full lifecycle, SQL suites (`4/4`), `vitest` (`64`), Chromium & WebKit verified         |

---

## 6. Architecture & Minimum Database Plan

### 6.1 Database Design Strategy (Additive & Non-Breaking)

All **19 existing Gamification tables**, `v_user_point_balances`, and all **10 V2.1 migrations** remain untouched in structure and invariants. V3 adds **8 minimal, normalized `cc_*` / workspace tables** in a new migration (`202612170001_v3_command_center.sql` in Sprint 02), keeping `public.regions` strictly at 3 geographic regions so existing Gamification leaderboards and regional charts stay 100% intact.

| #   | Proposed Table                      | Purpose & Key Columns                                                                                                                                                                                                                                                                                                                             | Key Constraints & Security                                                                                                                                                                                                           |
| :-- | :---------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `public.cc_user_permissions`        | Grants Module 1 Command Center access & `PIC` edit scope without changing `roles.code` (`user_id`, `access_level` `'viewer' \| 'pic' \| 'manager'`, nullable `region_id`, `allow_area_scope` boolean, `allow_buddy_scope` boolean, `is_active`, `assigned_by`)                                                                                    | `UNIQUE NULLS NOT DISTINCT (user_id, region_id)`; `ADMIN` auto-maps to `manager`; `MANAGEMENT` auto-maps to `viewer`; RLS admin-managed only                                                                                         |
| 2   | `public.cc_categories`              | 6 Command Center categories (`HNW_MANDATORY_HO`, `TRADER_COMMUNITY`, `ASPIRASI_WILAYAH`, `STRATEGIC_ISSUES`, `FORM_ESKALASI`, `POTENSI_PIPELINE`)                                                                                                                                                                                                 | `UNIQUE (code)`, `display_order`, `is_active`                                                                                                                                                                                        |
| 3   | `public.cc_programs`                | Operational items (`category_code`, `title`, `deadline_label`, `deadline_date`, `schedule_config jsonb`, `notes`, `next_action`, `pic_name`, `pic_user_id`, `target_summary`, `priority_rank`, `is_kpi_protected`, `ho_notes`, `ho_action`, `ho_pic`, `ho_target`, `ho_updated_at`, `ho_source`, `archived_at`, `archived_by`, `version integer`) | Optimistic concurrency via `version` increment; soft-archive via `archived_at` (physical delete blocked for non-admin/audit safety); `created_by` FK                                                                                 |
| 4   | `public.cc_program_statuses`        | Status per program x 5 scopes (`scope_code IN ('JABAR_JUARA','JATENG_DIY','KALIMANTAN','BUDDY','AREA_3')`, nullable `region_id`, `status IN ('na','open','pending','revision','approved','legacy')`, `status_note`, `evidence_ref`, `updated_by`, `updated_at`, `version`)                                                                        | `UNIQUE (program_id, scope_code)`; RLS allows `ADMIN` (`manager`) or scoped `PIC` matching `region_id` / `allow_area_scope` / `allow_buddy_scope` / `pic_user_id`; trigger emits immutable `audit_logs` entry on every status change |
| 5   | `public.cc_kpi_metrics`             | Current regional actual & target values for the 4 KPIs (`metric_key IN ('pre_eligible_margin','mass_to_pareto','dormant_activation','daytrade')`, `region_id`, `program_id`, `unit IN ('count','percent')`, `actual_value >= 0`, `target_value > 0`, `source_kind IN ('seed','manual','ho_verified')`, `source_note`, `updated_by`)               | `UNIQUE (metric_key, region_id)`; RLS allows `ADMIN` for targets/all regions and scoped `PIC` for assigned region actuals; audit-logged                                                                                              |
| 6   | `public.cc_kpi_snapshots`           | Monthly KPI History captures (`period_month YYYY-MM`, `capture_mode IN ('manual','auto_eom','ho_sync')`, `note`, `snapshot_payload jsonb`, `captured_by`, `captured_at`)                                                                                                                                                                          | Immutable snapshot rows (insert + admin delete/cleanup only if policy permits); JSON export source                                                                                                                                   |
| 7   | `public.cc_agenda_archives`         | Archived / restored Radar agenda items (`archive_key`, `program_id`, `item_title`, `agenda_date`, `reason IN ('manual','historis_done')`, `archived_by`, `archived_at`, `restored_at`)                                                                                                                                                            | User/team scoped operational agenda archive separate from `cc_programs.archived_at`                                                                                                                                                  |
| 8   | `public.user_workspace_preferences` | Lightweight per-user saved Matrix filter/sort presets (`id`, `user_id`, `name`, `preset_type`, `config jsonb`, `is_default`)                                                                                                                                                                                                                      | Owner-scoped RLS (`user_id = auth.uid()`) replacing `localStorage` priority workspaces                                                                                                                                               |

**Deferred Optional Table (Gated by `OQ-04`):** `public.cc_evidence_files` (referencing private Supabase Storage bucket `command-center-evidence`) will only be added once image retention, client-masking rules, and MIME/AV policies are confirmed.

### 6.2 Strict Separation Invariants

- **Zero Cross-Module Point Triggers:** No foreign key, trigger, or RPC may bridge `cc_programs`, `cc_program_statuses`, or `cc_kpi_metrics` into `point_ledger`, `submissions`, or `reward_awards`.
- **Single Audit Trail:** Every Command Center status change, KPI/target update, program archive/restore, and permission grant writes a structured record into existing `public.audit_logs` via trusted server/RPC context.
- **Timezone Contract:** All timestamps stored in UTC (`timestamptz`); `deadline_date`, Radar calendars, KPI `period_month`, and `HO` timestamps evaluated/displayed in `Asia/Jakarta` (`WIB`).

---

## 7. Permission, Module Access & Route Strategy

### 7.1 Effective Permission Resolution

Existing `roles` (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`) remain canonical. Module capabilities derive cleanly from `roles` + `cc_user_permissions`:

| Role / Assignment                                                                                             | Module 1: Command Center                                                                              | Module 2: Gamification                                                                                                                                         | Default Landing Route                         |
| :------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **Pure `EMPLOYEE`** (no `cc_user_permissions`)                                                                | None                                                                                                  | Participant (`submit`, `track`, `leaderboard`, `rewards`)                                                                                                      | **`/employee`** (direct, single-module)       |
| **Operational-Only `PIC` or `CC Viewer`** (`cc_user_permissions` only, no `EMPLOYEE`/`REVIEWER`/`MANAGEMENT`) | `pic` (scoped edit status/KPI) or `viewer` (read-only)                                                | None                                                                                                                                                           | **`/command-center`** (direct, single-module) |
| **`EMPLOYEE` + `PIC`** (`EMPLOYEE` + `cc_user_permissions='pic'`)                                             | `pic` (scoped regional/program operational status & KPI update)                                       | Participant (`submit`, `track`, `leaderboard`, `rewards`)                                                                                                      | **`/home`** (adaptive multi-module home)      |
| **`REVIEWER`** (with or without `EMPLOYEE`; optional `pic` if assigned)                                       | `viewer` (or scoped `pic` if granted)                                                                 | Reviewer Queue (regional/team scoped, self-review blocked) + Participant if `EMPLOYEE`                                                                         | **`/home`** (adaptive multi-module home)      |
| **`MANAGEMENT`**                                                                                              | `viewer` (read-only Monitor, Matrix, Radar, Scorecard, KPI Recap)                                     | Management Executive & Reporting (read-only)                                                                                                                   | **`/home`** (adaptive multi-module home)      |
| **`ADMIN`**                                                                                                   | `manager` (full Command Center CRUD, all regions/Buddy/Area 3, targets, archives, JSON backup/import) | Full Gamification Governance (`campaigns`, `rules`, `participants`, `rewards`, `ledger`, `audit`, `reports`, plus `reviewer/queue` excluding self-submissions) | **`/home`** (adaptive multi-module home)      |

_(Note: Existing `/dashboard` redirects using this same `resolveLandingRoute(user)` rule so bookmarks and post-login redirects work seamlessly.)_

### 7.2 Route Map & Task-Based Navigation

- **Public / Auth:** `/login`, `/unauthorized`, `/api/health`, `/auth/logout`
- **Unified Entry:** `/home` (Adaptive Multi-Module Home — shows authorized Operational Pulse + Gamification Quick Actions/Tasks without forcing a hub switch), `/dashboard` (smart landing redirect), `/profile`, `/guidebook`
- **Module 1 — Command Center:**
  - `/command-center` — Matrix, Performance Monitor (4 KPIs), Priority Alerts, Scorecard summary, Program Detail Drawer
  - `/command-center/radar` — Deadline Radar (1M/1W Calendar, SKB 3 Menteri Holidays, Next Actions, Routine & Custom Schedules)
  - `/command-center/kpi` — KPI Quick Edit, Margin Monthly Targets, Monthly KPI Summary & JSON Export
  - `/command-center/archive` — Matrix Activity Archive & Radar Agenda Archive + Restore
- **Module 2 — Gamification (Existing V2.1 Routes Preserved):**
  - Participant tasks: `/employee`, `/employee/campaigns`, `/employee/campaigns/[id]`, `/employee/submissions`, `/employee/submissions/new`, `/employee/submissions/[id]`, `/employee/submissions/[id]/revision`, `/employee/leaderboard`, `/employee/rewards`, `/employee/profile`
  - Reviewer tasks: `/reviewer`, `/reviewer/queue`, `/reviewer/queue/[id]`
  - Admin & Management tasks: `/admin`, `/admin/campaigns`, `/admin/participants`, `/admin/rewards`, `/admin/reports`, `/admin/audit`, `/management`, `/management/reports`, `/api/reports/submissions`

**Navigation Shell Simplification (`src/lib/navigation/config.ts` + `src/components/layout/app-shell.tsx`):**

- Remove the mandatory `Participant Hub` vs `Control Center` mode switcher.
- Sidebar/Drawer displays **one unified, permission-filtered task tree** clearly grouped under `Beranda`, `Command Center` (if authorized), `Gamification` (if authorized), and `Panduan & Profil`.
- Pending Review counts or Priority Alert badges appear inline on the task link so a multi-role user (`ADMIN`, `REVIEWER`, `EMPLOYEE+PIC`) clicks straight to the task in one hop.
- Mobile bottom bar (`< 768px`) adapts cleanly to the user's primary authorized tasks (capped at `<= 5` tabs; secondary links live cleanly in the left Sheet drawer).

---

## 8. Responsive & Visual Design Direction

V3 builds directly on the verified **V2.1 Corporate Performance Arena** design system (`docs/finalization-v2.1/DESIGN_SYSTEM_V2.1.md`, `RESPONSIVE_LAYOUT_SPEC.md`)—rejecting the legacy HTML's non-responsive desktop pixel-tiling and 11 arbitrary themes in favor of a calm, accessible, nontechnical corporate fintech UI:

- **Palette & Typography:** Light-first default (`#F3F6FA` canvas, `#FFFFFF` cards, `#173758` Primary Navy, `#C7A15A` Muted Gold, `#16816A` Success) with full `.dark` parity (`#0B1422` / `#142237` / `#E7BD73` / `#46B89B`), `Plus Jakarta Sans` UI copy, `JetBrains Mono` codes, and `tabular-nums` for all KPI numbers, percentages, ranks, and WIB dates.
- **Nontechnical Plain Indonesian UX:** Replace cryptic legacy labels (`COT`, `HNW`, `HO`, internal abbreviations without context) with clear Indonesian labels and inline tooltips, clear status pills (`✓ Disetujui`, `✓* Historis Done`, `◷ Menunggu`, `↺ Revisi`, `• Open`, `— N/A`), and explicit confirmation/diff previews before saving KPIs or HO updates.
- **Responsive Breakpoint Strategy (Viewport-Driven, Zero UA Sniffing):**
  - **Mobile (`320px–767px`):** Stacked single-column cards—Performance Monitor 4 KPIs as compact expandable region cards; Mission Control Matrix as searchable/filterable program cards with inline tap-to-open status chips + bottom Sheet detail editor; Deadline Radar with segmented toggle (`Kalender` | `Agenda`); fixed bottom navigation (`<= 5` items + `safe-area-inset-bottom`).
  - **iPad / Tablet (`768px–1023px` Portrait & `1024px+` Landscape):** `72px` compact left icon rail + top drawer button (`< lg`), 2-column KPI grid, collapsible filter bar, horizontal-scroll-free responsive Matrix table with sticky program column and slide-over detail Sheet.
  - **Desktop (`1024px–1600px+`):** Full `236px` collapsible sidebar, high-clarity 2-column / grid Command Center layout (Performance Monitor strip + Scorecard bar at top; Matrix & Priority Alerts side-by-side or cleanly tabbed without overlapping floating windows), split Calendar + Next Actions in Radar.

---

## 9. Security Blockers, Operational Risks & Unresolved Business Decisions

### 9.1 Immediate Blockers Requiring Resolution Before Production / Cloud Demo

| ID         | Severity            | Blocker                                                                           | Impact & Required Action                                                                                                                                                                                                                                                                                                                                           |
| :--------- | :------------------ | :-------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **BLK-01** | **P0 (Cloud)**      | **V2.1 Cloud Secret Rotation & Public Signup Lock** (`sojwqfzzxcazgsqokkss`)      | Owner must rotate previously shared `sb_secret_*` key, update Vercel env vars, turn OFF `Allow new users to sign up` in Supabase Cloud Auth, and deploy V2.1+ migrations/CSP headers before any cloud demo.                                                                                                                                                        |
| **BLK-02** | **P0 (Data)**       | **Confidential Internal Data in Legacy HTML** (`AREA3_COMMAND_CENTER_V1.00.html`) | Legacy `seed` contains real pipeline figures, commercial fee/penalty notes, customer issues, and staff names. **Hard rule:** Use **strictly synthetic operational seed data** in repo/demo environments; build an Admin-only authenticated JSON import tool for private internal use only. Never commit or publish `AREA3_COMMAND_CENTER_V1.00.html` to `public/`. |
| **BLK-03** | **P0 (Privacy)**    | **Embedded Real Employee/Leader Portraits** (~`2.6 MB` base64 PNGs)               | `morMeetBanner` & `a3MormeetSeed` contain real employee photos. Replace with synthetic vector illustration in repo/demo; if internal portraits are required later, host in private authenticated Storage with HR/consent sign-off.                                                                                                                                 |
| **BLK-04** | **P1 (Policy/CSP)** | **HO Screenshot Upload & Client-Side OCR (`Tesseract.js`)**                       | `Tesseract.js` CDN injection violates strict `CSP`, adds multi-MB WASM weight, and `OQ-04` has not approved screenshot retention/SID masking/virus scanning. Sprint 03 delivers structured manual HO update + diff preview; OCR & image upload remain gated behind `OQ-04` sign-off.                                                                               |
| **BLK-05** | **P1 (Scope/Sec)**  | **External Untrusted Services & Hidden Modules**                                  | `halosky.dedyn.io`, `proxy.cors.dev`, `api.co.id`, TradingView, client-side indicator PINs, and SoundCloud Karaoke violate CSP, leak queries, and fall outside the two V3 modules. **Decision recommended:** Officially retire all of them in V3.                                                                                                                  |
| **BLK-06** | **P1 (Sync/UX)**    | **Offline Team Sync Expectations (`AREA3_V237_SHARED`)**                          | Legacy `showDirectoryPicker` OneDrive folder sync fails on iPadOS/mobile and causes split-brain files. Replacing it with PostgreSQL solves online multi-user sync across all devices, **unless** stakeholders require disconnected offline editing (which would add PWA/IndexedDB mutation queue complexity).                                                      |

### 9.2 Unresolved Business Decisions

- **Existing Gamification Policy Questions (`OQ-01` – `Q-12`):** Carried unchanged from `docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md` and `docs/finalization-v2.1/BUSINESS_RULE_GAPS.md` (official category scoring formulas, 2-tier approval, strict team vs region scope, evidence masking/retention, tie-breaks, monetary vs non-monetary rewards, post-reversal/finalization rules, corporate SSO/MFA).
- **New V3 Command Center Questions (`VQ-01` – `VQ-05`):**
  1. **`VQ-01` (`PIC` Scope Default):** Should existing `REVIEWER` accounts default to Command Center `viewer` (read-only) with explicit `pic` grants by Admin, or automatically act as `pic` for their `region_id`?
  2. **`VQ-02` (`Buddy` & `Area 3` Column Governance):** Who is authorized to update the `Buddy` (`4`) and `Area 3` (`3`) checklist columns in Mission Control Matrix (`ADMIN` only, or regional `PIC`s too)?
  3. **`VQ-03` (Offline Sync Requirement):** Is real-time HTTPS PostgreSQL + Admin JSON Export/Import sufficient for all field users, or is true offline write queueing required on mobile/iPad?
  4. **`VQ-04` (Operational Historical Import):** Does an authorized internal coordinator need a one-time `AREA3_V237_MASTER.json` / backup importer inside `/admin` (or `/command-center`) when deploying privately?
  5. **`VQ-05` (Retiring Legacy Hidden Modules):** Confirm stakeholder sign-off to permanently retire Trading Desk (`win-recommendation`), custom PIN chart indicators, and SoundCloud Karaoke from AREA 3 V3.

---

## 10. Sprint 01 Acceptance Criteria & Recommended Implementation Order

### Sprint 01 Acceptance Criteria (Audit & Foundation)

- [x] Existing codebase, routes, RBAC, 19-table PostgreSQL schema, V2.1 security reports, and open business gaps inspected (`docs/PROJECT_STATUS.md`, `BUSINESS_RULE_GAPS.md`, `src/lib/auth/rbac.ts`, `src/lib/navigation/config.ts`).
- [x] Original `AREA3_COMMAND_CENTER_V1.00.html` source & JavaScript fully audited without relying on screenshots (all active panels, 50-item seed structure, 4 KPI formulas, hidden Trading/Karaoke modules, `localStorage`/`IndexedDB`/File System Access sync, `Tesseract.js` OCR, external URLs, and security risks cataloged).
- [x] Complete Feature Parity Matrix documented covering Matrix, Performance Monitor, Priority Alerts, Deadline Radar, KPI Editing/Recap, Scorecard, Archives, History, Workspace/Templates, Team Sync, Guidebook, and hidden legacy modules.
- [x] Simplified two-module architecture, permission-driven task navigation (zero mandatory role switching), single-module vs adaptive multi-module landing, and 5 persona workflows defined.
- [x] Minimal additive database schema (`cc_*` tables), route/permission strategy, responsive Mobile/iPad/Desktop plan, blockers, and open questions captured in `docs/v3/PROJECT_STATE.md`.
- [x] Essential V3 governance rules appended to `AGENTS.md` without overwriting unrelated V1–V2.1 rules.
- [x] Zero major features implemented in Sprint 01; zero real internal data, secrets, or portraits copied into tracked files.

### Recommended V3 Implementation Order (Sprints 02–05)

1. **Sprint 02 — Database Foundation, Unified Permissions & Adaptive Shell:**
   - Add migration `202612170001_v3_command_center.sql` (`cc_*` tables + RLS + audit triggers + synthetic Command Center seed data only).
   - Evolve `src/lib/auth/rbac.ts`, `src/lib/navigation/config.ts`, and `src/components/layout/app-shell.tsx` to unified task-based navigation (removing mandatory hub switch), add `/home` adaptive dashboard and direct `/command-center` vs `/employee` landing, and update unit/navigation tests.
2. **Sprint 03 — Command Center Core (Matrix, Performance Monitor, Alerts, Scorecard, KPI Edit):**
   - Implement `/command-center` (Mission Control Matrix CRUD/status/priority/filters/detail Sheet, Performance Monitor preserving exact Margin & unweighted Area 3 formulas, Priority Alerts, Executive Scorecard) and `/command-center/kpi` (Quick Edit KPI, Margin Target Editor, Monthly KPI Snapshots & JSON export).
   - Implement Admin participant permission assignment for `PIC` scopes inside `/admin/participants`.
3. **Sprint 04 — Command Center Advanced (Radar, Archives, Structured HO Sync, Preferences, Guidebook & MORMEET):**
   - Implement `/command-center/radar` (1M/1W WIB calendar, 2026–2027 national holidays, recurring schedules, routine rules, source locator), `/command-center/archive` (Matrix & Radar archives/restore), structured HO diff-preview updater (+ Admin JSON backup/import if `VQ-04` approved), saved filter/order presets, clean `/guidebook`, and sanitized SVG MORMEET toggle.
4. **Sprint 05 — Comprehensive QA, Cross-Device Sweeps, Security Audit & Release Gate:**
   - Full regression across both modules (Vitest + live PG 17 RLS/trigger tests + Playwright E2E across Mobile `320px–430px`, iPad Portrait/Landscape `768px–1024px`, Desktop `1280px–1920px`), bundle secret/asset verification, and V3 Release Report.

---

## 11. Sprint 02 Implementation Results (Backend, Database & Integration)

### 11.1 Delivered Artifacts

- **PostgreSQL 17 Additive Migration ([202612170001_v3_command_center.sql](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/migrations/202612170001_v3_command_center.sql)):**
  - `12` additive tables (`cc_user_permissions`, `cc_portfolios`, `cc_programs`, `cc_program_scopes`, `cc_program_status_history`, `cc_kpi_definitions`, `cc_kpi_targets`, `cc_kpi_observations`, `cc_kpi_snapshots`, `cc_radar_archives`, `cc_evidence_references`, `user_workspace_preferences`) with RLS enabled, `anon` revoked, and zero foreign keys/triggers touching Gamification `point_ledger`, `submissions`, or `reward_awards`.
  - Security-definer helpers enforcing fail-closed permissions (`current_user_is_management_only`, `current_user_cc_access_level`, `current_user_can_view_cc`, `current_user_can_edit_cc_scope`, `current_user_can_edit_cc_region_kpi`), safety triggers (`enforce_cc_permission_safety`, `enforce_cc_program_scope_integrity`, `trg_cc_program_status_history_immutable`), and `8` audited concurrency-safe RPCs (`cc_update_program_status`, `cc_upsert_program`, `cc_archive_or_restore_program`, `cc_update_kpi_observation`, `cc_update_kpi_target`, `cc_capture_kpi_snapshot`, `cc_reorder_programs`, `cc_import_legacy_batch`).
- **Synthetic V3 Seed ([supabase/seed.sql](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/seed.sql)):** Added Section 9 with `6` portfolios, `12` synthetic operational programs (including `4` KPI-protected anchors and `1` soft-archived item), `60` scope rows, `4` KPI definitions, `3` default targets (`5`/region), `12` synthetic observations, `1` monthly snapshot, `1` Radar archive, `1` evidence ref, `1` workspace preference, and `1` scoped `PIC` permission for Dimas (`JABAR_JUARA` only).
- **Shared Auth & RBAC ([src/lib/auth/rbac.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/auth/rbac.ts), [src/features/auth/server.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/auth/server.ts), [src/features/auth/actions.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/auth/actions.ts)):** Extended `AuthorizedUser` with `ccPermissions`, added `resolveModuleAccess`, `resolveV3LandingRoute`, `canViewCommandCenter`, `canEditCommandCenterScope`, `canEditCommandCenterKpiRegion`, `canManageCommandCenter`, `isManagementOnlyUser`, and `canAccessUserRoute`, plus `isProtectedPath` protection for `/home` and `/command-center*` without breaking existing Gamification landing routes ahead of Sprint 03 UI.
- **Command Center Backend Domain ([src/features/command-center/](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/contracts.ts)) & API ([route.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/command-center/kpi-export/route.ts)):**
  - `contracts.ts`: Zod validation schemas, `CONFLICT_VERSION` detection, and sanitized Indonesian RPC error mapping.
  - `calculations.ts`: Centralized KPI calculations (`Pre Eligible Margin` actual/target ratio; unweighted 3-region arithmetic mean for `Mass to Pareto`, `Dormant Activation`, `DayTrade`; dense competition ranks), binary progress rollup, Priority Alerts, Executive Scorecard, and Deadline Radar (`SKB 3 Menteri 2026–2027` holidays, `daily`/`weekly`/`monthly` recurrence with month-end clamping, `H-n` reminders, `Historis Done` auto-archive).
  - `import.ts`: Validated legacy JSON backup preview (`area3-collab-pilot-v1` & raw matrix arrays), prototype-pollution guard, dummy-record rejection, `[0..4]` -> scope mapping, duplicate detection (`external_collab_id` + normalized `portfolio:title`), and transactional Admin import commit via `cc_import_legacy_batch`.
  - `server.ts` & `actions.ts`: RLS-scoped queries and Zod-validated Server Actions for all operational mutations, KPI edits, archives, preferences, permission assignment, and import.
  - `/api/command-center/kpi-export`: Fail-closed (`401`/`403`/`200`) JSON snapshot export.

### 11.2 Migration & Environment Safety Instructions

- **Local Development / Demo Reset (OrbStack/Docker):** Run `bash scripts/reset-demo-db.sh --confirm-local-demo-reset` to apply all `11` migrations (`202612140001`–`202612170001`) and synthetic `seed.sql` strictly against `127.0.0.1:54322`.
- **Cloud Protection Guard:** **DO NOT** run `supabase db push` or `supabase db reset --remote` against the linked project `sakikffbqnupswscpees` (`Food Count`), and **DO NOT** deploy V3 migrations to the stable cloud demo (`sojwqfzzxcazgsqokkss` / `dashboard-mansek.vercel.app`) until `BLK-01` (secret rotation + public signup OFF + V2.1 parity) and V3 Sprint 03–05 QA are cleared.

### 11.3 Verification Results (Sprint 02)

- `npm run typecheck` (`tsc --noEmit`) — **PASSED** (`0` errors)
- `npx eslint . --max-warnings=0` — **PASSED** (`0` errors, `0` warnings)
- `npm run test` (`vitest run`) — **PASSED** (`12` test files, `62` tests including KPI parity, Radar recurrence/holidays, legacy import validation/duplicates, V3 RBAC/PIC/Management-lock, proxy `/home` + `/command-center` protection, and static migration invariants)
- `npm run build` (`next build`) — **PASSED** (`31` compiled routes including `/api/command-center/kpi-export` + `Proxy`; `.next/static/` scan clean)
- `npm run test:e2e` (`playwright test` against local `next start -p 3110`) — **PASSED** (`8/8` smoke, `/home` + `/command-center` + `/api/command-center/kpi-export` fail-closed `401` checks)
- **Live PostgreSQL 17 SQL Suites (`tests/sql/`):**
  - `verify_v3_sprint02_live.sql` — **PASSED** (`V3_SPRINT02_ALL_SQL_ASSERTIONS_PASSED`: pure Employee block, Management read-only + non-escalation, Jabar PIC cross-region/Area/Buddy block, self-approval block, `CONFLICT_VERSION` concurrency guard, zero point-ledger coupling, legacy import duplicate skipping, and Gamification duplicate approval block)
  - `verify_sprint05_live.sql`, `verify_v21_sprint01_live.sql`, `verify_v21_sprint03_live.sql` — **PASSED** (all V2.1 Gamification regressions green)
- **Live HTTP Auth, PostgREST RLS & KPI Export Verification:** Confirmed over HTTP against local Supabase Auth (`127.0.0.1:54321`) + production build (`127.0.0.1:3110`): pure `EMPLOYEE` gets `0` CC rows & `403` on `/api/command-center/kpi-export`; `MANAGEMENT`, `REVIEWER+PIC`, and `ADMIN` preserve existing Gamification login routes and receive `200` JSON export while unauthorized RPC mutations fail closed.

### 11.4 Unresolved Blockers Carried into Sprint 03

- `BLK-01` (Cloud `sojwqfzzxcazgsqokkss` secret rotation & signup lock), `BLK-04` (`OQ-04` screenshot storage & OCR policy), `BLK-06` / `VQ-03` (confirmation on whether true offline write queueing is needed beyond PostgreSQL + JSON backup), plus `OQ-01`–`Q-12` and `VQ-01`–`VQ-05`.
- Note on UI visibility: Per Sprint 02 scope (_"Do not redesign the frontend in this sprint"_), `/home` and `/command-center/*` UI pages and unified `AppShell` navigation updates are scheduled for Sprint 03+; existing V2.1 role dashboards remain active without regression.

---

## 12. Sprint 03 Implementation Results (Command Center UI & Feature Parity)

### 12.1 Delivered UI Modules & Routes

- **Protected Command Center Routes:**
  - [`/command-center`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/command-center/page.tsx>) (plus `loading.tsx`, `error.tsx`) and deep-link redirect routes [`/command-center/kpi`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/command-center/kpi/page.tsx>), [`/command-center/radar`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/command-center/radar/page.tsx>), and [`/command-center/archive`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/command-center/archive/page.tsx>).
  - Minimal operational navigation entry integrated via [`src/lib/navigation/config.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/navigation/config.ts) (`getOperationalCommandNavItem`, `resolveActiveHub`) and [`src/components/layout/app-shell.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/app-shell.tsx) so `ADMIN`, `MANAGEMENT`, `REVIEWER`, and `EMPLOYEE + PIC` see `"Command Center"` while pure `EMPLOYEE` (`Sinta`) sees zero operational links and fails closed (`/unauthorized`).
- **Dual Presentation Modes & 5 Operational Tabs (`src/features/command-center/components/`):**
  - `command-center-workspace.tsx`: Unified shell bar supporting **Standard View** (5 clean tabs: `Ringkasan`, `Kegiatan`, `Performa`, `Agenda`, `Tools & Pengaturan`) and **Command View** (fullscreen monitoring dashboard displaying KPI Strip, Live Matrix, Priority Alerts, and Deadline Radar together from identical PostgreSQL state & components), `CONFLICT_VERSION` reload banner, `MorMeetBanner` synthetic SVG toggle, `PrivacyVeilOverlay`, `SessionWatermarkOverlay`, and quick **Guidebook** sheet.
  - `summary-tab.tsx`: Clickable 5-tile Executive Scorecard, 4 KPI overview cards, Priority Alerts list, and upcoming WIB Radar preview.
  - `matrix-tab.tsx`: Full Mission Control Matrix with search, Portfolio/Scope/Status/Sort filters, collapsible Portfolio groups, deadline column toggle, priority reordering (desktop drag-and-drop + touch/keyboard Up/Down controls + Admin save), inline 6-status `QuickStatusPopover` with anti-self-approval guard, Soft-Archive & Restore view, and responsive stacked Activity Cards below `lg`.
  - `program-dialogs.tsx`: Admin Create/Edit Program dialog (`ProgramFormDialog`) and `ProgramDetailSheet` displaying all 5 scopes, immutable `cc_program_status_history` timeline (`loadProgramStatusHistoryAction`), HO verified metadata, and structured `cc_evidence_references` logging.
  - `performance-tab.tsx`: 4 KPI regional comparison grid & competition rankings using centralized Area 3 formulas (`calculations.ts`), `QuickEditKpiDialog`, Margin monthly target editor (`ADMIN`), monthly KPI snapshot capture/filter/delete, and `/api/command-center/kpi-export?month=YYYY-MM` JSON download.
  - `radar-tab.tsx`: `1M`/`1W` WIB calendar with **SKB 3 Menteri 2026–2027** holiday & collective leave highlighting, double-click/button date creation, `Next Actions`, and independent Radar Archive/Restore honoring the `Historis Done` rule.
  - `tools-settings-tab.tsx`: Owner-scoped `user_workspace_preferences` preset CRUD (`saveWorkspacePreferenceAction` / `deleteWorkspacePreferenceAction`), Theme/MORMEET/Privacy/Watermark controls, `ADMIN` PIC permission manager (`assignCcPermissionAction`), validated legacy JSON backup preview & commit (`previewLegacyImportAction` / `commitLegacyImportAction`), 4-chapter User Guidebook, and explicit security governance disclosure (`OQ-04`, retired Trading/Karaoke/OneDrive/pixel-tiling modules).

### 12.2 Verification Results (Sprint 03)

- **Static & Unit Checks (after final edits):**
  - `npx prettier --write` (touched files cleanly formatted)
  - `npm run typecheck` (`tsc --noEmit`) — **PASSED** (`0` errors)
  - `npm run lint` (`eslint .`) — **PASSED** (`0` errors, `0` warnings)
  - `npm run test` (`vitest run`) — **PASSED** (`12` test files, `63` tests including new operational navigation visibility assertions in `tests/unit/navigation.test.ts`)
  - `npm run build` (`next build`) — **PASSED** (`35` compiled routes including `/command-center`, `/command-center/archive`, `/command-center/kpi`, `/command-center/radar`)
- **End-to-End Playwright Verification (`PLAYWRIGHT_PORT=3110 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3110 npx playwright test` against standalone build + local OrbStack PostgreSQL 17):**
  - **`12/12` PASSED** (`auth-protection.spec.ts` `8/8` + `command-center-sprint03.spec.ts` `4/4`):
    1. Pure `EMPLOYEE` blocked from `/command-center` -> `/unauthorized`; zero Command Center sidebar exposure; Gamification routes (`/employee`, `/employee/campaigns`, `/employee/leaderboard`, `/employee/submissions`) verified functional without regression.
    2. `MANAGEMENT` enforces strict read-only monitoring (`Mode Pantau Baca-Saja`, zero mutation buttons/popovers).
    3. Scoped `PIC` (`reviewer.jabar`) allowed Jabar scope edits only; Jateng DIY and Admin program creation hidden/protected.
    4. `ADMIN` full parity walkthrough: Matrix create -> Quick Popover status update -> page reload DB persistence -> Detail Sheet history & evidence reference -> Archive -> Priority Reorder toggle -> KPI Export `200` JSON -> Performa Margin Target dialog & Snapshot capture/delete -> Agenda Radar `1M`/`1W` + `2026-12` Natal holiday -> Tools Guidebook chapters, Preset Save/Delete, Legacy JSON tuple import duplicate detection, MORMEET/Watermark/Privacy Veil toggles, Standard ↔ Command View switching, and multi-viewport zero horizontal overflow (`1440x900`, `1024x768`, `768x1024`, `390x844`, `320x568`).

### 12.3 Representative Screenshots (`docs/v3/screenshots/sprint-03/`)

- [`01-desktop-standard-ringkasan.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/01-desktop-standard-ringkasan.png) — Desktop `1440x900` Standard View (`Ringkasan`: Executive Scorecard, 4 KPI Monitor, Priority Alerts, Radar Terdekat)
- [`02-desktop-standard-kegiatan-matrix.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/02-desktop-standard-kegiatan-matrix.png) — Desktop `1440x900` Mission Control Matrix (`FilterBar` + 5 cakupan wilayah/Area 3 berwarna konsisten)
- [`03-desktop-standard-performa-kpi.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/03-desktop-standard-performa-kpi.png) — Desktop `1440x900` Performance Monitor & Tabel Perbandingan 3 Wilayah
- [`04-desktop-standard-agenda-radar.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/04-desktop-standard-agenda-radar.png) — Desktop `1440x900` Deadline Radar `1M` + Penanda Libur Nasional & Cuti Bersama
- [`05-desktop-standard-tools-guidebook.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/05-desktop-standard-tools-guidebook.png) — Desktop `1440x900` Tools & Pengaturan (Privasi, Watermark, Preset, Kelola PIC, Impor JSON, Guidebook)
- [`06-desktop-command-view.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/06-desktop-command-view.png) — Desktop `1440x900` Command View monitoring terpadu
- [`07-ipad-landscape-matrix.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/07-ipad-landscape-matrix.png) — iPad Landscape `1024x768` Compact Matrix
- [`08-ipad-portrait-radar.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/08-ipad-portrait-radar.png) — iPad Portrait `768x1024` Radar & Rail Nav
- [`09-mobile-matrix-cards.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/09-mobile-matrix-cards.png) — Mobile `390x844` Stacked Cards Matrix (0 horizontal overflow)
- [`10-mobile-program-detail-sheet.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-03/10-mobile-program-detail-sheet.png) — Mobile `390x844` Program Detail & Scope Status Sheet

### 12.4 Remaining Unresolved Items / Sprint 04 Scope

- **Sprint 04 Scope (Full Platform Simplification & `/home`):** Superseded and completed in Section 13 below.
- **Unresolved Blockers Unchanged:** `BLK-01` (Cloud secret rotation & public signup OFF on `sojwqfzzxcazgsqokkss`), `BLK-04` (`OQ-04` screenshot file uploads & client OCR deferred behind compliance sign-off), `BLK-06`/`VQ-03` (confirmation whether true offline write queueing is needed beyond PostgreSQL + JSON backup).

---

## 13. Sprint 04 Implementation Results (Premium UI/UX, Simplification & Responsive Experience)

### 13.1 Delivered UX Simplification, `/home` & Help Center

- **Unified Permission-Driven Shell & Adaptive Landing (`src/lib/navigation/config.ts`, `src/components/layout/app-shell.tsx`):**
  - Retired the dual `Participant Hub` ↔ `Control Center` mode switcher completely in favor of `getUnifiedTaskNavGroups`, `getUnifiedMobileTabs` (single `<= 5`-tab bottom mobile bar prioritizing `Review` for `REVIEWER` accounts), `resolveShellHeaderTitle`, and a persistent global `?` Help Center trigger.
  - Updated post-login and fallback entry points (`src/features/auth/actions.ts`, `/dashboard`, `/login`, `/profile`) to use `resolveV3LandingRoute(user)` and `canAccessUserRoute`: pure `EMPLOYEE` lands directly on `/employee`, single-module Command Center users on `/command-center`, and multi-module users (`ADMIN`, `MANAGEMENT`, `REVIEWER`, `EMPLOYEE + PIC`) on `/home`.
- **Adaptive Multi-Module `/home` (`src/app/(protected)/home/{page,loading,error}.tsx`, `src/features/home/server.ts`):**
  - Compact action center surfacing quick role CTAs (`Ajukan Pencapaian`, `Antrean Review`, `Buka Command Center`), Module 1 operational summary (`Checklist Execution Rate`, `Pre Eligible Margin`, `Priority Alerts`), and Module 2 personal/governance/executive cards, while redirecting single-module accounts to `resolveV3LandingRoute(user)`.
- **Onboarding & Persistent Help Center (`src/components/help/first-use-guide.tsx`, `src/app/(protected)/guidebook/page.tsx`, `public/help/`):**
  - Added skippable `FirstUseGuide` (persisted in `localStorage` per user + resettable via `ResetOnboardingGuideButton`) on `/employee` and `/home`.
  - Built `/guidebook` with permission-aware quick shortcuts, plain-Indonesian explanations of Command Center vs Gamification, explicit disclosure of `Point Ledger` origins, role guides for nontechnical users, and 3 local synthetic walkthrough images (`public/help/cc-{matrix,performa,radar}.png`).

### 13.2 Visual Craft, Motion & Role Workflow Refinements

- **Original Visuals & Purposeful Motion (`src/app/globals.css`, `src/components/arena/`):**
  - Added pauseable subtle motion with play/pause control on `LoginArenaIllustration`, staggered podium reveal animations (`.arena-podium-1/2/3`) + gold crest emphasis on `ResponsivePodium`, and `.arena-celebrate` ring highlights strictly when confirmed reward awards exist (`RewardRecognitionCard` and `/employee/rewards`).
  - Added `MotionPreferenceToggle` (`area3-reduced-motion` / `data-reduced-motion`) honoring `prefers-reduced-motion`.
- **Interactive Analytics & Contextual Simplification (`src/components/charts/comparison-bar-chart.tsx`, `src/components/ui/page-header.tsx`, role routes):**
  - Upgraded `ComparisonBarChart` with interactive `Total Poin` vs `Kontribusi %` mode toggle and clickable segment highlight pills.
  - Replaced internal `Participant Hub` / `Control Center` labels across Reviewer, Admin, and Management routes with clear Indonesian labels (`Verifikasi Pencapaian`, `Administrasi Program`); collapsed `AssignRoleForm` and `LedgerAdjustmentForm` inside contextual `Pengaturan Lanjutan` disclosures (`/admin/participants`, `/admin/audit`); single active campaign selection continues auto-selecting in `SubmissionForm` with intact validation.
  - Fixed `PageHeader` (`flex-wrap` + `min-w-[min(100%,22rem)] flex-1`) so iPad Portrait (`768px`) stacks multi-button toolbars cleanly below the full-width heading without cramping text.

### 13.3 Verification Results (Sprint 04)

- **Static, Unit & Build Checks (after final code edits):**
  - `npx prettier --write` — **PASSED** (`0` formatting diffs)
  - `npm run typecheck` (`tsc --noEmit`) — **PASSED** (`0` errors)
  - `npm run lint` (`eslint .`) — **PASSED** (`0` errors, `0` warnings)
  - `npm run test` (`vitest run`) — **PASSED** (`12` test files, `64` tests including `tests/unit/navigation.test.ts` multi-role unified sidebar & mobile tab tests)
  - `npm run build` (`next build`) — **PASSED** (`37` compiled routes including `/home` and `/guidebook`)
- **Playwright End-to-End Verification (`PLAYWRIGHT_PORT=3110 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3110 npx playwright test` against standalone build + local OrbStack PostgreSQL 17):**
  - **`17/17` PASSED** (`auth-protection.spec.ts` `8/8` + `command-center-sprint03.spec.ts` `4/4` + `sprint04-ux-responsive.spec.ts` `5/5`):
    1. Editorial login illustration play/pause + Dark Mode parity (`1440x900`).
    2. Pure `EMPLOYEE` direct landing `/employee`, skippable `FirstUseGuide`, single-campaign auto-select + intact required validation on `/employee/submissions/new`, and Mobile (`390x844`) Leaderboard.
    3. Multi-module `ADMIN` adaptive `/home`, Help Center `/guidebook` with synthetic walkthrough visuals, `/admin/campaigns`, and `/admin/participants` without silo switcher.
    4. Multi-module `REVIEWER + PIC` (`reviewer.jabar`) iPad Portrait (`768x1024`) `/home`, iPad Landscape (`1024x768`) Reviewer Queue master-detail, Mobile (`390x844`) Reviewer Queue with visible `Review` bottom tab, and `/profile` reduced-motion toggle (`data-reduced-motion="true"`).
    5. `MANAGEMENT` adaptive `/home`, read-only `/management` interactive chart toggle (`Kontribusi %`), and zero horizontal overflow across all tested viewports (`320px`–`1440px`).

### 13.4 Representative Screenshots (`docs/v3/screenshots/sprint-04/`)

- [`01-login-editorial-dark.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/01-login-editorial-dark.png) — Desktop `1440x900` Login Editorial Composition (Dark Mode + Pause Control)
- [`02-employee-home-firstuse.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/02-employee-home-firstuse.png) — Desktop `1440x900` Pure Employee Direct Landing + Skippable `FirstUseGuide`
- [`03-employee-leaderboard-mobile.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/03-employee-leaderboard-mobile.png) — Mobile `390x844` Leaderboard Filters & Single Unified Bottom Bar
- [`04-home-multirole-admin.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/04-home-multirole-admin.png) — Desktop `1440x900` Multi-Module Admin Adaptive `/home`
- [`05-guidebook-help-center.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/05-guidebook-help-center.png) — Desktop `1440x900` Persistent Help Center & Guidebook (`/guidebook`)
- [`06-reviewer-queue-mobile.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/06-reviewer-queue-mobile.png) — Mobile `390x844` Reviewer + PIC Queue & `Review` Mobile Tab
- [`07-admin-campaigns-desktop.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/07-admin-campaigns-desktop.png) — Desktop `1440x900` Structured Admin Campaign Configuration
- [`08-management-charts-interactive.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/08-management-charts-interactive.png) — Desktop `1440x900` Read-Only Management Charts with `Kontribusi %` Filter
- [`09-ipad-portrait-home.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/09-ipad-portrait-home.png) — iPad Portrait `768x1024` Adaptive `/home` + Icon Rail
- [`10-ipad-landscape-reviewer.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-04/10-ipad-landscape-reviewer.png) — iPad Landscape `1024x768` Reviewer Split Queue View

### 13.5 Remaining Unresolved Items / Sprint 05 Boundary

- Superseded and audited in Section 14 below (`READY FOR LOCAL MENTOR DEMO`; Cloud `NOT READY / BLOCKED`).

---

## 14. Sprint 05 Final QA, Security Audit, Performance & Release Gate

### 14.1 Independent QA & Improvement Applied

- **Tested Code Baseline:** Commit `ad247a3` (Sprint 04) + Sprint 05 auth error-clarity hardening in [`src/features/auth/actions.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/auth/actions.ts) (membedakan HTTP `429 over_request_rate_limit` dan error koneksi/server `>= 500` agar pengguna tidak salah mengira kata sandi invalid saat rate limit/gangguan layanan).
- **Verified E2E Workflows & Edge Cases (`tests/e2e/sprint05-qa-workflows.spec.ts`):**
  - Siklus hidup penuh Gamification di database lokal PostgreSQL 17: Sinta (`100 poin`) mengajukan klaim -> Dimas meminta revisi -> Sinta mengirim ulang revisi -> Dimas menyetujui (`Setujui & Catat Poin`) -> poin terverifikasi bertambah ke `150 poin`, Sinta naik ke `#1` via tie-breaker (`2 disetujui > 1 disetujui` terhadap Bagas), dan peserta `0 poin` (`Dimas` & `Citra`) tampil dengan peringkat seri `#3`.
  - Proteksi penolakan (`0 poin`), koreksi negatif ledger oleh Admin (`-25 poin` kompensasi pada `/admin/audit`, saldo akhir Sinta `125 poin`), blokir duplikat persetujuan, guard UI _Konflik Kepentingan Diblokir_ (Dimas meninjau pengajuannya sendiri), batas tanggal WIB (`min`/`max`), empty states (`Peserta tidak ditemukan` / `Tidak ada kegiatan yang cocok dengan filter`), penutupan drawer via `Escape`, dan ekspor CSV baca-saja Manajemen (`200 text/csv`).
  - **Target Journeys Mentor (1–2 Aksi):** Tervalidasi bahwa membuka Command Center, memperbarui aktivitas/KPI, mengajukan klaim, membuka antrean review, cek klasemen/reward, dan berpindah modul tanpa login ulang berjalan dalam `1–2` interaksi dari `/home` atau sidebar (tercatat sebagai walkthrough teknis otomatis; **UAT manusia langsung dengan Pak Yogi belum dilakukan**).

### 14.2 Cross-Device, Dual-Engine & Performance Results

- **Playwright Cross-Device Matrix (`tests/e2e/sprint05-cross-device.spec.ts` — Chromium & WebKit):**
  - Mencakup 9 lebar layar representatif: `320px`, `390px`, `430px`, `768px`, `834px`, `1024px`, `1280px`, `1440px`, dan `1920px` (Light & Dark mode, tablet portrait/landscape, fokus keyboard `Tab`, `0 console.error`, `0 pageerror`, `0 HTTP >= 500`, `0` gambar rusak, dan `0` unintended horizontal overflow).
  - **Catatan Kejujuran Pengujian:** Hasil di atas berbasis **emulasi peramban** (`Chromium` dan `WebKit`); belum dilakukan pengujian pada perangkat fisik iPhone/iPad atau screen reader manual penuh (VoiceOver/NVDA).
- **Performance & Bundle Profile (Standalone Build):**
  - Client static assets: `.next/static/` total `2.0 MB` (`.next/static/chunks/` `1.9 MB`, chunk terbesar `401 KB`), jauh lebih ringkas dibanding HTML legacy `~5.6 MB` (termasuk `~4.9 MB` base64 internal).
  - Measured DOMReady / Load (`1440px` warm standalone server):
    - **Chromium:** `/home` `192ms`/`193ms`, `/command-center` `151ms`/`151ms`, `/admin/campaigns` `137ms`/`137ms`, `/guidebook` `114ms`/`114ms`.
    - **WebKit:** `/home` `188ms`/`213ms`, `/command-center` `203ms`/`231ms`, `/admin/campaigns` `149ms`/`165ms`, `/guidebook` `103ms`/`153ms`.

### 14.3 Security, SQL & Full Verification Matrix

- **Static, Unit & Build Checks:** `npx prettier --check`, `npm run typecheck` (`0` errors), `npm run lint` (`0` errors, `0` warnings), `npm run test` (`vitest run`: `12` files / `64` tests), dan `npm run build` (`37` routes) **PASSED**.
- **PostgreSQL 17 Live SQL Suites (`tests/sql/`):** `verify_sprint05_live.sql`, `verify_v21_sprint01_live.sql`, `verify_v21_sprint03_live.sql`, dan `verify_v3_sprint02_live.sql` seluruhnya **PASSED** (`4/4` rollback bersih).
- **Playwright Full Regression (`PLAYWRIGHT_PORT=3110 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3110 npx playwright test --workers=1`):** **`22/22` PASSED** (`auth-protection` `8/8` + `command-center-sprint03` `4/4` + `sprint04-ux-responsive` `5/5` + `sprint05-qa-workflows` `3/3` + `sprint05-cross-device` Chromium & WebKit `2/2`).
- **Security & Secret Hygiene:** `npm audit --omit=dev` (`0` vulnerabilities); pemindaian bundel `.next/static/` dan `git grep` terhadap `src/`, `public/`, `supabase/`, dan `next.config.ts` mengonfirmasi **0** secret bocor, **0** CDN eksternal (`tesseract.js`, `halosky`, `proxy.cors.dev`, `api.co.id`, `soundcloud`), dan `supabase/admin.ts` hanya diimpor sisi server. `AREA3_COMMAND_CENTER_V1.00.html` dan `.env.local` tetap tidak ditrack.
- **Cloud Deployment Status (`dashboard-mansek.vercel.app` & `sojwqfzzxcazgsqokkss`):** Pemeriksaan HTTP publik non-destruktif terhadap `https://dashboard-mansek.vercel.app/login` mengembalikan `200` + header `Content-Security-Policy` milik rilis V2.1 (`origin/main` = `ea6fc5d`), sedangkan rilis V3 (`b14b972`, `0f8dbf0`, `ad247a3` + Sprint 05) belum dipush dan `BLK-01` (rotasi kunci `sb_secret_*` + public signup OFF di Cloud) masih menunggu eksekusi pemilik. CLI lokal tetap terpisah dari proyek tidak terkait `sakikffbqnupswscpees`.

### 14.4 Representative Sprint 05 Screenshots & Handover Artifacts

- [`docs/v3/MENTOR_GUIDE.md`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/MENTOR_GUIDE.md) — Panduan platform berbahasa Indonesia, akun sintetis, tangkapan layar, & skrip demo 5–8 menit
- [`docs/v3/HANDOVER.md`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/HANDOVER.md) — Pemeliharaan sistem, manajemen akun, migrasi/backup/rollback, deploy cloud aman, & batasan
- Screenshots (`docs/v3/screenshots/sprint-05/`):
  - [`01-mobile-430-employee.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-05/01-mobile-430-employee.png) — Large Mobile `430x932` Employee Dashboard & Unified Bottom Bar
  - [`02-mobile-320-submit.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-05/02-mobile-320-submit.png) — Small Mobile `320x568` Achievement Submission Auto-Selected Campaign
  - [`03-ipad-834-command-center.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-05/03-ipad-834-command-center.png) — iPad Air `834x1194` Standard Command Center & 4 KPI Grid
  - [`04-desktop-1920-command-view.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-05/04-desktop-1920-command-view.png) — Full HD `1920x1080` Command View Unified Operational Screen
  - [`05-management-1440-dark.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-05/05-management-1440-dark.png) — Desktop `1440x900` Management Read-Only Dark Theme
  - [`06-webkit-834-home.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/screenshots/sprint-05/06-webkit-834-home.png) — WebKit Engine `834x1194` Adaptive Multi-Module `/home`

### 14.5 Formal Release Gate Decision & Next Stakeholder Actions

- **Release Gate Status:**
  - **Local Mentor Demo:** **`READY FOR LOCAL MENTOR DEMO`** (seluruh workflow, isolasi keamanan, perhitungan KPI/ledger, & uji lintas-viewport terverifikasi di stack lokal dengan seed sintetis; **bukan** persetujuan produksi korporat).
  - **Cloud Mentor Demo (`dashboard-mansek.vercel.app`):** **`NOT READY / BLOCKED`** hingga pemilik menyelesaikan `BLK-01`, mendorong migrasi `202612170001_v3_command_center.sql` + kode V3, dan menjalankan verifikasi regresi terautentikasi pada URL cloud.
- **Next Decisions Required from Mentor / Stakeholders:** Konfirmasi keputusan kebijakan bisnis `OQ-01`–`Q-12` (rumus skor resmi, hierarki review, retensi bukti gambar `OQ-04`, reward/tie-break, SSO/MFA korporat) dan `VQ-01`–`VQ-05` (`PIC` default vs eksplisit, kewenangan kolom `Buddy`/`Area 3`, kebutuhan sync offline, pemensiunan permanen modul legacy tersembunyi).

---

## 15. AREA 3 V4 Final — Sprint 01: System Fix & Two-Portal Simplification

### 15.1 Changes Completed

- **Reviewer Queue Scoping & Review Guard Fixes ([`src/features/governance/server.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/governance/server.ts), [`src/features/reviews/components/submission-detail-panel.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/reviews/components/submission-detail-panel.tsx), [`src/features/reviews/components/review-controls.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/reviews/components/review-controls.tsx), [`src/app/(protected)/reviewer/queue/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/reviewer/queue/page.tsx>)):**
  - Diselaraskan `effectiveRegionId = scope.regionId ?? user.regionId` antara logika server dan RLS PostgreSQL agar Reviewer terlingkup (`Dimas Wijaya`) hanya melihat dan menyaring wilayah kerjanya (`Jabar Juara`), sementara `ADMIN` (`Raka`) tetap melihat antrean lintas wilayah.
  - Pengajuan milik sendiri (`user_id === user.id`) dikecualikan dari daftar antrean `getReviewerQueue`, hitungan tab status (menggantikan 3 kueri `head: true` tanpa filter wilayah), dan detail inspeksi `getSubmissionReviewDetail` (menampilkan error eksplisit _Konflik Kepentingan Diblokir_).
  - Menutup celah kontrol review pada kampanye `paused` di `SubmissionDetailPanel` (`!campaign || ...` diubah menjadi wajib memiliki kampanye berstatus `active`/`closed`), menampilkan `detailResult.error` di halaman antrean, dan menggerakkan reviewer otomatis ke item berikutnya (`router.push(nextHref)`) setelah keputusan tersimpan.
- **SQL & Leaderboard/Reward Reconciliation ([`supabase/migrations/202612180001_v4_sprint01_reconcile.sql`](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/migrations/202612180001_v4_sprint01_reconcile.sql), [`src/app/(protected)/employee/leaderboard/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/leaderboard/page.tsx>), [`src/app/(protected)/employee/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/page.tsx>), [`src/components/arena/leaderboard-preview.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/leaderboard-preview.tsx), [`src/components/arena/reward-recognition-card.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/reward-recognition-card.tsx), [`src/app/(protected)/employee/rewards/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/rewards/page.tsx>)):**
  - Migrasi aditif memperbarui `public.get_campaign_leaderboard` (`HAVING COUNT(*) > 0` pada `ledger_agg` + `WHERE (p_include_zero_eligible OR a.total_points > 0)`), menjaga saldo negatif/nol hasil koreksi serta jumlah persetujuan historis tanpa ditimpa baris `0 poin` maupun mengubah integritas `point_ledger`.
  - Menampilkan penanda `(Seri)` saat peringkat identik di desktop maupun ponsel (`LeaderboardRowItem`), mempertahankan poin negatif/non-nol di banner personal & ringkasan Beranda, serta menyelaraskan label status reward (`Target Poin Tercapai — Menunggu Evaluasi Admin` / `Program Aktif`).
- **Two-Portal Navigation & Redundant Dashboard Merge ([`src/lib/navigation/config.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/navigation/config.ts), [`src/lib/auth/rbac.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/auth/rbac.ts), [`src/components/layout/app-shell.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/app-shell.tsx), [`src/features/home/server.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/home/server.ts), [`src/app/(protected)/home/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/home/page.tsx>), [`src/app/(protected)/admin/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/admin/page.tsx>), [`src/app/(protected)/reviewer/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/reviewer/page.tsx>), [`src/app/(protected)/employee/campaigns/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/campaigns/page.tsx>)):**
  - Portal Karyawan disederhanakan menjadi 4 tautan utama (`Beranda`, `Program & Reward` dengan sub-navigasi Program ↔ Reward, `Klasemen`, `Pengajuan Saya`) + aksi utama `Ajukan Pencapaian`.
  - Portal Pengelola disederhanakan menjadi `Beranda` (`/home`), `Command Center`, `Pengajuan` (`/reviewer/queue`), `Program & Reward` (`/admin/campaigns` ↔ `/admin/rewards`), `Tim & Akses` (`/admin/participants` ↔ `/admin/audit`), dan `Laporan`, dengan `Pusat Bantuan` (`/guidebook`) & `Profil` (`/profile`) di navigasi sekunder.
  - `/admin` dan `/reviewer` digabung ke `/home` (_Beranda Pengelola_) beserta antrean Pengajuan yang dapat diklik langsung ke `/reviewer/queue?selected=<id>` dan ringkasan Admin/Manajemen sesuai otorisasi; `/admin` & `/reviewer` tetap melakukan verifikasi peran terlebih dahulu sebelum `redirect('/home')` (bebas redirect loop dan bebas eskalasi hak akses).
  - Istilah teknis (`Point Ledger`, `eligible`, `Participant Hub`, `Control Center`) dirapikan menjadi bahasa Indonesia sehari-hari sambil menjaga istilah `Command Center`, `Mission Control Matrix`, dan `Performance Monitor`.

### 15.2 Actual Test Results (After Final Code Edit)

- **Formatting, Typecheck, Lint & Build:** `npx prettier --check`, `npm run typecheck` (`0` errors), `npm run lint` (`0` errors, `0` warnings), dan `npm run build` (`37` routes) **PASSED**.
- **Vitest Unit & Integration Tests:** `12` files / **`64/64` tests PASSED** (`tests/unit/navigation.test.ts` diperbarui untuk memverifikasi struktur 2-portal V4 tanpa menghapus uji RBAC/domain/reporting).
- **PostgreSQL 17 Live SQL Verification:** `npx supabase db reset` + **`5/5` suites PASSED** (`verify_sprint05_live.sql`, `verify_v21_sprint01_live.sql`, `verify_v21_sprint03_live.sql`, `verify_v3_sprint02_live.sql`, serta [`tests/sql/verify_v4_sprint01_live.sql`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/sql/verify_v4_sprint01_live.sql) untuk preservasi riwayat transaksi setelah koreksi poin `-100` & pembatasan antrean/anti-self-approval Dimas).
- **Playwright E2E Chromium (`PLAYWRIGHT_PORT=3110 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3110 npx playwright test ... --project=chromium --workers=1`):** **`24/24` PASSED** across [`tests/e2e/auth-protection.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/auth-protection.spec.ts) (`8/8`), [`tests/e2e/command-center-sprint03.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/command-center-sprint03.spec.ts) (`4/4`), [`tests/e2e/sprint04-ux-responsive.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/sprint04-ux-responsive.spec.ts) (`5/5`), [`tests/e2e/sprint05-qa-workflows.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/sprint05-qa-workflows.spec.ts) (`3/3`, termasuk `(Seri)` & antrean selesai), dan [`tests/e2e/v4-sprint01.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/v4-sprint01.spec.ts) (`4/4`).
- **Not Re-Run in Sprint 01:** `tests/e2e/sprint05-cross-device.spec.ts` (WebKit & Full 9-Width Sweep — hanya diperbarui 1 selektor `/Beranda Pengelola/i` sesuai heading `/home` baru; dicadangkan untuk sweep penuh sprint penutup).

### 15.3 Remaining Blockers & Next Sprint Checkpoint

- **Unresolved Blockers Carried Forward:** `BLK-01` (rotasi kredensial Supabase Cloud & penutupan public signup sebelum push ke remote), `OQ-01`–`OQ-12` (kebijakan skor resmi, hierarki review, retensi lampiran gambar, reward resmi), serta belum dilakukannya UAT langsung bersama Pak Yogi dan uji fisik perangkat iOS/iPadOS.
- **V4 Checkpoint:** Lokal demo reset kembali ke seed sintetis bersih; perubahan Sprint 01 tercatat pada commit Git lokal terverifikasi (`9a15e24`). **STOP at Sprint 01** — menunggu arahan Sprint berikutnya (penyempurnaan lanjutan/cross-device sweep & persiapan rilis setelah blocker `BLK-01` terselesaikan).

---

## 16. AREA 3 V4 Final — Sprint 02: Premium UI/UX, Command Center & Responsive Experience

### 16.1 Visual System, Brand Palette & Private Team Asset

- **Design Tokens & Light/Dark Contrast ([`src/app/globals.css`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/globals.css)):** Token warna dikalibrasi ke `#10273D` (_Deep Navy_), `#1B3E5D` (_Executive Blue_), `#C9A66B` (_Champagne Gold_), `#F7F5F0` (_Soft Ivory_), `#16856E` (_Emerald_) beserta varian tema gelap dan token animasi singkat (`150ms–220ms`) yang menghormati `prefers-reduced-motion` maupun atribut `[data-reduced-motion="true"]`.
- **Authentic Local Team Banner & External SVG Fallback ([`src/lib/assets/team-banner.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/assets/team-banner.ts), [`src/app/api/assets/team-banner/route.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/assets/team-banner/route.ts), [`src/components/arena/team-banner-artwork.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/team-banner-artwork.tsx), [`.gitignore`](file:///Users/devianwahyu/Dashboard%20Mansek/.gitignore), [`.dockerignore`](file:///Users/devianwahyu/Dashboard%20Mansek/.dockerignore)):** Mengekstrak aset autentik `2048x399` (`defaultImage` transparan dari HTML mentor) ke `private/area3-team-banner.png`, menjaga rasio aspek & wajah asli tanpa distorsi, mengisolasinya dari Git, Docker image, maupun bundel cloud (`VERCEL=1` otomatis jatuh ke `RegionalTeamworkSvg`), dan melayani pembacaan lokal lintas-`cwd` (`.next/standalone`).
- **Original SVG Illustrations ([`src/components/arena/illustrations.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/illustrations.tsx)):** Penyelarasan warna regional (`#7C5CE6` Jabar Juara, `#0E7C90` Jateng DIY, `#16856E` Kalimantan), ilustrasi login editorial `LoginArenaIllustration`, dan `RegionalTeamworkSvg`.

### 16.2 Two-Portal Refinement, Command View Cockpit & Mobile Experience

- **Login & Two-Portal Homes ([`src/app/(auth)/login/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(auth)/login/page.tsx>), [`src/app/(protected)/home/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/home/page.tsx>), [`src/app/(protected)/employee/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/page.tsx>), [`src/app/(protected)/employee/campaigns/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/campaigns/page.tsx>), [`src/app/(protected)/employee/submissions/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/submissions/page.tsx>), [`src/components/arena/featured-campaign-hero.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/featured-campaign-hero.tsx)):**
  - Halaman Login editorial dilengkapi `TeamBannerArtwork`, Beranda Karyawan menonjolkan 1 kartu poin personal + strip 3 statistik + peringatan revisi, `/employee/campaigns` tidak lagi menduplikasi hero Beranda (fokus pada aturan, kepesertaan, tenggat, aktivitas & reward), dan `/employee/submissions` memprioritaskan klaim `Perlu Perbaikan` di paling atas.
  - Beranda Pengelola (`/home`) menghadirkan strip `TeamBannerArtwork` (`md+`) di samping prioritas pengajuan dan ringkasan Command Center/KPI dalam satu tampilan kerja tanpa menduplikasi antarmuka.
- **Command View Cockpit & Matrix DOM Fix ([`src/app/(protected)/command-center/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/command-center/page.tsx>), [`src/features/command-center/components/command-center-workspace.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/components/command-center-workspace.tsx), [`src/features/command-center/components/matrix-tab.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/components/matrix-tab.tsx), [`src/features/command-center/components/cc-shared.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/components/cc-shared.tsx), [`src/features/command-center/components/radar-tab.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/components/radar-tab.tsx)):**
  - Memperbaiki _hydration mismatch_ React `#418` akibat elemen `<div>` ilegal di dalam `<thead>`/`<td>` `MatrixTab`, serta menambahkan prop `cockpitCompact` / `compactPill` agar seluruh kolom `Jabar`, `JT-DIY`, `Kal`, `Buddy`, `Area 3`, dan `Progres` muat serentak di kokpit Command View `1440px` (_Top MorMeet Banner | Left Matrix | Middle 4 KPIs & Alerts | Right Scorecard & Radar_) tanpa klip horizontal.
  - Menata `RadarTab` agar di layar ponsel blok **Agenda & Tenggat** tampil lebih dulu di atas grid kalender.
- **Task-Based Mobile Navigation & Onboarding ([`src/lib/navigation/config.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/navigation/config.ts), [`src/components/layout/app-shell.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/app-shell.tsx), [`src/components/help/first-use-guide.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/help/first-use-guide.tsx), [`src/app/(protected)/guidebook/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/guidebook/page.tsx>)):**
  - Navigasi bawah ponsel disederhanakan menjadi `Beranda`, `Program`, `Klasemen`, `Aktivitas` (+ pintasan header `+ Ajukan`) untuk Karyawan, dan `Beranda`, `Operasi`, `Pengajuan`, `Lainnya` (membuka drawer lengkap) untuk Pengelola.
  - Menghapus duplikasi label tersembunyi di header mobile `app-shell.tsx` sehingga penjudulan halaman tetap terlihat di lebar `320px–1920px`, serta memadatkan `FirstUseGuide` menjadi panduan 2 langkah ringkas yang dapat dilewati dan selaras dengan `/guidebook`.

### 16.3 Verification Results (After Final Code Edit)

- **Code Quality, Unit & Production Build:**
  - `npx prettier --check "src/**/*.{ts,tsx,css}" "tests/**/*.{ts,tsx}"` **PASSED**.
  - `npm run typecheck` (`0` errors) & `npm run lint` (`0` errors, `0` warnings) **PASSED**.
  - `npm run test` (Vitest): `13` files / **`66/66` tests PASSED** (termasuk [`tests/unit/team-banner.test.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/unit/team-banner.test.ts) & [`tests/unit/navigation.test.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/unit/navigation.test.ts)).
  - `npm run build` (`Next.js 16.5.1` Turbopack, `38` route termasuk `/api/assets/team-banner`) **PASSED** (`0` warnings).
- **Database Reset & Live SQL Verification (PG 17 Lokal):**
  - `npx supabase db reset --yes` + **`5/5` SQL live test suites PASSED** (`verify_v21_sprint01_live.sql`, `verify_v21_sprint03_live.sql`, `verify_v3_sprint02_live.sql`, `verify_v4_sprint01_live.sql`, `verify_sprint05_live.sql`).
- **End-to-End Browser & Dual-Engine Cross-Device Suite (Standalone `http://127.0.0.1:3110`):**
  - **Batch 1 Chromium (`24/24` PASSED):** [`auth-protection.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/auth-protection.spec.ts) (`8/8`), [`v4-sprint01.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/v4-sprint01.spec.ts) (`4/4`), [`v4-sprint02.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/v4-sprint02.spec.ts) (`3/3`), [`command-center-sprint03.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/command-center-sprint03.spec.ts) (`4/4`), [`sprint04-ux-responsive.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/sprint04-ux-responsive.spec.ts) (`5/5`).
  - **Batch 2 Chromium + WebKit (`5/5` PASSED):** [`sprint05-qa-workflows.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/sprint05-qa-workflows.spec.ts) (`3/3`, nol React error / nol 5xx) + [`sprint05-cross-device.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/sprint05-cross-device.spec.ts) (`Chromium` & `WebKit` across `320`, `390`, `430`, `768`, `834`, `1024`, `1280`, `1440`, `1920px`, Light/Dark theme, fokus Tab keyboard, nol `scrollWidth > innerWidth`, nol gambar rusak).
- **Representative Screenshots Inspected Visually (`docs/v4/screenshots/sprint-02/`):**
  - [`01-login-editorial.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/01-login-editorial.png), [`02-employee-home-desktop.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/02-employee-home-desktop.png), [`03-employee-mobile-390.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/03-employee-mobile-390.png), [`04-pengelola-home-desktop.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/04-pengelola-home-desktop.png), [`05-command-view-cockpit.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/05-command-view-cockpit.png), [`06-pengelola-mobile-drawer.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/06-pengelola-mobile-drawer.png), [`07-ipad-landscape-reviewer.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/07-ipad-landscape-reviewer.png), [`08-management-dark-desktop.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/08-management-dark-desktop.png).

### 16.4 Minor Notes, Remaining Blockers & Checkpoint

- **Minor Visual Observation:** Pada ponsel selebar `390px` untuk akun Employee ([`03-employee-mobile-390.png`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v4/screenshots/sprint-02/03-employee-mobile-390.png)), label judul header atas terpotong wajar menjadi `Beranda Kary...` karena berbagi ruang dengan tombol cepat `+ Ajukan`, notifikasi, tema, dan avatar (tanpa overflow horizontal; judul lengkap halaman tetap terlihat di bawahnya).
- **Unresolved Blockers & Skipped Checks:** Pengujian Playwright menggunakan emulasi Chromium/WebKit lokal (bukan perangkat fisik iPhone/iPad di Safari iOS); `BLK-01` (rotasi kredensial Supabase Cloud & pembatasan public signup), `OQ-01`–`OQ-12`, serta UAT langsung bersama Pak Yogi belum selesai; aset `private/area3-team-banner.png`, `AREA3_COMMAND_CENTER_V1.00.html`, `docs/v3/AREA3_V3_Mentor_Guide.pdf`, dan `.env.local` tetap terisolasi lokal (`git-ignored`, tidak dideploy ke cloud).
- **V4 Checkpoint:** Demo database lokal direset kembali ke seed sintetis bersih dan perubahan Sprint 02 tercatat pada commit `3a3430e`. **STOP after Sprint 02** — berlanjut ke Sprint 03 Release QA & Handover.

---

## 17. AREA 3 V4 Final — Sprint 03: Release QA, Security Gate & Mentor Handover

### 17.1 Independent Security Gate & Deployment Verification

- **Exposed Credentials, Signup Lock & Secret Hygiene (Lokal vs Cloud):**
  - Konfigurasi lokal ([`supabase/config.toml`](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/config.toml)) terverifikasi mengatur `[auth].enable_signup = false` dengan uji HTTP langsung `POST /auth/v1/signup` mengembalikan status penolakan (`400`/`403`/`422` `signup_disabled`).
  - Pemindaian Git & bundel (`git ls-files`, `grep`, `npm audit --omit=dev`): **0** secret bocor di repositori/bundel, **0** vulnerability dependensi produksi, dan `private/area3-team-banner.png`, `AREA3_COMMAND_CENTER_V1.00.html`, `docs/v3/AREA3_V3_Mentor_Guide.pdf`, serta `.env.local` dipastikan tidak ditrack Git (dengan fallback vektor otomatis `VERCEL=1` di [`src/lib/assets/team-banner.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/assets/team-banner.ts)).
  - **Evaluasi Gerbang Cloud (`BLK-01`):** `origin/main` masih berada pada rilis V2.1 (`ea6fc5d`, tertinggal `7+` commit dari V3–V4 lokal), tautan CLI `supabase/.temp/project-ref` mengarah ke proyek terpisah `sakikffbqnupswscpees` (_Food Count_), tidak ada konfigurasi `.vercel` lokal, `.env.local` mengarah ke `http://127.0.0.1:54321`, dan belum ada konfirmasi pemilik terkait rotasi `sb_secret_*`, penutupan public signup pada `sojwqfzzxcazgsqokkss`, maupun penggantian kata sandi unik per akun di cloud. Sesuai gerbang keamanan, **deployment remote ditahan (tidak dilakukan)** dan database remote tidak disentuh.

### 17.2 Independent E2E, Integrity & Multi-Viewport Audit

- **Penambahan Uji Audit Sprint 03 ([`tests/e2e/v4-sprint03-release-qa.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/v4-sprint03-release-qa.spec.ts)):**
  - **Keamanan API & Rute:** Verifikasi `401` tanpa autentikasi dan `403` untuk `Sinta` (`EMPLOYEE`) pada `/api/reports/submissions` & `/api/command-center/kpi-export` + blokir `/admin/rewards` (`/unauthorized`), serta `Dimas` (`REVIEWER + PIC`) ditolak `403` pada CSV submission sementara diizinkan `200` pada ekspor JSON KPI Command Center.
  - **KPI Live Recalculation & Concurrent Guard:** Uji **Quick Edit KPI** `Pre Eligible Margin` Jabar (`7 -> 8`) memperbarui rasio Area 3 otomatis dari `113.3%` menjadi `120.0%` & bertahan setelah muat ulang halaman; uji konflik versi bersamaan (`CONFLICT_VERSION`) lintas dua sesi browser independen memblokir timpaan diam-diam dengan pesan `"Data telah diperbarui oleh pengguna lain"`; serta transisi keluar **Command View -> Standard View** terverifikasi.
  - **Pengelolaan Reward & Responsivitas `1194x834` / `390x844`:** Pembuatan item katalog reward oleh Admin (`/admin/rewards?tab=catalog`) langsung terbaca pada halaman Reward Employee tanpa overflow.
- **Ringkasan Uji Terverifikasi (Lokal `3a3430e` -> Head Saat Ini):**
  - **Static & Unit (`3a3430e`, tanpa perubahan kode aplikasi di Sprint 03 selain file uji & dokumen):** `prettier --check` (`PASSED`), `npm run typecheck` (`0` errors), `npm run lint` (`0` warnings/errors), `npm run test` (`13` files / **`66/66` PASSED**), dan `npm run build` (`38` routes) **PASSED**; `npx tsc --noEmit` & `npx eslint` atas [`tests/e2e/v4-sprint03-release-qa.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/v4-sprint03-release-qa.spec.ts) juga bersih (`0` errors).
  - **PostgreSQL 17 Live SQL Suites (`5/5` PASSED):** `verify_v21_sprint01_live.sql`, `verify_v21_sprint03_live.sql`, `verify_v3_sprint02_live.sql`, `verify_v4_sprint01_live.sql`, `verify_sprint05_live.sql`.
  - **Playwright E2E Total Terverifikasi Lintas Sprint 02–03 (`32/32` skenario PASSED di standalone `127.0.0.1:3110`):** `auth-protection.spec.ts` (`8/8`), `command-center-sprint03.spec.ts` (`4/4`), `sprint04-ux-responsive.spec.ts` (`5/5`), `v4-sprint01.spec.ts` (`4/4`), `v4-sprint02.spec.ts` (`3/3`), `sprint05-qa-workflows.spec.ts` (`3/3`), `sprint05-cross-device.spec.ts` (`2/2` Chromium + WebKit `320px–1920px`), dan `v4-sprint03-release-qa.spec.ts` (`3/3`, termasuk `1194x834`).
  - **Feature Parity Result:** Seluruh fitur aktif wajib dari matriks paritas Bagian 5 beroperasi penuh (`Passed`) kecuali komponen yang memang diblokir/dipensiunkan secara eksplisit (`OQ-04` unggah gambar/OCR tertunda; `VQ-03` offline folder sync digantikan online PostgreSQL + JSON impor; Trading/Karaoke/tiling dipensiunkan).

### 17.3 Handover Artifacts & Formal Release Declaration

- **Panduan Mentor & Penyerahan Teknis Diperbarui (Tanpa Duplikasi Laporan):**
  - [`docs/v3/MENTOR_GUIDE.md`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/MENTOR_GUIDE.md) — Disederhanakan ke bahasa Indonesia sehari-hari berbasis **dua akun utama** (Employee & Pengelola), alur demo 4–5 menit, URL login terverifikasi (`http://127.0.0.1:3000/login`), tangkapan layar aktual V4, serta penyerahan kredensial terpisah tanpa kata sandi tertanam.
  - [`docs/v3/HANDOVER.md`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/HANDOVER.md) — Memisahkan setup teknis, isolasi aset tim `private/`, `12` migrasi DB, backup/rollback, checklist `BLK-01`, dan batasan rilis.
- **Remaining Limitations & Checks Not Run:** Uji lintas ukuran & mesin Chromium/WebKit bersifat emulasi lokal (belum diuji di perangkat fisik iPhone/iPad Safari iOS); UAT manusia langsung bersama Pak Yogi belum dilaksanakan; cloud deployment tetap menunggu penyelesaian `BLK-01` oleh pemilik.
- **Formal Release Gate Status:**
  - **Declared Status:** **`READY FOR LOCAL MENTOR DEMO`** _(hanya untuk demonstrasi lokal berdata sintetis; **bukan** persetujuan produksi korporat)_.
  - **Cloud Demo (`dashboard-mansek.vercel.app`):** **`NOT READY / BLOCKED`** hingga `BLK-01` tuntas dan diuji ulang di URL cloud.
- **Checkpoint:** Basis data demonstrasi lokal direset bersih via `scripts/reset-demo-db.sh --confirm-local-demo-reset` dan perubahan Sprint 03 dikunci pada commit Git lokal final. **STOP** — menantikan umpan balik mentor.

---

## 18. AREA 3 V4 Final — Multi-Role & Multi-Viewport Polish + Panduan PDF Beranotasi

### 18.1 Interactive Ambient Surface & Precision Layout Fixes

- **Latar Interaktif Ringan ([`src/components/layout/ambient-backdrop.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/ambient-backdrop.tsx), [`src/app/globals.css`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/globals.css), [`src/components/layout/app-shell.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/app-shell.tsx), [`src/app/(auth)/login/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(auth)/login/page.tsx>)):**
  - Menambahkan lapisan visual `.area3-ambient-backdrop` / `.area3-ambient-glow` (berbasis `AmbientBackdrop` dengan kisi koordinat SVG tipis dan sorotan kursor halus via `requestAnimationFrame` pada `pointer: fine`, serta tunduk penuh pada `prefers-reduced-motion` dan `[data-reduced-motion="true"]`).
  - Memperbaiki _stacking context_ `Command View` layar penuh (`fixed inset-0 z-40`) di `app-shell.tsx` (menghapus `z-10` dari kontainer utama agar overlay tidak terjebak di bawah `<aside>` `md:z-20`, dijaga oleh asersi `elementFromPoint(40, 240)` di [`tests/e2e/v4-sprint02.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/v4-sprint02.spec.ts)), menyembunyikan nama panjang di header di bawah breakpoint `lg`, dan menyesuaikan ukuran tombol header ponsel.
- **Keterbacaan Kartu Metrik, KPI, Klasemen & Formulir (`Desktop 1440px`, `iPad 768px`, `Mobile 390px`):**
  - [`src/components/ui/metric-card.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/ui/metric-card.tsx) & [`src/components/ui/progress-bar.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/ui/progress-bar.tsx): mencegah angka metrik seperti `"1 Proses · 1 Sah"` maupun label target progres terpotong/melipat canggung di layar tablet `768px` dan ponsel `390px`.
  - [`src/features/command-center/components/cc-shared.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/components/cc-shared.tsx) & [`src/features/command-center/components/summary-tab.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/command-center/components/summary-tab.tsx): merapikan tile `Pre Eligible Margin` (`(17/15)` dan `Target Tercapai` `whitespace-nowrap` beserta bilah progres tipis), grid 5-kartu **Executive Scorecard** (`col-span-2 xl:col-span-1` pada kartu utama agar tidak ada kartu yatim di tablet), serta pemisah rapi pada daftar **Priority Alerts**.
  - [`src/app/(protected)/employee/submissions/new/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/submissions/new/page.tsx>) & [`src/app/(protected)/employee/submissions/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/submissions/page.tsx>): menyusun formulir pengajuan desktop ke grid 2 kolom (`lg:grid-cols-12`) dilengkapi kartu panduan 3 langkah (`cat-trading`), aturan WIB/keamanan data, serta remah navigasi **Pengajuan Saya** yang konsisten.
  - [`src/components/arena/leaderboard-preview.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/arena/leaderboard-preview.tsx), [`src/components/charts/comparison-bar-chart.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/charts/comparison-bar-chart.tsx), [`src/app/(protected)/home/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/home/page.tsx>), [`src/app/(protected)/reviewer/queue/page.tsx`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/reviewer/queue/page.tsx>), [`src/features/governance/components/reward-controls.tsx`](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/governance/components/reward-controls.tsx), & [`tests/e2e/sprint05-cross-device.spec.ts`](file:///Users/devianwahyu/Dashboard%20Mansek/tests/e2e/sprint05-cross-device.spec.ts): sorotan podium `#1`, grid chip grafik perbandingan, kartu **Pengajuan Siap Diperiksa** untuk reviewer non-admin seperti `Dimas`, label dropdown wilayah & reward bebas klip, serta fokus `Tab` WebKit yang andal.

### 18.2 Panduan Visual Mentor PDF & Isolasi Git/Docker

- **Dokumen Panduan Visual Mentor 6 Halaman (`docs/v3/AREA3_V4_Mentor_Guide.pdf`):** Dihasilkan ulang dengan tata letak A4 6 halaman utuh berisi 10 tangkapan layar aktual lintas Portal Karyawan, Portal Pengelola, Command Center (`Standard View` & `Command View`), serta tampilan ponsel `390px` dilengkapi panah & nomor callout navigasi dan hanya memuat dua akun sintetis utama (`employee.jabar@area3-demo.invalid`, `admin.demo@area3-demo.invalid`) tanpa kata sandi tertanam.
- **Isolasi File Lokal ([`.gitignore`](file:///Users/devianwahyu/Dashboard%20Mansek/.gitignore), [`.dockerignore`](file:///Users/devianwahyu/Dashboard%20Mansek/.dockerignore)):** Mengecualikan `/docs/v3/*.pdf` (`docs/v3/*.pdf`) dari Git dan kontainer Docker agar PDF berfoto tim lokal tidak ikut terpublikasi ke cloud.

### 18.3 Status Verifikasi Checkpoint Akhir

- **Build Produksi & Regresi Penuh Setelah Edit Kode Terakhir (`src/` & `tests/`):** `npm run build` (`38` routes) dan **seluruh `32/32` skenario Playwright E2E** lintas Chromium & WebKit (`auth-protection`, `v4-sprint01`, `v4-sprint02`, `v4-sprint03-release-qa`, `command-center-sprint03`, `sprint04-ux-responsive`, `sprint05-qa-workflows`, `sprint05-cross-device`) lulus sebelum pembaruan dokumen ini _(tidak dijalankan ulang sesudah suntingan Markdown semata)_.
- **Verifikasi Ulang Setelah Edit Terakhir (`docs/v3/PROJECT_STATE.md` & `docs/v3/MENTOR_GUIDE.md`):** `npx prettier --check`, `npm run typecheck`, `npm run lint`, `npm run test` (`13` files / `66/66`), serta `bash scripts/reset-demo-db.sh --confirm-local-demo-reset` dijalankan dan lulus pada commit lokal checkpoint final ini; status rilis tetap **`READY FOR LOCAL MENTOR DEMO`** (`cloud` tetap tertahan di `BLK-01`).
