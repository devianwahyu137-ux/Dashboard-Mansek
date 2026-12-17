-- ============================================================================
-- Migration 0014 (AREA 3 V4 — Idempotent Command Center Demo Seed Sync)
-- Safely populates Command Center synthetic demo records ONLY on seeded demo
-- environments (where demo admin/region profiles exist) so cloud mentor demos
-- show full Matrix, KPI, Radar, Archive, Evidence, Preset & PIC data even when
-- `supabase/seed.sql` was not re-run after V3/V4 migrations.
-- Strictly non-destructive, idempotent, and skipped on clean production DBs.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_id uuid;
  v_reviewer_id uuid;
  v_jabar_id uuid;
  v_jateng_id uuid;
  v_kal_id uuid;

  v_pf_hnw uuid;
  v_pf_trader uuid;
  v_pf_aspirasi uuid;
  v_pf_strategic uuid;
  v_pf_eskalasi uuid;
  v_pf_pipeline uuid;

  v_prog_01 uuid;
  v_prog_02 uuid;
  v_prog_03 uuid;
  v_prog_04 uuid;
  v_prog_05 uuid;
  v_prog_06 uuid;
  v_prog_07 uuid;
  v_prog_08 uuid;
  v_prog_09 uuid;
  v_prog_10 uuid;
  v_prog_11 uuid;
  v_prog_12 uuid;

  v_kpi_margin uuid;
  v_kpi_mass uuid;
  v_kpi_dormant uuid;
  v_kpi_daytrade uuid;
BEGIN
  -- 1. Detect demo environment (strictly skip on clean non-demo production DBs)
  SELECT id INTO v_admin_id
  FROM public.profiles
  WHERE status = 'active'
    AND (id = '40000000-0000-4000-8000-000000000001' OR email = 'admin.demo@area3-demo.invalid')
  ORDER BY (id = '40000000-0000-4000-8000-000000000001') DESC
  LIMIT 1;

  SELECT id INTO v_reviewer_id
  FROM public.profiles
  WHERE status = 'active'
    AND (id = '40000000-0000-4000-8000-000000000003' OR email = 'reviewer.jabar@area3-demo.invalid')
  ORDER BY (id = '40000000-0000-4000-8000-000000000003') DESC
  LIMIT 1;

  SELECT id INTO v_jabar_id FROM public.regions WHERE code = 'JABAR_JUARA' AND is_active = true LIMIT 1;
  SELECT id INTO v_jateng_id FROM public.regions WHERE code = 'JATENG_DIY' AND is_active = true LIMIT 1;
  SELECT id INTO v_kal_id FROM public.regions WHERE code = 'KALIMANTAN' AND is_active = true LIMIT 1;

  IF v_admin_id IS NULL OR v_jabar_id IS NULL OR v_jateng_id IS NULL OR v_kal_id IS NULL THEN
    RETURN;
  END IF;

  -- Ensure canonical portfolios exist and resolve IDs
  INSERT INTO public.cc_portfolios (id, code, name, description, display_order, is_active) VALUES
    ('a2000000-0000-4000-8000-000000000001', 'hnw', 'HNW / Mandatory HO', 'Program wajib kantor pusat dan pengelolaan segmen prioritas (Demo).', 1, true),
    ('a2000000-0000-4000-8000-000000000002', 'trader', 'Trader Community', 'Inisiatif komunitas trader dan aktivasi transaksi regional (Demo).', 2, true),
    ('a2000000-0000-4000-8000-000000000003', 'aspirasi', 'Aspirasi Wilayah', 'Kebutuhan dan eskalasi operasional dari kantor cabang wilayah (Demo).', 3, true),
    ('a2000000-0000-4000-8000-000000000004', 'strategic', 'Strategic Issues', 'Agenda strategis lintas wilayah Area 3 (Demo).', 4, true),
    ('a2000000-0000-4000-8000-000000000005', 'eskalasi', 'Form Eskalasi', 'Pelacakan tindak lanjut tiket eskalasi regional (Demo).', 5, true),
    ('a2000000-0000-4000-8000-000000000006', 'pipeline', 'Potensi FU Pipeline/Akuisisi', 'Monitoring tindak lanjut pipeline akuisisi regional (Demo).', 6, true)
  ON CONFLICT DO NOTHING;

  SELECT id INTO v_pf_hnw FROM public.cc_portfolios WHERE code = 'hnw' LIMIT 1;
  SELECT id INTO v_pf_trader FROM public.cc_portfolios WHERE code = 'trader' LIMIT 1;
  SELECT id INTO v_pf_aspirasi FROM public.cc_portfolios WHERE code = 'aspirasi' LIMIT 1;
  SELECT id INTO v_pf_strategic FROM public.cc_portfolios WHERE code = 'strategic' LIMIT 1;
  SELECT id INTO v_pf_eskalasi FROM public.cc_portfolios WHERE code = 'eskalasi' LIMIT 1;
  SELECT id INTO v_pf_pipeline FROM public.cc_portfolios WHERE code = 'pipeline' LIMIT 1;

  IF v_pf_hnw IS NULL OR v_pf_trader IS NULL OR v_pf_aspirasi IS NULL
     OR v_pf_strategic IS NULL OR v_pf_eskalasi IS NULL OR v_pf_pipeline IS NULL THEN
    RETURN;
  END IF;

  -- 2. Scoped PIC permission for demo Reviewer (Dimas)
  IF v_reviewer_id IS NOT NULL AND NOT public.current_user_is_management_only(v_reviewer_id) THEN
    INSERT INTO public.cc_user_permissions (
      id, user_id, access_level, region_id, allow_area_scope, allow_buddy_scope, is_active, assigned_by
    ) VALUES (
      'a1000000-0000-4000-8000-000000000001',
      v_reviewer_id,
      'pic',
      v_jabar_id,
      false,
      false,
      true,
      v_admin_id
    )
    ON CONFLICT DO NOTHING;
  END IF;

  -- 3. Seed 12 Command Center Demo Programs (11 active + 1 archived)
  INSERT INTO public.cc_programs (
    id, portfolio_id, import_key, title, original_title, deadline_label, deadline_date,
    rhythm_label, schedule_repeat, schedule_time_wib, schedule_reminder, schedule_until,
    routine_key, notes, next_action, pic_name, target_summary, priority_rank,
    is_kpi_protected, archived_at, archived_by, created_by, updated_by
  ) VALUES
    (
      'a3000000-0000-4000-8000-000000000001', v_pf_hnw, 'demo-mass-to-pareto',
      'Mass to Pareto (Demo)', 'Mass to Pareto', 'H-1 hingga 13.30 WIB', '2026-12-18',
      'Mingguan · COT 13.30 WIB', 'weekly', '13:30', '1', NULL, 'mass-cot-1330',
      'Program sintetis untuk validasi migrasi akun fokus regional.',
      'Verifikasi kelengkapan daftar aktivasi regional.', 'Tim Regional Demo',
      '100% cakupan data valid', 0, true, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000002', v_pf_hnw, 'demo-pre-eligible-margin',
      'Pre Eligible Margin (Demo)', 'Pre Eligible Margin', 'Setiap akhir pekan', '2026-12-22',
      'Bulanan', 'monthly', '16:00', '3', NULL, NULL,
      'Pemantauan akun margin aktif per wilayah (angka sintetis demo).',
      'Review pemenuhan target bulanan per cabang.', 'Koordinator Margin Demo',
      'Target default 5 per wilayah', 1, true, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000003', v_pf_hnw, 'demo-weekly-review',
      'Area 3 Weekly Review (Demo)', 'Area 3 Weekly Review', 'Setiap Selasa', '2026-12-15',
      'Setiap Selasa 09.00 WIB', 'weekly', '09:00', '0', NULL, 'area3-weekly-review',
      'Sinkronisasi mingguan program prioritas seluruh wilayah Area 3.',
      'Konfirmasi tindak lanjut mingguan di Radar.', 'Area 3 Lead Demo',
      '100% agenda review tercatat', 2, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000004', v_pf_trader, 'demo-dormant-activation',
      'Dormant Activation (Demo)', 'Dormant Activation', 'Selasa/Rabu sore', '2026-12-16',
      'Rutin mingguan', 'weekly', '15:00', '1', NULL, 'dormant-tue',
      'Kampanye reaktivasi akun tidak aktif (angka fiktif demonstrasi).',
      'Validasi status follow-up per wilayah.', 'Tim Komunitas Demo',
      'Kenaikan rasio reaktivasi', 3, true, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000005', v_pf_trader, 'demo-daytrade',
      'DayTrade (Demo)', 'DayTrade', '2026-12-23', '2026-12-23',
      'Evaluasi mingguan', 'none', NULL, 'off', NULL, NULL,
      'Pemantauan utilisasi fitur DayTrade per wilayah (angka sintetis demo).',
      'Monitor pencapaian tiap wilayah.', 'Tim Trader Demo',
      'Konsistensi partisipasi', 4, true, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000006', v_pf_aspirasi, 'demo-aspirasi-clinic',
      'Klinik Edukasi Regional (Demo)', 'Klinik Edukasi Regional', '2026-12-29', '2026-12-29',
      'Sekali jalan', 'none', NULL, '3', NULL, NULL,
      'Usulan dukungan materi edukasi cabang wilayah.',
      'Konfirmasi jadwal fasilitator.', 'PIC Jabar Demo',
      '3 sesi edukasi cabang', 5, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000007', v_pf_strategic, 'demo-strategic-alignment',
      'Sinkronisasi Layanan Wilayah (Demo)', 'Sinkronisasi Layanan Wilayah', 'Belum tercantum', NULL,
      '', 'none', NULL, 'off', NULL, NULL,
      'Inisiatif peningkatan kualitas respons layanan lintas cabang.',
      'Review kebutuhan koordinasi triwulan.', 'Management Observer Demo',
      'SLA cabang seragam', 6, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000008', v_pf_eskalasi, 'demo-eskalasi-onboarding',
      'Eskalasi Verifikasi Dokumen (Demo)', 'Eskalasi Verifikasi Dokumen', '2026-12-19', '2026-12-19',
      '', 'none', NULL, '1', NULL, NULL,
      'Simulasi tindak lanjut form eskalasi operasional cabang.',
      'Lengkapi ringkasan verifikasi.', 'PIC Jabar Demo',
      'Penyelesaian H+2', 7, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000009', v_pf_pipeline, 'demo-pipeline-institutional',
      'Follow-Up Pipeline Komunitas (Demo)', 'Follow-Up Pipeline Komunitas', '2026-12-30', '2026-12-30',
      '', 'none', NULL, 'off', NULL, NULL,
      'Pelacakan tindak lanjut prospek kegiatan komunitas (data fiktif).',
      'Jadwalkan sesi perkenalan.', 'Tim Akuisisi Demo',
      'Konfirmasi jadwal Q1', 8, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000010', v_pf_hnw, 'demo-profiling-survey',
      'Profiling & Survei Layanan (Demo)', 'Profiling & Survei Layanan', 'Setiap Kamis', '2026-12-17',
      'Kamis sore WIB', 'weekly', '16:30', '1', NULL, 'profiling-thu',
      'Simulasi pengumpulan survei kualitas layanan.',
      'Rekap respon peserta minggu berjalan.', 'Tim Layanan Demo',
      'Partisipasi aktif 3 wilayah', 9, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000011', v_pf_trader, 'demo-historis-seminar',
      'Workshop Edukasi Q3 (Historis Demo)', 'Workshop Edukasi Q3', '2026-11-20', '2026-11-20',
      '', 'none', NULL, 'off', NULL, NULL,
      'Kegiatan historis yang telah selesai di periode sebelumnya.',
      'Arsipkan apabila sudah tuntas.', 'Tim Event Demo',
      'Selesai 100%', 10, false, NULL, NULL, v_admin_id, v_admin_id
    ),
    (
      'a3000000-0000-4000-8000-000000000012', v_pf_aspirasi, 'demo-archived-item',
      'Agenda Uji Terarsip (Demo)', 'Agenda Uji Terarsip', '2026-11-12', '2026-11-12',
      '', 'none', NULL, 'off', NULL, NULL,
      'Contoh program yang diarsipkan untuk menguji fitur Arsip & Pemulihan.',
      'Tidak aktif di Matrix utama.', 'Admin Demo',
      'Demo arsip', 11, false, '2026-12-01T08:00:00Z', v_admin_id, v_admin_id, v_admin_id
    )
  ON CONFLICT DO NOTHING;

  SELECT id INTO v_prog_01 FROM public.cc_programs WHERE import_key = 'demo-mass-to-pareto' OR id = 'a3000000-0000-4000-8000-000000000001' LIMIT 1;
  SELECT id INTO v_prog_02 FROM public.cc_programs WHERE import_key = 'demo-pre-eligible-margin' OR id = 'a3000000-0000-4000-8000-000000000002' LIMIT 1;
  SELECT id INTO v_prog_03 FROM public.cc_programs WHERE import_key = 'demo-weekly-review' OR id = 'a3000000-0000-4000-8000-000000000003' LIMIT 1;
  SELECT id INTO v_prog_04 FROM public.cc_programs WHERE import_key = 'demo-dormant-activation' OR id = 'a3000000-0000-4000-8000-000000000004' LIMIT 1;
  SELECT id INTO v_prog_05 FROM public.cc_programs WHERE import_key = 'demo-daytrade' OR id = 'a3000000-0000-4000-8000-000000000005' LIMIT 1;
  SELECT id INTO v_prog_06 FROM public.cc_programs WHERE import_key = 'demo-aspirasi-clinic' OR id = 'a3000000-0000-4000-8000-000000000006' LIMIT 1;
  SELECT id INTO v_prog_07 FROM public.cc_programs WHERE import_key = 'demo-strategic-alignment' OR id = 'a3000000-0000-4000-8000-000000000007' LIMIT 1;
  SELECT id INTO v_prog_08 FROM public.cc_programs WHERE import_key = 'demo-eskalasi-onboarding' OR id = 'a3000000-0000-4000-8000-000000000008' LIMIT 1;
  SELECT id INTO v_prog_09 FROM public.cc_programs WHERE import_key = 'demo-pipeline-institutional' OR id = 'a3000000-0000-4000-8000-000000000009' LIMIT 1;
  SELECT id INTO v_prog_10 FROM public.cc_programs WHERE import_key = 'demo-profiling-survey' OR id = 'a3000000-0000-4000-8000-000000000010' LIMIT 1;
  SELECT id INTO v_prog_11 FROM public.cc_programs WHERE import_key = 'demo-historis-seminar' OR id = 'a3000000-0000-4000-8000-000000000011' LIMIT 1;
  SELECT id INTO v_prog_12 FROM public.cc_programs WHERE import_key = 'demo-archived-item' OR id = 'a3000000-0000-4000-8000-000000000012' LIMIT 1;

  -- 4. Seed 5 Scopes per Demo Program
  PERFORM set_config('app.rpc_context', 'area3_trusted_rpc', true);

  INSERT INTO public.cc_program_scopes (
    program_id, scope_code, region_id, status, status_note, evidence_ref, updated_by
  )
  SELECT v.program_id, v.scope_code, v.region_id, v.status, v.status_note, v.evidence_ref, v.updated_by
  FROM (VALUES
    (v_prog_01, 'JABAR_JUARA', v_jabar_id,  'approved', 'Verifikasi demo selesai.', 'REF-CC-DEMO-01', v_admin_id),
    (v_prog_01, 'JATENG_DIY',  v_jateng_id, 'revision', 'Perlu pemutakhiran daftar cabang.', 'REF-CC-DEMO-02', v_admin_id),
    (v_prog_01, 'KALIMANTAN',  v_kal_id,    'open',     'Menunggu konfirmasi mingguan.', '', v_admin_id),
    (v_prog_01, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_01, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_02, 'JABAR_JUARA', v_jabar_id,  'pending',  'Menunggu pengecekan akhir.', 'REF-CC-DEMO-03', COALESCE(v_reviewer_id, v_admin_id)),
    (v_prog_02, 'JATENG_DIY',  v_jateng_id, 'open',     'Dalam proses follow-up.', '', v_admin_id),
    (v_prog_02, 'KALIMANTAN',  v_kal_id,    'approved', 'Target tercapai.', 'REF-CC-DEMO-04', v_admin_id),
    (v_prog_02, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_02, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_03, 'JABAR_JUARA', v_jabar_id,  'na',       '', '', v_admin_id),
    (v_prog_03, 'JATENG_DIY',  v_jateng_id, 'na',       '', '', v_admin_id),
    (v_prog_03, 'KALIMANTAN',  v_kal_id,    'na',       '', '', v_admin_id),
    (v_prog_03, 'BUDDY',       NULL::uuid,  'open',     'Koordinasi buddy mingguan.', '', v_admin_id),
    (v_prog_03, 'AREA_3',      NULL::uuid,  'open',     'Agenda rutin Selasa.', '', v_admin_id),

    (v_prog_04, 'JABAR_JUARA', v_jabar_id,  'approved', 'Reaktivasi selesai.', '', v_admin_id),
    (v_prog_04, 'JATENG_DIY',  v_jateng_id, 'open',     'Validasi daftar akun.', '', v_admin_id),
    (v_prog_04, 'KALIMANTAN',  v_kal_id,    'approved', 'Selesai diverifikasi.', '', v_admin_id),
    (v_prog_04, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_04, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_05, 'JABAR_JUARA', v_jabar_id,  'approved', 'Update minggu ini.', '', v_admin_id),
    (v_prog_05, 'JATENG_DIY',  v_jateng_id, 'approved', 'Update minggu ini.', '', v_admin_id),
    (v_prog_05, 'KALIMANTAN',  v_kal_id,    'open',     'Belum konfirmasi.', '', v_admin_id),
    (v_prog_05, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_05, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_06, 'JABAR_JUARA', v_jabar_id,  'open',     'Draft agenda cabang.', '', v_admin_id),
    (v_prog_06, 'JATENG_DIY',  v_jateng_id, 'na',       '', '', v_admin_id),
    (v_prog_06, 'KALIMANTAN',  v_kal_id,    'na',       '', '', v_admin_id),
    (v_prog_06, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_06, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_07, 'JABAR_JUARA', v_jabar_id,  'na',       '', '', v_admin_id),
    (v_prog_07, 'JATENG_DIY',  v_jateng_id, 'na',       '', '', v_admin_id),
    (v_prog_07, 'KALIMANTAN',  v_kal_id,    'na',       '', '', v_admin_id),
    (v_prog_07, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_07, 'AREA_3',      NULL::uuid,  'open',     'Evaluasi SLA.', '', v_admin_id),

    (v_prog_08, 'JABAR_JUARA', v_jabar_id,  'open',     'Menunggu verifikasi berkas.', '', v_admin_id),
    (v_prog_08, 'JATENG_DIY',  v_jateng_id, 'na',       '', '', v_admin_id),
    (v_prog_08, 'KALIMANTAN',  v_kal_id,    'na',       '', '', v_admin_id),
    (v_prog_08, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_08, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_09, 'JABAR_JUARA', v_jabar_id,  'na',       '', '', v_admin_id),
    (v_prog_09, 'JATENG_DIY',  v_jateng_id, 'open',     'Konfirmasi jadwal komunitas.', '', v_admin_id),
    (v_prog_09, 'KALIMANTAN',  v_kal_id,    'na',       '', '', v_admin_id),
    (v_prog_09, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_09, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_10, 'JABAR_JUARA', v_jabar_id,  'approved', 'Tercatat.', '', v_admin_id),
    (v_prog_10, 'JATENG_DIY',  v_jateng_id, 'approved', 'Tercatat.', '', v_admin_id),
    (v_prog_10, 'KALIMANTAN',  v_kal_id,    'open',     'Menunggu rekap.', '', v_admin_id),
    (v_prog_10, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_10, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_11, 'JABAR_JUARA', v_jabar_id,  'legacy',   'Historis selesai.', '', v_admin_id),
    (v_prog_11, 'JATENG_DIY',  v_jateng_id, 'legacy',   'Historis selesai.', '', v_admin_id),
    (v_prog_11, 'KALIMANTAN',  v_kal_id,    'legacy',   'Historis selesai.', '', v_admin_id),
    (v_prog_11, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_11, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id),

    (v_prog_12, 'JABAR_JUARA', v_jabar_id,  'approved', 'Diarsipkan setelah selesai.', '', v_admin_id),
    (v_prog_12, 'JATENG_DIY',  v_jateng_id, 'na',       '', '', v_admin_id),
    (v_prog_12, 'KALIMANTAN',  v_kal_id,    'na',       '', '', v_admin_id),
    (v_prog_12, 'BUDDY',       NULL::uuid,  'na',       '', '', v_admin_id),
    (v_prog_12, 'AREA_3',      NULL::uuid,  'na',       '', '', v_admin_id)
  ) AS v(program_id, scope_code, region_id, status, status_note, evidence_ref, updated_by)
  WHERE v.program_id IS NOT NULL
  ON CONFLICT (program_id, scope_code) DO NOTHING;

  PERFORM set_config('app.rpc_context', '', true);

  -- Initial status history rows for demo scopes that have none yet
  INSERT INTO public.cc_program_status_history (
    program_id, program_scope_id, scope_code, previous_status, new_status, note, evidence_ref, changed_by
  )
  SELECT
    s.program_id,
    s.id,
    s.scope_code,
    NULL,
    s.status,
    COALESCE(NULLIF(s.status_note, ''), 'Inisialisasi data demo Command Center'),
    s.evidence_ref,
    COALESCE(s.updated_by, v_admin_id)
  FROM public.cc_program_scopes s
  WHERE s.program_id IN (
    v_prog_01, v_prog_02, v_prog_03, v_prog_04, v_prog_05, v_prog_06,
    v_prog_07, v_prog_08, v_prog_09, v_prog_10, v_prog_11, v_prog_12
  )
    AND s.status <> 'na'
    AND NOT EXISTS (
      SELECT 1 FROM public.cc_program_status_history h WHERE h.program_scope_id = s.id
    );

  -- 5. Ensure KPI Definitions exist and link program_id to demo KPI programs
  INSERT INTO public.cc_kpi_definitions (
    id, code, name, program_id, unit, area_aggregation, default_target, display_order, is_active
  ) VALUES
    ('a4000000-0000-4000-8000-000000000001', 'pre_eligible_margin', 'Pre Eligible Margin', v_prog_02, 'count', 'target_ratio', 5, 1, true),
    ('a4000000-0000-4000-8000-000000000002', 'mass_to_pareto', 'Mass to Pareto', v_prog_01, 'percent', 'unweighted_mean', NULL, 2, true),
    ('a4000000-0000-4000-8000-000000000003', 'dormant_activation', 'Dormant Activation', v_prog_04, 'percent', 'unweighted_mean', NULL, 3, true),
    ('a4000000-0000-4000-8000-000000000004', 'daytrade', 'DayTrade', v_prog_05, 'percent', 'unweighted_mean', NULL, 4, true)
  ON CONFLICT (code) DO UPDATE
  SET program_id = COALESCE(public.cc_kpi_definitions.program_id, EXCLUDED.program_id);

  SELECT id INTO v_kpi_margin FROM public.cc_kpi_definitions WHERE code = 'pre_eligible_margin' LIMIT 1;
  SELECT id INTO v_kpi_mass FROM public.cc_kpi_definitions WHERE code = 'mass_to_pareto' LIMIT 1;
  SELECT id INTO v_kpi_dormant FROM public.cc_kpi_definitions WHERE code = 'dormant_activation' LIMIT 1;
  SELECT id INTO v_kpi_daytrade FROM public.cc_kpi_definitions WHERE code = 'daytrade' LIMIT 1;

  -- 6. KPI Targets & Observations (synthetic mentor demo baseline)
  IF v_kpi_margin IS NOT NULL THEN
    INSERT INTO public.cc_kpi_targets (kpi_id, region_id, target_value, updated_by) VALUES
      (v_kpi_margin, v_jabar_id,  5, v_admin_id),
      (v_kpi_margin, v_jateng_id, 5, v_admin_id),
      (v_kpi_margin, v_kal_id,    5, v_admin_id)
    ON CONFLICT (kpi_id, region_id) DO NOTHING;

    INSERT INTO public.cc_kpi_observations (
      kpi_id, region_id, actual_value, source_kind, source_note, updated_by
    ) VALUES
      (v_kpi_margin, v_jabar_id,  7, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_margin, v_jateng_id, 4, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_margin, v_kal_id,    6, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id)
    ON CONFLICT (kpi_id, region_id) DO NOTHING;
  END IF;

  IF v_kpi_mass IS NOT NULL THEN
    INSERT INTO public.cc_kpi_observations (
      kpi_id, region_id, actual_value, source_kind, source_note, updated_by
    ) VALUES
      (v_kpi_mass, v_jabar_id,  90.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_mass, v_jateng_id, 75.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_mass, v_kal_id,    85.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id)
    ON CONFLICT (kpi_id, region_id) DO NOTHING;
  END IF;

  IF v_kpi_dormant IS NOT NULL THEN
    INSERT INTO public.cc_kpi_observations (
      kpi_id, region_id, actual_value, source_kind, source_note, updated_by
    ) VALUES
      (v_kpi_dormant, v_jabar_id,  35.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_dormant, v_jateng_id, 20.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_dormant, v_kal_id,    45.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id)
    ON CONFLICT (kpi_id, region_id) DO NOTHING;
  END IF;

  IF v_kpi_daytrade IS NOT NULL THEN
    INSERT INTO public.cc_kpi_observations (
      kpi_id, region_id, actual_value, source_kind, source_note, updated_by
    ) VALUES
      (v_kpi_daytrade, v_jabar_id,  62.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_daytrade, v_jateng_id, 78.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id),
      (v_kpi_daytrade, v_kal_id,    70.0, 'seed', 'Nilai sintetis demonstrasi V4', v_admin_id)
    ON CONFLICT (kpi_id, region_id) DO NOTHING;
  END IF;

  -- 7. Initial Monthly KPI Snapshot, Radar Archive, Evidence Reference & Workspace Preset
  IF NOT EXISTS (SELECT 1 FROM public.cc_kpi_snapshots) THEN
    INSERT INTO public.cc_kpi_snapshots (
      id, period_month, capture_mode, note, snapshot_payload, captured_by, captured_at
    ) VALUES (
      'a5000000-0000-4000-8000-000000000001',
      '2026-12',
      'manual',
      'Snapshot awal sintetis Command Center V4.',
      '[
        {"code":"pre_eligible_margin","name":"Pre Eligible Margin","unit":"count","areaAggregation":"target_ratio","areaPercent":113.33},
        {"code":"mass_to_pareto","name":"Mass to Pareto","unit":"percent","areaAggregation":"unweighted_mean","areaPercent":83.33},
        {"code":"dormant_activation","name":"Dormant Activation","unit":"percent","areaAggregation":"unweighted_mean","areaPercent":33.33},
        {"code":"daytrade","name":"DayTrade","unit":"percent","areaAggregation":"unweighted_mean","areaPercent":70.00}
      ]'::jsonb,
      v_admin_id,
      '2026-12-16T05:00:00Z'
    )
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_prog_11 IS NOT NULL THEN
    INSERT INTO public.cc_radar_archives (
      id, archive_key, program_id, item_title, agenda_date, archive_kind, reason, archived_by, archived_at
    ) VALUES (
      'a6000000-0000-4000-8000-000000000001',
      'event|2026-11-20|' || v_prog_11::text,
      v_prog_11,
      'Workshop Edukasi Q3 (Historis Demo)',
      '2026-11-20',
      'event',
      'historis_done',
      v_admin_id,
      '2026-12-01T08:00:00Z'
    )
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_prog_01 IS NOT NULL THEN
    INSERT INTO public.cc_evidence_references (
      id, program_id, scope_code, evidence_kind, reference_label, reference_note, source_type, created_by
    ) VALUES (
      'a7000000-0000-4000-8000-000000000001',
      v_prog_01,
      'JABAR_JUARA',
      'status_evidence',
      'REF-CC-DEMO-01',
      'Referensi sintetis verifikasi checklist cabang Jabar.',
      'manual_text',
      v_admin_id
    )
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.user_workspace_preferences (
    id, user_id, preset_type, name, config, is_default
  ) VALUES (
    'a8000000-0000-4000-8000-000000000001',
    v_admin_id,
    'matrix_filter',
    'Weekly Review Fokus',
    '{"portfolio":"hnw","statusFilter":"open"}'::jsonb,
    true
  )
  ON CONFLICT DO NOTHING;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.rpc_context', '', true);
  RAISE;
END $$;

COMMIT;
