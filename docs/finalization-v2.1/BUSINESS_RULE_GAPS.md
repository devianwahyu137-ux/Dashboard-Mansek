# BUSINESS_RULE_GAPS.md — Category Workflows, Engine Parity & Open Decisions (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01  
**Date:** 2026-12-16 (Asia/Jakarta)  
**Governance Guardrail:** No official Mandiri Sekuritas policies, formulas, compliance limits, or monetary rewards are invented. Seeded demo rules remain explicitly flagged `is_placeholder_demo = true`.

---

## 1. Validated Domain Mechanics by Category

1. **`Trading Saham` (`TRADING_SAHAM`, Submittable):**
   - Form collects title, WIB activity date, numeric quantity/value (only when `rule_type` is `points_per_quantity`/`threshold`/`milestone`), internal reference text, and non-confidential notes.
   - Market/campaign lifecycle (`active` vs `closed`) is explicitly decoupled from claim verification (`submitted` vs `approved`/`rejected`/`revision_requested`).
   - Negative point scenarios are supported exclusively via controlled `admin_adjustment` / `reversal` entries in `point_ledger`, subject to the currently enforced `>= 0` non-negative floor.
2. **`General Event` (`GENERAL_EVENT`, Submittable):**
   - Simple fixed-rule claims auto-populate activity title with WIB date, verify campaign eligibility + window + `max_submissions_per_user` / `claim_frequency_limit` (excluding reversed claims as fixed in V2.1 `actions.ts` and DB triggers), and enforce `evidence_required` / `notes_required` both client- and server-side.
3. **`Rating Racing` (`RATING_RACING`, Submittable):**
   - Uses rating-aware metric labels (`isRatingMetric`), supports threshold/milestone demo configuration in Admin UI + live simulator, and keeps official points calculated strictly in PostgreSQL `calculate_submission_points()`.
4. **`Master Leaderboard` (`MASTER_LEADERBOARD`, Non-Submittable Aggregate):**
   - Protected across UI, Server Actions, and `enforce_submission_integrity` DB trigger against direct claims.
   - Aggregates `point_ledger` per selected campaign (`DENSE_RANK()` by total verified points DESC, unreversed approved count DESC, earliest positive unreversed entry ASC). Includes `0`-point eligible participants in `master_overall` and `regional` scopes.
   - **V2.1 Fix:** Resolved URL query bug where combining `?category=...&region=...` crashed `get_campaign_leaderboard` RPC and triggered silent fallback to stale snapshot data with `is_current_user = false`.
5. **Rewards (`rewards` + `reward_awards`):**
   - Clearly distinguishes `target not met` / `eligible` / `officially awarded` / `fulfilled` / `revoked`.
   - Prevents duplicate active awards (`uq_reward_awards_user_reward_campaign`), requires `finalized` campaign when configured, and in V2.1 validates `max_rank_required` strictly against the campaign's **latest `snapshot_key`**.

---

## 2. Engine Edge Cases Documented for Stakeholder Policy Sign-Off

- **`authorized_penalty` & `correction` Rule Types (`202612140003`):** Database constraint permits `rule_type IN ('authorized_penalty', 'correction')`, whereas `calculate_submission_points()` returns `0` for `authorized_penalty` and falls back to `base_points` for `correction`; submission flow requires `points > 0` on approval (`process_submission_review` + `point_ledger`). Negative adjustments currently rely exclusively on `admin_adjust_point_ledger`.
- **Negative Balance Floor (`>= 0`):** Currently enforced by `admin_adjust_point_ledger` and `leaderboard_snapshots` (`total_points >= 0`). If Trading Saham compliance requires net negative penalty balances below zero, schema and ledger floor constraints will require approved policy authorization.
- **Unassigned Category (`category_id IS NULL`) Adjustments:** Negative `admin_adjustment` without a `category_id` reduces campaign balance without reducing any category balance, which can later block reversing a category award if campaign balance drops below that category award.

---

## 3. Outstanding Business Policy Questions Requiring Mentor Confirmation

| ID               | Topic                         | Question & Impact                                                                                                                                                                                  |
| :--------------- | :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OQ-01**        | Official Category Formulas    | Exact KPI units, multipliers, tier tables, rounding, and caps for `Trading Saham`, `General Event`, and `Rating Racing`.                                                                           |
| **OQ-02**        | Approval Hierarchy            | Whether single-level `REVIEWER` approval suffices or high-point/special claims require multi-tier sign-off (`REVIEWER` → `ADMIN`).                                                                 |
| **OQ-03**        | Reviewer Boundary Scope       | Strict `team_id` isolation vs `region_id`-wide oversight per supervisor role.                                                                                                                      |
| **OQ-04**        | Evidence Upload & Privacy     | Permitted attachment formats, client/SID/account masking policy, and storage retention before enabling Supabase Storage uploads.                                                                   |
| **OQ-05 / Q-09** | Leaderboard Rules             | Official tie-breaking order, visibility of `0`-point eligible participants across Category tabs too (currently `Master` & `Regional` only), and total vs average-per-participant regional scoring. |
| **OQ-06 / Q-10** | Reward Governance             | Non-monetary recognition vs HR/Finance-linked incentives, and reward revocation workflow if supporting points are reversed.                                                                        |
| **OQ-07 / Q-11** | Post-Reversal Claim State     | Whether reversed claims retain `'approved'` status in reports or transition to an explicit reversed status decrementing `v_user_point_balances.award_count`.                                       |
| **Q-12**         | Post-Finalization Corrections | Whether `finalized` campaigns remain strictly immutable (current design) or support an authorized post-finalization re-snapshot procedure.                                                         |
| **OQ-08**        | Production Auth & Infra       | Corporate SSO (OIDC/SAML), mandatory MFA for `ADMIN`/`REVIEWER`, VPN/WAF allowlisting, and approved hosting environment.                                                                           |
