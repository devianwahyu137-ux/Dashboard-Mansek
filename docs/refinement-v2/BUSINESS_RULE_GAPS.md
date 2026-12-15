# BUSINESS_RULE_GAPS.md — Category Workflows & Policy Uncertainty Register

**Sprint:** Refinement V2 — Sprint 01  
**Governance Guardrail:** No official Mandiri Sekuritas policies, formulas, monetary incentives, or compliance thresholds are invented here. All seeded figures remain strictly labeled synthetic (`is_placeholder_demo = true`).

---

## 1. Domain Boundary: Initial Categories vs Master Leaderboard

- **`Trading Saham` (`TRADING_SAHAM`, `is_submittable = true`):** Tracks stock-trading campaign achievements.
- **`General Event` (`GENERAL_EVENT`, `is_submittable = true`):** Tracks attendance, seminar, townhall, and regional outreach contributions.
- **`Rating Racing` (`RATING_RACING`, `is_submittable = true`):** Tracks service-rating sprint/milestone achievements.
- **`Master Leaderboard` (`MASTER_LEADERBOARD`):** Strictly an **aggregate ranking view** computed from verified entries in `point_ledger`. Protected in UI, Server Actions (`createSubmissionAction`, `createCategoryAction`), and DB trigger (`enforce_submission_integrity`) against direct claim submissions.

---

## 2. Category Workflow Comparison & Unresolved Assumptions

| Aspect                                      | Trading Saham                                                                                                                                                     | General Event                                                                                                                  | Rating Racing                                                                                                |
| :------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| **What information is collected currently** | Title, WIB date, optional quantity (`declared_metric_value`), optional internal ref, description                                                                  | Same generic form                                                                                                              | Same generic form                                                                                            |
| **Who submits**                             | Eligible `EMPLOYEE` (or `ADMIN`-enrolled participant)                                                                                                             | Eligible `EMPLOYEE`                                                                                                            | Eligible `EMPLOYEE`                                                                                          |
| **Who verifies**                            | Scoped `REVIEWER` (matching `region_id`/`team_id`) or `ADMIN` (non-author)                                                                                        | Scoped `REVIEWER` / `ADMIN`                                                                                                    | Scoped `REVIEWER` / `ADMIN`                                                                                  |
| **Current evidence mechanism**              | Optional non-confidential internal reference text (`submission_attachments` upload disabled)                                                                      | Optional internal reference text                                                                                               | Optional internal reference text                                                                             |
| **Current demo point calculation**          | Fictional demo rule (`manual_bounded` display; SQL defaults `rule_type='fixed'` -> `100` pts, max `500`)                                                          | Fictional demo rule (`fixed` -> `50` pts, max `200`)                                                                           | Fictional demo rule (`tiered_placeholder` display; SQL defaults `rule_type='fixed'` -> `150` pts, max `600`) |
| **When points become official**             | Atomically when Reviewer/Admin submits `approved` via `process_submission_review(...)` and writes 1 `point_ledger` row                                            | Same atomic `point_ledger` approval rule                                                                                       | Same atomic `point_ledger` approval rule                                                                     |
| **Status distinction guardrail**            | Trading market **Open / Closed** or campaign status (`active` / `closed`) NEVER equals claim `submitted` / `approved`                                             | Event registration / attendance status != claim `approved`                                                                     | Rating period status != claim `approved`                                                                     |
| **Unresolved assumptions**                  | Official metrics (volume, value, new accounts, compliance exclusions), source-of-truth feed vs self-claim, automatic cap/compliance guardrails (`OQ-01`, `OQ-04`) | Attendance proof format, max frequency per campaign (`max_submissions_per_user`), team vs individual credit (`OQ-01`, `OQ-03`) | Rating tier thresholds, minimum baseline, client privacy/masking rules (`OQ-01`, `OQ-04`)                    |

### Key Implementation Gap Found During Code Review

- In `supabase/seed.sql`, `Trading Saham` uses `scoring_mode = 'manual_bounded'` and `Rating Racing` uses `scoring_mode = 'tiered_placeholder'`, while `202612140003` added `rule_type DEFAULT 'fixed'`. Both `computeEstimatedPoints()` and SQL `calculate_submission_points()` evaluate **`rule_type`** (`fixed`, `points_per_quantity`, `threshold`, `milestone`, etc.), not legacy `scoring_mode`.
- Also, **all 3 categories render an identical UI form**, even though `fixed` activities do not use `declared_metric_value`, while `points_per_quantity`/`threshold`/`milestone` require a numeric metric > 0 (`process_submission_review` rejects 0-point approvals). Sprint 02 should use safe activity-level metadata (`rule_type`, metric unit/label in `rule_config`) to adapt form fields cleanly without splitting into 3 separate systems.

---

## 3. Mentor / Stakeholder Decision Questions Required Before Staging / Production

Inherited open questions (`OQ-01`–`OQ-08` in `docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`) plus newly identified policy questions from Sprint 01 technical audit:

1. **OQ-01 (Scoring Rules & Category Input Contract):** Official point formulas, numeric units, tiers/milestones, rounding, and claim caps for `Trading Saham`, `General Event`, and `Rating Racing`.
2. **OQ-02 & OQ-03 (Approval Hierarchy & Reviewer Scoping):** Confirm single-tier vs multi-tier approval and strict `team_id` vs `region_id` reviewer scope across branches.
3. **OQ-04 (Evidence Policy & Privacy):** Permitted proof formats, client/account masking rules, and Storage malware-scanning requirements before enabling uploads.
4. **OQ-05 & New Q-09 (Tie-Breaking & Zero-Point Eligible Participants):** Should `Master` / `Regional` / `Category` leaderboards and final snapshots include eligible participants with `0` verified points (`rank` or unranked bottom), or only `total_points > 0` as currently filtered? Also confirm regional scoring basis (total points vs average per eligible participant).
5. **OQ-06 & New Q-10 (Reward Catalog, Monetary Status & Reversal Impact):** Confirm reward fulfillment terms, whether `min_points_required` applies per-campaign or overall Area 3 balance, and what should happen if points supporting an already-issued reward are reversed.
6. **OQ-07 & New Q-11 (Point Reversal Visibility & Approved Count):** When an approved claim's points are reversed in `point_ledger`, should `submissions` remain `'approved'` (keeping `approved_submission_count` in tie-breaking and `'approved'` in Management CSV reports) or shift to a `'reversed'` state and decrement `approved_submission_count`?
7. **OQ-08 (Corporate Identity & Compliance):** Production SSO (OIDC/SAML), VPN/IP restriction, and mandatory MFA (TOTP) for `ADMIN` and `REVIEWER`.
8. **New Q-12 (Finalized Campaign Exception Policy):** Can an Administrator ever perform compensating reversals after a campaign reaches `finalized` (requiring a re-snapshot policy), or is `point_ledger` strictly frozen once finalized?
