# INFORMATION_ARCHITECTURE.md — Two-Hub Restructure Specification

**Sprint:** Refinement V2 — Sprint 01  
**Shared Config:** [src/lib/navigation/config.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/navigation/config.ts) · **Shell:** [src/components/layout/app-shell.tsx](file:///Users/devianwahyu/Dashboard%20Mansek/src/components/layout/app-shell.tsx) · **RBAC:** [src/lib/auth/rbac.ts](file:///Users/devianwahyu/Dashboard%20Mansek/src/lib/auth/rbac.ts)

---

## 1. Two Conceptual Hubs (Without Merging Backend Permissions)

| Hub                 | Conceptual Purpose                                                                                                 | Authorized Roles                  | Landing Route                                                                       |
| :------------------ | :----------------------------------------------------------------------------------------------------------------- | :-------------------------------- | :---------------------------------------------------------------------------------- |
| **Participant Hub** | Employee competition participation, achievement claims, progress, rankings, rewards, and notifications             | `EMPLOYEE`                        | `/employee`                                                                         |
| **Control Center**  | Review queue, competition & rule configuration, participant/reward management, and executive/operational reporting | `ADMIN`, `MANAGEMENT`, `REVIEWER` | `/admin`, `/management`, or `/reviewer` (strictly role-priority & permission gated) |

Multi-role users (e.g., `REVIEWER + EMPLOYEE`, `ADMIN + EMPLOYEE`) see an explicit **Mode Workspace** switcher (`Participant Hub` <-> `Control Center`) in both the desktop sidebar, desktop top bar (`Beralih ke ...`), and mobile/tablet slide-over drawer.

---

## 2. Navigation Map & Preserved Deep Links

### A. Participant Hub (`/employee/*`)

- **Primary Navigation (4 Items):**
  1. `Beranda` -> `/employee` (`exact`) — verified points (`v_user_point_balances`), personal rank, pending claims, reward milestone bar, notifications (`#notifikasi`), and active competition summary.
  2. `Kompetisi` -> `/employee/campaigns` (also active on `/employee/campaigns/[id]` and `/employee/rewards`) — eligible competitions, deadlines (WIB), rules, and reward details.
  3. `Klasemen` -> `/employee/leaderboard` — Master, Category, and Regional standings.
  4. `Aktivitas Saya` -> `/employee/submissions` (also active on `/employee/submissions/[id]` and `/revision`; excludes `/new`) — submission history, reviewer feedback, revision, and withdrawal.
- **Primary Action:**
  - `Ajukan Pencapaian` -> `/employee/submissions/new` — prominent primary CTA button in desktop sidebar + center action in mobile bottom bar (`<= 5` total tabs).
- **Secondary Utilities (Account & Notifications):**
  - Header Notification Bell shortcut (`/employee#notifikasi`) displaying unread notification badge.
  - Shared `Profil & Preferensi` (`/profile`, preserving `/employee/profile` deep link) accessible to ALL roles (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`).
  - Global `ThemeToggle` in top bar (duplicated profile toggle card removed) + `Keluar dari Sesi`.

### B. Control Center (`/admin/*`, `/reviewer/*`, `/management/*`)

Primary navigation renders **only items authorized for the caller's backend role(s)**:

| Nav Slot | Label                | Route Mapped                                                                  | Authorized Roles                  | Notes / Sub-Links                                                                    |
| :------- | :------------------- | :---------------------------------------------------------------------------- | :-------------------------------- | :----------------------------------------------------------------------------------- |
| 1        | **Ringkasan**        | `/admin` (`ADMIN`), `/management` (`MANAGEMENT`), or `/reviewer` (`REVIEWER`) | `ADMIN`, `MANAGEMENT`, `REVIEWER` | Preserves per-role overview routes                                                   |
| 2        | **Review Pengajuan** | `/reviewer/queue`                                                             | `REVIEWER`, `ADMIN`               | Sprint 01 fixed RBAC so `ADMIN` can also inspect & review claims                     |
| 3        | **Kelola Kompetisi** | `/admin/campaigns`                                                            | `ADMIN` only                      | Draft editing, status transitions, categories, activities & rules                    |
| 4        | **Peserta & Reward** | `/admin/participants`                                                         | `ADMIN` only                      | Active also on `/admin/rewards`; header cross-link connects Participants <-> Rewards |
| 5        | **Laporan**          | `/admin/reports` (`ADMIN`) or `/management/reports` (`MANAGEMENT`)            | `ADMIN`, `MANAGEMENT`             | Management strictly read-only; Admin header links directly to `/admin/audit`         |

All legacy URLs (`/employee/rewards`, `/employee/profile`, `/reviewer`, `/admin/rewards`, `/admin/audit`, `/management`, `/management/reports`) remain intact and server-authorized as deep links.
