# Phase 04 — Synthetic Demonstration Scenarios

All scenarios use synthetic identities and fictional campaign values already present in `supabase/seed.sql`. No real employee, corporate, customer, or securities data is used.

## Demonstration Journey

1. Sign in as `employee.jabar@area3-demo.invalid`.
2. Open the Employee overview and show verified points sourced from `point_ledger`.
3. Open `Year-End Championship 2026` and submit a synthetic achievement.
4. Open My Submissions and show the pending state; no point award is made yet.
5. Sign in as the scoped Jabar reviewer and open the authorized queue.
6. Approve or return the synthetic submission. Approval must produce exactly one ledger award.
7. Return to the Employee workspace and show updated history, progress, and leaderboard snapshot.
8. Open the Management view and show read-only regional/report metrics.
9. Open Admin Reporting and export a CSV; spreadsheet formula characters must be neutralized.

## Required Edge Scenarios

| Scenario                      | Synthetic State                              | Expected UI                                                                    |
| ----------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| New employee                  | Active profile, no submissions/ledger        | Empty submission state, zero verified points, empty rank/leaderboard messaging |
| Active employee               | Multiple submitted/approved/revision rows    | Ordered history, status-specific feedback, only approved ledger points count   |
| Top-ranked employee           | Approved ledger snapshot position 1          | Podium/highlight state and personal rank                                       |
| Revision requested            | Submission status `revision_requested`       | Clear correction action and reviewer feedback                                  |
| Rejected submission           | Submission status `rejected`                 | Rejection reason and no awarded points                                         |
| Reviewer empty queue          | Authorized region has no pending submissions | Empty queue state                                                              |
| Reviewer large queue          | More than 100 pending submissions            | Paginated/server-limited queue with no whole-page overflow                     |
| Campaign with no participants | Campaign exists but no eligible membership   | Zero denominator and explicit no-participation state                           |
| Completed campaign            | Campaign status `closed` or `finalized`      | Submission closed and final snapshot state where available                     |
| Tied leaderboard              | Same verified point total                    | Deterministic tie handling after stakeholder policy is approved                |

## Presentation Constraints

- Every displayed point rule remains explicitly synthetic or placeholder.
- A pending claim must never display as an official awarded point.
- Physical-device verification is not represented by browser emulation; screenshots are labeled as Chromium emulation.
- Live workflow acceptance is blocked until Supabase migrations and seed execute successfully.
