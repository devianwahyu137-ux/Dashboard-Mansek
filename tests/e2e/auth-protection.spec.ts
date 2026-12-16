import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 568 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-portrait', width: 768, height: 1024 },
  { name: 'tablet-landscape', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

test.describe('Phase 01-05 authentication, route protection, and responsive smoke suite', () => {
  test('health endpoint reports healthy Asia/Jakarta status without leaking secrets', async ({
    request,
  }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);

    const payload = (await response.json()) as Record<string, unknown>;
    expect(payload.status).toBe('ok');
    expect(payload.service).toBe('area3-performance-hub');
    expect(payload.timezone).toBe('Asia/Jakarta');
    expect(typeof payload.timestampUtc).toBe('string');
    expect(typeof payload.timestampJakarta).toBe('string');
    expect(JSON.stringify(payload)).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
  });

  test('unauthenticated access to protected pages and CSV report API fails closed', async ({
    page,
    request,
  }) => {
    const csvResponse = await request.get('/api/reports/submissions');
    expect(csvResponse.status()).toBe(401);

    const ccExportResponse = await request.get('/api/command-center/kpi-export');
    expect(ccExportResponse.status()).toBe(401);

    for (const protectedPath of [
      '/',
      '/home',
      '/command-center',
      '/command-center/kpi',
      '/employee',
      '/employee/submissions/new',
      '/employee/leaderboard',
      '/reviewer',
      '/reviewer/queue',
      '/admin',
      '/admin/campaigns',
      '/admin/reports',
      '/management',
      '/management/reports',
      '/dashboard',
    ]) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('login page renders corporate fintech shell, validates form, toggles password & theme', async ({
    page,
  }) => {
    await page.goto('/login', { waitUntil: 'networkidle' });

    await expect(page.getByText('Masuk ke AREA 3')).toBeVisible();
    await expect(page.getByText(/Registrasi publik dinonaktifkan/i)).toBeVisible();
    await expect(page.getByText(/Jabar Juara · Jateng DIY · Kalimantan/i)).toBeVisible();

    const passwordInput = page.getByLabel('Kata Sandi', { exact: true });
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: /Tampilkan kata sandi/i }).click();
    await expect(passwordInput).toHaveAttribute('type', 'text');

    const html = page.locator('html');
    const wasDark = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByRole('button', { name: /Aktifkan mode/i }).click();
    const isDarkNow = await html.evaluate((el) => el.classList.contains('dark'));
    expect(isDarkNow).toBe(!wasDark);

    await page.getByRole('button', { name: /Masuk ke Portal/i }).click();
    await expect(page.getByText(/Email wajib diisi/i)).toBeVisible();
  });

  for (const vp of VIEWPORTS) {
    test(`zero unintended horizontal overflow on /login at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/login', { waitUntil: 'networkidle' });

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow).toBe(false);
    });
  }
});
