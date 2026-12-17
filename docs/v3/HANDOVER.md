# Dokumen Penyerahan Teknis, Keamanan & Rollback — AREA 3 V4

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Arsitektur:** Modular Monolith (`Next.js 16.5.1` App Router + `Supabase` Auth & `PostgreSQL 17`)  
**Status Rilis Saat Ini:** `READY FOR LOCAL MENTOR DEMO` (Lingkungan Cloud **`NOT READY / BLOCKED`** hingga pemilik menutup gerbang keamanan `BLK-01`)

---

## 1. Struktur Kode & Aset Lokal

- `src/app/` — App Router pages, layout proteksi (`(protected)/layout.tsx`), dan Route Handlers: [`/api/health`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/health/route.ts), [`/api/reports/submissions`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/reports/submissions/route.ts), [`/api/command-center/kpi-export`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/command-center/kpi-export/route.ts), serta [`/api/assets/team-banner`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/assets/team-banner/route.ts).
- `src/proxy.ts` — Refresh sesi Supabase SSR dan pengalihan akses belum terautentikasi.
- `src/features/command-center/` — Domain Modul 1: rumus KPI terpusat (`calculations.ts`), skema Zod & error konflik (`contracts.ts`), impor JSON tervalidasi (`import.ts`), server queries, Server Actions, dan komponen Standard/Command View.
- `src/features/{employee,governance,submissions,reviews,reporting,campaigns,home}/` — Domain Modul 2, antrean Pengajuan, pengelolaan program/reward/peserta, dan Beranda Pengelola.
- `src/lib/` — RBAC terpadu (`auth/rbac.ts`), navigasi adaptif dua portal (`navigation/config.ts`), utilitas waktu WIB (`time/jakarta.ts`), kontrol aset tim privat (`assets/team-banner.ts`), validasi env (`env.ts`), dan klien Supabase.
- **Isolasi Aset Internal & Foto Tim:**
  - `AREA3_COMMAND_CENTER_V1.00.html`, `docs/v3/*.pdf`, dan `.env.local` **dikecualikan dari Git & Docker** (`.gitignore`, `.dockerignore`).
  - `private/area3-team-banner.png` (`2048x399`) dibundel aman untuk demo terotorisasi (`outputFileTracingIncludes`) dan tetap dapat dimatikan seketika melalui `ALLOW_PRIVATE_TEAM_BANNER=0` agar jatuh kembali ke ilustrasi vektor `RegionalTeamworkSvg`.

---

## 2. Variabel Lingkungan Wajib

Daftar template berada di [`.env.example`](file:///Users/devianwahyu/Dashboard%20Mansek/.env.example) (jangan pernah menulis nilai secret di repositori):

- **Publik (`NEXT_PUBLIC_*`):** `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Khusus Server (dilarang memakai awalan `NEXT_PUBLIC_`):** `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `APP_TIMEZONE=Asia/Jakarta`
- **Opsional Runtime Foto Tim:** `ALLOW_PRIVATE_TEAM_BANNER` (`0` menonaktifkan foto lokal; `1` mengizinkan eksplisit pada runtime terotorisasi)

---

## 3. Manajemen Akun & Kontrol Keamanan

- **Pendaftaran Publik Dinonaktifkan:** [`supabase/config.toml`](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/config.toml) mengunci `[auth].enable_signup = false` (`GOTRUE_DISABLE_SIGNUP=true`) sementara `[auth.email].enable_signup = true` memungkinkan login email/password yang terdaftar. Sebelum merilis cloud, **Allow new users to sign up** wajib **OFF** di dashboard Supabase Cloud.
- **Pembuatan Akun Baru:** Disediakan administrator melalui `auth.users` + `public.profiles` + peran (`EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT` pada `public.user_roles`) serta izin Command Center (`pic`/`viewer` pada `public.cc_user_permissions`) via **Tim & Akses** (`/admin/participants`).
- **Kebijakan Kata Sandi Demo Publik:** Jangan memakai satu kata sandi bersama lintas akun pada environment cloud/eksternal; gunakan kata sandi unik yang dibagikan terpisah per penerima.
- **Integritas Ledger & Anti-Self-Approval:** Dilarang memutakhirkan/menghapus baris `point_ledger` langsung via SQL; penyesuaian dilakukan lewat jalur kompensasi teraudit (`/admin/audit`). Peninjau diblokir di lapisan server maupun database untuk menilai klaim miliknya atau pengajuan di luar wilayahnya.

---

## 4. Urutan Migrasi, Backup, Reset Lokal & Rollback

- **Urutan Migrasi Resmi (`14` berkas di `supabase/migrations/`):**
  1. `202612140001` – `202612160002`: Skema dasar Gamification V1–V2.1 (`19` tabel, RLS, audit trigger, RPC ledger & snapshot).
  2. `202612170001_v3_command_center.sql`: Skema Command Center (`12` tabel `cc_*` & `user_workspace_preferences`, `8` RPC `CONFLICT_VERSION`-safe, nol pemicu ke `point_ledger`).
  3. `202612180001_v4_sprint01_reconcile.sql`: Rekonsiliasi RPC `get_campaign_leaderboard` untuk mempertahankan saldo koreksi `<= 0` & jumlah persetujuan akurat tanpa baris `0 poin` palsu.
  4. `202612190001_v4_audit_hardening.sql` & `202612190002_v4_demo_seed_sync.sql`: Penguatan RLS/RBAC/concurrency Command Center, seeding referensi kanonik (`cc_portfolios`, `cc_kpi_definitions`), dan sinkronisasi idempoten data demo Command Center pada database demo.
- **Reset Demo Lokal (Hanya `127.0.0.1`):**
  ```bash
  npx supabase start
  bash scripts/reset-demo-db.sh --confirm-local-demo-reset
  ```
- **Guard Lingkungan Terhubung:** `supabase/.temp/project-ref` lokal saat ini mengarah ke proyek terpisah `sakikffbqnupswscpees` (_Food Count_). **Dilarang keras** menjalankan `supabase db push` atau `db reset --remote` ke proyek tersebut ataupun mereset database remote mana pun. Proyek demo target adalah `sojwqfzzxcazgsqokkss` dengan data sintetis terisolasi.
- **Prosedur Backup & Rollback Aman:**
  - Sebelum mendorong migrasi ke database cloud target, ambil cadangan logis non-destruktif:
    ```bash
    pg_dump --format=custom --no-owner --no-acl --file="area3_backup_$(date -u +%Y%m%dT%H%M%SZ).dump" "$DATABASE_URL"
    ```
  - **Rollback Aplikasi:** Kembalikan deployment Vercel ke versi stabil sebelumnya (`Instant Rollback`) atau jalankan tag rilis sebelumnya.
  - **Rollback Skema DB:** Hindari `DROP TABLE` / `TRUNCATE` destruktif pada database aktif; tambahkan migrasi maju baru (_forward corrective migration_) atau pulihkan dari arsip `pg_dump` ke instance pengganti.

---

## 5. Checklist Gerbang Keamanan Sebelum Deploy Cloud

Saat ini `origin/main` masih berada pada V2.1 (`ea6fc5d`), sedangkan kode V3–V4 (7+ commit hingga Sprint 03 QA) terverifikasi lokal dan **belum dideploy** karena blocker **`BLK-01`**:

1. **`[P0 — BLK-01]` Rotasi Secret & Tutup Pendaftaran Cloud (`sojwqfzzxcazgsqokkss`):** Cabut kunci `sb_secret_*` lama, buat kunci baru, perbarui Vercel Env Vars, matikan **Allow new users to sign up**, dan set Site URL / Redirect URL ke domain resmi demo.
2. **`[P0]` Akun Demo Unik & Non-Publik:** Ganti seluruh kata sandi akun demo cloud agar unik per akun dan nonaktifkan foto tim lokal kecuali disetujui eksplisit (`ALLOW_PRIVATE_TEAM_BANNER=1`).
3. **`[P1]` Migrasi Inkremental & Uji Ulang:** Tautkan `sojwqfzzxcazgsqokkss`, jalankan `npx supabase db push` (tanpa reset remote), dorong commit V4 terverifikasi ke `main`, lalu uji ulang `/api/health`, login, penolakan `/auth/v1/signup`, alur Employee -> Pengelola -> Leaderboard, dan Command Center pada URL cloud.

---

## 6. Keterbatasan Diketahui

- Verifikasi peramban dijalankan lewat emulasi Playwright `Chromium` & `WebKit` (`320px–1920px`), belum mencakup perangkat fisik iPhone/iPad Safari ataupun UAT langsung bersama Pak Yogi.
- Unggah lampiran gambar bukti dan OCR (`Tesseract.js`) tetap ditunda (`BLK-04` / `OQ-04`); referensi bukti memakai input teks terstruktur.
- Sinkronisasi offline folder lokal (`showDirectoryPicker`) diganti penyimpanan database + impor JSON Admin (`BLK-06` / `VQ-03`).
- Modul tersembunyi legacy (`halosky`, `proxy.cors.dev`, `api.co.id`, PIN indikator, SoundCloud Karaoke) tetap dipensiunkan.
