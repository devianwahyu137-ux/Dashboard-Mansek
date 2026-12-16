# Dokumen Penyerahan Teknis & Pemeliharaan — AREA 3 V3

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Arsitektur:** Modular Monolith (`Next.js 16.5.1` App Router + `Supabase` Auth & `PostgreSQL 17`)  
**Status Rilis Saat Ini:** `READY FOR LOCAL MENTOR DEMO` (Lingkungan Cloud **`NOT READY / BLOCKED`** hingga pemilik menuntaskan prasyarat keamanan `BLK-01` & sinkronisasi V3)

---

## 1. Struktur Kode & Pemeliharaan

- `src/app/` — Route App Router, batas autentikasi (`(protected)/layout.tsx`), serta Route Handlers ([`/api/health`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/health/route.ts), [`/api/reports/submissions`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/reports/submissions/route.ts), [`/api/command-center/kpi-export`](file:///Users/devianwahyu/Dashboard%20Mansek/src/app/api/command-center/kpi-export/route.ts)).
- `src/proxy.ts` — Refresh sesi SSR Supabase dan pengalihan rute terproteksi sebelum render.
- `src/features/command-center/` — Logika domain Modul 1: perhitungan KPI terpusat (`calculations.ts`), skema Zod & konflik versi (`contracts.ts`), impor JSON backup Admin (`import.ts`), server queries & Server Actions.
- `src/features/{employee,governance,submissions,reviews,reporting,campaigns,home}/` — Logika domain Modul 2 & ringkasan `/home`.
- `src/lib/` — RBAC terpadu (`auth/rbac.ts`), navigasi tugas adaptif (`navigation/config.ts`), format zona waktu `Asia/Jakarta` (`time/jakarta.ts`), validasi env (`env.ts`), dan klien Supabase (`supabase/client.ts`, `supabase/server.ts`, khusus server `supabase/admin.ts`).

### Variabel Lingkungan Wajib (Tanpa Menulis Nilai Rahasia)

Pastikan `.env.local` (lokal) atau _Environment Variables_ (Vercel) hanya menyimpan variabel berikut (daftar template pada [`.env.example`](file:///Users/devianwahyu/Dashboard%20Mansek/.env.example)):

- Publik (`NEXT_PUBLIC_*`): `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Khusus Server (**jangan** pernah diberi awalan `NEXT_PUBLIC_`): `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `APP_TIMEZONE=Asia/Jakarta`

---

## 2. Manajemen Akun & Hak Akses

- **Pendaftaran Publik Dinonaktifkan:** Pastikan `enable_signup = false` di [`supabase/config.toml`](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/config.toml) dan **Allow new users to sign up = OFF** pada proyek Supabase Cloud sebelum menerima pengguna eksternal.
- **Penyediaan Akun Baru:** Buat user di Supabase Auth (`auth.users`), tambahkan profil aktif di `public.profiles`, lalu tetapkan peran & cakupan wilayah melalui UI Admin (`/admin/participants`) untuk:
  - **Peran Gamification:** `EMPLOYEE`, `REVIEWER`, `ADMIN`, `MANAGEMENT` (`public.user_roles`).
  - **Hak Operasional Command Center:** `pic` (per wilayah + opsi `allow_area_scope` / `allow_buddy_scope`) atau `viewer` (`public.cc_user_permissions`). `ADMIN` otomatis menjadi manager dan `MANAGEMENT` tetap _read-only_ ketat baik di UI maupun trigger PostgreSQL.
- **Integritas Ledger & Anti-Self-Approval:** Dilarang memanipulasi `point_ledger` langsung via SQL `UPDATE`/`DELETE`. Gunakan alur koreksi resmi (`Penyesuaian Poin Terkontrol` atau `Pembatalan Kompensasi`) yang menulis baris kompensasi teraudit.

---

## 3. Migrasi Database & Prosedur Backup / Rollback

- **Urutan Migrasi Resmi (`11` berkas di `supabase/migrations/`):**
  1. V1–V2.1 Gamification: `202612140001` sampai `202612160002` (`19` tabel, RPC ledger & keamanan RLS/review).
  2. V3 Command Center: `202612170001_v3_command_center.sql` (`12` tabel `cc_*` & `user_workspace_preferences`, `8` RPC concurrency-safe, nol keterkaitan ke `point_ledger`).
- **Reset Demo Lokal (Aman & Terbatas ke Localhost):**
  ```bash
  npx supabase start
  bash scripts/reset-demo-db.sh --confirm-local-demo-reset
  ```
- **Isolasi Lingkungan Pengembangan / Pengujian / Demo:**
  - CLI lokal saat ini tertaut ke proyek terpisah `sakikffbqnupswscpees` (_Food Count_); **jangan** menjalankan `supabase db push` atau `db reset --remote` ke proyek tersebut.
  - Proyek demo target adalah `sojwqfzzxcazgsqokkss` dengan data sintetis (`supabase/seed.sql` **tidak boleh** dipakai pada data/lingkungan produksi).
- **Backup & Rollback:**
  - Sebelum mendorong migrasi ke database cloud target, ambil cadangan logis non-destruktif:
    ```bash
    pg_dump --format=custom --no-owner --no-acl --file="area3_backup_$(date -u +%Y%m%dT%H%M%SZ).dump" "$DATABASE_URL"
    ```
  - Jika deployment aplikasi gagal, lakukan rollback Vercel ke rilis stabil sebelumnya atau jalankan tag kontainer stabil terakhir. Jika perlu penyesuaian skema DB, tambahkan migrasi maju baru (_forward corrective migration_) — hindari `DROP TABLE` / `TRUNCATE` pada data aktif.

---

## 4. Langkah Deploy Cloud Demo (Setelah Prasyarat Pemilik Terpenuhi)

Saat ini `origin/main` masih berada pada V2.1 (`ea6fc5d`), sedangkan kode V3 (`b14b972`, `0f8dbf0`, `ad247a3`, + Sprint 05 QA) baru terverifikasi secara lokal. Sebelum membuka URL `https://dashboard-mansek.vercel.app` ke mentor:

1. **[P0 — `BLK-01`] Rotasi Kunci & Pengaturan Auth di Supabase Cloud (`sojwqfzzxcazgsqokkss`):**
   - Buat _Secret API Key_ (`sb_secret_*`) baru dan cabut/hapus kunci lama yang pernah dibagikan di riwayat percakapan.
   - Pastikan **Authentication -> Sign In / Providers -> Allow new users to sign up** berada pada status **OFF**.
   - Perbarui **Site URL** ke `https://dashboard-mansek.vercel.app` dan **Redirect URLs** ke `https://dashboard-mansek.vercel.app/**`.
2. **[P0] Perbarui Vercel Environment Variables (`dashboard-mansek`):**
   - Ganti `SUPABASE_SERVICE_ROLE_KEY` dengan kunci baru (server-only). Pastikan Preview deployment terpisah dari database demo utama.
3. **[P1] Dorong Migrasi V3 & Data Sintetis:**
   - Tautkan hanya proyek `sojwqfzzxcazgsqokkss` (`npx supabase link --project-ref sojwqfzzxcazgsqokkss`), periksa `npx supabase migration list`, lalu jalankan `npx supabase db push` agar `202612170001_v3_command_center.sql` terpasang tanpa menghapus data V2.1.
   - Jika data demo Command Center belum ada di Cloud, muat Section 9 dari `supabase/seed.sql` via SQL Editor secara idempoten (`ON CONFLICT DO NOTHING`).
4. **Push Kode & Uji Regresi Terautentikasi:**
   - Push `main` ke GitHub (pastikan `AREA3_COMMAND_CENTER_V1.00.html` dan `.env.local` tetap di luar Git), tunggu build Vercel hijau, lalu uji ulang `/api/health`, login multi-peran, Command Center update, serta siklus klaim-review-ledger pada URL terdeploy.

---

## 5. Keterbatasan Saat Ini & Keputusan Terbuka

- **Belum Ada UAT Manusia / Perangkat Fisik:** Pengujian lintas ukuran (`320px–1920px`) dilakukan melalui emulasi Playwright Chromium & WebKit; perangkat iPhone/iPad fisik dan pembaca layar penuh (VoiceOver/NVDA) belum diuji langsung.
- **Fitur Terblokir / Sengaja Dipensiunkan:**
  - Unggah gambar screenshot status & OCR otomatis sisi klien (`Tesseract.js` CDN) masih ditunda (`BLK-04` / `OQ-04`) demi kepatuhan `CSP` dan kebijakan retensi/masking; referensi bukti teks tetap aktif.
  - Sinkronisasi offline folder lokal `showDirectoryPicker` digantikan oleh state PostgreSQL + ekspor/impor JSON Admin (`BLK-06` / `VQ-03`).
  - Modul legacy tersembunyi (_Trading Desk_ `halosky` / `proxy.cors.dev` / `api.co.id`, PIN indikator, dan _SoundCloud Karaoke_) dipensiunkan dari V3 (`BLK-05` / `VQ-05`).
- **Keputusan Bisnis Tertunda:** Kebijakan resmi skor kategori (`OQ-01`–`Q-12`) serta aturan kewenangan `PIC` / kolom `Buddy` & `Area 3` (`VQ-01`–`VQ-05`) menunggu arahan mentor setelah sesi demo.
