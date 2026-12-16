# DEPLOYMENT_HANDOVER.md — Prosedur Menjalankan Demo Lokal & Membuka Blokir Cloud

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Tanggal:** 2026-12-16 (Asia/Jakarta)

---

## 1. Menjalankan Demonstrasi Lokal (Terverifikasi Siap Pakai)

Prasyarat workstation: OrbStack / Docker berjalan, Node.js terpasang, file `.env.local` terisi URL & kunci Supabase lokal.

```bash
# 1. Pastikan layanan Supabase lokal (OrbStack) aktif
npx supabase start

# 2. Reset database demo lokal ke kondisi bersih (opsional sebelum presentasi)
./scripts/reset-demo-db.sh --confirm-local-demo-reset

# 3. Jalankan build produksi & server lokal (disarankan untuk kecepatan & realisme demo)
npm run build
npm run start
```

Buka `http://127.0.0.1:3000/login` di peramban. Semua akun sintetis menggunakan kata sandi demo non-produksi yang didefinisikan di [supabase/seed.sql](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/seed.sql) (atau dari catatan handoff terpisah pemilik; **jangan** mencantumkan kata sandi ke repository/dokumen publik).

---

## 2. Daftar Akun Sintetis Bawaan Seed (`@area3-demo.invalid`)

| Nama               | Wilayah     | Peran Sistem            | Kegunaan Saat Demo                                   |
| :----------------- | :---------- | :---------------------- | :--------------------------------------------------- |
| **Sinta Maharani** | Jabar Juara | `EMPLOYEE`              | Mengajukan klaim, revisi, klasemen, & cek reward.    |
| **Bagas Santoso**  | Jateng DIY  | `EMPLOYEE`              | Peringkat #1 awal di klasemen demonstrasi.           |
| **Citra Lestari**  | Kalimantan  | `EMPLOYEE`              | Contoh peserta lintas wilayah (`Kalimantan`).        |
| **Dimas Wijaya**   | Jabar Juara | `EMPLOYEE` + `REVIEWER` | Switch workspace & uji blokir self-approval Jabar.   |
| **Raka Pradipta**  | Lintas Area | `ADMIN`                 | Kelola kompetisi, peserta, reward, audit, & laporan. |
| **Nadia Kusuma**   | Lintas Area | `MANAGEMENT`            | Executive Hub & ekspor CSV baca-saja lintas area.    |

---

## 3. Urutan Wajib Pemilik untuk Membuka Blokir Cloud (`sojwqfzzxcazgsqokkss`)

> [!IMPORTANT]
> Proyek Vercel Hobby & Supabase Free hanya diizinkan untuk **data sintetis**. Jangan pernah memasukkan data asli Mandiri Sekuritas ke lingkungan ini.

1. **Rotasi & Cabut Kunci Rahasia (`P0`):**
   - Masuk ke Supabase Cloud (`sojwqfzzxcazgsqokkss`) -> **Settings -> API Keys**. Buat kunci `sb_secret_*` baru lalu **revoke/delete** kunci lama yang sempat tertampil di chat.
   - Buka **Logs (API / Auth / Postgres)** untuk memastikan tidak ada aktivitas mencurigakan sejak 2026-12-16.
2. **Kunci Pendaftaran Publik (`P0`):**
   - Masuk ke **Authentication -> Sign In / Providers** -> matikan **`Allow new users to sign up`** (`OFF`) -> **Save changes**.
   - Masuk ke **Authentication -> URL Configuration** -> atur **Site URL** ke `https://dashboard-mansek.vercel.app` dan tambahkan `https://dashboard-mansek.vercel.app/**` pada **Redirect URLs**.
3. **Pembaruan Vercel (`P0` / `P1`):**
   - Buka proyek Vercel `dashboard-mansek` -> **Settings -> Environment Variables** -> perbarui `SUPABASE_SERVICE_ROLE_KEY` (khusus server, **jangan** pakai awalan `NEXT_PUBLIC_`), pastikan `NEXT_PUBLIC_APP_URL=https://dashboard-mansek.vercel.app`, dan pisahkan env `Preview` dari DB demo utama.
4. **Sinkronisasi Migrasi & Seed Additive (`P1`):**
   - Tautkan hanya proyek target (`supabase link --project-ref sojwqfzzxcazgsqokkss`; biarkan proyek unrelated `sakikffbqnupswscpees` tetap terpisah), lalu jalankan `supabase db push` untuk mendorong `202612160001` & `202612160002` tanpa reset destruktif.
   - Jika akun uji belum ada di DB demo Cloud, jalankan penuh isi `supabase/seed.sql` dari baris pertama (`SET LOCAL search_path = public, extensions;`) di SQL Editor Cloud.
5. **Deploy & Regresi Cloud:**
   - Push cabang `main` terverifikasi ke GitHub, lakukan **Redeploy** di Vercel, lalu verifikasi: (a) kunci lama ditolak `401`, (b) `/auth/v1/signup` tertutup, (c) header `Content-Security-Policy` muncul, (d) login + 1 siklus submit-approve berjalan.
