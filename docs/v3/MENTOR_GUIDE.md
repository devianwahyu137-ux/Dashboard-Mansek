# Panduan Singkat & Skenario Demo — AREA 3 V4

**Aplikasi:** AREA 3 — Performance & Rewards Hub (_One Team. One Challenge. One Achievement._)  
**Alamat Login Demo Terverifikasi (Lokal):** `http://127.0.0.1:3000/login` _(atau `http://127.0.0.1:3110/login` saat menjalankan pratinjau build lokal)_  
**Status Lingkungan:** `READY FOR LOCAL MENTOR DEMO` _(data sintetis lokal terverifikasi; akses cloud masih menunggu penutupan gerbang keamanan oleh pemilik sistem)_

> **Keamanan Kredensial:** Kata sandi demo **tidak disimpan** di panduan ini dan dikirim secara terpisah melalui jalur komunikasi aman. Untuk demo publik/cloud ke depannya, setiap akun harus memakai kata sandi unik (tidak memakai satu kata sandi bersama).

---

## 1. Gambaran Sederhana Platform

AREA 3 V4 menggabungkan **pemantauan kerja tim wilayah (Command Center)** dan **pencatatan prestasi karyawan (Gamification)** dalam satu akun masuk yang responsif di desktop, iPad, dan ponsel.

Terdapat **dua portal sederhana** yang menyesuaikan izin pengguna:

1. **Portal Karyawan** — peserta melihat target poin, mengirim bukti pencapaian, memantau status revisi/persetujuan, melihat peringkat **Klasemen**, dan memeriksa status **Reward**.
2. **Portal Pengelola** — koordinator, peninjau, dan manajemen memeriksa **Pengajuan** peserta, memantau **Command Center** (Matriks kegiatan, 4 KPI utama, Prioritas Tindak Lanjut, dan Kalender Radar), serta mengatur program dan peserta tanpa perlu berpindah-pindah aplikasi.

> **Aturan Keamanan & Keadilan:** Perubahan status kegiatan atau angka KPI di **Command Center** **tidak pernah otomatis menambah poin karyawan**. Poin resmi di Klasemen hanya bertambah setelah pengajuan karyawan diperiksa dan disetujui peninjau.

---

## 2. Dua Akun Utama untuk Uji Demo

| Akun Uji      | Email Demo Sintetis (`@area3-demo.invalid`) | Portal Setelah Login | Fokus Uji                                                                                                                     |
| :------------ | :------------------------------------------ | :------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **Employee**  | `employee.jabar@area3-demo.invalid`         | Portal Karyawan      | Kirim pencapaian, perbaiki revisi, pantau poin terverifikasi, Klasemen, dan syarat Reward.                                    |
| **Pengelola** | `admin.demo@area3-demo.invalid`             | Portal Pengelola     | Periksa & putuskan Pengajuan, pantau/ubah Command Center (Matriks, KPI, Agenda), kelola program, peserta/akses PIC, & reward. |

_(Untuk kebutuhan audit lanjutan di lingkungan lokal tersedia pula akun pembanding **Reviewer Wilayah Jabar** `reviewer.jabar@area3-demo.invalid` dan **Manajemen Baca-Saja** `mgmt.demo@area3-demo.invalid`.)_

---

## 3. Cara Kerja Singkat (Bahasa Sehari-hari)

- **Employee Mengirim Pencapaian:** Buka `+ Ajukan Pencapaian`, pilih kategori (_Trading Saham_, _General Event_, atau _Rating Racing_), isi ringkasan & bukti sesuai aturan program, lalu kirim. Poin yang tampil sebelum disetujui bersifat **perkiraan** (_estimasi_).
- **Pengelola Memeriksa Pengajuan:** Buka menu **Pengajuan**, klik item peserta pada daftar kiri, lihat detail & referensi buktinya, lalu pilih **Setujui**, **Minta Revisi**, atau **Tolak** dengan catatan singkat. Setelah tersimpan, antrean berpindah otomatis ke item berikutnya.
- **Poin Sah Memperbarui Klasemen & Reward:** Pengajuan yang **Disetujui** langsung menambah saldo poin resmi di **Klasemen** dan memperbarui progres pencapaian di menu **Program & Reward**.
- **Command Center Memantau Kegiatan, KPI & Agenda:** Buka menu **Command Center** untuk mengubah status wilayah di **Mission Control Matrix**, memperbarui nilai aktual 4 KPI utama lewat **Quick Edit KPI** (dengan kalkulasi otomatis wilayah & Area 3), memeriksa **Deadline Radar (WIB)**, atau beralih ke **Command View** layar penuh untuk rapat tim.
- **Mengelola Program, Karyawan & Reward:** Pada Portal Pengelola, menu **Program & Reward** dipakai membuat kompetisi/aturan poin/katalog reward, **Tim & Akses** untuk mengatur peserta serta penugasan **PIC wilayah**, dan **Laporan** untuk ringkasan serta unduhan rekap CSV.

---

## 4. Tangkapan Layar Aktual (Data Sintetis Lokal)

![Halaman Masuk Editorial AREA 3 V4](../v4/screenshots/sprint-02/01-login-editorial.png)

![Beranda Portal Karyawan pada Desktop](../v4/screenshots/sprint-02/02-employee-home-desktop.png)

![Beranda Portal Pengelola Terpadu pada Desktop](../v4/screenshots/sprint-02/04-pengelola-home-desktop.png)

![Kokpit Command View Layar Penuh Command Center](../v4/screenshots/sprint-02/05-command-view-cockpit.png)

![Tampilan Ponsel 390px Portal Karyawan dengan 4 Tab Utama](../v4/screenshots/sprint-02/03-employee-mobile-390.png)

---

## 5. Urutan Demo Ringkas (4–5 Menit)

### Menit 0–1: Employee Mengajukan Pencapaian

1. Buka `http://127.0.0.1:3000/login`, masuk dengan akun **Employee** (`employee.jabar@area3-demo.invalid`).
2. Tunjukkan Beranda Karyawan (saldo poin resmi, peringatan pengajuan revisi, dan tombol **Ajukan Pencapaian**).
3. Klik **`Ajukan Pencapaian`**, pilih **General Event**, isi judul singkat & referensi bukti, lalu klik **Kirim untuk Review**. Status muncul di **Pengajuan Saya**.

### Menit 1–2: Pengelola Memverifikasi & Poin Naik di Klasemen

1. Keluar, lalu masuk dengan akun **Pengelola** (`admin.demo@area3-demo.invalid`) ke **Beranda Pengelola**.
2. Klik **Pengajuan** -> pilih klaim baru dari Employee -> isi catatan singkat -> klik **Setujui** (`Ya, Setujui & Catat Poin`).
3. Jelaskan bahwa poin resmi peserta langsung tercatat dan memperbarui **Klasemen** serta kelayakan **Program & Reward** (dapat dicek kembali lewat akun Employee pada menu **Klasemen** dan **Program & Reward**).

### Menit 2–4: Command Center (Matriks, KPI & Agenda)

1. Masih sebagai **Pengelola**, klik **Command Center**.
2. Di tab **Kegiatan** (**Mission Control Matrix**), perlihatkan pencarian/filter serta klik salah satu status cakupan wilayah untuk memperbarui progres & memeriksa riwayat perubahan.
3. Di tab **Performa**, klik ikon **Edit** pada `Pre Eligible Margin` untuk menunjukkan **Quick Edit KPI** dan pembaruan rasio Area 3 otomatis.
4. Klik **Agenda** untuk melihat kalender tenggat WIB + hari libur nasional, lalu aktifkan **Command View** di kanan atas untuk memperlihatkan mode rapat satu layar penuh (dan tekan **Standard View** untuk kembali).

### Menit 4–5: Kelola Program, Karyawan, Reward & Tampilan Mobile

1. Buka **Program & Reward** serta **Tim & Akses** di sidebar untuk menunjukkan pengelolaan kompetisi, reward, dan hak akses peserta/PIC wilayah.
2. Perkecil jendela browser ke lebar ponsel (`~390px`) untuk memastikan navigasi bawah tunggal tetap rapi tanpa layar meluber ke samping.

> **Catatan Teknis Terpisah:** Petunjuk instalasi, variabel lingkungan, reset database, backup/rollback, serta langkah rilis cloud tersimpan terpisah pada [`docs/v3/HANDOVER.md`](file:///Users/devianwahyu/Dashboard%20Mansek/docs/v3/HANDOVER.md).
>
> **Panduan Visual PDF Lengkap & Beranotasi (Lokal):** Dokumen komprehensif 23 halaman berisi alur kerja end-to-end, instruksi langkah demi langkah seluruh peran (Karyawan, PIC/Reviewer, Admin, Manajemen, Mentor), serta tangkapan layar web beranotasi tersimpan lokal pada `docs/v3/AREA3_V4_Mentor_Guide.pdf` (diabaikan dari Git/cloud melalui `.gitignore` demi menjaga isolasi foto tim lokal).
