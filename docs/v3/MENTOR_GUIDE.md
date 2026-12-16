# Panduan Demonstrasi & Pengguna — AREA 3 V3

**Platform:** AREA 3 — Performance & Rewards Hub (`One Team. One Challenge. One Achievement.`)  
**Status Demo:** `READY FOR LOCAL MENTOR DEMO` (lingkungan data sintetis lokal terverifikasi)  
**Target Pembaca:** Pak Yogi, Manajemen Area 3, PIC Wilayah, Peninjau, Administrator, dan Peserta

---

## 1. Gambaran Umum Platform

**AREA 3 V3** menyatukan kebutuhan pemantauan operasional harian dan program apresiasi kinerja karyawan dalam **satu login** dan **satu tampilan terpadu** yang berjalan di desktop, iPad, maupun ponsel (`320px` ke atas) tanpa aplikasi terpisah atau sinkronisasi folder lokal.

Platform terdiri atas dua modul yang sengaja **dipisahkan aturannya** agar objektif:

1. **Modul 1 — Command Center (`/command-center`):**
   - **Ringkasan:** Executive Scorecard (tingkat eksekusi checklist), ringkasan 4 KPI utama, **Priority Alerts**, dan agenda terdekat.
   - **Kegiatan (Mission Control Matrix):** Matriks kegiatan 6 portfolio × 5 cakupan (`Jabar Juara`, `Jateng DIY`, `Kalimantan`, `Buddy`, `Area 3`) dengan 6 status (`N/A`, `Open`, `Menunggu`, `Revisi`, `Disetujui`, `Historis Done`), riwayat perubahan tak terhapus, arsip lunak, dan deteksi bentrok perubahan (`CONFLICT_VERSION`).
   - **Performa:** Monitor 4 KPI (`Pre Eligible Margin`, `Mass to Pareto`, `Dormant Activation`, `DayTrade`), Quick Edit KPI oleh PIC wilayah berwenang, editor target bulanan Margin (Admin), serta rekap & ekspor JSON bulanan.
   - **Agenda (Deadline Radar WIB):** Kalender `1M` / `1W` zona `Asia/Jakarta` dengan penanda libur nasional & cuti bersama **SKB 3 Menteri 2026–2027**, jadwal berulang (`H-n`), dan arsip `Historis Done`.
   - **Tools & Pengaturan & Command View:** Preset tampilan tersimpan, mode `Command View` layar penuh, MORMEET header sintetis, mode Privasi & Watermark, serta impor JSON backup tervalidasi untuk Admin.

2. **Modul 2 — Gamification (`/employee`, `/reviewer`, `/admin`, `/management`):**
   - Pengajuan pencapaian karyawan pada kompetisi aktif (`Trading Saham`, `General Event`, `Rating Racing`), verifikasi peninjau wilayah/tim dengan **anti-self-approval**, pencatatan permanen ke **Point Ledger**, klasemen (`Master Leaderboard` + kategori), target **Reward**, dan ekspor laporan CSV baca-saja untuk Manajemen.
   - **Batasan Tegas:** Perubahan status atau angka KPI pada **Command Center** **tidak pernah otomatis menambah poin** karyawan. Poin resmi hanya lahir dari pengajuan terverifikasi yang tercatat di `Point Ledger`.

---

## 2. Alur Penggunaan Sesuai Peran

- **Navigasi Adaptif Setelah Login:**
  - **Peserta murni (`EMPLOYEE`)** langsung masuk ke [`/employee`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/employee/page.tsx>).
  - **Pengguna multi-modul (`ADMIN`, `MANAGEMENT`, `REVIEWER`, `EMPLOYEE + PIC`)** langsung masuk ke pusat tugas terpadu [`/home`](<file:///Users/devianwahyu/Dashboard%20Mansek/src/app/(protected)/home/page.tsx>) tanpa perlu menekan tombol ganti mode tampilan/akun.
  - Tombol ikon `?` pada bilah atas selalu membuka **Pusat Bantuan & Guidebook** (`/guidebook`).

| Peran          | Tujuan Utama                        | Langkah Singkat (1–2 Klik dari Beranda)                                                                                                  |
| :------------- | :---------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **Employee**   | Kumpulkan poin & pantau posisi      | Klik `+ Ajukan Pencapaian` → pilih kategori & isi referensi bukti → kirim → lacak status (`Menunggu`/`Revisi`/`Disetujui`) & `Klasemen`. |
| **Reviewer**   | Tinjau klaim wilayah secara adil    | Klik `Antrean Review` → periksa detail & estimasi poin di panel kanan → pilih `Setujui`, `Minta Revisi`, atau `Tolak` + catatan.         |
| **PIC**        | Perbarui progres kegiatan & KPI     | Klik `Command Center` → ubah sel wilayah terotorisasi pada tab `Kegiatan`, atau klik ikon `Edit` pada kartu KPI di tab `Performa`.       |
| **Admin**      | Atur kompetisi, PIC, reward & audit | Gunakan `Kelola Kompetisi`, `Peserta & Reward` (termasuk otorisasi PIC wilayah), serta `Laporan` / _Pengaturan Lanjutan_ ledger.         |
| **Management** | Pantau eksekutif & unduh laporan    | Buka `/home` atau `Ringkasan` (`/management`) & `Command Center (Baca-Saja)`; unduh rekap CSV dan ekspor KPI JSON secara read-only.      |

---

## 3. Tangkapan Layar Verifikasi Aktual (Data Sintetis)

![Pusat Tugas Terpadu Multi-Modul pada Desktop Admin](screenshots/sprint-04/04-home-multirole-admin.png)

![Command View Layar Penuh 1920px pada Desktop](screenshots/sprint-05/04-desktop-1920-command-view.png)

![Pusat Persetujuan Pengajuan pada iPad Landscape](screenshots/sprint-04/10-ipad-landscape-reviewer.png)

![Tampilan Mode Gelap Eksekutif Manajemen 1440px](screenshots/sprint-05/05-management-1440-dark.png)

![Tampilan Ponsel 320px Form Pengajuan Sederhana](screenshots/sprint-05/02-mobile-320-submit.png)

---

## 4. Akun Demo Sintetis (`@area3-demo.invalid`)

Seluruh akun demo memakai domain fiktif `@area3-demo.invalid` dan kata sandi non-produksi lokal yang disimpan di [`supabase/seed.sql`](file:///Users/devianwahyu/Dashboard%20Mansek/supabase/seed.sql) (lihat catatan penyerahan lokal saat sesi demo).

| Nama (Sintetis)    | Wilayah     | Hak Akses Sistem                      | Tujuan Demonstrasi                               |
| :----------------- | :---------- | :------------------------------------ | :----------------------------------------------- |
| **Raka Pradipta**  | Area 3      | `ADMIN` (Manajer CC + Admin Program)  | Akses penuh kedua modul, target KPI, & audit.    |
| **Dimas Wijaya**   | Jabar Juara | `REVIEWER` + `EMPLOYEE` + `PIC Jabar` | Demo multi-peran: review, PIC, & anti-self-app.  |
| **Sinta Maharani** | Jabar Juara | `EMPLOYEE`                            | Pengajuan poin, revisi, klasemen, & reward.      |
| **Bagas Santoso**  | Jateng DIY  | `EMPLOYEE`                            | Pembanding klasemen lintas wilayah (`150 poin`). |
| **Citra Lestari**  | Kalimantan  | `EMPLOYEE`                            | Uji pembatasan cakupan peninjau antar wilayah.   |
| **Nadia Kusuma**   | Area 3      | `MANAGEMENT`                          | Demo baca-saja & ekspor CSV/JSON eksekutif.      |

---

## 5. Skenario Demo Mentor 5–8 Menit

### Menit 0–1: Masuk & Pengalaman Sederhana Tanpa Ganti Mode

1. Buka `http://127.0.0.1:3000/login` (atau `3110` saat memakai server pengujian), perlihatkan ringkas halaman masuk editorial + kontrol jeda ilustrasi + toggle mode gelap/terang.
2. Masuk sebagai **Dimas Wijaya** (`reviewer.jabar@area3-demo.invalid`) -> tunjukkan halaman **`/home`** yang langsung merangkum _Command Center_ dan _Antrean Review_ dalam satu sidebar tanpa switcher mode terpisah.

### Menit 1–3: Command Center (Matriks, 4 KPI, Radar & Command View)

1. Klik **Buka Command Center** (1 klik) -> tunjukkan ringkasan **Executive Scorecard**, **4 KPI Utama**, dan **Priority Alerts**.
2. Pindah ke tab **Kegiatan**: perlihatkan **Mission Control Matrix**, ubah status salah satu sel cakupan `Jabar Juara`, lalu klik nama program untuk memperlihatkan **Detail Sheet**, riwayat status permanen, dan catatan bukti teks (sedangkan sel `Jateng DIY` terkunci sesuai hak PIC Jabar).
3. Pindah ke tab **Performa** -> buka **Quick Edit KPI** untuk `Jabar Juara`, tunjukkan perhitungan otomatis Area 3 (`sum/target` untuk Margin; rata-rata 3 wilayah untuk 3 KPI `%`).
4. Klik toggle **Command View** di kanan atas untuk memperlihatkan tampilan monitoring rapat dalam 1 layar penuh, lalu kembali ke **Standard View**.

### Menit 3–5: Siklus Gamification, Anti-Self-Approval & Klasemen

1. Masih sebagai **Dimas Wijaya**, klik **Review Pengajuan** di sidebar kiri (tanpa login ulang) -> periksa klaim `Kehadiran Townhall & Edukasi Regional (Demo)` dari Sinta -> klik **Setujui** + catatan minimal 3 karakter.
2. Masuk sebagai **Sinta Maharani** (`employee.jabar@area3-demo.invalid`) -> langsung tiba di `/employee` dengan panduan singkat yang bisa dilewati (`Lewati Panduan`).
3. Klik **`+ Ajukan Pencapaian`**: kompetisi aktif `Year-End Championship 2026` terisi otomatis; jelaskan batas tanggal WIB dan estimasi poin, lalu buka **Klasemen** untuk melihat penambahan poin resmi dari `Point Ledger` dan peringkat seri/tie-break.

### Menit 5–7: Eksekutif Baca-Saja, Pusat Bantuan & Uji Responsif

1. Masuk sebagai **Nadia Kusuma** (`mgmt.demo@area3-demo.invalid`) -> buka `/management` (tunjukkan filter kompetisi, toggle **Total Poin / Kontribusi %**, badge _Akses Baca-Saja_, serta `/command-center` yang seluruh kontrol ubahnya dinonaktifkan).
2. Klik ikon `?` (**Pusat Bantuan**) untuk menunjukkan dokumentasi internal berbahasa Indonesia (`/guidebook`).
3. Kecilkan jendela peramban ke lebar mobile (`~390px`) atau buka DevTools iPad Portrait (`768px`) untuk memverifikasi bar navigasi bawah tunggal dan kartu responsif tanpa overflow horizontal.
