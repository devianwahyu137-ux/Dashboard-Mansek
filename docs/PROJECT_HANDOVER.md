# PROJECT_HANDOVER.md

**Project:** AREA 3 — Performance & Rewards Hub  
**Handover Date:** 2026-12-15 (Asia/Jakarta)  
**Tagline:** _One Team. One Challenge. One Achievement._  
**Release Gate Status:** **READY FOR INTERNAL DEMO** (_Not cleared for Production; see Mandatory Pre-Staging Actions below_)

---

## 1. Executive Handover Summary

All 5 development phases of the **AREA 3 — Performance & Rewards Hub** modular monolith have been implemented and audited:

- Independent Next.js 16 App Router + TypeScript strict application covering Employee, Reviewer, Admin, and read-only Management workspaces.
- Version-controlled Supabase/PostgreSQL schema (`202612140001`–`202612140004`), RLS isolation across `Jabar Juara`, `Jateng DIY`, and `Kalimantan`, immutable `point_ledger` & `audit_logs`, and synthetic demonstration campaign `Year-End Championship 2026`.
- Live local Supabase (`PostgreSQL 17`, GoTrue, PostgREST) inside OrbStack is running with `.env.local` configured (`202612140001`–`0004` + `seed.sql` applied, live RLS assertions passed, and authenticated 4-role browser verification completed).

---

## 2. Immediate Actions Required by Receiving Engineer (Pre-Staging)

Local development now runs cleanly on OrbStack (`npm run db:start && npm run db:reset && npm run dev`). Note that the previously linked Supabase Free Cloud project (`sakikffbqnupswscpees`) already hosts unrelated schemas and hits the 2-project Free Tier limit, so keep cloud rollout separated:

1. **Provision a Clean Staging Database / Project:** Use a dedicated Supabase project (or Dockerized PostgreSQL/Supabase per `docker-compose.yml`), link it (`npx supabase link --project-ref <NEW_REF>`), and push `202612140001`–`0004` via `supabase db push`.
2. **Load Synthetic Seed (Dev/Staging ONLY):** Run `supabase/seed.sql` only in Dev/Staging to provision the 6 fictional `@area3-demo.invalid` accounts and `Year-End Championship 2026`. **Do NOT load `seed.sql` into Production.**
3. **Complete Remaining Device & Corporate Gates (`docs/TEST_PLAN.md`, `docs/UAT_CHECKLIST.md`):**
   - Run supervisor UAT walkthrough (`docs/UAT_CHECKLIST.md`) and Safari/WebKit + physical iPhone/iPad testing.
   - Obtain stakeholder sign-off on `OQ-01`–`OQ-08` before Production promotion.

---

## 3. Unconfirmed Mandiri Sekuritas Business Policies (Before Production)

Track stakeholder sign-off in `docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`:

- **OQ-01:** Official formulas, multipliers, and caps for `Trading Saham`, `General Event`, and `Rating Racing`.
- **OQ-02 & OQ-03:** Approval hierarchy (single-level vs. multi-tier) and strict regional vs. team reviewer scoping.
- **OQ-04:** Evidence upload retention policy, permitted file types, client/account masking, and malware scanning requirements.
- **OQ-05 & OQ-06:** Official leaderboard tie-breaking rules, regional denominator basis, and real reward catalog/HR compliance terms.
- **OQ-07:** Policy on reversal UI state and fulfilled reward clawback.
- **OQ-08:** Corporate SSO (OIDC/SAML), VPN/IP allowlisting, and mandatory MFA (TOTP) for privileged accounts.

---

## 4. Complete Documentation Index

| Document                                                                                                                      | Purpose                                                      |
| :---------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| [AGENTS.md](file:///Users/devianwahyu/Dashboard%20Mansek/AGENTS.md)                                                           | Coding conventions, security rules, and agent governance     |
| [README.md](file:///Users/devianwahyu/Dashboard%20Mansek/README.md)                                                           | Quick start, scripts, and top-level directory structure      |
| [docs/PROJECT_CONTEXT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/PROJECT_CONTEXT.md)                               | Vision, Area 3 regions, and scope boundaries                 |
| [docs/PRD.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/PRD.md)                                                       | Functional & non-functional requirements                     |
| [docs/BUSINESS_RULES.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/BUSINESS_RULES.md)                                 | Confirmed system invariants vs. placeholder rules            |
| [docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) | Open corporate policy register (`OQ-01`..`OQ-08`)            |
| [docs/ARCHITECTURE.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/ARCHITECTURE.md)                                     | Modular monolith design & Next.js 16 boundaries              |
| [docs/DATABASE_DESIGN.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/DATABASE_DESIGN.md)                               | ERD, 19 tables, RPCs, triggers, and migrations `0001`–`0004` |
| [docs/SECURITY_POLICY.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/SECURITY_POLICY.md)                               | Auth, RBAC, RLS, secret isolation, and audit policy          |
| [docs/DESIGN_SYSTEM.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/DESIGN_SYSTEM.md)                                   | Navy/Gold tokens, Light/Dark modes, UI components            |
| [docs/API_CONTRACT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/API_CONTRACT.md)                                     | Health/report/logout endpoints & all Server Actions          |
| [docs/TEST_PLAN.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/TEST_PLAN.md)                                           | Automated & live database test strategy                      |
| [docs/DECISION_LOG.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/DECISION_LOG.md)                                     | Architecture Decision Records                                |
| [docs/DEPLOYMENT_GUIDE.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/DEPLOYMENT_GUIDE.md)                             | Dev/Staging/Prod architecture, Docker & Supabase setup       |
| [docs/PROJECT_STATUS.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/PROJECT_STATUS.md)                                 | Persistent phase handoff log                                 |
| [docs/FINAL_QA_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/FINAL_QA_REPORT.md)                               | Phase 05 independent QA gate & fixed defects                 |
| [docs/SECURITY_AUDIT_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/SECURITY_AUDIT_REPORT.md)                   | OWASP & PostgreSQL RLS security audit                        |
| [docs/PERFORMANCE_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/PERFORMANCE_REPORT.md)                         | Index, query, & bundle performance analysis                  |
| [docs/RESPONSIVE_TEST_REPORT.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/RESPONSIVE_TEST_REPORT.md)                 | Multi-viewport Chromium matrix & device caveats              |
| [docs/UAT_CHECKLIST.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/UAT_CHECKLIST.md)                                   | Indonesian supervisor UAT demonstration checklist            |
| [docs/KNOWN_ISSUES.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/KNOWN_ISSUES.md)                                     | Remaining blockers and deferred enhancements                 |
| [docs/BACKUP_AND_RECOVERY.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/BACKUP_AND_RECOVERY.md)                       | DB/storage backup & migration failure recovery               |
| [docs/MAINTENANCE_GUIDE.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/MAINTENANCE_GUIDE.md)                           | Ongoing maintenance & rule extension playbook                |
| [docs/RELEASE_NOTES.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/RELEASE_NOTES.md)                                   | Release summary (`v0.5.0-demo`)                              |
| `docs/USER_GUIDE_*.md`                                                                                                        | Role guides for Employee, Reviewer, Admin, Management        |
