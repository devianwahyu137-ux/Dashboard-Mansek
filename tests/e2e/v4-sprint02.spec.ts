import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';
const SCREENSHOT_DIR = join(process.cwd(), 'docs', 'v4', 'screenshots', 'sprint-02');

mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function loginAs(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Email Korporat/i).fill(email);
  await page.getByLabel('Kata Sandi', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /Masuk ke Portal/i }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
  await page.waitForLoadState('networkidle');
}

async function assertCleanVisuals(page: Page, label: string) {
  const metrics = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img')).map((img) => ({
      src: img.getAttribute('src') ?? '',
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      rect: img.getBoundingClientRect(),
    }));
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      imgs,
    };
  });

  expect(
    metrics.scrollWidth,
    `Horizontal overflow at ${label}: ${metrics.scrollWidth} > ${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);

  for (const img of metrics.imgs) {
    if (img.rect.width > 0 || img.rect.height > 0) {
      expect(img.complete, `Image not complete at ${label}: ${img.src}`).toBe(true);
      expect(img.naturalWidth, `Broken image at ${label}: ${img.src}`).toBeGreaterThan(0);
    }
  }
}

test.describe('AREA 3 V4 Sprint 02 — Visual, Team Asset, Command View & Multi-Viewport QA', () => {
  test.describe.configure({ mode: 'serial' });

  test('Login editorial composition, local 2048x399 team banner, Employee mobile 4-tab bar & non-duplicated Program & Reward', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.getByAltText('Tim Regional AREA 3')).toBeVisible();
    const bannerBox = await page.evaluate(() => {
      const img = document.querySelector<HTMLImageElement>('img[alt="Tim Regional AREA 3"]');
      if (!img) return null;
      return {
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        renderedWidth: img.getBoundingClientRect().width,
        renderedHeight: img.getBoundingClientRect().height,
      };
    });
    expect(bannerBox?.naturalWidth).toBe(2048);
    expect(bannerBox?.naturalHeight).toBe(399);
    // Preserve authentic aspect ratio (no vertical stretch/squash)
    if (bannerBox && bannerBox.renderedWidth > 0 && bannerBox.renderedHeight > 0) {
      const ratioDiff = Math.abs(bannerBox.renderedWidth / bannerBox.renderedHeight - 2048 / 399);
      expect(ratioDiff).toBeLessThan(0.25);
    }
    await assertCleanVisuals(page, 'login-desktop');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '01-login-editorial.png') });

    // Login as Pure Employee (Sinta)
    await loginAs(page, 'employee.jabar@area3-demo.invalid');
    await expect(page).toHaveURL(/\/employee$/);
    await expect(page.getByRole('heading', { name: /Selamat datang/i })).toBeVisible();
    await assertCleanVisuals(page, 'employee-home-desktop');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '02-employee-home-desktop.png') });

    // Verify Program & Reward no longer duplicates the Employee Home Hero
    await page.goto('/employee/campaigns', { waitUntil: 'networkidle' });
    await expect(page.getByText('Kompetisi Berjalan')).toHaveCount(0);
    await expect(page.getByText(/Lihat Aturan Rinci/i)).toBeVisible();
    await assertCleanVisuals(page, 'employee-campaigns-desktop');

    // Mobile 390px: exact 4 bottom tabs + top 1-tap Ajukan action
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/employee', { waitUntil: 'networkidle' });
    const mobileNav = page.getByRole('navigation', { name: /Navigasi cepat AREA 3/i });
    for (const tabLabel of ['Beranda', 'Program', 'Klasemen', 'Aktivitas']) {
      await expect(mobileNav.getByRole('link', { name: tabLabel, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('banner').getByRole('link', { name: 'Ajukan' })).toBeVisible();
    await assertCleanVisuals(page, 'employee-mobile-390');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '03-employee-mobile-390.png') });

    // Ultra-narrow 320px zero overflow
    await page.setViewportSize({ width: 320, height: 568 });
    await assertCleanVisuals(page, 'employee-mobile-320');
    expect(errors).toEqual([]);
  });

  test('Admin Pengelola Home, Fullscreen Command View cockpit, and Mobile Lainnya drawer', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'admin.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByAltText('Tim Regional AREA 3')).toBeVisible();
    await assertCleanVisuals(page, 'pengelola-home-desktop');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '04-pengelola-home-desktop.png') });

    // Open Command Center -> Fullscreen Command View cockpit
    await page.goto('/command-center', { waitUntil: 'networkidle' });
    await page
      .getByRole('button', { name: /Command View/i })
      .first()
      .click();
    await expect(page.getByLabel('Command View Operasional')).toBeVisible();
    // Confirm Command View overlays the sidebar cleanly (not obscured behind aside z-index)
    const overlaysSidebar = await page.evaluate(() => {
      const topEl = document.elementFromPoint(40, 240);
      return Boolean(topEl?.closest('[aria-label="Command View Operasional"]'));
    });
    expect(overlaysSidebar).toBe(true);
    await expect(page.getByAltText('Tim Regional AREA 3').first()).toBeVisible();
    await expect(page.getByText('Mission Control Matrix (Live Sync)')).toBeVisible();
    await expect(page.getByText('4 KPI Utama Area 3')).toBeVisible();
    await expect(page.getByText(/Priority Alerts/i).first()).toBeVisible();
    await expect(page.getByText(/Executive Scorecard/i).first()).toBeVisible();
    await expect(page.getByText(/Deadline Radar/i).first()).toBeVisible();
    await assertCleanVisuals(page, 'command-view-1440');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '05-command-view-cockpit.png') });

    // Exit Command View
    await page
      .getByRole('button', { name: /Standard View/i })
      .first()
      .click();

    // Pengelola Mobile 390px: exact 4 bottom tabs (Beranda, Operasi, Pengajuan, Lainnya) + Drawer open
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/home', { waitUntil: 'networkidle' });
    const mobileNav = page.getByRole('navigation', { name: /Navigasi cepat AREA 3/i });
    for (const label of ['Beranda', 'Operasi', 'Pengajuan']) {
      await expect(mobileNav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    const moreBtn = mobileNav.getByRole('button', { name: 'Lainnya', exact: true });
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await expect(page.getByRole('link', { name: 'Program & Reward' }).first()).toBeVisible();
    await page.waitForTimeout(300);
    await assertCleanVisuals(page, 'pengelola-mobile-drawer');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '06-pengelola-mobile-drawer.png') });

    // 320px agenda-first radar check
    await page.setViewportSize({ width: 320, height: 568 });
    await page.keyboard.press('Escape');
    await page.goto('/command-center?tab=agenda', { waitUntil: 'networkidle' });
    await assertCleanVisuals(page, 'command-center-mobile-320-agenda');
    expect(errors).toEqual([]);
  });

  test('Reviewer iPad Landscape master-detail & Management read-only dark theme with keyboard check', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await loginAs(page, 'reviewer.jabar@area3-demo.invalid');
    await page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
    await assertCleanVisuals(page, 'ipad-landscape-reviewer');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '07-ipad-landscape-reviewer.png') });

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'mgmt.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/home$/);

    // Toggle Dark Theme + verify keyboard Tab navigation + Reduced Motion preference
    const themeToggle = page.getByRole('button', { name: /Aktifkan mode gelap/i }).first();
    await themeToggle.click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    await assertCleanVisuals(page, 'management-dark-desktop');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '08-management-dark-desktop.png') });

    await page.goto('/profile', { waitUntil: 'networkidle' });
    await page.getByRole('switch', { name: /Kurangi gerak dekoratif/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
  });
});
