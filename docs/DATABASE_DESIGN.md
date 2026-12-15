# DATABASE_DESIGN.md

## 1. Design Principles

- **Engine:** PostgreSQL 17 (Supabase managed/local stack).
- **Normalization:** 3NF across master organizational entities (`regions`, `teams`), identity/access (`profiles`, `roles`, `user_roles`), configurable gamification (`campaigns`, `campaign_participants`, `categories`, `activities`, `point_rules`), verification workflows (`submissions`, `submission_attachments`, `submission_reviews`), immutable accounting (`point_ledger`), rewards (`rewards`, `reward_awards`), messaging/rankings (`notifications`, `leaderboard_snapshots`), and auditability (`audit_logs`).
- **Timestamps:** Every temporal column uses `timestamptz` stored in **UTC**. Display and deadline interpretation use **Asia/Jakarta (`WIB`)**.
- **Ledger Authoritativeness:** Total user points are computed via `v_user_point_balances` summing `point_ledger.points_delta`. Direct updates/deletes on `point_ledger` are blocked by trigger.
- **No Passwords in App Tables:** `public.profiles.id` references `auth.users(id)` directly; no password or secret columns exist in `public.*`.

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    regions ||--o{ teams : "contains"
    regions ||--o{ profiles : "scopes"
    teams ||--o{ profiles : "assigns"
    profiles ||--o{ user_roles : "holds"
    roles ||--o{ user_roles : "defines"
    regions ||--o{ user_roles : "scopes_reviewer"
    teams ||--o{ user_roles : "scopes_team"

    campaigns ||--o{ campaign_participants : "enrolls"
    profiles ||--o{ campaign_participants : "participates"
    campaigns ||--o{ activities : "configures"
    categories ||--o{ activities : "classifies"
    activities ||--o{ point_rules : "versions"

    campaigns ||--o{ submissions : "collects"
    activities ||--o{ submissions : "targets"
    point_rules ||--o{ submissions : "snapshots_rule"
    profiles ||--o{ submissions : "authors"
    submissions ||--o{ submission_attachments : "evidenced_by"
    submissions ||--o{ submission_reviews : "reviewed_by"
    profiles ||--o{ submission_reviews : "decides"

    submissions ||--o| point_ledger : "awards"
    submission_reviews ||--o| point_ledger : "triggers"
    point_ledger ||--o| point_ledger : "reversed_by"
    profiles ||--o{ point_ledger : "owns_balance"
    campaigns ||--o{ point_ledger : "scopes_points"

    campaigns ||--o{ rewards : "offers"
    rewards ||--o{ reward_awards : "granted_as"
    profiles ||--o{ reward_awards : "receives"

    profiles ||--o{ notifications : "receives"
    campaigns ||--o{ leaderboard_snapshots : "freezes"
    profiles ||--o{ leaderboard_snapshots : "ranked_in"
    profiles ||--o{ audit_logs : "performs"
```

---

## 3. Core Entities (19 Tables + 1 Derived View)

| #   | Table / View             | Purpose                                                                              | Key Integrity Constraints                                                                                                          |
| :-- | :----------------------- | :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `regions`                | Area 3 regional master (`Jabar Juara`, `Jateng DIY`, `Kalimantan`)                   | `UNIQUE (code)`, `UNIQUE (name)`                                                                                                   |
| 2   | `teams`                  | Regional sub-teams                                                                   | `UNIQUE (code)`, `UNIQUE (region_id, name)`, `UNIQUE (id, region_id)`                                                              |
| 3   | `profiles`               | Employee/staff profile linked 1:1 to `auth.users`                                    | Composite FK `(team_id, region_id) -> teams(id, region_id)`, status check                                                          |
| 4   | `roles`                  | Canonical RBAC roles (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT`)                 | `UNIQUE (code)`, `CHECK (code IN (...))`                                                                                           |
| 5   | `user_roles`             | Scoped multi-role assignment per user                                                | `UNIQUE NULLS NOT DISTINCT (user_id, role_id, region_id, team_id)`                                                                 |
| 6   | `campaigns`              | Configurable challenge periods (e.g. `Year-End Championship 2026`)                   | `CHECK (ends_at > starts_at)`, deadline within window                                                                              |
| 7   | `campaign_participants`  | Explicit participant enrollment and regional snapshot                                | `UNIQUE (campaign_id, user_id)`                                                                                                    |
| 8   | `categories`             | Configurable activity categories (`Trading Saham`, `General Event`, `Rating Racing`) | `UNIQUE (code)`, `is_submittable` boolean guard                                                                                    |
| 9   | `activities`             | Submittable activities inside a campaign + category                                  | `UNIQUE (campaign_id, code)`, `UNIQUE (id, campaign_id)`                                                                           |
| 10  | `point_rules`            | Versioned scoring definitions (`is_placeholder_demo` flag)                           | `UNIQUE (activity_id, version)`, `UNIQUE (id, activity_id)`, `max_points >= base_points`                                           |
| 11  | `submissions`            | Employee achievement reports                                                         | Composite FKs to `activities` & `point_rules`, `UNIQUE (user_id, campaign_id, idempotency_key)`, state machine trigger             |
| 12  | `submission_attachments` | Evidence file metadata (Supabase Storage references)                                 | `UNIQUE (storage_path)`, `file_size_bytes <= 10485760`                                                                             |
| 13  | `submission_reviews`     | Reviewer decision history                                                            | `UNIQUE (submission_id, idempotency_key)`, trigger blocking `reviewer_id = submission.user_id`                                     |
| 14  | `point_ledger`           | Immutable append-only point transaction ledger                                       | `points_delta <> 0`, `UNIQUE (idempotency_key)`, single award per submission, single reversal per entry, `UPDATE`/`DELETE` blocked |
| 15  | `rewards`                | Configurable recognition & reward definitions                                        | `is_placeholder_demo` flag, positive quota check                                                                                   |
| 16  | `reward_awards`          | Issued employee reward records                                                       | `UNIQUE (idempotency_key)`, status enum check                                                                                      |
| 17  | `notifications`          | User-scoped alerts (status updates, awards)                                          | `read_at` paired with `is_read`                                                                                                    |
| 18  | `leaderboard_snapshots`  | Frozen Master, Regional, and Category rankings                                       | Scope consistency check (`master_overall`, `regional`, `category`)                                                                 |
| 19  | `audit_logs`             | Immutable security & administrative audit log                                        | `UPDATE`/`DELETE` blocked by trigger                                                                                               |
| V1  | `v_user_point_balances`  | Derived read-only balance view (`SUM(points_delta)`)                                 | Prevents direct manual point-balance manipulation                                                                                  |

---

## 4. Database Functions, Triggers & Invariants

1. `public.set_updated_at()` — Updates `updated_at = now()` on mutable tables.
2. `public.is_active_profile(target_user_id uuid)` (`SECURITY DEFINER`, fixed `search_path = public`) — Verifies the profile exists and has `status = 'active'`.
3. `public.current_user_has_role(target_role text)` (`SECURITY DEFINER`, fixed `search_path = public`) — Used safely by RLS without recursive policy loops; verifies profile and role are both active.
4. `public.current_user_can_review_scope(target_region_id uuid, target_team_id uuid)` — Checks `REVIEWER` assignment by explicit `team_id`, `region_id`, or profile fallback `region_id`.
5. `public.is_campaign_eligible(target_campaign_id uuid, target_user_id uuid)` — Evaluates `open_all`, `target_region_id`, or active `campaign_participants` membership.
6. `public.protect_profile_admin_fields()` & `public.protect_notification_fields()` — Prevent employees from mutating privileged columns (`status`, `region_id`, `team_id`, `employee_code`) or notification payload text when marking notifications read.
7. `public.enforce_submission_integrity()` — Enforces:
   - `categories.is_submittable = true`
   - Campaign `active` status, campaign window (`starts_at <= now() <= submission_deadline_at`), and `is_campaign_eligible(...)` when transitioning into `submitted`.
   - Strict allowed state transitions (`draft -> submitted|withdrawn`, `submitted -> under_review|approved|rejected|revision_requested|withdrawn`, `under_review -> approved|rejected|revision_requested`, `revision_requested -> submitted|withdrawn`; terminal states locked).
   - Non-author self-approval block and prevention of direct `awarded_points` edits outside trusted RPCs/admins.
8. `public.enforce_submission_review_integrity()` — Enforces `reviewer_id <> submission.user_id` even for `ADMIN`, plus active regional/team scope check.
9. `public.enforce_append_only_immutability()`, `public.enforce_point_ledger_integrity()`, & `public.enforce_audit_log_integrity()` — Block `UPDATE`/`DELETE` on `point_ledger` and `audit_logs`, verify `reversal` rows match negated `points_delta`, and allow non-admin `REVIEWER` RPCs to emit `audit_logs` only via `current_setting('app.rpc_context', true) = 'area3_trusted_rpc'`.
10. `public.calculate_submission_points(p_submission_id uuid)` — Evaluates approved `point_rules` (`fixed`, `per_quantity`, `threshold`, `milestone`, `bonus`, `penalty`, `correction`) with explicit column projection, rounding, and JSON null guards.
11. `public.process_submission_review(...)` — Transactional RPC (`SECURITY DEFINER`) that locks the submission row (`FOR UPDATE`), enforces scope & non-self-review, inserts `submission_reviews`, updates `submissions`, appends one `point_ledger` row on approval (with idempotency handling), creates employee notifications, and logs to `audit_logs`.
12. `public.admin_adjust_point_ledger(...)` & `public.finalize_campaign(...)` — Transactional `ADMIN` RPCs for ledger adjustments/reversals and deterministic `leaderboard_snapshots` finalization.
13. `public.get_campaign_leaderboard(...)` — Transactional read RPC (`SECURITY DEFINER`, `STABLE`) computing live ledger-backed `DENSE_RANK()` standings across Master, Category, and Regional views with total or per-eligible-participant regional scoring modes and `REVIEWER`/regional access boundaries.

---

## 5. Migrations & Seed Files

- `supabase/migrations/202612140001_initial_schema.sql` — Extensions (`pgcrypto`), 19 normalized tables (`IF NOT EXISTS`), indexes, constraints, idempotent triggers, `v_user_point_balances` view.
- `supabase/migrations/202612140002_rls_and_grants.sql` — Per-table & per-function `REVOKE`/`GRANT` compatible with Supabase Cloud non-superuser roles, RLS helper functions (`SECURITY DEFINER`), triggers, and idempotent RLS policies for all 19 tables.
- `supabase/migrations/202612140003_phase03_workflows.sql` — Configurable scoring columns, transactional RPCs (`calculate_submission_points`, `process_submission_review`, `admin_adjust_point_ledger`, `finalize_campaign`, `get_campaign_leaderboard`), duplicate reward guard `UNIQUE (reward_id, campaign_id, user_id)`, and `finalized` campaign visibility.
- `supabase/migrations/202612140004_phase04_indexes.sql` — Composite reporting & cross-workspace indexes (`submissions`, `point_ledger`, `campaign_participants`, `reward_awards`).
- `supabase/seed.sql` — Synthetic development seed data only (`Jabar Juara`, `Jateng DIY`, `Kalimantan`; `Trading Saham`, `General Event`, `Rating Racing`; `Year-End Championship 2026`; fictional auth users, roles, workflow-consistent submissions, reviews, ledger entries, rewards, and snapshots).
