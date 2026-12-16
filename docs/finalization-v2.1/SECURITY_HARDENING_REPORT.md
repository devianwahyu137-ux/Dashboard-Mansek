# SECURITY_HARDENING_REPORT.md — Incident Response & Security Hardening (V2.1 Sprint 01)

**Release Track:** V2.1 — Sprint 01 (`Security, Cloud Deployment & System Hardening`)  
**Audit Date:** 2026-12-16 (Asia/Jakarta)  
**Target Environment Audited Locally:** Next.js `16.5.1` (`next start`, commit ahead of `c59dfb7`) + PostgreSQL 17 / Supabase Auth Local (`127.0.0.1:54321–54322`)  
**Cloud Environments Status:** `https://dashboard-mansek.vercel.app` & Supabase Cloud project `sojwqfzzxcazgsqokkss` — **OWNER REMEDIATION PENDING (RELEASE BLOCKER)**

---

## 1. Critical Security Incident Assessment: Exposed Privileged Secret

### A. Affected Credential Identification

- **Affected Credential Type:** Supabase Secret API Key (`sb_secret_*` prefix, privileged server-only key bypassing PostgreSQL RLS; configured as `SUPABASE_SERVICE_ROLE_KEY` on Vercel for cloud project `sojwqfzzxcazgsqokkss`).
- **Companion Key Shared:** Supabase Publishable API Key (`sb_publishable_*` prefix, equivalent to `NEXT_PUBLIC_SUPABASE_ANON_KEY`, intended for browser/SSR use under RLS).
- **Exposure Channel:** Pasted directly into chat history by the project owner during cloud setup troubleshooting. **Zero copies** were ever committed to Git working tree, Git history (`git log --all -S` returned 0 commits), `.env.example`, client JS bundles (`.next/static/chunks/*` scanned clean), screenshots, or API responses.

### B. Verification & Containment Status

- **Git & Artifact Exposure Scan (`2026-12-16`):**
  - `git grep` & `git log --all -S` for `sb_secret_` and service-role JWT prefixes: `0` matches in tracked files and commit history.
  - `.next/static/` client bundle grep scan after final build: `NONE_FOUND_IN_CLIENT_BUNDLE`.
  - `.gitignore` strictly ignores `.env` and `.env*.local` (`.env.example` contains placeholders only).
  - `npm audit --omit=dev`: `found 0 vulnerabilities`.
- **Activation Status of Exposed Cloud Key:** **UNVERIFIED / ASSUMED ACTIVE** (automated tests did not use or probe the leaked secret against remote endpoints; Vercel CLI and Supabase Management API tokens are unavailable in this workspace).
- **Release Blocker Classification:** **P0 RELEASE BLOCKER** — the cloud demonstration MUST NOT be considered safe to share externally until the owner rotates/revokes the exposed secret key and updates Vercel Environment Variables.

### C. Required Owner Rotation & Revocation Checklist (Mandatory Before Sharing Cloud URL)

1. **Supabase Cloud (`sojwqfzzxcazgsqokkss`) → Project Settings → API Keys:**
   - Create a replacement server-only Secret API Key (`sb_secret_*`) and immediately **revoke/delete the previously exposed key**.
2. **Supabase Cloud (`sojwqfzzxcazgsqokkss`) → Authentication → Sign In / Providers & Attack Protection:**
   - **Turn OFF `Allow new users to sign up`** and click **Save changes** (observed ON in owner screenshot; required to enforce invitation/admin-only provisioning).
   - Enable email/password security controls matching `supabase/config.toml` (`minimum_password_length >= 12` if supported in project tier).
3. **Vercel (`dashboard-mansek`) → Settings → Environment Variables:**
   - Update `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_`) with the new rotated secret key.
   - Verify separation between **Production** (`main` demonstration DB) and **Preview** environments (do not connect unreviewed experimental PR branches to the stable mentor DB).
   - Trigger a fresh **Redeploy** so server functions load the new secret.
4. **Supabase Logs Review:**
   - Inspect **Supabase Dashboard → Logs (API / Auth / Postgres)** around the exposure window (`2026-12-16` UTC+7) for unexpected `service_role` inserts, auth user creations, or schema reads.
5. **Post-Rotation Verification:**
   - Confirm old credentials are rejected by Supabase API (`401 Invalid API key`) and `/api/health` + seeded login succeed with the rotated key.

---

## 2. Application & Database Security Hardening Completed in V2.1 Sprint 01

| Severity | Finding Confirmed During Audit                                                                                                                                                                                                                                               | Fix Applied & Evidence                                                                                                                                                                                                                                                          |
| :------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **P1**   | **Self-ADMIN / Last-ADMIN role-swap bypass on `public.user_roles`:** `enforce_user_role_safety()` only ran checks on `DELETE` or `is_active = true -> false`, allowing an `ADMIN` to `UPDATE role_id = <EMPLOYEE>` (or reassign `user_id`) while keeping `is_active = true`. | Updated `enforce_user_role_safety()` in `202612160001_v21_sprint01_hardening.sql` to block `user_id` reassignment and trigger self-ADMIN + remaining-active-ADMIN guards on `role_id` swaps. Verified live in `verify_v21_sprint01_live.sql`.                                   |
| **P1**   | **Owner `UPDATE` RLS missing role check on `submissions`:** `202612150002` dropped `EMPLOYEE`/`ADMIN` check in `submissions_update_scoped`, letting users with revoked `EMPLOYEE` role edit/resubmit claims while `profiles.status = 'active'`.                              | Restored `(current_user_has_role('EMPLOYEE') OR current_user_has_role('ADMIN'))` in `submissions_update_scoped` `USING` and `WITH CHECK` (`202612160001`). Verified live in `verify_v21_sprint01_live.sql`.                                                                     |
| **P1**   | **Approval allowed for deactivated/excluded owners in `process_submission_review`:** Approval checked caller role/scope, not whether `v_submission.user_id` remained `active` and `is_campaign_eligible`.                                                                    | Added `profiles.status = 'active'` and `is_campaign_eligible` check before `p_decision = 'approved'` in `process_submission_review` (`202612160001`). Verified live in `verify_v21_sprint01_live.sql`.                                                                          |
| **P1**   | **Reviewer PostgREST column gap + unbound `claimed_points`:** Reviewers outside trusted RPC could alter `reviewed_at` or `duplicate_key` without changing `status`; submit trigger checked `awarded_points <= max_points` but not `claimed_points` / `max_claim_quantity`.   | Tightened `enforce_submission_integrity()` (`202612160001`) to protect `reviewed_at`/`duplicate_key` and bound `claimed_points`/`declared_metric_value` at submit time.                                                                                                         |
| **P2**   | **`is_campaign_eligible` draft campaign UUID existence oracle:** Non-admin non-trigger callers could probe existence and region match of `draft`/`paused`/`archived` campaign UUIDs.                                                                                         | Restricted non-trigger non-admin/management calls in `is_campaign_eligible()` to `c.status IN ('active', 'closed', 'finalized')` (`202612160001`).                                                                                                                              |
| **P2**   | **Non-COALESCE `app.rpc_context` in `notifications_insert_privileged` + missing trigger `REVOKE ALL`:** Policy missed `202612150004` `COALESCE` wrapper; 7 trigger functions added in `0005`–`0006` lacked `REVOKE ALL`.                                                     | Replaced policy with `COALESCE(..., '')` and added explicit `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated` (`202612160001`).                                                                                                                                     |
| **P2**   | **Raw PostgreSQL error leakage to API/UI & missing `Content-Security-Policy`:** `reporting/server.ts`, `employee/server.ts`, and `governance/server.ts` returned raw `error.message` strings; `next.config.ts` omitted `CSP`.                                                | Sanitized server error returns (`reporting`, `employee`, `governance`), added `CSP` (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, scoped `connect-src`) in `next.config.ts`, and hardened forwarded host redirect in `/auth/logout`. |
| **P2**   | **Client/server validation parity gaps:** Server Actions ignored `requires_attachment` / `evidence_required` / `notes_required` and `Referensi Bukti:` regex truncated multi-paragraph descriptions containing that phrase.                                                  | Enforced evidence & notes requirements server-side in `createSubmissionAction` & `resubmitRevisionAction`, fixed trailing regex `/\n+Referensi Bukti:\s*[^\n]*$/i`, and bounded `occurredAt` to `[starts_at, ends_at]`.                                                         |

---

## 3. OWASP Checklist Summary

- **Broken Access Control / IDOR / Privilege Escalation:** Mitigated via proxy + `requireWorkspaceAccess()` / `getSessionUser()` + PostgreSQL RLS + `SECURITY DEFINER` triggers; self-review, self-ADMIN role-swap, and Management write operations verified blocked.
- **SQLi / XSS / CSV Injection / Open Redirects:** Parameterized Supabase SDK queries, React JSX escaping (single static inline theme script only), formula-prefix neutralizing CSV serializer (`tests/unit/reporting.test.ts` 6/6 pass), and `sanitizeInternalNextPath()` open-redirect guard (`tests/unit/rbac.test.ts` pass).
- **Evidence Handling:** File upload remains disabled (`OQ-04`); `evidenceReference` is plain text (never auto-fetched server-side and never rendered as raw clickable HTML links).
- **Rate Limiting Note:** Application-level brute-force rate limiting relies on Supabase Auth built-in rate limits and Vercel edge defaults; corporate WAF / IP restrictions remain tracked under `OQ-08`.
