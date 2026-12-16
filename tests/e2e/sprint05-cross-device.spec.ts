import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';
const SCREENSHOT_DIR = join(process.cwd(), 'docs', 'v3', 'screenshots', 'sprint-05');

mkdirSync(SCREENSHOT_DIR, { recursive: true });

const WIDTH_MATRIX = [
  { label: 'w320', width: 320, height: 568 },
  { label: 'w390', width: 390, height: 844 },
  { label: 'w430', width: 430, height: 932 },
  { label: 'w768', width: 768, height: 1024 },
  { label: 'w834', width: 834, height: 1194 },
  { label: 'w1024', width: 1024, height: 768 },
  { label: 'w1280', width: 1280, height: 800 },
  { label: 'w1440', width: 1440, height: 900 },
  { label: 'w1920', width: 1920, height: 1080 },
] as const;

async function loginAs(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Email Korporat/i).fill(email);
  await page.getByLabel('Kata Sandi', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /Masuk ke Portal/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.waitForLoadState('networkidle');
}

async function auditViewport(page: Page, label: string, allowLogin = false) {
  await page.waitForTimeout(150);
  if (!allowLogin) {
    expect(page.url(), `Unexpected redirect to /login at ${label}`).not.toContain('/login');
  }
  const metrics = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    const brokenImages = imgs.filter((img) => img.complete && img.naturalWidth === 0).length;
    const nav = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined;
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      brokenImages,
      domReadyMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
    };
  });

  expect(metrics.brokenImages, `Broken images at ${label}`).toBe(0);
  expect(
    metrics.scrollWidth,
    `Horizontal overflow at ${label}: ${metrics.scrollWidth} > ${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);

  return metrics;
}

test.describe('AREA 3 V3 Sprint 05 — Cross-Device, Dual-Engine & Performance Matrix', () => {
  test('All 9 widths (320-1920px), both themes, keyboard focus & performance across Command Center and Gamification', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(`${page.url()} :: ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
    });

    // 1. Login across representative small & large widths + keyboard Tab check
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/login', { waitUntil: 'networkidle' });
    await auditViewport(page, `${browserName}-login-320`, true);

    await page.getByLabel(/Email Korporat/i).focus();
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    expect(['A', 'BUTTON', 'INPUT']).toContain(focusedTag);

    // 2. Employee sweeps (320, 390, 430, 834, 1440)
    await loginAs(page, 'employee.jabar@area3-demo.invalid');
    await expect(page).toHaveURL(/\/employee/);
    for (const vp of [WIDTH_MATRIX[0], WIDTH_MATRIX[1], WIDTH_MATRIX[2], WIDTH_MATRIX[4]]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/employee', { waitUntil: 'networkidle' });
      await auditViewport(page, `${browserName}-employee-${vp.label}`);
    }

    if (browserName === 'chromium') {
      await page.setViewportSize({ width: 430, height: 932 });
      await page.goto('/employee', { waitUntil: 'networkidle' });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '01-mobile-430-employee.png') });

      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto('/employee/submissions/new', { waitUntil: 'networkidle' });
      await auditViewport(page, `${browserName}-employee-submit-320`);
      await page.screenshot({ path: join(SCREENSHOT_DIR, '02-mobile-320-submit.png') });
    }

    // 3. Reset cookies -> Admin sweeps across remaining widths (768, 834, 1024, 1280, 1440, 1920) + Dark mode
    await page.context().clearCookies();
    await loginAs(page, 'admin.demo@area3-demo.invalid');
    await expect(page).toHaveURL(/\/home/);
    await expect(page.getByText(/Beranda Pengelola/i).first()).toBeVisible();

    const perfReadings: Array<{ route: string; domReadyMs: number | null; loadMs: number | null }> =
      [];

    for (const route of ['/home', '/command-center', '/admin/campaigns', '/guidebook']) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route, { waitUntil: 'networkidle' });
      const stats = await auditViewport(page, `${browserName}-${route}-1440`);
      perfReadings.push({ route, domReadyMs: stats.domReadyMs, loadMs: stats.loadMs });
    }

    // Test iPad Air Portrait (834px), iPad Landscape (1024px), Laptop (1280px), Desktop (1920px)
    for (const vp of [
      WIDTH_MATRIX[3],
      WIDTH_MATRIX[4],
      WIDTH_MATRIX[5],
      WIDTH_MATRIX[6],
      WIDTH_MATRIX[8],
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/command-center', { waitUntil: 'networkidle' });
      await auditViewport(page, `${browserName}-cc-${vp.label}`);
    }

    if (browserName === 'chromium') {
      await page.setViewportSize({ width: 834, height: 1194 });
      await page.goto('/command-center', { waitUntil: 'networkidle' });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '03-ipad-834-command-center.png') });

      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto('/command-center', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Command View/i }).click();
      await auditViewport(page, `${browserName}-cc-commandview-1920`);
      await page.screenshot({ path: join(SCREENSHOT_DIR, '04-desktop-1920-command-view.png') });

      // Dark mode Management executive check
      await page.context().clearCookies();
      await loginAs(page, 'mgmt.demo@area3-demo.invalid');
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/management', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Aktifkan mode gelap/i }).click();
      await auditViewport(page, `${browserName}-management-dark-1440`);
      await page.screenshot({ path: join(SCREENSHOT_DIR, '05-management-1440-dark.png') });
    }

    if (browserName === 'webkit') {
      await page.setViewportSize({ width: 834, height: 1194 });
      await page.goto('/home', { waitUntil: 'networkidle' });
      await auditViewport(page, 'webkit-home-834');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '06-webkit-834-home.png') });
    }

    console.info(`[PERF ${browserName}] ${JSON.stringify(perfReadings)}`);
    expect(consoleErrors, `Console errors (${browserName})`).toEqual([]);
    expect(pageErrors, `Page errors (${browserName})`).toEqual([]);
    expect(serverErrors, `Server 5xx (${browserName})`).toEqual([]);
  });
});
