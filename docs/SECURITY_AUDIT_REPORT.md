# SECURITY_AUDIT_REPORT.md

**Project:** AREA 3 — Performance & Rewards Hub  
**Audit Scope:** OWASP Application Security Review & PostgreSQL RLS Audit  
**Audit Date:** 2026-12-15 (Asia/Jakarta)  
**Attestation Rule:** This report documents verified controls and open gaps from source/SQL inspection and static/unauthenticated tests. It does **not** certify production security compliance prior to live DB RLS testing and organizational InfoSec sign-off.

---

## 1. Security Control Assessment (OWASP Alignment)

| Domain                                 | Implemented Control                                                                                                                                                                                                      | Verification Status                                                                         | Reference                                                                            |
| :------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------- |
| Broken Access Control / IDOR / BOLA    | Server-side `getSessionUser()` / `requireWorkspaceAccess()` + PostgreSQL RLS + `is_active_profile()` across all 19 tables                                                                                                | Code/SQL inspected; proxy redirects verified via E2E; live RLS execution pending DB runtime | `src/features/auth/server.ts`, `supabase/migrations/202612140002_rls_and_grants.sql` |
| Public Registration / Account Takeover | `enable_signup = false`, `enable_anonymous_sign_ins = false`, zero self-registration UI; admin/invite provisioning only                                                                                                  | Verified in `supabase/config.toml` & Playwright E2E `/login` test                           | `supabase/config.toml`, `tests/e2e/auth-protection.spec.ts`                          |
| Credential Isolation                   | `auth.users` owns credentials; `public.profiles` contains zero password or token columns                                                                                                                                 | Verified via `migrations.test.ts` & schema inspection                                       | `supabase/migrations/202612140001_initial_schema.sql`                                |
| Self-Approval & Privilege Escalation   | `enforce_submission_review_integrity()` blocks `reviewer_id = submission.user_id` even for `ADMIN`; `protect_profile_admin_fields()` & `protect_notification_fields()` block column escalation                           | Verified in SQL triggers & RPC checks                                                       | `202612140002_rls_and_grants.sql`, `202612140003_phase03_workflows.sql`              |
| Immutable Accounting & Audit Logs      | `BEFORE UPDATE OR DELETE` trigger (`enforce_append_only_immutability`) on `point_ledger` & `audit_logs`; controlled bypass strictly scoped via `current_setting('app.rpc_context', true)` inside `SECURITY DEFINER` RPCs | Verified via SQL inspection & `migrations.test.ts`                                          | `202612140001_initial_schema.sql`, `202612140002_rls_and_grants.sql`                 |
| Open Redirect & CSRF                   | `sanitizeInternalNextPath` rejects protocol-relative/external/control-char paths; `POST /auth/logout` checks matching `Origin` header                                                                                    | Unit tested (`rbac.test.ts`); server route inspected                                        | `src/lib/auth/rbac.ts`, `src/app/auth/logout/route.ts`                               |
| Secret Isolation                       | `SUPABASE_SERVICE_ROLE_KEY` & `DATABASE_URL` guarded against browser runtime (`env.ts`); `.env*` gitignored; `poweredByHeader: false`                                                                                    | Verified via `env.test.ts` & `next.config.ts`                                               | `src/lib/env.ts`, `next.config.ts`                                                   |
| Injection (SQLi / Formula / XSS)       | Supabase parameterized queries & Zod validation; CSV formula prefixing (`=`, `+`, `-`, `@`, `\t`, `\r`); React JSX escaping (no raw `dangerouslySetInnerHTML`)                                                           | Unit tested (`reporting.test.ts`, `domain-rules.test.ts`)                                   | `src/features/reporting/csv.ts`, `src/features/submissions/actions.ts`               |
| File Uploads                           | Arbitrary browser file upload disabled; only optional external reference/link metadata until Storage retention, MIME, & malware scanning policies are approved (`OQ-04`)                                                 | UI & action verified (`submissions/actions.ts`)                                             | `src/features/submissions/components/submission-form.tsx`                            |
| Management Read-Only Isolation         | `MANAGEMENT` receives strictly `SELECT` RLS policies & zero Admin/Reviewer UI mutation actions                                                                                                                           | RLS & UI inspected; live DB write-rejection pending                                         | `202612140002_rls_and_grants.sql`, `src/app/(protected)/management/`                 |

---

## 2. Remediated Findings During Phase 05

- **SEC-01 (P0 Fixed):** `202612140002_rls_and_grants.sql` previously attempted `REVOKE USAGE ON SCHEMA public` and `REVOKE ALL ON ALL FUNCTIONS`, causing migration execution failures on Supabase Cloud (`postgres` non-superuser). Fixed to explicit per-table/per-function privileges with zero `anon` access.
- **SEC-02 (P1 Fixed):** `process_submission_review` allowed non-admin `REVIEWER` RPC calls to trigger `audit_logs` RLS insertion errors; resolved via explicit `set_config('app.rpc_context', 'area3_trusted_rpc', true)` inside `SECURITY DEFINER` transactions while preserving direct-client `audit_logs` insert blocks for non-admins.
- **SEC-03 (P1 Fixed):** Notification row updates (`markNotificationReadAction`) previously relied on application code alone not to alter payload columns; now protected by `protect_notification_fields()` DB trigger.
- **SEC-04 (P1 Fixed):** CSV injection filter extended to cover leading tab (`\t`) and carriage return (`\r`) in addition to `=`, `+`, `-`, and `@`.

- **SEC-05 (P0 Fixed during Live Supabase Runtime Verification):** Discovered that Supabase CLI `2.106.0` maps `[auth.email].enable_signup = false` to `GOTRUE_EXTERNAL_EMAIL_ENABLED=false` (blocking email sign-ins altogether with `email_provider_disabled`). Fixed `supabase/config.toml` to keep global `[auth].enable_signup = false` (`GOTRUE_DISABLE_SIGNUP=true`) paired with `[auth.email].enable_signup = true`, verified live via `/auth/v1/signup` returning `signup_disabled` while seeded password login returns valid sessions.

---

## 3. Remaining Security Gaps Before Production

1. **Evidence Upload Storage Not Yet Provisioned (`OQ-04`):** Attachment uploads require private Supabase Storage buckets, MIME/size magic-byte validation, signed short-lived URLs, and corporate malware scanning approval before enabling.
2. **Rate Limiting & Corporate MFA/SSO (`OQ-08`):** Application-level rate limiting on login/submission routes and corporate SSO + mandatory MFA (TOTP) for `ADMIN` and `REVIEWER` roles should be enabled via Supabase Auth / edge WAF / corporate IdP prior to production.
3. **Staging Environment Validation & Dependency Audit:** Re-verify RLS on the target remote corporate staging database once provisioned (`npm audit` and SAST should run in authorized CI before production).
