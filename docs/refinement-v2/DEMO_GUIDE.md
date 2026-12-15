# DEMO_GUIDE.md — Panduan Presentasi 5–8 Menit

**Target:** Menunjukkan alur lengkap peserta hingga manajemen dalam satu sesi singkat dengan data sintetis lokal (`Year-End Championship 2026`).

---

## 1. Persiapan Sebelum Presentasi (1 Menit)

1. Pastikan Docker / OrbStack dan Supabase lokal berjalan (`npx supabase status`).
2. Jika ingin memulai dari kondisi data awal yang bersih, jalankan skrip reset khusus lokal:
   ```bash
   ./scripts/reset-demo-db.sh
   ```
   > **Catatan Keamanan:** Skrip menolak target selain database lokal `127.0.0.1` dan meminta konfirmasi `RESET AREA3 DEMO`.
3. Jalankan server demo lokal:
   ```bash
   npm run build && npm run start
   ```
   Buka `http://localhost:3000/login`. Daftar akun demo lokal (`@area3-demo.invalid`) tersedia di `supabase/seed.sql` khusus lingkungan pengembangan lokal (tidak pernah digunakan di produksi).

> **Opsi Uji Perangkat iPhone / iPad via Jaringan Lokal (Opsional):**  
> Jalankan `npx next start -H 0.0.0.0 -p 3000` pada Wi-Fi internal tepercaya dan buka `http://<IP-Lokal-Mac>:3000` dari iPhone/iPad. Pastikan port Supabase Studio (`54323`) dan PostgreSQL (`54322`) tetap terikat di localhost / tidak diekspos ke jaringan publik.

---

## 2. Alur Demonstrasi 6 Menit

1. **Menit 0–1 — Login & Tampilan Peserta (`Sinta Maharani · Jabar Juara`):**
   - Tunjukkan layar `/login` (Mode Terang default, tanpa pendaftaran publik).
   - Masuk sebagai peserta Jabar Juara -> tunjukkan banner perbaikan aktif, Hero `Year-End Championship 2026` (`100 poin`), progres reward, dan 3 kartu kategori.
2. **Menit 1–2.5 — Pengajuan Cepat & Alur Revisi:**
   - Klik kategori **General Event** -> tunjukkan form adaptif (field metrik kuantitas disembunyikan otomatis, tanggal WIB terisi, estimasi `50 poin` tampil dengan catatan poin masuk setelah disetujui) -> kirim klaim (`3` klik).
   - Buka **Aktivitas Saya** -> tunjukkan status _Menunggu Verifikasi_ (`100` poin resmi belum berubah) dan klik **Perbaiki** pada klaim _Perlu Revisi_ untuk menunjukkan catatan reviewer dan pratinjau poin revisi.
3. **Menit 2.5–4 — Pusat Persetujuan Supervisor (`Dimas Wijaya · Reviewer + Employee`):**
   - Masuk sebagai supervisor Jabar Juara -> tunjukkan pengalihan peran (`Participant Hub` <-> `Control Center`) dan pembatasan wilayah (hanya klaim Jabar Juara yang tampil).
   - Buka **Review Pengajuan** -> pilih klaim baru -> klik templat catatan `+ Terverifikasi` -> **Setujui** -> tunjukkan status berubah ke _Disetujui_ dan tombol **Lanjut ke Antrean Berikutnya**.
4. **Menit 4–5 — Klasemen & Transparansi Reward (Login ulang sebagai `Sinta`):**
   - Tunjukkan poin terverifikasi Sinta bertambah otomatis (`100 -> 150`), cek **Klasemen** (termasuk peserta eligible 0 poin dari Kalimantan `Citra Lestari`), dan tunjukkan halaman **Reward** (membedakan target poin tercapai vs penetapan resmi admin).
5. **Menit 5–6.5 — Admin & Manajemen Baca-Saja (`Raka Pradipta` / `Nadia Kusuma`):**
   - Tunjukkan **Kelola Kompetisi** (template demo `Trading Saham`/`General Event`/`Rating Racing` & simulator poin), **Audit & Penyesuaian Poin** (contoh entri kompensasi `-50 poin` yang sudah ter-seed), lalu login sebagai **Management** untuk menunjukkan **Laporan Area 3** baca-saja dan **Ekspor CSV Aman**.
