# PERFORMANCE_REPORT.md — Pengukuran Kinerja & Optimasi (Sprint 05)

**Tanggal Uji:** 2026-12-15 (WIB)  
**Lingkungan:** Next.js `16.5.1` (`next start -p 3100`, produksi lokal) + OrbStack PostgreSQL 17 (macOS arm64, data sintetis).

---

## 1. Optimasi yang Diterapkan

1. **Deduplikasi Otorisasi Per-Request (`src/features/auth/server.ts`):** `getSessionUser()` dibungkus `React.cache()`, menghilangkan `2–4x` query berulang `auth.getUser()`, `profiles`, dan `user_roles` per permintaan halaman.
2. **Penghitungan Tab Antrean Reviewer Tanpa Tarik Seluruh Baris (`src/features/governance/server.ts`):** `getReviewerQueue()` kini menggunakan 3 query `count: 'exact', head: true` paralel alih-alih menarik seluruh tabel `submissions` ke memori Node.
3. **Indeks & Pushdown Filter SQL (Sprint 04):** Indeks pelaporan & buku besar (`202612150002`) serta pushdown filter tanggal WIB di `getReportingData`.

---

## 2. Pengukuran Aktual (Browser & PostgreSQL)

### A. Metrik Navigasi Browser (Headless Chromium, `1440x900`)

| Rute                    |  TTFB  | DOM Interactive |  FCP   | Load Complete |
| :---------------------- | :----: | :-------------: | :----: | :-----------: |
| `/login`                | 170 ms |     491 ms      | 512 ms |    572 ms     |
| `/employee`             | 99 ms  |     375 ms      | 132 ms |    375 ms     |
| `/employee/leaderboard` | 108 ms |     270 ms      | 140 ms |    271 ms     |
| `/reviewer/queue`       | 109 ms |     274 ms      | 152 ms |    274 ms     |
| `/admin`                | 58 ms  |     186 ms      | 88 ms  |    186 ms     |
| `/admin/reports`        | 74 ms  |     164 ms      | 100 ms |    178 ms     |

### B. Kueri Database & Ukuran Bundle Klien

- **`EXPLAIN ANALYZE public.get_campaign_leaderboard(...)`:** Planning `0.124 ms`, Execution **`21.631 ms`**.
- **Ukuran Total `.next/static/chunks`:** `1,6 MB` (chunk JS terbesar `394 KB`, CSS `71 KB`).
- _Catatan:_ Lighthouse CLI tidak terpasang pada workstation ini, sehingga skor Lighthouse dan uji beban multi-ribu baris dijadwalkan saat staging resmi tersedia.
