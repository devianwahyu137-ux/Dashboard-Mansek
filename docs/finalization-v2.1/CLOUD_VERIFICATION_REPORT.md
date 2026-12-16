# CLOUD_VERIFICATION_REPORT.md — Evaluasi Deployment Cloud & Kesiapan Paritas (V2.1 Sprint 03)

**Target Cloud Aplikasi:** `https://dashboard-mansek.vercel.app` (Vercel Hobby)  
**Target Cloud Database:** Supabase Cloud `sojwqfzzxcazgsqokkss` (`eu-central-1`, Free tier)  
**Status Rilis Cloud:** **BLOCKED (Menunggu Aksi Keamanan & Paritas oleh Pemilik Akun)**

---

## 1. Hasil Pengamatan Publik Tanpa Kredensial (Non-Intrusif)

Pemeriksaan HTTP read-only ke `https://dashboard-mansek.vercel.app` sebelum penandatanganan Sprint 03 menunjukkan kondisi berikut:

| Endpoint                               | Kode HTTP | Temuan Aktual                                                                                                              |
| :------------------------------------- | :-------- | :------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                      | `200 OK`  | `supabaseConfigured: true`, `timezone: "Asia/Jakarta"`, header HSTS/XFO/nosniff ada; rahasia tidak terekspos.              |
| `GET /employee` & `/admin` (anonim)    | `307`     | Dialihkan aman ke `/login?next=%2Femployee` dan `/login?next=%2Fadmin`.                                                    |
| `GET /login`                           | `200 OK`  | **Tidak memuat header `Content-Security-Policy` (`CSP`)**, membuktikan deployment Vercel masih memakai build pra-V2.1.     |
| Login akun demo (tangkapan layar lama) | Gagal     | Pesan _"Email atau kata sandi tidak valid, atau akun belum aktif"_ menunjukkan `seed.sql` belum sinkron pada proyek Cloud. |

---

## 2. Daftar Drift Kritis Antara Lokal vs. Cloud

1. **P0 — Rotasi Kunci `sb_secret_*`:** Kunci rahasia Supabase Cloud (`sojwqfzzxcazgsqokkss`) yang sempat dibagikan di chat belum terkonfirmasi dicabut/dirotasi dan diperbarui di Vercel (`SUPABASE_SERVICE_ROLE_KEY`).
2. **P0 — Pendaftaran Mandiri Publik di Cloud Auth:** Tangkapan layar pengaturan Cloud Auth masih menunjukkan `Allow new users to sign up = ON`. Harus **OFF** agar konsisten dengan `supabase/config.toml` dan kebijakan undangan/admin.
3. **P1 — Paritas Migrasi SQL (Tertinggal 2 Migrasi V2.1):**
   - Lokal: **10 migrasi** terverifikasi (`202612140001` s.d. `202612160002`).
   - Cloud (`sojwqfzzxcazgsqokkss`): Belum tersinkron untuk `202612160001_v21_sprint01_hardening.sql` dan `202612160002_v21_sprint03_finalization.sql`.
4. **P1 — Paritas Kode & Environment:**
   - Kode `main` V2.1 (`CSP`, hardening RLS/actions, desain V2.1 Sprint 02–03) belum dipush ke GitHub (`c59dfb7` adalah commit remote terakhir) dan belum di-redeploy ke Vercel.
   - Pastikan `NEXT_PUBLIC_APP_URL=https://dashboard-mansek.vercel.app` terpasang di Vercel Production dan URL redirect (`https://dashboard-mansek.vercel.app/**`) terdaftar di Supabase Auth URL Configuration.
   - Jaga proyek lama unrelated (`sakikffbqnupswscpees` / `Food Count`) agar tidak tersentuh; hanya tautkan (`supabase link`) proyek `sojwqfzzxcazgsqokkss`.

---

## 3. Gerbang Syarat Rilis Cloud Terbatas (`READY FOR RESTRICTED CLOUD MENTOR DEMONSTRATION`)

Deployment cloud **baru boleh** dibuka untuk mentor setelah pemilik menyelesaikan urutan ini dan melakukan uji regresi terautentikasi pasca-deploy:

1. Cabut `sb_secret_*` lama di Supabase Cloud & buat baru; perbarui `SUPABASE_SERVICE_ROLE_KEY` di Vercel; audit log Supabase selama jendela paparan.
2. Matikan `Allow new users to sign up` di Supabase Cloud Auth Providers dan atur URL Configuration.
3. Jalankan `supabase link --project-ref sojwqfzzxcazgsqokkss` lalu `supabase db push` (additive forward-only; **jangan** reset/drop database produksi/cloud existing).
4. Bila database Cloud khusus demo sintetis membutuhkan akun uji, jalankan `supabase/seed.sql` secara utuh dari baris 1 (membawa `SET LOCAL search_path = public, extensions`).
5. Push kode terverifikasi ke GitHub, lakukan redeploy Vercel, lalu jalankan regresi login + verifikasi `CSP` + penolakan `/auth/v1/signup`.

> [!NOTE]
> Akun Vercel Hobby & Supabase Free hanya digunakan untuk demonstrasi data sintetis non-produksi. Jangan pernah memasukkan data karyawan, nasabah, atau transaksi riil Mandiri Sekuritas ke lingkungan ini (`AGENTS.md` §6 & `OQ-08`).
