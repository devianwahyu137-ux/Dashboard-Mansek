# BUSINESS_RULES.md

> **Status Legend:**
>
> - **[CONFIRMED INVARIANT]** — Architectural/integrity rule enforced in database triggers, RLS, and server services.
> - **[FICTIONAL PLACEHOLDER]** — Synthetic demonstration rule used only for `Year-End Championship 2026` seeding until official Mandiri Sekuritas policies are ratified.

---

## 1. Organizational & Category Rules

1. **[CONFIRMED INVARIANT]** Initial regions are `Jabar Juara`, `Jateng DIY`, and `Kalimantan`; regions and teams are stored as master data and may expand without code changes.
2. **[CONFIRMED INVARIANT]** Initial categories (`Trading Saham`, `General Event`, `Rating Racing`) and future categories are stored in `categories` and `activities`.
3. **[CONFIRMED INVARIANT]** `Master Leaderboard` is an aggregate ranking view, never a submittable category (`is_submittable = true` and `code <> 'MASTER_LEADERBOARD'` enforced in app and DB).

---

## 2. Account & Role Rules

4. **[CONFIRMED INVARIANT]** Public self-registration is disabled (`enable_signup = false`). Users are invited or provisioned by an administrator.
5. **[CONFIRMED INVARIANT]** A single user may hold multiple active roles via `user_roles` (e.g., `EMPLOYEE` + `REVIEWER`).
6. **[CONFIRMED INVARIANT]** No user (including `ADMIN`) can review or approve their own submission (`reviewer_id <> submission.user_id`).

---

## 3. Timezone & Campaign Window Rules

7. **[CONFIRMED INVARIANT]** All database timestamps use `timestamptz` stored in **UTC**.
8. **[CONFIRMED INVARIANT]** Business deadlines (`starts_at`, `ends_at`, `submission_deadline_at`, `review_deadline_at`) are configured and displayed in **Asia/Jakarta (`WIB`, UTC+7)** and compared safely against UTC instants.
9. **[CONFIRMED INVARIANT]** Submissions moving into `submitted` must belong to an `active` campaign within `[starts_at, submission_deadline_at]`, and the participant must satisfy campaign eligibility (`open_all` excluding `ineligible`/`withdrawn` overrides, or explicit `eligible` enrollment).

---

## 4. Submission State Machine & Safe Scoring Rules

10. **[CONFIRMED INVARIANT]** Allowed submission status transitions:
    - `draft` → `submitted`, `withdrawn`
    - `submitted` → `under_review`, `approved`, `rejected`, `revision_requested`, `withdrawn`
    - `under_review` → `approved`, `rejected`, `revision_requested`
    - `revision_requested` → `submitted`, `withdrawn`
    - Terminal states (`approved`, `rejected`, `withdrawn`) cannot transition to another status.
11. **[CONFIRMED INVARIANT]** Each submission captures an explicit `point_rule_id` snapshot and `(user_id, campaign_id, idempotency_key)` uniqueness.
12. **[CONFIRMED INVARIANT]** Supported rule types (`fixed`, `points_per_quantity`, `threshold`, `milestone`, `authorized_bonus`, `authorized_penalty`, `correction`) execute via predefined deterministic SQL/TypeScript evaluators with rounding modes (`nearest_integer`, `floor`, `ceiling`) and `max_points` / `max_claim_quantity` bounds — never arbitrary eval/formulas.

---

## 5. Point Ledger, Reversals & Leaderboard Tie-Breaking

13. **[CONFIRMED INVARIANT]** `point_ledger` is append-only and immutable (`UPDATE` and `DELETE` blocked by database trigger).
14. **[CONFIRMED INVARIANT]** Approved submissions produce at most one `submission_award` ledger entry (`UNIQUE (submission_id) WHERE entry_type = 'submission_award'`).
15. **[CONFIRMED INVARIANT]** Reversing an approved/adjusted point entry inserts a compensating `reversal` row referencing `reverses_entry_id` with exact negated `points_delta`.
16. **[CONFIRMED INVARIANT]** Live leaderboard (`get_campaign_leaderboard`) uses `DENSE_RANK()` ordered by:
    1. Highest total verified points (`SUM(points_delta) DESC`)
    2. Highest approved submission count (`DESC`)
    3. Earliest verified point transaction timestamp (`MIN(created_at) ASC`)

---

## 6. Placeholder Demonstration Scoring Rules (Year-End Championship 2026)

17. **[FICTIONAL PLACEHOLDER]** `Trading Saham` demo rule (`v1`): `100` base points, max `500`, purely illustrative.
18. **[FICTIONAL PLACEHOLDER]** `General Event` demo rule (`v1`): `50` base points, max `200`, purely illustrative.
19. **[FICTIONAL PLACEHOLDER]** `Rating Racing` demo rule (`v1`): `150` base points, max `600`, purely illustrative.
20. **[FICTIONAL PLACEHOLDER]** Demo reward (`Area 3 Podium Recognition (Placeholder)`) carries no confirmed monetary or official HR incentive commitments.
