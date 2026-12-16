import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';
const SCREENSHOT_DIR = join(process.cwd(), 'docs', 'v3', 'screenshots', 'sprint-03');

mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function loginAs(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Email Korporat/i).fill(email);
  await page.getByLabel('Kata Sandi', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /Masuk ke Portal/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `Horizontal overflow at ${contextLabel}: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
  ).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

async function takeCleanScreenshot(page: Page, filename: string, extraDelayMs = 200) {
  await page.evaluate(() => {
    const dismissBtns = document.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Tutup notifikasi"]',
    );
    dismissBtns.forEach((btn) => btn.click());
  });
  await page.waitForTimeout(extraDelayMs);
  await page.screenshot({
    path: join(SCREENSHOT_DIR, filename),
    fullPage: false,
  });
}

test.describe('AREA 3 V3 Sprint 03 — Command Center & Feature Parity E2E', () => {
  test.describe.configure({ mode: 'serial' });

  test('pure EMPLOYEE cannot access Command Center and Gamification stays functional', async ({
    page,
  }) => {
    await loginAs(page, 'employee.jabar@area3-demo.invalid');
    await expect(page).toHaveURL(/\/employee/);

    // No operational Command Center link exposed to pure Employee
    await expect(page.getByRole('link', { name: /Command Center/i })).toHaveCount(0);

    // Gamification regression check across employee pages
    for (const path of [
      '/employee',
      '/employee/campaigns',
      '/employee/leaderboard',
      '/employee/submissions',
    ]) {
      await page.goto(path, { waitUntil: 'networkidle' });
      await expect(page).toHaveURL(new RegExp(path));
    }

    // Direct navigation fails closed to /unauthorized
    await page.goto('/command-center', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/unauthorized/);
  });

  test('MANAGEMENT user gets strictly read-only monitoring view across Command Center', async ({
    page,
  }) => {
    await loginAs(page, 'mgmt.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/management/);

    await page
      .getByRole('link', { name: /^Command Center$/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/command-center/);

    await expect(page.getByText('Mode Pantau Baca-Saja')).toBeVisible();
    await expect(page.getByRole('button', { name: /Tambah Kegiatan/i })).toHaveCount(0);

    await page.getByRole('tab', { name: /Kegiatan/i }).click();
    await expect(page.getByRole('button', { name: /Urutkan Prioritas/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Ubah status Jabar Juara/i })).toHaveCount(0);

    await page.getByRole('tab', { name: /Performa/i }).click();
    await expect(page.getByRole('button', { name: /Atur Target Margin/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Simpan Rekap/i })).toHaveCount(0);
  });

  test('PIC user sees Command Center in sidebar without forced hub switch and respects scope boundary', async ({
    page,
  }) => {
    await loginAs(page, 'reviewer.jabar@area3-demo.invalid');
    await page.goto('/command-center', { waitUntil: 'networkidle' });

    await expect(page.getByText('PIC Operasional')).toBeVisible();
    await page.getByRole('tab', { name: /Kegiatan/i }).click();

    // Scoped PIC on Jabar Juara can edit Jabar scope, never Jateng DIY or Admin Create
    await expect(
      page.getByRole('button', { name: /Ubah status Jabar Juara/i }).first(),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Ubah status Jateng DIY/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Tambah Kegiatan/i })).toHaveCount(0);
  });

  test('ADMIN full feature parity walkthrough + Standard/Command View + multi-viewport screenshots', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'admin.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/admin/);

    await page
      .getByRole('link', { name: /^Command Center$/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/command-center/);

    // 1. Ringkasan Tab
    await expect(page.getByText('Executive Scorecard Operasional')).toBeVisible();
    await expect(page.getByText('Performance Monitor (4 KPI Utama Area 3)')).toBeVisible();
    await expect(page.getByText('Priority Alerts Operasional')).toBeVisible();
    await expect(page.getByText('Deadline Radar Terdekat')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop-1440-ringkasan');
    await takeCleanScreenshot(page, '01-desktop-standard-ringkasan.png');

    // 2. Kegiatan Tab (Matrix search, filter, sort, create, detail sheet, status update, archive)
    await page.getByRole('tab', { name: /Kegiatan/i }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop-1440-kegiatan');
    await takeCleanScreenshot(page, '02-desktop-standard-kegiatan-matrix.png');

    // Create temporary synthetic test activity, verify persistence, then archive it cleanly
    const tempTitle = `Program Uji E2E Sprint 03 (${Date.now()})`;
    await page.getByRole('button', { name: /Tambah Kegiatan/i }).click();
    await page.getByLabel(/Judul Program \/ Kegiatan/i).fill(tempTitle);
    await page.getByLabel(/Label Tenggat/i).fill('24 Des 2026');
    await page.getByLabel(/Tanggal Tenggat \(WIB\)/i).fill('2026-12-24');
    await page.getByLabel(/PIC Operasional/i).fill('Tim Uji Sintetis');
    await page.getByLabel(/Next Action/i).fill('Verifikasi tampilan matriks dan detail sheet.');
    await page.getByRole('button', { name: /Buat Kegiatan/i }).click();

    await expect(page.getByRole('button', { name: tempTitle }).first()).toBeVisible();

    // Update Jabar scope status via Quick Popover on newly created program
    await page
      .getByRole('button', { name: `Ubah status Jabar Juara untuk ${tempTitle}` })
      .first()
      .click();
    await page.getByRole('button', { name: 'Disetujui', exact: true }).click();
    await page.getByLabel(/Catatan Tindak Lanjut/i).fill('Verifikasi status E2E berhasil');
    await page.getByRole('button', { name: /Simpan Status/i }).click();

    // Reload to verify real DB persistence
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: /Kegiatan/i }).click();
    await page.getByLabel(/Cari kegiatan Command Center/i).fill(tempTitle);
    await expect(page.getByRole('button', { name: tempTitle }).first()).toBeVisible();

    // Open Detail Sheet, record Evidence Reference, verify Status History, then Archive cleanup
    await page.getByRole('button', { name: tempTitle }).first().click();
    await expect(page.getByText(/Riwayat Perubahan Status/i)).toBeVisible();
    await expect(page.getByText(/Verifikasi status E2E berhasil/i)).toBeVisible();

    await page.getByPlaceholder(/Kode \/ judul referensi dokumen/i).fill('MOM-E2E-SPRINT03');
    await page.getByRole('button', { name: /^Catat$/i }).click();
    await expect(page.getByText('MOM-E2E-SPRINT03')).toBeVisible();

    await page.getByRole('button', { name: /^Arsipkan$/i }).click();
    await page.getByRole('button', { name: /Ya, Arsipkan/i }).click();
    await expect(page.getByRole('button', { name: tempTitle })).toHaveCount(0);
    await page.getByLabel(/Cari kegiatan Command Center/i).fill('');

    // Verify Priority Reorder UI toggle & touch Up/Down controls
    await page.getByRole('button', { name: /Urutkan Prioritas/i }).click();
    await expect(page.getByRole('button', { name: /Simpan Urutan Prioritas/i })).toBeVisible();
    await page.getByRole('button', { name: /Batal Urut/i }).click();

    // Verify KPI Export endpoint works as ADMIN (200 JSON)
    const exportResp = await page.request.get('/api/command-center/kpi-export');
    expect(exportResp.status()).toBe(200);
    const exportJson = (await exportResp.json()) as {
      timezone?: string;
      snapshots?: unknown[];
    };
    expect(exportJson.timezone).toBe('Asia/Jakarta');
    expect(Array.isArray(exportJson.snapshots)).toBe(true);

    // 3. Performa Tab
    await page.getByRole('tab', { name: /Performa/i }).click();
    await expect(page.getByText(/Tabel Perbandingan 3 Wilayah & Target/i)).toBeVisible();
    await expect(page.getByText(/Rekap & Snapshot KPI Bulanan/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop-1440-performa');
    await takeCleanScreenshot(page, '03-desktop-standard-performa-kpi.png');

    // Test Quick Edit KPI Dialog + Margin Target Dialog + Snapshot capture & delete cleanup
    await page.getByRole('button', { name: /Atur Target Margin/i }).click();
    await expect(page.getByText(/Atur Target Bulanan Pre Eligible Margin/i)).toBeVisible();
    await page.getByRole('button', { name: /^Batal$/i }).click();

    const snapNote = `Snapshot Uji E2E ${Date.now()}`;
    await page.getByLabel(/Catatan Rekap/i).fill(snapNote);
    await page.getByRole('button', { name: /Simpan Rekap/i }).click();
    await expect(page.getByText(snapNote)).toBeVisible();
    await page
      .getByRole('button', { name: /^Hapus$/i })
      .first()
      .click();
    await page.getByRole('button', { name: /Ya, Hapus/i }).click();

    // 4. Agenda Tab (Deadline Radar + SKB 3 Menteri Holidays)
    await page.getByRole('tab', { name: /Agenda/i }).click();
    await expect(page.getByText(/Deadline Radar & Kalender Operasional/i)).toBeVisible();
    await page.getByLabel(/Pilih bulan Radar/i).fill('2026-12');
    await expect(page.getByText(/Hari Natal/i).first()).toBeVisible();
    await page.getByRole('button', { name: /1 Minggu \(1W\)/i }).click();
    await page.getByRole('button', { name: /1 Bulan \(1M\)/i }).click();
    await assertNoHorizontalOverflow(page, 'desktop-1440-agenda');
    await takeCleanScreenshot(page, '04-desktop-standard-agenda-radar.png');

    // 5. Tools & Pengaturan Tab (Presets, MORMEET, Privacy, Watermark, Guidebook, Governance)
    await page.getByRole('tab', { name: /Tools & Pengaturan/i }).click();
    await expect(page.getByText(/User Guidebook Command Center Area 3/i)).toBeVisible();
    await expect(page.getByText(/Transparansi Fitur Legacy/i)).toBeVisible();
    await expect(page.getByText(/Kelola Izin PIC Wilayah Command Center/i)).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop-1440-tools');
    await takeCleanScreenshot(page, '05-desktop-standard-tools-guidebook.png');

    // Test Guidebook Chapter Switching & Workspace Preset Save/Delete + Import Validation Preview
    await page.getByRole('button', { name: /3\. Rumus 4 KPI/i }).click();
    await expect(page.getByText(/rata-rata aritmetika tanpa bobot/i)).toBeVisible();

    await page.getByPlaceholder(/Nama preset baru/i).fill('Preset E2E Sementara');
    await page.getByRole('button', { name: /Simpan Preset Saat Ini/i }).click();
    await expect(page.getByText('Preset E2E Sementara')).toBeVisible();
    await page.getByRole('button', { name: /Hapus preset Preset E2E Sementara/i }).click();

    await page.getByLabel(/Tempel JSON Ekspor \/ Legacy Command Center/i).fill(
      JSON.stringify({
        schema: 'area3-collab-pilot-v1',
        outbox: [],
        rows: [
          ['Mass to Pareto (Demo)', [0, null, null, null, null], 'Rutin', '—', 'Follow up', 'hnw'],
        ],
      }),
    );
    await page.getByRole('button', { name: /Pratinjau & Validasi/i }).click();
    await expect(page.getByText(/1 duplikat dilewati/i)).toBeVisible();

    // Test MORMEET & Privacy Veil & Watermark toggles
    await page.getByRole('button', { name: /Tampilkan Banner MORMEET/i }).click();
    await expect(page.getByText('MORMEET AREA 3')).toBeVisible();
    await page.getByRole('button', { name: /Watermark: Nonaktif/i }).click();
    await expect(page.getByLabel(/Intensitas/i)).toBeVisible();
    await page.getByRole('button', { name: /Watermark: Aktif/i }).click();
    await page.getByRole('button', { name: /Sembunyikan Banner MORMEET/i }).click();

    await page.getByRole('button', { name: /Aktifkan Privasi Layar/i }).click();
    await expect(page.getByRole('dialog', { name: /Mode Privasi Layar Aktif/i })).toBeVisible();
    await page.getByRole('button', { name: /Tampilkan Kembali Command Center/i }).click();

    // 6. Command View Mode (Desktop Fullscreen Layout)
    await page
      .getByRole('button', { name: /Command View/i })
      .first()
      .click();
    await expect(page.getByLabel('Command View Operasional')).toBeVisible();
    await expect(page.getByText('Mission Control Matrix (Live Sync)')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop-1440-command-view');
    await takeCleanScreenshot(page, '06-desktop-command-view.png');
    await page
      .getByRole('button', { name: /Standard View/i })
      .first()
      .click();

    // 7. iPad Landscape (1024x768)
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.getByRole('tab', { name: /Kegiatan/i }).click();
    await assertNoHorizontalOverflow(page, 'ipad-landscape-1024');
    await takeCleanScreenshot(page, '07-ipad-landscape-matrix.png');

    // 8. iPad Portrait (768x1024)
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.getByRole('tab', { name: /Agenda/i }).click();
    await assertNoHorizontalOverflow(page, 'ipad-portrait-768');
    await takeCleanScreenshot(page, '08-ipad-portrait-radar.png');

    // 9. Mobile (390x844) — Cards Matrix + Detail Sheet + Drawer + 320px Zero Overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: /Kegiatan/i }).click();
    await expect(page.getByRole('button', { name: /^Detail$/i }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'mobile-390-matrix');
    await takeCleanScreenshot(page, '09-mobile-matrix-cards.png');

    await page
      .getByRole('button', { name: /^Detail$/i })
      .first()
      .click();
    await expect(page.getByText(/Status per Cakupan/i)).toBeVisible();
    await takeCleanScreenshot(page, '10-mobile-program-detail-sheet.png', 400);

    // Ultra-narrow mobile check (320x568)
    await page.setViewportSize({ width: 320, height: 568 });
    await page.keyboard.press('Escape');
    await assertNoHorizontalOverflow(page, 'mobile-320-matrix');
  });
});
