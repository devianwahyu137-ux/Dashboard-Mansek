# VISUAL_MOTION_QA.md — Audit Kualitas Visual, Aset SVG & Gerak (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Arah Desain:** _Corporate Performance Arena_ (Light Mode default + Dark Mode penuh)  
**Paket Tangkapan Layar Final:** `30` PNG diperiksa penuh pada [docs/finalization-v2.1/screenshots/final/](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/screenshots/final/) (`01` s.d. `29` + `24b`).

---

## 1. Inspeksi Visual 30 Layar Final (Light, Dark & Lintas Perangkat)

| Kelompok Layar                     | Nomor Screenshot | Hasil Pemeriksaan Visual                                                                                                                                           |
| :--------------------------------- | :--------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Login**                          | `01`–`03`        | Split dua kolom seimbang, kontras kartu `#173758` & permukaan putih bersih di Light/Dark, notice non-publik jelas, mobile `390px` rapi tanpa scroll berlebih.      |
| **Participant Hub — Beranda**      | `04`–`09`        | Hero `Year-End Championship 2026` proporsional di atas lipatan, `3` kartu kategori dengan ikon konsisten, ringkasan klasemen + reward rapi di Desktop/iPad/Mobile. |
| **Kompetisi, Ajuan & Riwayat**     | `10`–`13`        | Tab & stepper kategori bersih, estimasi poin WIB terpisah jelas dari poin terverifikasi, kartu riwayat menyorot `Perlu Revisi` beserta alasan peninjau.            |
| **Klasemen & Apresiasi Reward**    | `14`–`16`        | Podium emas/perak/perunggu terbaca jelas (`#1` teratas di mobile), penanda seri, serta pemisahan reward berbasis milestone vs peringkat.                           |
| **Reviewer — Pusat Persetujuan**   | `17`–`21`        | Tata letak master-detail split di desktop, antrean kanan menampilkan bukti & aturan terhitung, tablet & mobile menyediakan filter terlipat yang rapi.              |
| **Administrator — Control Center** | `22`–`26`, `24b` | Ringkasan operasional jernih, bar chart Recharts tanpa teks tabrakan, drawer/sheet editor peserta (`24b`), manajemen kompetisi, reward, & laporan berhalaman.      |
| **Management — Executive Hub**     | `27`–`29`        | KPI eksekutif ringkas, Regional Executive Scorecards selaras filter kompetisi/wilayah, dan kontrol laporan murni baca-saja tanpa tombol mutasi admin.              |

---

## 2. Verifikasi Aset Vektor & Perilaku Gerak (Motion System)

- **Keluarga Aset SVG (`28K` alokasi blok, `7` file statis `553B`–`811B`):** Semua elemen `<img aria-hidden="true">` & komponen vektor (`ArenaHeroIllustration`, `LoginArenaIllustration`, `RegionalAccentMark`, `RewardBadgeSvg`) termuat dengan **`0` broken images** across seluruh 85+ sapuan Chromium & WebKit.
- **Lapisan Keamanan Gerak (`src/app/globals.css` & `src/components/arena/illustrations.tsx`):**
  1. CSS `@media (prefers-reduced-motion: reduce)` menonaktifkan transisi/keyframe dekoratif secara otomatis.
  2. Sakelar manual `Kurangi gerak dekoratif` di `/employee/profile` verified mengubah `document.documentElement.dataset.reducedMotion = "true"`.
  3. `ArenaHeroIllustration` mematikan animasi `.arena-orbit` dan `.arena-float` ketika berada di luar viewport (`IntersectionObserver`), tab tersembunyi (`visibilitychange`), atau saat tombol `Jeda animasi dekoratif` aktif. _(Catatan uji skrip: saat berpindah langsung dari penyapuan viewport kecil di mana ilustrasi berstatus `hidden lg:flex`, `data-motion-paused="true"` sudah aktif secara otomatis sebelum klik.)_

---

## 3. Catatan Visual Minor

- Pada tangkapan layar penuh Playwright (`fullPage: true` di mobile `390x844`), bilah navigasi bawah `position: fixed` tergambar pada batas tinggi viewport pertama (`844px`) di atas konten gulir; perilaku di peramban nyata tetap menempel tepat di tepi bawah layar perangkat.
- Beberapa judul klaim sampel bawaan (`seed.sql`) masih menyimpan sufiks `(Demo)` di kolom judul database agar transparan sebagai data sintetis; antarmuka UI aplikasi sudah membersihkan label teknis internal (`Point Ledger`, `Workspace Aktif`) menjadi bahasa Indonesia yang ramah pengguna.
