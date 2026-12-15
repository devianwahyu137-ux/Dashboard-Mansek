# USER_GUIDE_EMPLOYEE.md — Panduan Karyawan (Employee)

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Peran:** `EMPLOYEE`

---

## 1. Masuk ke Aplikasi (`/login`)

- Masukkan email korporat/demo yang telah didaftarkan Admin dan kata sandi Anda (tidak tersedia pendaftaran akun publik).
- Gunakan tombol ikon mata untuk memeriksa penulisan kata sandi dan pengalih tema (Terang/Gelap) sesuai kenyamanan visual.
- Referensi tampilan login terverifikasi (emulasi browser):
  - Desktop: [login-desktop-light.png](file:///Users/devianwahyu/Dashboard%20Mansek/docs/screenshots/phase-05/login-desktop-light.png), [login-desktop-dark.png](file:///Users/devianwahyu/Dashboard%20Mansek/docs/screenshots/phase-05/login-desktop-dark.png)
  - Mobile (`390px`): [login-mobile-390.png](file:///Users/devianwahyu/Dashboard%20Mansek/docs/screenshots/phase-05/login-mobile-390.png)

---

## 2. Ringkasan Karyawan (`/employee`)

- Menampilkan identitas, region/tim, total **Poin Terverifikasi** (bersumber resmi dari `point_ledger`), peringkat klasemen terbaru, pengajuan menunggu review, dan campaign aktif.
- Gunakan tombol **Ajukan Pencapaian** untuk langsung membuka formulir pelaporan.

---

## 3. Melihat Campaign & Aturan (`/employee/campaigns`)

- Pilih campaign aktif, mendatang, atau selesai untuk membaca deskripsi, jadwal periode dalam **WIB (Asia/Jakarta)**, kategori yang tersedia (`Trading Saham`, `General Event`, `Rating Racing`), serta aturan perhitungan poin.
- `Master Leaderboard` hanya menampilkan klasemen keseluruhan dan **tidak** dapat dipilih sebagai kategori pengajuan.

---

## 4. Mengajukan Pencapaian (`/employee/submissions/new`)

1. Pilih **Campaign**, **Kategori**, dan **Aktivitas** yang sesuai.
2. Isi tanggal pencapaian, kuantitas/metrik, deskripsi singkat, dan referensi bukti opsional (unggah berkas langsung belum diaktifkan sebelum kebijakan penyimpanan data disetujui).
3. Panel **Estimasi Poin** menghitung perkiraan poin secara otomatis sesuai versi aturan aktif. **Catatan:** poin resmi baru masuk ke saldo setelah pengajuan berstatus **Disetujui** oleh Reviewer.
4. Bila terjadi galat validasi, isian formulir tetap dipertahankan agar Anda tidak perlu mengetik ulang.

---

## 5. Riwayat Pengajuan & Revisi (`/employee/submissions`)

- Pantau status pengajuan (`Menunggu Review`, `Sedang Ditinjau`, `Perlu Revisi`, `Disetujui`, `Ditolak`, `Dibatalkan`).
- Klik pengajuan untuk membuka `/employee/submissions/[id]`:
  - Jika status **Perlu Revisi**, baca catatan Reviewer dan buka halaman perbaikan `/employee/submissions/[id]/revision` untuk mengubah serta mengirim ulang pengajuan.
  - Jika masih menunggu review/revisi, Anda dapat membatalkan pengajuan melalui dialog konfirmasi (**Batalkan Pengajuan**).

---

## 6. Klasemen (`/employee/leaderboard`), Reward (`/employee/rewards`), & Profil (`/employee/profile`)

- **Leaderboard:** Lihat peringkat Master, per kategori, dan filter campaign/region lengkap dengan Podium 3 Besar dan posisi pribadi Anda meskipun berada di luar halaman pertama.
- **Rewards:** Pantau daftar reward pengakuan yang tersedia pada campaign, syarat pencapaian, dan status distribusi penghargaan Anda.
- **Profil:** Periksa data region, tim, peran aktif, dan sesuaikan nama tampilan atau preferensi bahasa/tema.
