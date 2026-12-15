# PRODUCT_SIMPLIFICATION.md — Product Audit & Simplification Strategy

**Sprint:** Refinement V2 — Sprint 01  
**Target State:** Mentor-ready working prototype prioritizing clarity, workflow speed, and trustworthy data while retaining full security & database integrity.

---

## 1. Diagnosis of Current Complexity

Phase 01–05 built complete infrastructure, 28 URL endpoints, and deep administrative forms, but exposed backend module boundaries directly to users:

1. **Workspace Fragmentation:** `ADMIN`, `REVIEWER`, and `MANAGEMENT` each see isolated mini-portals (`/admin`, `/reviewer`, `/management`), even though supervisors/admins think in one operational workflow: **Control Center**. Meanwhile, `/reviewer` merely echoes a filterless subset of `/reviewer/queue`, and `/management` + `/management/reports` + `/admin/reports` duplicate the same charts and metrics.
2. **Cluttered Participant Navigation:** Employees currently face 7 top-level sidebar links (`Ringkasan`, `Campaign`, `Ajukan Pencapaian`, `Riwayat Pengajuan`, `Klasemen`, `Reward`, `Profil & Preferensi`) plus notifications tucked inside a lower-right overview card and `Ajukan Pencapaian` repeated across 4 UI triggers.
3. **Configuration Overload in One Page:** `/admin/campaigns` mixes campaign lifecycle management, draft editing, category creation, activity + point rule creation, active activity listing, and participant enrollment on a single long screen.
4. **Role-Locked Secondary Utilities:** `/employee/profile` blocks non-Employee users (`ADMIN`-only, `REVIEWER`-only, `MANAGEMENT`-only) from viewing their identity card or updating locale/display name, while `ThemeToggle` appears in 3 redundant spots.
5. **Admin-vs-Reviewer Gap:** Database RPCs and `canReviewSubmission()` permit `ADMIN` users to verify submissions, yet frontend routing (`PROTECTED_ROUTE_ROLES`) previously rejected `ADMIN` from `/reviewer/*`.

---

## 2. Simplification Principles Applied in Refinement V2

1. **Two Conceptual Hubs Over Four Isolated Silos:**
   - **Participant Hub:** Clean 4-item primary taxonomy (`Beranda`, `Kompetisi`, `Klasemen`, `Aktivitas Saya`) + 1 unmistakable primary action (`Ajukan Pencapaian`), with Rewards surfaced inside `Beranda` & `Kompetisi` and Profile/Notifications/Theme/Logout unified in header/account utility menus.
   - **Control Center:** Role-scoped 5-item primary taxonomy (`Ringkasan`, `Review Pengajuan`, `Kelola Kompetisi`, `Peserta & Reward`, `Laporan`), showing only authorized items while strictly preserving the 4 backend RBAC roles (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`).
2. **Preserve Every Security & Accounting Structure:** Never remove PostgreSQL RLS, `point_ledger`, `audit_logs`, `v_user_point_balances`, submission verification, rule versioning, or preserved deep-link URLs just to make the menu look smaller.
3. **Progressive Disclosure for Advanced Tools:** Move infrequently needed operations (ledger manual adjustments/reversals, `audit_logs`, campaign finalization/archiving, extended threshold/milestone/bonus JSON rule configs, campaign enrollment) into clearly labeled secondary tabs or collapsible/sub-section panels inside Sprint 02–04 rather than cluttering primary flows.
4. **Remove Only Truly Dead Scaffolding:** Delete unimported Phase 01 scaffolding (`WorkspaceOverview`) and redundant repeated controls (`ThemeToggle` card inside profile page when global shell already renders `ThemeToggle` in the top bar).
