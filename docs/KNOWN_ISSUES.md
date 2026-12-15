# KNOWN_ISSUES.md

**Project:** AREA 3 — Performance & Rewards Hub  
**Last Updated:** 2026-12-15 (Asia/Jakarta)

---

## 1. Release Blockers & Open Findings (By Severity)

| ID         | Severity                | Area                              | Status                        | Description & Action Required                                                                                                                                                                                                                                        |
| :--------- | :---------------------- | :-------------------------------- | :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ISS-01** | **P1 (Staging Setup)**  | Hosting Environment               | Resolved Locally / Open Cloud | Resolved locally via OrbStack (`supabase start` + `db reset` + live RLS verification). Linked cloud project `sakikffbqnupswscpees` holds unrelated schema (`Food Count`) and Free Tier hits 2-project cap; use a clean staging DB or Docker host for remote rollout. |
| **ISS-02** | **P1 (Policy Blocker)** | Business Rules (`OQ-01`..`OQ-08`) | Open (Stakeholder Input)      | Official scoring formulas (`Trading Saham`, `General Event`, `Rating Racing`), tie-breaking, reward values, approval hierarchy, and corporate SSO/MFA policies remain unconfirmed. Seed rules remain clearly labeled `is_placeholder_demo = true`.                   |
| **ISS-03** | **P2**                  | Evidence File Upload              | Intentionally Disabled        | Arbitrary file uploads remain disabled (`OQ-04`) until private Supabase Storage bucket policies, allowed MIME types, and malware scanning approval are obtained. Textual evidence references work today.                                                             |
| **ISS-04** | **P2**                  | Large-Dataset Pagination          | Deferred                      | Admin audit logs, participant lists, and reporting table views use bounded queries rather than cursor pagination; optimize before large production row growth.                                                                                                       |
| **ISS-05** | **P2**                  | WebKit & Physical Devices         | Open (Pending Devices)        | Signed-in Playwright Chromium checks passed across 30 routes/viewports, while Safari/WebKit and physical iPhone/iPad testing remain unexecuted.                                                                                                                      |
| **ISS-06** | **P3**                  | Rate Limiting & Benchmark Metrics | Deferred                      | Login/mutation rate limiting (WAF or edge limiter) and Lighthouse / `EXPLAIN ANALYZE` profiling should be completed on the staging environment.                                                                                                                      |
