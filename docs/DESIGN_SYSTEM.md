# DESIGN_SYSTEM.md

## 1. Visual Direction

**Theme:** Premium corporate fintech / executive performance hub.  
**Tone:** Crisp, authoritative, trustworthy, data-first — avoiding heavy gradients, neon accents, flashy consumer-game clutter, or generic dashboard aesthetics.  
**Branding Compliance:** Uses **AREA 3 — Performance & Rewards Hub** typography and geometric badge emblem only; does NOT include unauthorized corporate logos.

---

## 2. Color Tokens (Dark & Light Modes)

### Core Brand Palette

| Token        | Hex       | Usage                                                                                               |
| :----------- | :-------- | :-------------------------------------------------------------------------------------------------- |
| Deep Navy    | `#0C192B` | Primary dark background, light-mode primary ink & brand header accent                               |
| Surface Navy | `#14283E` | Dark-mode elevated cards, sidebar shell, popover surfaces                                           |
| Muted Gold   | `#E7BD73` | Executive highlight accent, active indicators, achievement badges (paired with accessible dark ink) |
| Success      | `#36B99B` | Verified approvals, positive point deltas, active status indicators                                 |
| Neutral      | `#DCE5EF` | Soft light-mode surface borders, crisp dark-mode primary text                                       |

### Semantic Token Mapping (`src/app/globals.css`)

| Semantic Token         | Light Mode | Dark Mode | Purpose                                                 |
| :--------------------- | :--------- | :-------- | :------------------------------------------------------ |
| `--background`         | `#F5F7FA`  | `#0C192B` | Page canvas                                             |
| `--foreground`         | `#0C192B`  | `#DCE5EF` | Primary text                                            |
| `--card`               | `#FFFFFF`  | `#14283E` | Elevated cards & panels                                 |
| `--card-foreground`    | `#0C192B`  | `#F4F7FB` | Card text                                               |
| `--muted`              | `#E8EEF5`  | `#1B334E` | Subtle table headers, skeleton & secondary panels       |
| `--muted-foreground`   | `#475A72`  | `#9FB2C9` | Helper text, timestamps, secondary labels               |
| `--border`             | `#D1DCE8`  | `#233F5F` | 1px crisp structural hairlines                          |
| `--primary`            | `#0C192B`  | `#E7BD73` | Primary action button fill                              |
| `--primary-foreground` | `#F8FAFC`  | `#0C192B` | Text on primary buttons                                 |
| `--accent`             | `#E7BD73`  | `#1E3A58` | Highlighted nav / badges                                |
| `--success`            | `#1D8A70`  | `#36B99B` | Approved / verified states (AA contrast in light mode!) |
| `--destructive`        | `#C83E3B`  | `#E56B6F` | Errors, rejected states                                 |

> **Contrast Note:** In Light Mode, `#1D8A70` is used for text/badge foregrounds alongside `#36B99B` fills/borders so text maintains WCAG AA >= 4.5:1 contrast on light surfaces, while `#36B99B` shines directly against Deep/Surface Navy in Dark Mode.

---

## 3. Typography, Spacing & Layout

- **Fonts:** `Plus Jakarta Sans` (clean geometric sans for Indonesian/English UI headings & body) + `JetBrains Mono` (tabular numerals for points, timestamps, and IDs via `next/font/google`, falling back cleanly to system sans/mono).
- **Numerals:** Always apply `tabular-nums` on point balances, ranks, and timestamps.
- **Language Convention:** Indonesian UI labels with familiar English business terminology (e.g., _"Masuk ke AREA 3"_, _"Ringkasan Campaign"_, _"Status Pengajuan"_, _"Point Ledger"_).
- **Responsive Shell:** Fixed desktop sidebar (`256px`) collapsing into a clean mobile top bar + drawer trigger on `< lg` viewports.

## 4. Phase 02 Employee Workspace Patterns

- **Navigation:** Persistent desktop sidebar, adaptive tablet shell, compact mobile header, and a fixed 5-item bottom navigation for Employee routes. Primary actions use at least 44px height.
- **Page Header:** Consistent eyebrow, title, description, optional status badge, and responsive action area.
- **Metric Cards:** Compact 2-column mobile presentation and 4-column desktop presentation for verified points, rank, pending work, and active campaigns.
- **Status Indicators:** Text and icon combinations for submitted, under review, approved, rejected, revision requested, and withdrawn states.
- **Tables:** Desktop tables remain structured; narrow viewport containers use card/list layouts and horizontal overflow is prohibited.
- **Forms:** Guided campaign/activity selection, explicit estimated-points panel, visible verification disclaimer, labeled fields, inline server feedback, and disabled pending state.
- **Data States:** Loading skeleton, recoverable error, empty state, and success feedback are implemented as reusable patterns rather than fake preview values.
- **Safe Areas:** Mobile bottom navigation reserves `env(safe-area-inset-bottom)` and content reserves bottom padding to avoid control overlap.
- **Semantic Hierarchy:** No decorative gradients or glass surfaces. Cards use 1px borders, restrained shadows, restrained gold accents, and semantic success/destructive colors.

## 5. Phase 03 Admin & Reviewer Patterns

- Admin and Reviewer routes use the same navy/gold restrained shell, but remain separate from Employee navigation and tasks.
- Admin metrics use compact two-column mobile cards and four-column desktop cards; every metric label explicitly identifies its source and calculation.
- Review tables become stacked cards on narrow viewports. Approval, revision, and rejection controls use 44px minimum touch targets and mandatory visible feedback.
- Consequential campaign lifecycle and ledger actions require explicit status/reason text and never use silent success responses.
- Evidence remains read-only until storage authorization exists; no arbitrary browser upload is displayed.

## 6. Phase 04 & 05 Reporting, Charts & Component Inventory

- Reporting filters use labeled compact controls and remain usable on mobile through a single-column stacking layout.
- Metric cards show the exact denominator or source in helper text; they never imply an invented trend or historical baseline.
- Charts use Recharts (`src/components/charts/comparison-bar-chart.tsx`) with zero-based axes, crisp card styling, SSR placeholder guard (`mounted` state), and an accessible tabular screen-reader fallback (`sr-only` `<table>`). Charts are omitted/replaced with empty state when no records exist.
- `ProgressBar` (`src/components/ui/progress-bar.tsx`) uses explicit surface track (`bg-muted`) and contrast-safe fills (`primary`, `success`, `gold`) with ARIA `role="progressbar"` attributes.
- Destructive or consequential workflows (such as submission withdrawal, approval/rejection decisions, and campaign status transitions) use `ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`) with accessible modal semantics (`aria-modal`, `Escape` dismissal, minimum 44px touch buttons).
- Shared UI component inventory (`src/components/`):
  - Layout: `app-shell.tsx`, `theme-toggle.tsx`
  - Primitives: `badge.tsx`, `button.tsx`, `card.tsx`, `confirm-dialog.tsx`, `empty-state.tsx`, `input.tsx`, `metric-card.tsx`, `page-header.tsx` (with breadcrumbs), `progress-bar.tsx`, `status-badge.tsx`
  - Charts: `comparison-bar-chart.tsx`
- Dense report tables use a contained horizontal scroll region on desktop and structured card stacks on mobile, never whole-document overflow.
- CSV exports are secondary toolbar actions and are restricted to authorized Management/Admin roles.
- Management routes use an explicit read-only label and reuse the same visual language without write controls.
- Motion sensitivity is honored globally in `src/app/globals.css` (`@media (prefers-reduced-motion: reduce)`).
