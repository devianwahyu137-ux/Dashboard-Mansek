# VISUAL_DIRECTION.md — Corporate Performance Arena (V2.1 Sprint 02)

**Project:** AREA 3 — Performance & Rewards Hub (_One Team. One Challenge. One Achievement._)  
**Release Track:** V2.1 — Stable Mentor Demonstration Release (Sprint 02 Complete Locally)  
**Design Concept:** **Corporate Performance Arena**  
**Last Updated:** 2026-12-16 (Asia/Jakarta)

---

## 1. Visual Character & Anti-Slop Principles

The V2.1 Sprint 02 visual system evolves the initial V2 layout from a functional internal admin tool into a mature, executive-ready corporate fintech performance hub inspired by three focused references (without copying proprietary assets or corporate logos):

- **Structure & Discipline (Linear-style):** Compact collapsible desktop sidebar (`232px` <-> `68px`), single clear page title (`h1`), disciplined typographic scale, hairline `1px` structural borders, and removal of duplicated controls above the fold (`PageHeader` redundant CTA and ordinary unread banners on `/employee`).
- **Financial & Data Clarity (Stripe-style):** Light-first neutral slate canvas (`#F3F6FA`), pure white card surfaces (`#FFFFFF`), `Plus Jakarta Sans` with `tabular-nums` reserved for KPIs, points, and timestamps, plus crisp axis calibration and regional scorecard comparisons.
- **Competitive Progression (Strava-style):** High-contrast deep navy competition hero (`222px` measured height at `1440x900`), selective muted gold accents strictly for achievement progress/podium ranks/competition recognition, interactive category pillars, and exceedance milestone visualization (`Target terlampaui +X poin`).

### Explicitly Avoided Design Pitfalls

- No unauthorized corporate logos, stock photography, or unconfirmed Mandiri Sekuritas official scoring/financial claims.
- No heavy glassmorphism, neon glow gradients, confetti explosions, 3D WebGL wrappers, or Lottie runtime bloat.
- No fake KPIs, invented rank movement arrows, or fabricated third-place podium placeholders.
- Discrete `Demo` header pill and `Contoh Aturan` / `Demo Sintetis` badges keep demonstration status visible without exposing developer jargon (`Point Ledger source`, `Workspace Aktif`, raw enum names, or `AUDIT_ACTION_LABELS` raw underscore strings) to participants.

---

## 2. Information Hierarchy Highlights

- **Participant Hub Hero (`/employee`):** Compact asymmetric layout pairing competition status, WIB claim deadline, inverted progress bar, and highlighted verified balance (`100 poin`) alongside an original `ArenaHeroIllustration` motif with an accessible pause toggle.
- **Role Workspace Continuity:** Participant Hub (`Beranda`, `Kompetisi`, `Klasemen`, `Aktivitas Saya` + primary `Ajukan Pencapaian`) and Control Center (`Ringkasan`, `Review Pengajuan`, `Kelola Kompetisi`, `Peserta & Reward`, `Laporan`) share one unified design token system, top utility bar, Notification `Popover`, and Account `DropdownMenu`.
- **Control Center Visual Evolution:** Admin Overview eliminated redundant module link grids duplicating the sidebar; Reviewer Queue operates as an interactive scrollable master-detail workbench; Management Overview acts as an Executive Intelligence Hub with synchronized competition/region filters and Regional Executive Scorecards.
