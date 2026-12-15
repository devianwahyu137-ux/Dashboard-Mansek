# ASSUMPTIONS_AND_OPEN_QUESTIONS.md

This register separates Phase 01 technical assumptions from unconfirmed Mandiri Sekuritas business policies. No item listed under Open Questions may be treated as an official corporate requirement until signed off by stakeholders.

---

## 1. Current Engineering Assumptions (Phase 01)

1. **Identity Provider:** Supabase Auth email/password (invitation-only provisioning) is the primary Phase 01 authentication mechanism. Corporate SSO/OIDC (Azure AD / Microsoft Entra / Google Workspace) can be added cleanly later via Supabase Auth external providers without schema redesign.
2. **Multi-Role Default Workspace:** When a user holds multiple roles, landing redirect follows deterministic priority (`ADMIN` -> `/admin`, `MANAGEMENT` -> `/management`, `REVIEWER` -> `/reviewer`, `EMPLOYEE` -> `/employee`) with workspace switching available for authorized roles in the shell navigation.
3. **Evidence Storage Authorization:** `submission_attachments` stores metadata and storage references; actual Supabase Storage bucket provisioning and signed URL upload policies will only be activated once evidence security requirements (retention, allowed MIME types, virus scanning) are confirmed in Phase 02.
4. **Master Leaderboard Aggregation:** Master Leaderboard aggregates approved ledger balances (`point_ledger`) across active campaigns/categories; `leaderboard_snapshots` supports scheduled/frozen ranking snapshots when periodic freezes are required.

---

## 2. Open Business & Policy Questions (Require Stakeholder Confirmation)

| ID        | Category                 | Open Question                                                                                                                                                                                                 | Impacted Phase |
| :-------- | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------- |
| **OQ-01** | Scoring Rules            | What are the official point values, multipliers, caps, or formulas for `Trading Saham`, `General Event`, and `Rating Racing`?                                                                                 | Phase 02       |
| **OQ-02** | Approval Hierarchy       | Is single-level supervisor approval (`REVIEWER`) sufficient, or do high-point / cross-region submissions require two-tier approval (`REVIEWER` -> `ADMIN`)?                                                   | Phase 02       |
| **OQ-03** | Reviewer Scope           | Are reviewers scoped strictly by `region_id`, strictly by `team_id`, or configurable per reviewer? (Schema supports both.)                                                                                    | Phase 02       |
| **OQ-04** | Evidence Policy          | What document/image types are permitted as achievement proof, and what client/transaction masking rules apply to avoid leaking confidential securities data?                                                  | Phase 02       |
| **OQ-05** | Tie-Breaking & Snapshots | How should equal-point ties be broken on Master and Regional leaderboards (earliest timestamp, count of approved submissions, or shared rank)?                                                                | Phase 03       |
| **OQ-06** | Rewards & Fulfillment    | Are rewards non-monetary recognition/merchandise only, or tied to official incentive programs requiring HR/Finance export?                                                                                    | Phase 03       |
| **OQ-07** | Point Reversal Impact    | If a previously approved submission's points are reversed, should the submission status remain `approved` with an audit note or transition to a `reversed` flag, and how should fulfilled rewards be handled? | Phase 03       |
| **OQ-08** | Corporate Auth & Network | Will production require corporate SSO (SAML/OIDC), VPN/IP allowlisting, and mandatory MFA (TOTP) for `ADMIN` and `REVIEWER` accounts?                                                                         | Phase 05       |
