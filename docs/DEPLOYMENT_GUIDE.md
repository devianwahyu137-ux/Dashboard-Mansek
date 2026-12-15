# DEPLOYMENT_GUIDE.md

## 1. Prerequisites

- **Runtime:** Node.js `>= 22` (verified on `v26.3.0`) and `npm`
- **Local Supabase Stack:** Docker Desktop, OrbStack, or Colima + Supabase CLI (`>= 2.106.0`)
- **Three Target Environments:**
  - **Development:** Local Next.js + local Supabase (`supabase start`) or approved dev project + synthetic `supabase/seed.sql`
  - **Staging:** Separate approved database & hosting, restricted internal access, UAT with synthetic/approved test data
  - **Production:** Company-approved infrastructure, corporate SSO/MFA, HTTPS, automated backups, **never** run `supabase/seed.sql` or default passwords

> **Governance Reminder:** Do NOT provision external cloud accounts, paid services, or production deployments without explicit human approval.

---

## 2. Local Development Setup

```bash
# 1. Install dependencies
npm install

# 2. Create local environment file (never commit .env.local)
cp .env.example .env.local

# 3. Start local Supabase (requires running Docker daemon)
supabase start

# 4. Inspect local API URL & keys printed by supabase status
supabase status

# 5. Update .env.local with local NEXT_PUBLIC_SUPABASE_URL,
#    NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY

# 6. Apply migrations & synthetic seed data
supabase db reset

# 7. Run development server
npm run dev
```

---

## 3. Pushing Migrations to a Linked Supabase Project

If `supabase migration list` reports stale migration history entries from an unrelated prior template (for example `20260612000000`, `20260612000001`), inspect the remote schema first and only run repair on an approved empty/dev database:

```bash
# Inspect remote migration status
supabase migration list

# On an approved clean/development project where stale history entries should be reverted:
supabase migration repair --status reverted 20260612000000 20260612000001

# Push verified migrations 0001 through 0004
supabase db push
```

Alternatively, run `supabase/migrations/202612140001_initial_schema.sql` through `202612140004_phase04_indexes.sql` sequentially in the Supabase Dashboard SQL Editor (and `supabase/seed.sql` ONLY in non-production environments).

---

## 4. Deployment Options

- **Option A (Managed PaaS + Supabase):** Managed Next.js runtime + managed Supabase project, subject to corporate security & terms approval.
- **Option B (Dockerized Next.js + Self-Hosted PostgreSQL/Supabase):** `Dockerfile` + `docker-compose.yml` running standalone Node server (`PORT=3000`) connected to approved PostgreSQL/Supabase-compatible backend.
- **Option C (Company-Managed Infrastructure):** Internal Kubernetes/VM container deployment behind corporate VPN/WAF and corporate IdP.

> **Adaptation Notice:** Migrating between identity providers (email/password vs SAML/OIDC) or storage providers is **not** automatic; Supabase Auth provider configuration and Storage bucket policies must be configured per target environment.

---

## 5. Docker Container Build & Compose

```bash
docker build \
  --build-arg NEXT_PUBLIC_APP_NAME="AREA 3 — Performance & Rewards Hub" \
  --build-arg NEXT_PUBLIC_APP_URL="https://area3-hub.internal.example" \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://your-supabase-url" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key" \
  -t area3-performance-hub:0.1.0 .

# Or via Docker Compose (requires .env.local):
docker compose up --build
```

---

## 6. Database Migration Discipline

- Every schema change MUST be added as a new timestamped forward migration under `supabase/migrations/`.
- **Never** run destructive migrations (`DROP TABLE`, `TRUNCATE`, dropping columns with active data) without explicit stakeholder approval and verified backups.
