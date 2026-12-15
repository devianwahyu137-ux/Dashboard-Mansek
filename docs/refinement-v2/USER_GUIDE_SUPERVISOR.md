# USER_GUIDE_SUPERVISOR.md — Panduan Supervisor, Admin & Manajemen

Panduan operasional ringkas untuk **Control Center** (`Reviewer`, `Administrator`, dan `Management`). Menu tampil otomatis sesuai kewenangan akun Anda; pengguna multi-peran dapat berpindah antara **Participant Hub** dan **Control Center** dari menu sidebar atau bilah atas.

---

## 1. Pusat Persetujuan (`Reviewer` & `Admin`)

Buka **Review Pengajuan** untuk meninjau klaim peserta:

- **Desktop & iPad Landscape:** Daftar antrean tampil di kiri dan detail klaim + referensi bukti + estimasi poin sistem tampil berdampingan di kanan.
- **Mobile & iPad Portrait:** Klik kartu klaim untuk membuka panel keputusan, lalu gunakan tombol kembali ke antrean.
- Pilih templat catatan cepat atau ketik alasan minimal 3 karakter, lalu tekan **Setujui**, **Minta Revisi**, atau **Tolak** dan konfirmasi. Reviewer hanya dapat meninjau wilayah/tim yang ditugaskan dan tidak dapat menyetujui pengajuannya sendiri.

![Pusat Persetujuan Desktop](file:///Users/devianwahyu/Dashboard%20Mansek/docs/refinement-v2/screenshots/final/approval-center-desktop.png)

## 2. Kelola Kompetisi (`Admin`)

Di tab **Kelola Kompetisi**:

1. **Buat Kompetisi Baru:** Isi nama, deskripsi, dan periode **WIB**, lalu simpan sebagai _Draf_.
2. **Aktivitas & Aturan:** Gunakan **Template Demo** (`Trading Saham`, `General Event`, `Rating Racing`) atau buat aturan poin (`Tetap`, `Per Kuantitas`, `Threshold`, `Milestone`) beserta simulator poin. Untuk mengubah skema poin setelah berjalan, terbitkan **Versi Aturan Baru (v2+)** agar poin historis tetap utuh.
3. **Daftar & Aktivasi:** Aktifkan draf, tutup pengajuan, dan lakukan **Finalisasi** setelah review selesai untuk membekukan peringkat resmi.

![Kelola Kompetisi](file:///Users/devianwahyu/Dashboard%20Mansek/docs/refinement-v2/screenshots/final/campaigns-management-desktop.png)

## 3. Peserta, Reward & Audit (`Admin`)

- **Peserta & Reward:** Cari peserta, klik **Kelola** untuk mengatur wilayah, tim, status akun, atau mencabut peran. Pada submenu **Reward & Distribusi**, sistem memeriksa kuota, finalisasi, syarat poin, dan peringkat final sebelum penetapan disimpan.
- **Audit & Penyesuaian Poin:** Catatan poin bersifat permanen. Pembatalan poin yang sudah disetujui dilakukan lewat entri kompensasi negatif agar jejak audit tetap utuh.

## 4. Laporan Area 3 (`Admin` & `Management` Baca-Saja)

Buka **Laporan** untuk menyaring metrik partisipasi, tingkat persetujuan, beban antrean, perbandingan wilayah/kategori, serta mengunduh **Ekspor CSV Aman** (terproteksi dari formula spreadsheet dan tanpa data rahasia). Akun **Management** bersifat baca-saja penuh.

![Laporan Kinerja Area 3](file:///Users/devianwahyu/Dashboard%20Mansek/docs/refinement-v2/screenshots/final/reporting-desktop.png)
