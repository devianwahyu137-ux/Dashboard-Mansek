-- ============================================================================
-- Synthetic Development Seed Data — AREA 3 — Performance & Rewards Hub
-- STRICTLY SYNTHETIC DATA ONLY.
-- Do NOT use real employee records, client data, account numbers, or policies.
-- All scoring rules and reward tiers are FICTIONAL PLACEHOLDERS for dev/demo.
-- ============================================================================

BEGIN;
SET LOCAL search_path = public, extensions;

-- ----------------------------------------------------------------------------
-- 1. Regions & Teams
-- ----------------------------------------------------------------------------
INSERT INTO public.regions (id, code, name, is_active) VALUES
  ('10000000-0000-4000-8000-000000000001', 'JABAR_JUARA', 'Jabar Juara', true),
  ('10000000-0000-4000-8000-000000000002', 'JATENG_DIY', 'Jateng DIY', true),
  ('10000000-0000-4000-8000-000000000003', 'KALIMANTAN', 'Kalimantan', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.teams (id, region_id, code, name, is_active) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'JB_BANDUNG', 'Tim Bandung Synthetic', true),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'JT_SEMARANG', 'Tim Semarang Synthetic', true),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'KL_BALIKPAPAN', 'Tim Balikpapan Synthetic', true)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Canonical RBAC Roles
-- ----------------------------------------------------------------------------
INSERT INTO public.roles (id, code, name, description) VALUES
  ('30000000-0000-4000-8000-000000000001', 'EMPLOYEE', 'Employee', 'Peserta campaign dan pengaju laporan pencapaian.'),
  ('30000000-0000-4000-8000-000000000002', 'REVIEWER', 'Reviewer', 'Supervisor peninjau pengajuan dalam region/tim yang ditugaskan.'),
  ('30000000-0000-4000-8000-000000000003', 'ADMIN', 'Administrator', 'Pengelola pengguna, campaign, aturan poin, reward, dan audit.'),
  ('30000000-0000-4000-8000-000000000004', 'MANAGEMENT', 'Management', 'Akses baca-saja untuk laporan performa dan metrik eksekutif.')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Synthetic Auth Users & Identities (Local Dev Only: Area3Demo!2026)
-- ----------------------------------------------------------------------------
INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) VALUES
  (
    '40000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin.demo@area3-demo.invalid',
    crypt('Area3Demo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Raka Pradipta (Demo Admin)"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'mgmt.demo@area3-demo.invalid',
    crypt('Area3Demo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Nadia Kusuma (Demo Management)"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'reviewer.jabar@area3-demo.invalid',
    crypt('Area3Demo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Dimas Wijaya (Demo Reviewer)"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '40000000-0000-4000-8000-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'employee.jabar@area3-demo.invalid',
    crypt('Area3Demo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Sinta Maharani (Demo Employee)"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '40000000-0000-4000-8000-000000000005',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'employee.jateng@area3-demo.invalid',
    crypt('Area3Demo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Bagas Santoso (Demo Employee)"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '40000000-0000-4000-8000-000000000006',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'employee.kalimantan@area3-demo.invalid',
    crypt('Area3Demo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Citra Lestari (Demo Employee)"}'::jsonb,
    now(),
    now(),
    '', '', '', ''
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) VALUES
  ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '{"sub":"40000000-0000-4000-8000-000000000001","email":"admin.demo@area3-demo.invalid"}'::jsonb, 'email', now(), now(), now()),
  ('40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '{"sub":"40000000-0000-4000-8000-000000000002","email":"mgmt.demo@area3-demo.invalid"}'::jsonb, 'email', now(), now(), now()),
  ('40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000003', '{"sub":"40000000-0000-4000-8000-000000000003","email":"reviewer.jabar@area3-demo.invalid"}'::jsonb, 'email', now(), now(), now()),
  ('40000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000004', '{"sub":"40000000-0000-4000-8000-000000000004","email":"employee.jabar@area3-demo.invalid"}'::jsonb, 'email', now(), now(), now()),
  ('40000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000005', '{"sub":"40000000-0000-4000-8000-000000000005","email":"employee.jateng@area3-demo.invalid"}'::jsonb, 'email', now(), now(), now()),
  ('40000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000006', '{"sub":"40000000-0000-4000-8000-000000000006","email":"employee.kalimantan@area3-demo.invalid"}'::jsonb, 'email', now(), now(), now())
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Synthetic Profiles & Multi-Role Assignments
-- ----------------------------------------------------------------------------
INSERT INTO public.profiles (
  id, employee_code, full_name, email, region_id, team_id, job_title, status, preferred_locale, activated_at
) VALUES
  ('40000000-0000-4000-8000-000000000001', 'SYN-ADM-001', 'Raka Pradipta', 'admin.demo@area3-demo.invalid', NULL, NULL, 'Area 3 Platform Administrator (Demo)', 'active', 'id-ID', now()),
  ('40000000-0000-4000-8000-000000000002', 'SYN-MGT-001', 'Nadia Kusuma', 'mgmt.demo@area3-demo.invalid', NULL, NULL, 'Area 3 Management Observer (Demo)', 'active', 'id-ID', now()),
  ('40000000-0000-4000-8000-000000000003', 'SYN-REV-001', 'Dimas Wijaya', 'reviewer.jabar@area3-demo.invalid', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Regional Supervisor Jabar Juara (Demo)', 'active', 'id-ID', now()),
  ('40000000-0000-4000-8000-000000000004', 'SYN-EMP-001', 'Sinta Maharani', 'employee.jabar@area3-demo.invalid', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Relationship Associate Jabar (Demo)', 'active', 'id-ID', now()),
  ('40000000-0000-4000-8000-000000000005', 'SYN-EMP-002', 'Bagas Santoso', 'employee.jateng@area3-demo.invalid', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Relationship Associate Jateng DIY (Demo)', 'active', 'id-ID', now()),
  ('40000000-0000-4000-8000-000000000006', 'SYN-EMP-003', 'Citra Lestari', 'employee.kalimantan@area3-demo.invalid', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'Relationship Associate Kalimantan (Demo)', 'active', 'id-ID', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role_id, region_id, team_id, assigned_by, is_active) VALUES
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', NULL, NULL, '40000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000004', NULL, NULL, '40000000-0000-4000-8000-000000000001', true),
  -- Multi-role example: Dimas is both REVIEWER (scoped to Jabar Juara) and EMPLOYEE
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', NULL, '40000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', true),
  ('40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', true)
ON CONFLICT ON CONSTRAINT uq_user_roles_scope DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Demonstration Campaign: Year-End Championship 2026
--    (Asia/Jakarta 2026-10-01 00:00 WIB to 2026-12-31 23:59:59 WIB stored as UTC)
-- ----------------------------------------------------------------------------
INSERT INTO public.campaigns (
  id, code, title, description, status, starts_at, ends_at, submission_deadline_at,
  eligibility_mode, target_region_id, is_placeholder_demo, created_by
) VALUES (
  '50000000-0000-4000-8000-000000000001',
  'YEC-2026',
  'Year-End Championship 2026',
  'Campaign demonstrasi fiktif untuk menguji konfigurasi aktivitas, peninjauan, dan leaderboard Area 3.',
  'active',
  '2026-09-30T17:00:00Z',
  '2026-12-31T16:59:59Z',
  '2026-12-31T16:59:59Z',
  'open_all',
  NULL,
  true,
  '40000000-0000-4000-8000-000000000001'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.campaign_participants (
  campaign_id, user_id, region_id, team_id, eligibility_status, enrolled_by
) VALUES
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'eligible', '40000000-0000-4000-8000-000000000001'),
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'eligible', '40000000-0000-4000-8000-000000000001'),
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'eligible', '40000000-0000-4000-8000-000000000001')
ON CONFLICT (campaign_id, user_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. Configurable Categories, Activities & Fictional Placeholder Point Rules
-- ----------------------------------------------------------------------------
INSERT INTO public.categories (id, code, name, description, is_submittable, is_active, display_order) VALUES
  ('60000000-0000-4000-8000-000000000001', 'TRADING_SAHAM', 'Trading Saham', 'Kategori aktivitas performa trading saham (aturan resmi menunggu konfirmasi).', true, true, 1),
  ('60000000-0000-4000-8000-000000000002', 'GENERAL_EVENT', 'General Event', 'Kategori partisipasi event edukasi, seminar, dan program internal Area 3.', true, true, 2),
  ('60000000-0000-4000-8000-000000000003', 'RATING_RACING', 'Rating Racing', 'Kategori akselerasi rating dan pencapaian layanan (aturan resmi menunggu konfirmasi).', true, true, 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.activities (
  id, campaign_id, category_id, code, name, description, requires_attachment, max_submissions_per_user, is_active
) VALUES
  ('70000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'YEC_TRADING_MILESTONE', 'Laporan Pencapaian Trading (Demo)', 'Contoh aktivitas kategori Trading Saham dengan skema poin placeholder.', false, NULL, true),
  ('70000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000002', 'YEC_GENERAL_EVENT_SESSION', 'Partisipasi Event Area 3 (Demo)', 'Contoh aktivitas kategori General Event untuk kehadiran atau kontribusi acara.', false, NULL, true),
  ('70000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000003', 'YEC_RATING_SPRINT', 'Laporan Rating Racing (Demo)', 'Contoh aktivitas kategori Rating Racing dengan bobot demonstrasi fiktif.', false, NULL, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.point_rules (
  id, activity_id, version, rule_name, scoring_mode, base_points, max_points,
  rule_config, is_placeholder_demo, effective_from, is_active, created_by
) VALUES
  (
    '80000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000001',
    1,
    'Fictional Demo Rule — Trading Saham v1',
    'manual_bounded',
    100,
    500,
    '{"disclaimer":"FICTIONAL_DEMO_RULE_NOT_OFFICIAL_POLICY","unit":"synthetic_milestone"}'::jsonb,
    true,
    '2026-09-30T17:00:00Z',
    true,
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    '80000000-0000-4000-8000-000000000002',
    '70000000-0000-4000-8000-000000000002',
    1,
    'Fictional Demo Rule — General Event v1',
    'fixed',
    50,
    200,
    '{"disclaimer":"FICTIONAL_DEMO_RULE_NOT_OFFICIAL_POLICY","unit":"synthetic_event"}'::jsonb,
    true,
    '2026-09-30T17:00:00Z',
    true,
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    '80000000-0000-4000-8000-000000000003',
    '70000000-0000-4000-8000-000000000003',
    1,
    'Fictional Demo Rule — Rating Racing v1',
    'tiered_placeholder',
    150,
    600,
    '{"disclaimer":"FICTIONAL_DEMO_RULE_NOT_OFFICIAL_POLICY","unit":"synthetic_rating"}'::jsonb,
    true,
    '2026-09-30T17:00:00Z',
    true,
    '40000000-0000-4000-8000-000000000001'
  )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Synthetic Submissions, Reviews & Ledger Transactions
-- ----------------------------------------------------------------------------
INSERT INTO public.submissions (
  id, campaign_id, activity_id, point_rule_id, user_id, region_id, team_id,
  idempotency_key, title, description, occurred_at, declared_metric_value,
  claimed_points, awarded_points, status, submitted_at, reviewed_at
) VALUES
  (
    '90000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000001',
    '80000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'seed-sub-jabar-001',
    'Laporan Simulasi Trading Mingguan (Demo)',
    'Data fiktif untuk demonstrasi alur persetujuan dan ledger poin.',
    '2026-12-10T04:00:00Z',
    1.00,
    100,
    0,
    'submitted',
    '2026-12-10T05:00:00Z',
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'seed-sub-jabar-002',
    'Kehadiran Townhall & Edukasi Regional (Demo)',
    'Pengajuan sintetis menunggu peninjauan supervisor Jabar Juara.',
    '2026-12-12T03:00:00Z',
    1.00,
    50,
    0,
    'submitted',
    '2026-12-12T06:00:00Z',
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000003',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000003',
    '80000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    'seed-sub-jateng-001',
    'Pencapaian Simulasi Rating Racing Q4 (Demo)',
    'Data fiktif regional Jateng DIY yang telah disetujui admin demo.',
    '2026-12-11T04:00:00Z',
    1.00,
    150,
    0,
    'submitted',
    '2026-12-11T06:00:00Z',
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'seed-sub-jabar-003-rev',
    'Partisipasi Klinik Investasi Jabar (Demo Revisi)',
    'Contoh pengajuan sintetis yang diminta perbaikan oleh supervisor.',
    '2026-12-12T04:30:00Z',
    1.00,
    50,
    0,
    'submitted',
    '2026-12-12T07:00:00Z',
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000005',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000001',
    '80000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000003',
    'seed-sub-kal-001-rej',
    'Simulasi Laporan Trading Balikpapan (Demo Ditolak)',
    'Contoh pengajuan sintetis berstatus ditolak; poin resmi tetap 0.',
    '2026-12-11T05:00:00Z',
    1.00,
    100,
    0,
    'submitted',
    '2026-12-11T08:00:00Z',
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000006',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000002',
    'seed-sub-jateng-002-rev',
    'Kehadiran Event Regional Semarang (Demo Koreksi Poin)',
    'Pengajuan sintetis disetujui lalu dikoreksi via pembalikan poin audit.',
    '2026-12-12T02:00:00Z',
    1.00,
    50,
    0,
    'submitted',
    '2026-12-12T04:00:00Z',
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000007',
    '50000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000003',
    'seed-sub-kal-002-pend',
    'Edukasi Nasabah Kalimantan Q4 (Demo Menunggu)',
    'Contoh pengajuan regional Kalimantan menunggu verifikasi; poin terverifikasi masih 0.',
    '2026-12-13T03:00:00Z',
    1.00,
    50,
    0,
    'submitted',
    '2026-12-13T05:00:00Z',
    NULL
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.submission_reviews (
  id, submission_id, reviewer_id, decision, points_decided, notes, idempotency_key
) VALUES
  (
    'a0000000-0000-4000-8000-000000000001',
    '90000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000003',
    'approved',
    100,
    'Disetujui pada skema demonstrasi fiktif.',
    'seed-rev-jabar-001'
  ),
  (
    'a0000000-0000-4000-8000-000000000002',
    '90000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000001',
    'approved',
    150,
    'Disetujui oleh admin demo untuk simulasi Jateng DIY.',
    'seed-rev-jateng-001'
  ),
  (
    'a0000000-0000-4000-8000-000000000003',
    '90000000-0000-4000-8000-000000000004',
    '40000000-0000-4000-8000-000000000003',
    'revision_requested',
    NULL,
    'Mohon lengkapi nama sesi dan referensi kegiatan regional Jabar pada deskripsi.',
    'seed-rev-jabar-003'
  ),
  (
    'a0000000-0000-4000-8000-000000000004',
    '90000000-0000-4000-8000-000000000005',
    '40000000-0000-4000-8000-000000000001',
    'rejected',
    0,
    'Referensi internal belum memenuhi syarat demonstrasi Trading Saham.',
    'seed-rev-kal-001'
  ),
  (
    'a0000000-0000-4000-8000-000000000005',
    '90000000-0000-4000-8000-000000000006',
    '40000000-0000-4000-8000-000000000001',
    'approved',
    50,
    'Disetujui awal sebelum simulasi koreksi pencatatan ganda.',
    'seed-rev-jateng-002'
  )
ON CONFLICT (id) DO NOTHING;

UPDATE public.submissions
SET status = 'approved', awarded_points = 100, reviewed_at = '2026-12-10T08:30:00Z'
WHERE id = '90000000-0000-4000-8000-000000000001'
  AND status = 'submitted';

UPDATE public.submissions
SET status = 'approved', awarded_points = 150, reviewed_at = '2026-12-11T09:00:00Z'
WHERE id = '90000000-0000-4000-8000-000000000003'
  AND status = 'submitted';

UPDATE public.submissions
SET status = 'revision_requested', awarded_points = 0, reviewed_at = '2026-12-12T09:00:00Z'
WHERE id = '90000000-0000-4000-8000-000000000004'
  AND status = 'submitted';

UPDATE public.submissions
SET status = 'rejected', awarded_points = 0, reviewed_at = '2026-12-12T10:00:00Z'
WHERE id = '90000000-0000-4000-8000-000000000005'
  AND status = 'submitted';

UPDATE public.submissions
SET status = 'approved', awarded_points = 50, reviewed_at = '2026-12-12T06:00:00Z'
WHERE id = '90000000-0000-4000-8000-000000000006'
  AND status = 'submitted';

INSERT INTO public.point_ledger (
  id, user_id, campaign_id, region_id, category_id, submission_id, submission_review_id,
  entry_type, points_delta, reason, reverses_entry_id, idempotency_key, created_by
) VALUES
  (
    'b0000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    '90000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    'submission_award',
    100,
    'Demo award: Year-End Championship 2026 (Trading Saham)',
    NULL,
    'seed-ledger-jabar-001',
    '40000000-0000-4000-8000-000000000003'
  ),
  (
    'b0000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000005',
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000003',
    '90000000-0000-4000-8000-000000000003',
    'a0000000-0000-4000-8000-000000000002',
    'submission_award',
    150,
    'Demo award: Year-End Championship 2026 (Rating Racing)',
    NULL,
    'seed-ledger-jateng-001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'b0000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000005',
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000002',
    '90000000-0000-4000-8000-000000000006',
    'a0000000-0000-4000-8000-000000000005',
    'submission_award',
    50,
    'Demo award: Year-End Championship 2026 (General Event - sebelum koreksi)',
    NULL,
    'seed-ledger-jateng-002',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'b0000000-0000-4000-8000-000000000004',
    '40000000-0000-4000-8000-000000000005',
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000002',
    '90000000-0000-4000-8000-000000000006',
    NULL,
    'reversal',
    -50,
    'Demo reversal: Koreksi pencatatan ganda event Jateng DIY (Simulasi Audit)',
    'b0000000-0000-4000-8000-000000000003',
    'seed-ledger-jateng-002-rev',
    '40000000-0000-4000-8000-000000000001'
  )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. Synthetic Rewards, Notifications, Leaderboard Snapshots & Audit Log
-- ----------------------------------------------------------------------------
INSERT INTO public.rewards (
  id, campaign_id, code, title, description, reward_type, min_points_required, quota, is_placeholder_demo, is_active, created_by
) VALUES
  (
    'c0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    'DEMO_PODIUM_BADGE',
    'Area 3 Podium Recognition (Placeholder)',
    'Penghargaan demonstrasi fiktif; nilai reward resmi belum ditetapkan.',
    'recognition',
    100,
    25,
    true,
    true,
    '40000000-0000-4000-8000-000000000001'
  )
ON CONFLICT DO NOTHING;

INSERT INTO public.reward_awards (
  id, reward_id, campaign_id, user_id, region_id, status, awarded_by, notes, idempotency_key
) VALUES (
  'd0000000-0000-4000-8000-000000000001',
  'c0000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000005',
  '10000000-0000-4000-8000-000000000002',
  'awarded',
  '40000000-0000-4000-8000-000000000001',
  'Penghargaan placeholder demonstrasi Fase 01.',
  'seed-reward-award-001'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.notifications (
  id, user_id, type, title, body, entity_type, entity_id, is_read
) VALUES
  (
    'e0000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    'submission_approved',
    'Pengajuan Pencapaian Disetujui (Demo)',
    'Laporan simulasi trading Anda memperoleh 100 poin placeholder pada Year-End Championship 2026.',
    'submission',
    '90000000-0000-4000-8000-000000000001',
    false
  ),
  (
    'e0000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000004',
    'revision_requested',
    'Pengajuan Perlu Revisi (Demo)',
    'Supervisor Jabar Juara meminta pelengkapan nama sesi pada pengajuan Klinik Investasi.',
    'submission',
    '90000000-0000-4000-8000-000000000004',
    false
  ),
  (
    'e0000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000006',
    'submission_rejected',
    'Pengajuan Ditolak (Demo)',
    'Pengajuan Simulasi Trading Balikpapan belum memenuhi kriteria demonstrasi.',
    'submission',
    '90000000-0000-4000-8000-000000000005',
    false
  ),
  (
    'e0000000-0000-4000-8000-000000000004',
    '40000000-0000-4000-8000-000000000005',
    'ledger_reversed',
    'Penyesuaian Poin Audit (Demo)',
    'Entri event duplikat sebesar 50 poin telah dibalik (-50 poin) dalam simulasi audit.',
    'point_ledger',
    'b0000000-0000-4000-8000-000000000004',
    false
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.leaderboard_snapshots (
  campaign_id, scope_type, region_id, category_id, user_id,
  rank_position, total_points, approved_submission_count, snapshot_at, snapshot_key
) VALUES
  ('50000000-0000-4000-8000-000000000001', 'master_overall', NULL, NULL, '40000000-0000-4000-8000-000000000005', 1, 150, 1, '2026-12-14T10:00:00Z', '2026-12-14-demo'),
  ('50000000-0000-4000-8000-000000000001', 'master_overall', NULL, NULL, '40000000-0000-4000-8000-000000000004', 2, 100, 1, '2026-12-14T10:00:00Z', '2026-12-14-demo'),
  ('50000000-0000-4000-8000-000000000001', 'regional', '10000000-0000-4000-8000-000000000001', NULL, '40000000-0000-4000-8000-000000000004', 1, 100, 1, '2026-12-14T10:00:00Z', '2026-12-14-demo')
ON CONFLICT ON CONSTRAINT uq_leaderboard_snapshots_entry DO NOTHING;

INSERT INTO public.audit_logs (
  id, actor_id, actor_role, action, entity_type, entity_id, region_id, metadata
) VALUES
  (
    'f0000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    'ADMIN',
    'seed.initialized',
    'campaign',
    '50000000-0000-4000-8000-000000000001',
    NULL,
    '{"note":"Synthetic Phase 01 seed initialized","placeholderDemo":true}'::jsonb
  ),
  (
    'f0000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000001',
    'ADMIN',
    'ledger.reversed',
    'point_ledger',
    'b0000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000002',
    '{"delta":-50,"reverses":"b0000000-0000-4000-8000-000000000003","placeholderDemo":true}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 9. AREA 3 V3 Command Center Synthetic Seed Data (STRICTLY SYNTHETIC)
--    Zero real operational pipeline numbers, customer issues, or staff PII.
-- ----------------------------------------------------------------------------
INSERT INTO public.cc_user_permissions (
  id, user_id, access_level, region_id, allow_area_scope, allow_buddy_scope, is_active, assigned_by
) VALUES (
  'a1000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000003', -- Dimas (REVIEWER + EMPLOYEE + PIC Jabar Juara)
  'pic',
  '10000000-0000-4000-8000-000000000001', -- Jabar Juara only
  false,
  false,
  true,
  '40000000-0000-4000-8000-000000000001'
)
ON CONFLICT ON CONSTRAINT uq_cc_user_permissions_scope DO NOTHING;

INSERT INTO public.cc_portfolios (id, code, name, description, display_order, is_active) VALUES
  ('a2000000-0000-4000-8000-000000000001', 'hnw', 'HNW / Mandatory HO', 'Program wajib kantor pusat dan pengelolaan segmen prioritas (Demo).', 1, true),
  ('a2000000-0000-4000-8000-000000000002', 'trader', 'Trader Community', 'Inisiatif komunitas trader dan aktivasi transaksi regional (Demo).', 2, true),
  ('a2000000-0000-4000-8000-000000000003', 'aspirasi', 'Aspirasi Wilayah', 'Kebutuhan dan eskalasi operasional dari kantor cabang wilayah (Demo).', 3, true),
  ('a2000000-0000-4000-8000-000000000004', 'strategic', 'Strategic Issues', 'Agenda strategis lintas wilayah Area 3 (Demo).', 4, true),
  ('a2000000-0000-4000-8000-000000000005', 'eskalasi', 'Form Eskalasi', 'Pelacakan tindak lanjut tiket eskalasi regional (Demo).', 5, true),
  ('a2000000-0000-4000-8000-000000000006', 'pipeline', 'Potensi FU Pipeline/Akuisisi', 'Monitoring tindak lanjut pipeline akuisisi regional (Demo).', 6, true)
ON CONFLICT DO NOTHING;

INSERT INTO public.cc_programs (
  id, portfolio_id, import_key, title, original_title, deadline_label, deadline_date,
  rhythm_label, schedule_repeat, schedule_time_wib, schedule_reminder, schedule_until,
  routine_key, notes, next_action, pic_name, target_summary, priority_rank,
  is_kpi_protected, archived_at, archived_by, created_by, updated_by
) VALUES
  (
    'a3000000-0000-4000-8000-000000000001',
    'a2000000-0000-4000-8000-000000000001',
    'demo-mass-to-pareto',
    'Mass to Pareto (Demo)',
    'Mass to Pareto',
    'H-1 hingga 13.30 WIB',
    '2026-12-18',
    'Mingguan · COT 13.30 WIB',
    'weekly',
    '13:30',
    '1',
    NULL,
    'mass-cot-1330',
    'Program sintetis untuk validasi migrasi akun fokus regional.',
    'Verifikasi kelengkapan daftar aktivasi regional.',
    'Tim Regional Demo',
    '100% cakupan data valid',
    0,
    true,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000002',
    'a2000000-0000-4000-8000-000000000001',
    'demo-pre-eligible-margin',
    'Pre Eligible Margin (Demo)',
    'Pre Eligible Margin',
    'Setiap akhir pekan',
    '2026-12-22',
    'Bulanan',
    'monthly',
    '16:00',
    '3',
    NULL,
    NULL,
    'Pemantauan akun margin aktif per wilayah (angka sintetis demo).',
    'Review pemenuhan target bulanan per cabang.',
    'Koordinator Margin Demo',
    'Target default 5 per wilayah',
    1,
    true,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000003',
    'a2000000-0000-4000-8000-000000000001',
    'demo-weekly-review',
    'Area 3 Weekly Review (Demo)',
    'Area 3 Weekly Review',
    'Setiap Selasa',
    '2026-12-15',
    'Setiap Selasa 09.00 WIB',
    'weekly',
    '09:00',
    '0',
    NULL,
    'area3-weekly-review',
    'Sinkronisasi mingguan program prioritas seluruh wilayah Area 3.',
    'Konfirmasi tindak lanjut mingguan di Radar.',
    'Area 3 Lead Demo',
    '100% agenda review tercatat',
    2,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000004',
    'a2000000-0000-4000-8000-000000000002',
    'demo-dormant-activation',
    'Dormant Activation (Demo)',
    'Dormant Activation',
    'Selasa/Rabu sore',
    '2026-12-16',
    'Rutin mingguan',
    'weekly',
    '15:00',
    '1',
    NULL,
    'dormant-tue',
    'Kampanye reaktivasi akun tidak aktif (angka fiktif demonstrasi).',
    'Validasi status follow-up per wilayah.',
    'Tim Komunitas Demo',
    'Kenaikan rasio reaktivasi',
    3,
    true,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000005',
    'a2000000-0000-4000-8000-000000000002',
    'demo-daytrade',
    'DayTrade (Demo)',
    'DayTrade',
    '2026-12-23',
    '2026-12-23',
    'Evaluasi mingguan',
    'none',
    NULL,
    'off',
    NULL,
    NULL,
    'Pemantauan utilisasi fitur DayTrade per wilayah (angka sintetis demo).',
    'Monitor pencapaian tiap wilayah.',
    'Tim Trader Demo',
    'Konsistensi partisipasi',
    4,
    true,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000006',
    'a2000000-0000-4000-8000-000000000003',
    'demo-aspirasi-clinic',
    'Klinik Edukasi Regional (Demo)',
    'Klinik Edukasi Regional',
    '2026-12-29',
    '2026-12-29',
    'Sekali jalan',
    'none',
    NULL,
    '3',
    NULL,
    NULL,
    'Usulan dukungan materi edukasi cabang wilayah.',
    'Konfirmasi jadwal fasilitator.',
    'PIC Jabar Demo',
    '3 sesi edukasi cabang',
    5,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000007',
    'a2000000-0000-4000-8000-000000000004',
    'demo-strategic-alignment',
    'Sinkronisasi Layanan Wilayah (Demo)',
    'Sinkronisasi Layanan Wilayah',
    'Belum tercantum',
    NULL,
    '',
    'none',
    NULL,
    'off',
    NULL,
    NULL,
    'Inisiatif peningkatan kualitas respons layanan lintas cabang.',
    'Review kebutuhan koordinasi triwulan.',
    'Management Observer Demo',
    'SLA cabang seragam',
    6,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000008',
    'a2000000-0000-4000-8000-000000000005',
    'demo-eskalasi-onboarding',
    'Eskalasi Verifikasi Dokumen (Demo)',
    'Eskalasi Verifikasi Dokumen',
    '2026-12-19',
    '2026-12-19',
    '',
    'none',
    NULL,
    '1',
    NULL,
    NULL,
    'Simulasi tindak lanjut form eskalasi operasional cabang.',
    'Lengkapi ringkasan verifikasi.',
    'PIC Jabar Demo',
    'Penyelesaian H+2',
    7,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000009',
    'a2000000-0000-4000-8000-000000000006',
    'demo-pipeline-institutional',
    'Follow-Up Pipeline Komunitas (Demo)',
    'Follow-Up Pipeline Komunitas',
    '2026-12-30',
    '2026-12-30',
    '',
    'none',
    NULL,
    'off',
    NULL,
    NULL,
    'Pelacakan tindak lanjut prospek kegiatan komunitas (data fiktif).',
    'Jadwalkan sesi perkenalan.',
    'Tim Akuisisi Demo',
    'Konfirmasi jadwal Q1',
    8,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000010',
    'a2000000-0000-4000-8000-000000000001',
    'demo-profiling-survey',
    'Profiling & Survei Layanan (Demo)',
    'Profiling & Survei Layanan',
    'Setiap Kamis',
    '2026-12-17',
    'Kamis sore WIB',
    'weekly',
    '16:30',
    '1',
    NULL,
    'profiling-thu',
    'Simulasi pengumpulan survei kualitas layanan.',
    'Rekap respon peserta minggu berjalan.',
    'Tim Layanan Demo',
    'Partisipasi aktif 3 wilayah',
    9,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000011',
    'a2000000-0000-4000-8000-000000000002',
    'demo-historis-seminar',
    'Workshop Edukasi Q3 (Historis Demo)',
    'Workshop Edukasi Q3',
    '2026-11-20',
    '2026-11-20',
    '',
    'none',
    NULL,
    'off',
    NULL,
    NULL,
    'Kegiatan historis yang telah selesai di periode sebelumnya.',
    'Arsipkan apabila sudah tuntas.',
    'Tim Event Demo',
    'Selesai 100%',
    10,
    false,
    NULL, NULL,
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    'a3000000-0000-4000-8000-000000000012',
    'a2000000-0000-4000-8000-000000000003',
    'demo-archived-item',
    'Agenda Uji Terarsip (Demo)',
    'Agenda Uji Terarsip',
    '2026-11-12',
    '2026-11-12',
    '',
    'none',
    NULL,
    'off',
    NULL,
    NULL,
    'Contoh program yang diarsipkan untuk menguji fitur Arsip & Pemulihan.',
    'Tidak aktif di Matrix utama.',
    'Admin Demo',
    'Demo arsip',
    11,
    false,
    '2026-12-01T08:00:00Z',
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  )
ON CONFLICT DO NOTHING;

-- 5 scopes per seeded program
INSERT INTO public.cc_program_scopes (
  program_id, scope_code, region_id, status, status_note, evidence_ref, updated_by
) VALUES
  -- Mass to Pareto (Demo): Jabar approved, JT-DIY pending (updated by Dimas? no, Admin), Kal open, Buddy na, Area na
  ('a3000000-0000-4000-8000-000000000001', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'approved', 'Verifikasi demo selesai.', 'REF-CC-DEMO-01', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000001', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'revision', 'Perlu pemutakhiran daftar cabang.', 'REF-CC-DEMO-02', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000001', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'open', 'Menunggu konfirmasi mingguan.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000001', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000001', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Pre Eligible Margin (Demo): Jabar pending by Dimas (for anti-self-approval testing), JT-DIY open, Kal approved
  ('a3000000-0000-4000-8000-000000000002', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'pending', 'Menunggu pengecekan akhir.', 'REF-CC-DEMO-03', '40000000-0000-4000-8000-000000000003'),
  ('a3000000-0000-4000-8000-000000000002', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'open', 'Dalam proses follow-up.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000002', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'approved', 'Target tercapai.', 'REF-CC-DEMO-04', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000002', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000002', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Area 3 Weekly Review (Demo): AREA_3 open, BUDDY open
  ('a3000000-0000-4000-8000-000000000003', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000003', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000003', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000003', 'BUDDY',       NULL, 'open', 'Koordinasi buddy mingguan.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000003', 'AREA_3',      NULL, 'open', 'Agenda rutin Selasa.', '', '40000000-0000-4000-8000-000000000001'),

  -- Dormant Activation (Demo)
  ('a3000000-0000-4000-8000-000000000004', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'approved', 'Reaktivasi selesai.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000004', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'open', 'Validasi daftar akun.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000004', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'approved', 'Selesai diverifikasi.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000004', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000004', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- DayTrade (Demo)
  ('a3000000-0000-4000-8000-000000000005', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'approved', 'Update minggu ini.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000005', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'approved', 'Update minggu ini.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000005', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'open', 'Belum konfirmasi.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000005', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000005', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Klinik Edukasi Regional (Demo)
  ('a3000000-0000-4000-8000-000000000006', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'open', 'Draft agenda cabang.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000006', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000006', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000006', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000006', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Sinkronisasi Layanan Wilayah (Demo)
  ('a3000000-0000-4000-8000-000000000007', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000007', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000007', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000007', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000007', 'AREA_3',      NULL, 'open', 'Evaluasi SLA.', '', '40000000-0000-4000-8000-000000000001'),

  -- Eskalasi Verifikasi Dokumen (Demo)
  ('a3000000-0000-4000-8000-000000000008', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'open', 'Menunggu verifikasi berkas.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000008', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000008', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000008', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000008', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Follow-Up Pipeline Komunitas (Demo)
  ('a3000000-0000-4000-8000-000000000009', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000009', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'open', 'Konfirmasi jadwal komunitas.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000009', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000009', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000009', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Profiling & Survei Layanan (Demo)
  ('a3000000-0000-4000-8000-000000000010', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'approved', 'Tercatat.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000010', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'approved', 'Tercatat.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000010', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'open', 'Menunggu rekap.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000010', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000010', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Workshop Edukasi Q3 (Historis Demo): legacy status
  ('a3000000-0000-4000-8000-000000000011', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'legacy', 'Historis selesai.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000011', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'legacy', 'Historis selesai.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000011', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'legacy', 'Historis selesai.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000011', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000011', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),

  -- Agenda Uji Terarsip (Demo)
  ('a3000000-0000-4000-8000-000000000012', 'JABAR_JUARA', '10000000-0000-4000-8000-000000000001', 'approved', 'Diarsipkan setelah selesai.', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000012', 'JATENG_DIY',  '10000000-0000-4000-8000-000000000002', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000012', 'KALIMANTAN',  '10000000-0000-4000-8000-000000000003', 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000012', 'BUDDY',       NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001'),
  ('a3000000-0000-4000-8000-000000000012', 'AREA_3',      NULL, 'na', '', '', '40000000-0000-4000-8000-000000000001')
ON CONFLICT (program_id, scope_code) DO NOTHING;

-- KPI Definitions (4 preserved legacy operational KPIs)
INSERT INTO public.cc_kpi_definitions (
  id, code, name, program_id, unit, area_aggregation, default_target, display_order, is_active
) VALUES
  ('a4000000-0000-4000-8000-000000000001', 'pre_eligible_margin', 'Pre Eligible Margin', 'a3000000-0000-4000-8000-000000000002', 'count', 'target_ratio', 5, 1, true),
  ('a4000000-0000-4000-8000-000000000002', 'mass_to_pareto', 'Mass to Pareto', 'a3000000-0000-4000-8000-000000000001', 'percent', 'unweighted_mean', NULL, 2, true),
  ('a4000000-0000-4000-8000-000000000003', 'dormant_activation', 'Dormant Activation', 'a3000000-0000-4000-8000-000000000004', 'percent', 'unweighted_mean', NULL, 3, true),
  ('a4000000-0000-4000-8000-000000000004', 'daytrade', 'DayTrade', 'a3000000-0000-4000-8000-000000000005', 'percent', 'unweighted_mean', NULL, 4, true)
ON CONFLICT (id) DO UPDATE
SET program_id = COALESCE(public.cc_kpi_definitions.program_id, EXCLUDED.program_id);

-- Default monthly target = 5 per region for Pre Eligible Margin
INSERT INTO public.cc_kpi_targets (kpi_id, region_id, target_value, updated_by) VALUES
  ('a4000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 5, '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 5, '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 5, '40000000-0000-4000-8000-000000000001')
ON CONFLICT (kpi_id, region_id) DO NOTHING;

-- Synthetic regional KPI observations (clearly synthetic figures, distinct from real internal figures)
INSERT INTO public.cc_kpi_observations (
  kpi_id, region_id, actual_value, source_kind, source_note, updated_by
) VALUES
  ('a4000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 7, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 4, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 6, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),

  ('a4000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 90.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 75.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 85.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),

  ('a4000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 35.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 20.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 45.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),

  ('a4000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 62.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 78.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001'),
  ('a4000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 70.0, 'seed', 'Nilai sintetis demonstrasi V3', '40000000-0000-4000-8000-000000000001')
ON CONFLICT (kpi_id, region_id) DO NOTHING;

-- Initial Monthly KPI Snapshot (2026-12 synthetic baseline)
INSERT INTO public.cc_kpi_snapshots (
  id, period_month, capture_mode, note, snapshot_payload, captured_by, captured_at
) VALUES (
  'a5000000-0000-4000-8000-000000000001',
  '2026-12',
  'manual',
  'Snapshot awal sintetis Command Center V3.',
  '[
    {"code":"pre_eligible_margin","name":"Pre Eligible Margin","unit":"count","areaAggregation":"target_ratio","areaPercent":113.33},
    {"code":"mass_to_pareto","name":"Mass to Pareto","unit":"percent","areaAggregation":"unweighted_mean","areaPercent":83.33},
    {"code":"dormant_activation","name":"Dormant Activation","unit":"percent","areaAggregation":"unweighted_mean","areaPercent":33.33},
    {"code":"daytrade","name":"DayTrade","unit":"percent","areaAggregation":"unweighted_mean","areaPercent":70.00}
  ]'::jsonb,
  '40000000-0000-4000-8000-000000000001',
  '2026-12-16T05:00:00Z'
)
ON CONFLICT (id) DO NOTHING;

-- Initial Radar Archive, Evidence Reference & Workspace Preset (synthetic)
INSERT INTO public.cc_radar_archives (
  id, archive_key, program_id, item_title, agenda_date, archive_kind, reason, archived_by, archived_at
) VALUES (
  'a6000000-0000-4000-8000-000000000001',
  'event|2026-11-20|a3000000-0000-4000-8000-000000000011',
  'a3000000-0000-4000-8000-000000000011',
  'Workshop Edukasi Q3 (Historis Demo)',
  '2026-11-20',
  'event',
  'historis_done',
  '40000000-0000-4000-8000-000000000001',
  '2026-12-01T08:00:00Z'
)
ON CONFLICT DO NOTHING;

INSERT INTO public.cc_evidence_references (
  id, program_id, scope_code, evidence_kind, reference_label, reference_note, source_type, created_by
) VALUES (
  'a7000000-0000-4000-8000-000000000001',
  'a3000000-0000-4000-8000-000000000001',
  'JABAR_JUARA',
  'status_evidence',
  'REF-CC-DEMO-01',
  'Referensi sintetis verifikasi checklist cabang Jabar.',
  'manual_text',
  '40000000-0000-4000-8000-000000000001'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_workspace_preferences (
  id, user_id, preset_type, name, config, is_default
) VALUES (
  'a8000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  'matrix_filter',
  'Weekly Review Fokus',
  '{"portfolio":"hnw","statusFilter":"open"}'::jsonb,
  true
)
ON CONFLICT DO NOTHING;

COMMIT;
