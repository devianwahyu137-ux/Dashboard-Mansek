# ACCESSIBILITY_REPORT.md — WCAG 2.2 AA-Oriented Audit & Verification (V2.1 Sprint 02)

**Standards Applied:** WCAG 2.2 AA-oriented contrast, semantic landmarks, keyboard navigation, touch target geometry, reduced motion, and accessible chart/status representation.

---

## 1. Verified Accessibility Measures

### A. Landmarks & Semantic Headings (`verified via Chromium DOM sweep`)

- All inspected routes returned `hasMain: true` and valid single top-level `<h1>` (`missingMain: 0`, `missingH1: 0` across `91` Chromium viewport checks).
- Login form heading hierarchy switched from mismatched `<h4>` to valid `<h2>` inside [login-form.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/features/auth/components/login-form.tsx) alongside `aria-describedby` alert wiring and `aria-pressed` password toggle state.
- Leaderboard scope links expose `aria-current="page"` for active category/master filter tabs.

### B. Keyboard Traversal & Visible Focus

- Verified keyboard `Tab` sequence in Chromium (`1440x900` on `/employee`): traversed cleanly from skip/brand anchor -> sidebar toggle (`40x40`) -> `Ajukan Pencapaian` (`215x44`) -> `Beranda` (`215x44`) -> `Kompetisi` (`215x44`) -> `Klasemen` (`215x44`).
- Global focus indicator token `--ring` (`#173758` light / `#6BA5E7` dark) with `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`.
- Reviewer empty-reason validation automatically focuses the comment `<textarea>` and sets `aria-invalid` before submitting (`review-controls.tsx`).

### C. Touch Target Dimensions & Zoom Scaling

- Primary interactive controls (`Button` default `min-h-11 sm:min-h-10`, mobile header icon buttons `h-11 w-11`, sidebar nav items `44px` height, category rule links `min-h-10` on mobile) provide comfortable tap surfaces at `320px`–`430px`.
- Zoom checks on `/employee` at **`125%`** and **`200%`** confirmed **`overflow: false`** and zero clipped interactive controls.

### D. Color, Status & Chart Alternatives

- Status pills pair icons (`CheckCircle2`, `Clock`, `RotateCcw`, `XCircle`, `AlertTriangle`) with clear Indonesian labels — zero color-only meaning.
- Calibrated Light/Dark contrast tokens (`--muted-foreground`: `#586A82` on `#F3F6FA` -> `>= 4.9:1`; `--foreground`: `#14283E` on `#FFFFFF` -> `> 13:1`; Dark `#A8B9CB` on `#142237` -> `> 7.5:1`).
- `ComparisonBarChart` wraps the Recharts SVG with `role="img" aria-label={title}` and renders a complete high-contrast metric comparison strip directly below for tabular reading across small screens.

### E. Reduced Motion Support

- Verified `@media (prefers-reduced-motion: reduce)`, persisted `<MotionPreferenceToggle />` (`aria-label="Kurangi gerak dekoratif"`, live toggle verified in Playwright), `IntersectionObserver` off-screen pause, `visibilitychange` background pause, and explicit Hero manual pause button (`aria-label`).

---

## 2. Known Limitations / Deferred Verification

- Full automated `axe-core` / Lighthouse Accessibility audit was not run because `lighthouse` and `@axe-core/playwright` are not installed in this environment.
- Screen reader speech verification (VoiceOver / NVDA walkthrough) was not executed manually in this sprint.
