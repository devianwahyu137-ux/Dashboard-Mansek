import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';
const SCREENSHOT_DIR = join(process.cwd(), 'docs', 'v3', 'screenshots', 'sprint-04');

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

test.describe('AREA 3 V3 Sprint 04 — Unified UX, Visuals, Help Center & Responsive Suite', () => {
  test.describe.configure({ mode: 'serial' });

  test('Login editorial layout, illustration pause control & dark mode parity', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login', { waitUntil: 'networkidle' });

    const pauseBtn = page.getByRole('button', { name: /Jeda ilustrasi login/i });
    await expect(pauseBtn).toBeVisible();
    await pauseBtn.click();
    await expect(page.getByRole('button', { name: /Putar ilustrasi login/i })).toBeVisible();

    await page.getByRole('button', { name: /Aktifkan mode gelap/i }).click();
    await assertNoHorizontalOverflow(page, 'login-desktop-dark');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '01-login-editorial-dark.png'),
      fullPage: false,
    });
  });

  test('Employee direct landing, skippable First-Use Guide, single-campaign auto-select & mobile leaderboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'employee.jabar@area3-demo.invalid');
    await expect(page).toHaveURL(/\/employee/);

    // No old Participant/Control switchers anywhere
    await expect(page.getByText(/Beralih ke/i)).toHaveCount(0);

    // First-use guide is visible & skippable
    await expect(page.getByText('Panduan Singkat AREA 3')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'employee-desktop');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '02-employee-home-firstuse.png'),
      fullPage: false,
    });

    await page.getByRole('button', { name: /Lewati panduan singkat/i }).click();
    await expect(page.getByText('Panduan Singkat AREA 3')).toHaveCount(0);

    // Single eligible campaign auto-selection & intact validation on Submission Form
    await page.goto('/employee/submissions/new', { waitUntil: 'networkidle' });
    await expect(page.getByText('Kompetisi Aktif Terpilih')).toBeVisible();
    const titleInput = page.getByLabel(/Judul Pencapaian/i);
    await expect(titleInput).toHaveAttribute('required', '');
    await titleInput.fill('');
    await page.getByRole('button', { name: /Kirim untuk Review/i }).click();
    await expect(page).toHaveURL(/\/employee\/submissions\/new/);

    // Mobile 390px Leaderboard podium + card list
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/employee/leaderboard', { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(page, 'employee-mobile-leaderboard');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '03-employee-leaderboard-mobile.png'),
      fullPage: false,
    });
  });

  test('Multi-module Admin adaptive /home, Help Center, Admin pages & Desktop/Mobile UX', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'admin.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/home/);

    await expect(page.getByText(/Modul 1 · Operasional Wilayah/i)).toBeVisible();
    await expect(page.getByText(/Modul 2 · Kompetisi & Tata Kelola/i)).toBeVisible();
    await expect(page.getByText(/Beralih ke/i)).toHaveCount(0);
    await assertNoHorizontalOverflow(page, 'admin-home-desktop');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '04-home-multirole-admin.png'),
      fullPage: false,
    });

    // Help Center (/guidebook) with actual screenshots & reset onboarding button
    await page
      .getByRole('link', { name: /^Pusat Bantuan$/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/guidebook/);
    await expect(page.getByText('Apa Fungsi Command Center?')).toBeVisible();
    await expect(page.getByText('Panduan Visual Tampilan Command Center')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'guidebook-desktop');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '05-guidebook-help-center.png'),
      fullPage: false,
    });

    // Admin structured configuration without Control Center eyebrow jargon
    await page.goto('/admin/campaigns', { waitUntil: 'networkidle' });
    await expect(page.getByRole('main').getByText('Administrasi Program')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'admin-campaigns-desktop');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '07-admin-campaigns-desktop.png'),
      fullPage: false,
    });

    await page.goto('/admin/participants', { waitUntil: 'networkidle' });
    await expect(page.getByText(/Tambah atau Ubah Peran Pengguna/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /Kelola PIC Command Center/i })).toBeVisible();
  });

  test('Reviewer + PIC multi-module iPad Portrait/Landscape & Mobile queue-to-detail UX', async ({
    page,
  }) => {
    await loginAs(page, 'reviewer.jabar@area3-demo.invalid');
    await expect(page).toHaveURL(/\/home/);
    await expect(page.getByText(/Pusat Tugas Terpadu/i)).toBeVisible();
    await expect(page.getByText(/Modul 1 · Operasional Wilayah/i)).toBeVisible();

    // iPad Portrait (768x1024) on Adaptive Home
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(200);
    await assertNoHorizontalOverflow(page, 'ipad-portrait-home');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '09-ipad-portrait-home.png'),
      fullPage: false,
    });

    // iPad Landscape (1024x768) on Reviewer Master-Detail Queue
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
    await expect(page.getByRole('main').getByText('Verifikasi Pencapaian')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'ipad-landscape-reviewer');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '10-ipad-landscape-reviewer.png'),
      fullPage: false,
    });

    // Mobile (390x844) Reviewer Queue -> Detail navigation
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
    await expect(page.getByRole('link', { name: 'Review', exact: true })).toBeVisible();
    await assertNoHorizontalOverflow(page, 'mobile-reviewer-queue');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '06-reviewer-queue-mobile.png'),
      fullPage: false,
    });

    // Reduced-motion preference toggle accessible in /profile
    await page.goto('/profile', { waitUntil: 'networkidle' });
    await page.getByRole('switch', { name: /Kurangi gerak dekoratif/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
  });

  test('Management adaptive /home, read-only charts interactive filter, and dark theme parity', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'mgmt.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/home/);

    await page.goto('/management', { waitUntil: 'networkidle' });
    await expect(page.getByText('Akses Baca-Saja')).toBeVisible();
    await expect(page.getByRole('link', { name: /Command Center \(Baca-Saja\)/i })).toBeVisible();

    const shareToggle = page.getByRole('button', { name: 'Kontribusi %' }).first();
    if (await shareToggle.isVisible().catch(() => false)) {
      await shareToggle.click();
    }
    await assertNoHorizontalOverflow(page, 'management-desktop');
    await page.screenshot({
      path: join(SCREENSHOT_DIR, '08-management-charts-interactive.png'),
      fullPage: false,
    });
  });
});
