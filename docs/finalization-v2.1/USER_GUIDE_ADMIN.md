# USER_GUIDE_ADMIN.md — Panduan Administrator (`ADMIN`)

**Ruang Kerja:** **Control Center** (`/admin`)  
**Menu Utama:** `Ringkasan` · `Review Pengajuan` · `Kelola Kompetisi` · `Peserta & Reward` · `Laporan` · _(Sub-menu Audit: `/admin/audit`)_

---

## 1. Ringkasan Operasional (`/admin`)

Menampilkan kompetisi prioritas aktif, tindakan mendesak (**Antrean Verifikasi** & **Distribusi Reward**), grafik perbandingan poin antarwilayah dan kategori, serta **Aktivitas Audit Terbaru**.

---

## 2. Mengelola Kompetisi & Aturan Poin (`/admin/campaigns`)

- **Pembuatan Terpandu:** Buat kompetisi baru (`draft`) dengan nama, deskripsi, periode aktif, batas pengajuan (`WIB`), templat kategori bawaan demonstrasi (`General Event`, `Trading Saham`, `Rating Racing`), aktivitas, serta jenis aturan poin — tanpa menyentuh kode atau SQL.
- **Preview Sebelum Aktivasi:** Gunakan modal **Preview Kompetisi** untuk memeriksa keterbacaan aturan sebelum mengubah status menjadi **Aktif**.
- **Siklus Status Terkendali:** `draft` -> `active` -> `closed` -> `finalized` (-> `archived`). Perubahan aturan saat berjalan hanya menambah **versi aturan baru** agar klaim lama tetap memakai versi saat diajukan; kompetisi berstatus `finalized` terkunci dari modifikasi poin/aturan historis.

---

## 3. Peserta, Peran Akses & Koreksi Poin (`/admin/participants`)

- Buka panel **Kelola** (drawer samping kanan) pada baris pengguna untuk mengubah wilayah kerja, tim, status akun (`Aktif` / `Dinonaktifkan`), atau melihat kepesertaan kompetisi.
- **Pencegahan Eskalasi & Keselamatan Admin:** Pendaftaran publik dinonaktifkan; sistem mencegah Admin menghapus/menurunkan peran admin miliknya sendiri atau menonaktifkan Admin aktif terakhir. Akun dengan riwayat poin tidak dihapus permanen, melainkan cukup dinonaktifkan agar integritas audit terjaga.
- **Koreksi Ledger:** Penyesuaian poin resmi atau pembatalan entri salah (`reversal`) dijalankan melalui mekanisme terkontrol Admin yang mencatat alasan dan baris kompensasi audit tanpa menghapus jejak historis.

---

## 4. Program Reward, Distribusi & Laporan (`/admin/rewards`, `/admin/reports`, `/admin/audit`)

- **Reward (`/admin/rewards`):** Kelola katalog hadiah (`milestone` berbasis poin maupun `rank_based` yang mensyaratkan kompetisi `finalized`), tugaskan penerima yang memenuhi syarat tanpa duplikasi, serta perbarui status distribusi (`pending_fulfillment` -> `awarded` -> `fulfilled`, atau `revoked`).
- **Laporan (`/admin/reports` & `/api/reports/submissions`):** Filter laporan lintas wilayah/kompetisi/status/rentang tanggal dan ekspor ke CSV (terlindungi dari formula injection).
- **Jejak Audit (`/admin/audit`):** Telusuri log keamanan, perubahan peran, keputusan persetujuan, dan aktivitas ledger sistem secara kronologis.
