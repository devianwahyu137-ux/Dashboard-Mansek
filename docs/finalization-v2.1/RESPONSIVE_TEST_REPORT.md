# RESPONSIVE_TEST_REPORT.md — Uji Matriks Lintas Perangkat & Zoom (V2.1 Sprint 03)

**Proyek:** AREA 3 — Performance & Rewards Hub  
**Metode:** Pengujian browser Playwright (Chromium & WebKit ter-emulasi di macOS) terhadap build produksi Next.js `16.5.1` (`http://127.0.0.1:3109`).  
**Batasan Kejujuran:** Seluruh pengujian iPhone dan iPad memakai **emulasi viewport Playwright (Chromium & WebKit)**, bukan perangkat keras fisik iPhone atau iPad.

---

## 1. Cakupan Matriks Pengujian Final

### A. Chromium — Sapuan Penuh `19` Viewport x `4` Rute Utama (`76` Uji)

Rute yang disapu pada setiap ukuran layar (`/employee`, `/employee/leaderboard`, `/employee/submissions/new`, `/employee/rewards`):

- **Mobile (5 viewport):** `320x568`, `360x800`, `375x812`, `390x844`, `430x932`
- **Tablet / iPad Portrait (4 viewport):** `768x1024`, `820x1180`, `834x1194`, `1024x1366`
- **Tablet / iPad Landscape (4 viewport):** `1024x768`, `1180x820`, `1194x834`, `1366x1024`
- **Desktop & Ultrawide (6 viewport):** `1280x720`, `1366x768`, `1440x900`, `1536x960`, `1920x1080`, `2560x1440`

**Hasil Chromium (`76/76` Lulus):**

- **`0` overflow horizontal** (`chromiumOverflows: 0`)
- **`0` gambar/SVG rusak** (`brokenImages: 0`)
- **`0` kesalahan struktur heading/landmark** (`hasMain: true`, `h1Count === 1`, `emptyButtons: 0`)

### B. Emulasi WebKit (`9` Uji Lintas Ukuran Kunci)

Diukur pada `wk-390` (`390x844`), `wk-768` (`768x1024`), dan `wk-1440` (`1440x900`) untuk `/employee`, `/employee/leaderboard`, dan `/employee/submissions/new`:

- **`9/9` Lulus:** **`0` overflow horizontal**, **`0` gambar rusak**.

### C. Pengujian Zoom Browser (`1440x900` pada `/employee`)

- **`100%`:** `overflow: false`
- **`125%`:** `overflow: false`
- **`200%`:** `overflow: false`

---

## 2. Verifikasi Visual Tata Letak per Kelas Perangkat (30 Screenshot Final)

Diperiksa secara visual pada paket [docs/finalization-v2.1/screenshots/final/](file:///Users/devianwahyu/Dashboard%20Mansek/docs/finalization-v2.1/screenshots/final/):

- **Desktop (`1440x900`):** Sidebar kiri kolapsibel rapi, kontainer adaptif `max-w-[1600px]`, split master-detail Reviewer nyaman, tabel Admin/Management terstruktur bersama grafik `ComparisonBarChart` tanpa label terpotong.
- **iPad Portrait (`768x1024`) & Landscape (`1024x768`–`1180x820`):** Rel ikon ringkas (`< lg`) dengan drawer header atau sidebar penuh di lanskap, filter antrean Reviewer terlipat rapi, kartu ringkas Management terbaca seimbang.
- **Mobile (`390x844`):** Header ringkas, bottom navigation `5` tujuan (`Beranda`, `Kompetisi`, `+ Ajukan`, `Klasemen`, `Aktivitas`), urutan podium `#1` di atas `#2`/`#3`, form ajuan satu kolom ergonomis. _(Catatan teknis screenshot: tangkapan layar penuh `fullPage: true` Playwright merender elemen `position: fixed` bottom-nav pada posisi ketinggian viewport `844px`, sedangkan pada interaksi gulir nyata tetap menempel rapi di tepi bawah layar.)_
