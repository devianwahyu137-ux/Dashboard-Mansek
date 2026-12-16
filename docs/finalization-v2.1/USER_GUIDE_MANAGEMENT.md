# USER_GUIDE_MANAGEMENT.md — Panduan Pengguna Manajemen (`MANAGEMENT`)

**Ruang Kerja:** **Executive Control Center** (`/management` & `/management/reports`)  
**Sifat Akses:** **Baca-Saja (_Read-Only_) Lintas Wilayah Area 3**

---

## 1. Executive Intelligence Hub (`/management`)

- **Ringkasan Eksekutif:** Memuat jumlah total pengajuan terverifikasi, rata-rata persetujuan, total poin resmi terbit, dan antrean aktif tanpa menampilkan kendali mutasi Admin/Reviewer.
- **Regional Executive Scorecards:** Bandingkan pencapaian **Jabar Juara**, **Jateng DIY**, dan **Kalimantan** berdasarkan filter **Kompetisi** dan **Wilayah** yang tersinkron dengan grafik kategori dan ringkasan reward.

---

## 2. Laporan Terfilter & Ekspor CSV (`/management/reports`)

1. Pilih kombinasi filter: **Kompetisi**, **Wilayah**, **Kategori**, **Status**, serta rentang tanggal awal dan akhir (`WIB` — sistem memvalidasi agar tanggal awal tidak melebihi tanggal akhir).
2. Tinjau tabel terhalaman (_pagination_) untuk memantau distribusi klaim, estimasi, dan poin resmi.
3. Klik tombol **Ekspor CSV** (`/api/reports/submissions`):
   - Berkas CSV yang terunduh selalu mencerminkan parameter filter yang sedang aktif.
   - Seluruh sel teks diamankan dari injeksi rumus spreadsheet, dan bukti internal/data sensitif nasabah tidak ikut diekspor.

---

## 3. Batasan Akses Baca-Saja

Akun `MANAGEMENT` dirancang murni untuk pemantauan kinerja dan pelaporan. Seluruh rute konfigurasi atau mutasi (`/admin/*`, persetujuan klaim, penambahan pengguna, atau penetapan reward) secara otomatis ditolak di server dan database (`/unauthorized`).
