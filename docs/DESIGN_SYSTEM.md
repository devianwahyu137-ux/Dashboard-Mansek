# DESIGN_SYSTEM.md — Corporate Performance Arena

**Updated:** V2.1 Finalization — Sprint 02 (2026-12-16)  
**Product Identity:** AREA 3 — Performance & Rewards Hub (_One Team. One Challenge. One Achievement._)  
**Branding Compliance:** Geometric `A3` emblem and typography only; zero unauthorized corporate logos or unconfirmed company policies.  
**Extended V2.1 Documentation:** [DESIGN_SYSTEM_V2.1.md](./finalization-v2.1/DESIGN_SYSTEM_V2.1.md), [VISUAL_DIRECTION.md](./finalization-v2.1/VISUAL_DIRECTION.md), [MOTION_SPECIFICATION.md](./finalization-v2.1/MOTION_SPECIFICATION.md), [VISUAL_ASSET_MANIFEST.md](./finalization-v2.1/VISUAL_ASSET_MANIFEST.md).

---

## 1. Visual Direction & Theme Strategy

- **Concept:** **Corporate Performance Arena** — blending interface restraint and clarity (Linear-style structure), financial data precision (Stripe-style typographic hierarchy), and competitive motivation (Strava-style achievement & progress clarity) while remaining calm, trustworthy, and suitable for senior management and employees.
- **Default Theme:** **Light Mode** is the strict default for new users ([src/app/layout.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/layout.tsx)). Saved user preferences in `localStorage` (`area3-theme`) are preserved without forcing OS dark mode on first visit.
- **Color Hierarchy Rule:** Corporate Navy (`#173758` light / `#2A5A8C` dark) drives primary actions and standard navigation. Muted Gold (`#C7A15A` light / `#E7BD73` dark) is reserved selectively for achievement progress, top ranks, competition tags, and reward recognition.

---

## 2. Semantic Color Tokens ([src/app/globals.css](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/globals.css))

### Light Mode (Default)

| Token / CSS Variable   | Value                 | Usage & WCAG AA Calibration Notes                                                            |
| :--------------------- | :-------------------- | :------------------------------------------------------------------------------------------- |
| `--background`         | `#F3F6FA`             | Cool slate page canvas                                                                       |
| `--card` / `--popover` | `#FFFFFF`             | Card, dialog, popover, and form surfaces                                                     |
| `--elevated`           | `#F8FAFC`             | Subtle nested strips, table header bands, active menu panels                                 |
| `--primary`            | `#173758`             | Primary buttons, focus states, active standard navigation accent                             |
| `--primary-foreground` | `#FFFFFF`             | High-contrast ink on navy primary actions                                                    |
| `--brand-muted-gold`   | `#C7A15A`             | Selective achievement/reward gold accent (`--accent`: `#FBF5E8`, text: `#6B4E16` >= 6:1)     |
| `--foreground`         | `#14283E`             | Primary body and heading text (`> 13:1` on `#FFFFFF`)                                        |
| `--muted-foreground`   | `#586A82`             | Calibrated slate secondary text (darkened slightly from `#64748B` for >= 4.9:1 on `#F3F6FA`) |
| `--brand-success`      | `#16816A`             | Success bar/icon fill (`--success` text `#13705C` on `#E6F4F0` for >= 5.2:1 pill contrast)   |
| `--border` / `--input` | `#E0E7EF` / `#CBD6E3` | Crisp hairline boundaries and form control borders                                           |
| `--destructive`        | `#B93836`             | Error states and rejected indicators (`--destructive-surface`: `#FCEEED`)                    |

### Dark Mode (`.dark`)

| Token / CSS Variable   | Value                 | Usage & Notes                                                      |
| :--------------------- | :-------------------- | :----------------------------------------------------------------- |
| `--background`         | `#0B1422`             | Deep midnight canvas                                               |
| `--card` / `--popover` | `#142237` / `#182940` | Elevated cards and overlaid popovers/dropdowns                     |
| `--elevated`           | `#1C3048`             | Hover states, secondary summary bars, nested panels                |
| `--primary`            | `#2A5A8C`             | Corporate Blue CTA fill (`--primary-foreground`: `#F8FAFC`, > 7:1) |
| `--brand-muted-gold`   | `#E7BD73`             | Selective gold accent for ranks, achievements & competition marks  |
| `--foreground`         | `#F1F5F9`             | Primary crisp light ink                                            |
| `--muted-foreground`   | `#A8B9CB`             | Secondary helper/meta labels (`> 7.5:1` on `#142237`)              |
| `--success`            | `#46B89B`             | Emerald success accents & verified badges                          |
| `--border` / `--input` | `#233853` / `#2E4869` | Crisp dark structural dividers and form fields                     |
| `--ring`               | `#6BA5E7`             | High-contrast visible keyboard focus outline                       |

---

## 3. Typography, Numerals & Spatial Scale

- **Font Family:** `Plus Jakarta Sans` (`--font-jakarta`) across headings, navigation, body, and **KPI/ranking numerals** (`tabular-nums`). `JetBrains Mono` (`--font-mono`) is reserved strictly for formal identifiers (`SYN-EMP-001`, campaign codes) to eliminate cluttered database-like appearance.
- **Typographic Scale:**
  - Page Heading (`h1` in `PageHeader`): `26px` mobile -> `30px` tablet/desktop (`font-semibold tracking-[-0.02em] leading-[1.2]`)
  - Section Heading (`h2` in `SectionHeader` / `FeaturedCampaignHero`): `18px` -> `20–22px` (`font-semibold tracking-[-0.015em]`)
  - Card Title (`CardTitle`): `15px` -> `16px` (`font-semibold tracking-[-0.01em]`)
  - Body Copy: `14px` -> `15px` (`leading-[1.55]`)
  - Labels / Meta: `12px` -> `13px`
- **Container Rhythm (`ContentContainer`):** Pages select purpose-matched widths instead of one uniform box: `dashboard` (`1380px`), `wide` (`1520px` for reporting tables), `form` (`768px` max focused width), and `focused` (`896px`).
- **Elevation & Radius:** `rounded-xl` (`12px`) for cards/dialogs/banners, `rounded-lg` (`8px`) for buttons/inputs/menu items, paired with hairline `1px` borders and subtle `--surface-shadow`.

---

## 4. Responsive Navigation Shell (`AppShell`)

- **Desktop (`>= 1024px`, incl. iPad Landscape `1024x768`):** Collapsible sidebar (`232px` expanded <-> `68px` icon rail with Radix `Tooltip` labels and `localStorage` persistence). Account summary clutter and repeated timestamps removed from the sidebar.
- **Tablet Portrait (`768px–1023px`, `md`):** Adaptive `68px` compact icon navigation rail + top bar with slide-over `Sheet` drawer button, preventing squished multi-column content.
- **Mobile (`< 768px`, `320px–430px`):** Compact header showing concise `AREA 3` (`< 360px`) / Hub title, `Sheet` drawer menu, and fixed bottom navigation (`Participant Hub`: 4 destinations + center primary `Ajukan` circle; `Control Center`: role-filtered destinations) with `env(safe-area-inset-bottom)`.
- **Unified Top Header:** Hub Switcher pill (multi-role only), Notification `Popover` (unread counter badge + quick mark-read), `ThemeToggle`, and Account Avatar `DropdownMenu` containing identity card, role pills, `Profil & Preferensi` (`/profile`), and reliable `Keluar dari Sesi`.

---

## 5. Component Inventory (`src/components/`)

- **Layout:** `layout/app-shell.tsx`, `layout/theme-toggle.tsx`, `ui/content-container.tsx`, `ui/page-header.tsx`, `ui/section-header.tsx`
- **Radix Accessible Primitives:** `ui/dialog.tsx` + `ui/sheet.tsx` (`@radix-ui/react-dialog`), `ui/confirm-dialog.tsx`, `ui/dropdown-menu.tsx` (`@radix-ui/react-dropdown-menu`), `ui/popover.tsx` (`@radix-ui/react-popover`), `ui/tabs.tsx` (`@radix-ui/react-tabs`), `ui/tooltip.tsx` (`@radix-ui/react-tooltip`)
- **Data, Forms & States:** `ui/button.tsx`, `ui/card.tsx`, `ui/badge.tsx`, `ui/input.tsx` (`Input`, `Select`, `Textarea`, `Label`), `ui/metric-card.tsx`, `ui/progress-bar.tsx`, `ui/status-badge.tsx`, `ui/data-table.tsx`, `ui/filter-bar.tsx`, `ui/empty-state.tsx`, `ui/state-banner.tsx`, `ui/skeleton.tsx`, `ui/toast.tsx`, `charts/comparison-bar-chart.tsx`
- **Arena Domain Visuals:** `arena/featured-campaign-hero.tsx`, `arena/leaderboard-preview.tsx` (`ResponsivePodium`, `LeaderboardRowItem`), `arena/activity-timeline.tsx`, `arena/reward-recognition-card.tsx`

All motion stays restrained and respects `@media (prefers-reduced-motion: reduce)`.
