# PERFORMANCE_REPORT.md — Bundel Produksi, Waktu Muat & Optimasi Kueri (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Lingkungan Pengukuran:** Build produksi Next.js `16.5.1` (`next start` lokal Apple Silicon, Node.js `v26.3.0`), PostgreSQL 17 lokal, Playwright Headless Chromium (`1440x900`).  
**Catatan Tooling:** `lighthouse` CLI dan `vercel` CLI tidak terpasang di workstation; seluruh metrik web diambil via Browser Navigation & Performance Paint/Layout-Shift Observer API pada build produksi lokal terpanaskan.

---

## 1. Ukuran Bundel Produksi & Aset Vektor (`npm run build`)

- **Kompilasi Rute:** `30` entri kompilasi (`29` rute halaman/API + `/_not-found`) + `Proxy`.
- **Total Direktori Chunk Statis (`.next/static/chunks/`):** **`1,7M`** (`0` secret di bundel).
- **Chunk Terbesar:** `399K`, `229K`, `146K`, `136K`, `110K`, `78K`, CSS global `74K`, `45K`, `36K` (memuat runtime Next/React, Radix UI, dan Recharts).
- **Aset Vektor Lokal (`public/illustrations/`):** **`28K` alokasi blok (`7` file SVG mentah total `~4,8 KB`: `553B`–`811B` per file)** — nol beban gambar raster berat atau pustaka animasi tambahan.

---

## 2. Pengukuran Latensi Rute Terautentikasi (Lab Lokal — Chromium `1440x900`)

| Rute                    | TTFB (ms) | DOM Interactive (ms) | FCP (ms) | LCP (ms) | CLS | Load Complete (ms) |
| :---------------------- | --------: | -------------------: | -------: | -------: | :-: | -----------------: |
| `/login`                |       `7` |                 `22` |     `44` |     `44` | `0` |               `25` |
| `/employee`             |     `128` |                `375` |    `168` |    `496` | `0` |              `376` |
| `/employee/leaderboard` |      `54` |                `139` |     `80` |    `428` | `0` |              `139` |
| `/reviewer/queue`       |      `45` |                `158` |     `68` |    `412` | `0` |              `159` |
| `/admin`                |      `63` |                `147` |     `92` |    `444` | `0` |              `148` |
| `/admin/reports`        |      `69` |                `178` |    `104` |    `488` | `0` |              `179` |
| `/management`           |      `91` |                `195` |    `120` |    `468` | `0` |              `196` |
| `/management/reports`   |      `46` |                `151` |     `76` |    `412` | `0` |              `151` |

- **Semua rute mencatat `CLS = 0`**, `FCP <= 168 ms`, dan `LCP < 500 ms` di lingkungan lab lokal terpanaskan.
- **Kecepatan Alur Inti (Uji E2E Skenario A & B):** Alur submit pencapaian sederhana `1.980 ms` dan keputusan approval Reviewer `1.650 ms` (sudah termasuk pembaruan RSC & kueri DB).

---

## 3. Optimasi yang Diterapkan pada Sprint 02–03

1. **Hapus Kueri Ganda di Server Components (`employee/campaigns/[id]` & `management/page`):**
   - Detail kompetisi tidak lagi memanggil `getEmployeeCatalogData()` dua kali pada permintaan yang sama.
   - Ringkasan eksekutif Management menghapus duplikasi pembacaan laporan awal dan memanfaatkan satu paket data terkoordinasi.
2. **Struktur Lookup `O(1)` (`RewardAssignmentForm`):** Mengganti pencarian array bersarang `O(N*M)` dengan `Map` pada penugasan reward Admin.
3. **Efisiensi Grafik & Aset SVG:** Menggunakan 7 SVG statis ringan (`< 1 KB/file`), CSS `transform`/`opacity` GPU-friendly, serta jeda otomatis animasi Hero via `IntersectionObserver` dan `visibilitychange`.
4. **Pembatasan Kueri Laporan:** Ekspor CSV (`reporting/server.ts`) dan tampilan laporan memakai paginasi antarmuka serta batas aman kueri (`1.000` baris pada dataset demonstrasi).

> [!NOTE]
> Angka lab berasal dari workstation lokal dengan dataset sintetis (`6` akun, `1` kompetisi demo aktif). Uji beban skala besar (`500+` peserta / `5.000+` transaksi ledger) serta skor Lighthouse di jaringan cloud produksi (`Vercel` + `Supabase Cloud`) belum diukur.
