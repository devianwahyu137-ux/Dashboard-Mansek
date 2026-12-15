# USER_GUIDE_MANAGEMENT.md — Panduan Manajemen (Management Viewer)

**Aplikasi:** AREA 3 — Performance & Rewards Hub  
**Peran:** `MANAGEMENT` (Akses Baca-Saja / Read-Only)

---

## 1. Ringkasan Eksekutif (`/management`)

- Ruang kerja Manajemen ditandai secara eksplisit sebagai **Mode Baca-Saja (Read-Only)**.
- Menampilkan ringkasan campaign aktif Area 3, perbandingan poin terverifikasi antar region (`Jabar Juara`, `Jateng DIY`, `Kalimantan`), performa kategori (`Trading Saham`, `General Event`, `Rating Racing`), rata-rata waktu tinjau (_review turnaround_), serta ringkasan distribusi reward.
- Seluruh angka bersumber langsung dari tabel terverifikasi (`point_ledger`, `submissions`, `reward_awards`), tanpa angka perkiraan buatan.

---

## 2. Analitik & Ekspor Laporan (`/management/reports`)

1. Gunakan filter **Campaign**, **Region**, **Kategori**, **Status Pengajuan**, dan **Rentang Tanggal** untuk meninjau metrik secara terfokus.
2. Periksa tabel ringkasan dan grafik perbandingan (tersedia versi ringkasan tabel terstruktur bagi pembaca layar).
3. Klik **Unduh CSV** (`GET /api/reports/submissions`) untuk mengekspor laporan terfilter. File ekspor:
   - Hanya memuat ID pengajuan, campaign, region, kategori, status, estimasi/poin disetujui, serta stempel waktu WIB.
   - Mengecualikan bukti internal karyawan, metadata rahasia, dan kredensial.
   - Dilindungi dari _CSV Formula Injection_ (`=`, `+`, `-`, `@`, tab, carriage return).

---

## 3. Batasan Hak Akses

- Pengguna `MANAGEMENT` **tidak** memiliki tombol atau hak API/RLS untuk mengubah campaign, menyetujui klaim, mengubah saldo poin, atau memodifikasi data peserta.
- Percobaan permintaan tulis langsung ke endpoint atau database akan ditolak di tingkat server maupun PostgreSQL RLS.
