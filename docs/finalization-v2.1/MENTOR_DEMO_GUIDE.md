# MENTOR_DEMO_GUIDE.md — Panduan Demo Live 10 Menit untuk Presentasi Mentor

**Mode Disarankan:** Server Produksi Lokal (`http://127.0.0.1:3000`) pasca `./scripts/reset-demo-db.sh --confirm-local-demo-reset`.  
**Catatan Kata Sandi:** Gunakan kata sandi demonstrasi lokal dari file non-produksi `supabase/seed.sql` / catatan handoff internal (tidak dicetak di dokumen ini).

---

## Alur Presentasi Terstruktur (10 Menit)

### Menit 0–1: Pengantar & Gerbang Keamanan (`/login`)

- Tunjukkan halaman login Light/Dark Mode dengan identitas _AREA 3 — Performance & Rewards Hub_, banner **Demo Sintetis**, dan ketiadaan tombol pendaftaran publik.
- Masuk sebagai **Sinta Maharani** (`employee.jabar@area3-demo.invalid`).

### Menit 1–3: Participant Hub & Pengajuan Cepat (`/employee` -> `/employee/submissions/new`)

- Tunjukkan Hero `Year-End Championship 2026`, peringkat `#2` (`100 poin`), batas waktu **WIB**, banner 1 klaim `Perlu Revisi`, dan tiga kategori (`Trading Saham`, `General Event`, `Rating Racing`) sementara `Master Leaderboard` dijelaskan khusus untuk pemeringkatan agregat.
- Klik **Ajukan Pencapaian**, pilih kategori `Trading Saham`, perhatikan form kontekstual dan keterangan _"Poin akan masuk ke klasemen setelah pengajuan disetujui."_ Kirim klaim dan konfirmasikan di **Aktivitas Saya** bahwa total poin Sinta tetap `100` selama status `Menunggu Verifikasi`.

### Menit 3–5: Reviewer Multi-Peran & Anti-Self-Approval (`Dimas Wijaya`)

- Logout lewat menu profil -> masuk sebagai **Dimas Wijaya** (`reviewer.jabar@area3-demo.invalid`).
- Peragakan pengalihan dari **Participant Hub** ke **Control Center -> Review Pengajuan**:
  - Jika sempat mengajukan klaim atas nama Dimas sendiri, tunjukkan sistem otomatis menampilkan blokir `Konflik Kepentingan Diblokir` (tombol Setujui dikunci).
  - Pilih pengajuan Sinta Maharani di panel kiri, periksa bukti referensi & poin terhitung di panel kanan, lalu klik **Setujui**.

### Menit 5–7: Klasemen & Transparansi Reward (`/employee/leaderboard` & `/employee/rewards`)

- Masuk kembali sebagai **Sinta Maharani** (`employee.jabar@area3-demo.invalid`): tunjukkan notifikasi masuk, lonjakan poin terverifikasi yang bersumber dari ledger audit, posisi podium pada **Master Leaderboard** maupun tab kategori, serta kecukupan syarat **Milestone Reward**.

### Menit 7–9: Tata Kelola Admin & Kontrol Management (`Raka Pradipta` & `Nadia Kusuma`)

- Masuk sebagai **Raka Pradipta** (`admin.demo@area3-demo.invalid`): tunjukkan **Ringkasan Operasional**, konfigurasi kompetisi & aturan poin tanpa menulis SQL pada **Kelola Kompetisi**, pengaturan peserta/peran via drawer samping, dan **Jejak Audit**.
- Terakhir masuk sebagai **Nadia Kusuma** (`mgmt.demo@area3-demo.invalid`): tunjukkan **Executive Intelligence Hub** dengan **Regional Executive Scorecards** dan ekspor laporan **CSV** yang aman dari formula injection (serta sifatnya yang murni baca-saja).

### Menit 9–10: Penutup & Sinkronisasi Kebijakan Terbuka

- Tegaskan kembali bahwa angka poin, batas klaim, dan reward saat ini adalah data **demonstrasi sintetis**, lalu arahkan diskusi ke lembar [MENTOR_FEEDBACK_TEMPLATE.md](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/MENTOR_FEEDBACK_TEMPLATE.md) untuk konfirmasi kebijakan resmi Area 3.
