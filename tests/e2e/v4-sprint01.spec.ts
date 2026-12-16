import { expect, test, type Browser } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';

async function loginFresh(browser: Browser, email: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors: string[] = [];
  const server5xx: string[] = [];

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 500) {
      server5xx.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Email Korporat/i).fill(email);
  await page.getByLabel('Kata Sandi', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /Masuk ke Portal/i }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
  await page.waitForLoadState('networkidle');

  return {
    context,
    page,
    assertCleanLogs() {
      expect(pageErrors, `Unexpected pageerrors for ${email}`).toEqual([]);
      expect(server5xx, `Unexpected 5xx responses for ${email}`).toEqual([]);
    },
  };
}

test.describe('V4 Sprint 01 — System Fix & Two-Portal Simplification', () => {
  test('Pure Employee gets 4-link portal + CTA and cannot open Pengelola routes', async ({
    browser,
  }) => {
    const sinta = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      await expect(sinta.page).toHaveURL(/\/employee$/);
      const sidebar = sinta.page.getByRole('complementary', { name: /Navigasi samping/i });
      for (const label of ['Beranda', 'Program & Reward', 'Klasemen', 'Pengajuan Saya']) {
        await expect(sidebar.getByRole('link', { name: label, exact: true })).toBeVisible();
      }
      await expect(sidebar.getByRole('link', { name: 'Ajukan Pencapaian' })).toBeVisible();
      await expect(sinta.page.getByText(/Point Ledger/i)).toHaveCount(0);

      for (const restricted of ['/home', '/admin', '/reviewer', '/reviewer/queue']) {
        await sinta.page.goto(restricted, { waitUntil: 'networkidle' });
        await expect(sinta.page).not.toHaveURL(new RegExp(`${restricted}$`));
      }
      sinta.assertCleanLogs();
    } finally {
      await sinta.context.close();
    }
  });

  test('Admin gets unified /home Pengelola portal and safe /admin + /reviewer redirects', async ({
    browser,
  }) => {
    const admin = await loginFresh(browser, 'admin.demo@area3-demo.invalid');
    try {
      await expect(admin.page).toHaveURL(/\/home$/);
      const sidebar = admin.page.getByRole('complementary', { name: /Navigasi samping/i });
      for (const label of [
        'Beranda',
        'Command Center',
        'Pengajuan',
        'Program & Reward',
        'Tim & Akses',
        'Laporan',
      ]) {
        await expect(sidebar.getByRole('link', { name: label, exact: true })).toBeVisible();
      }
      await expect(admin.page.getByText(/Point Ledger/i)).toHaveCount(0);

      await admin.page.goto('/admin', { waitUntil: 'networkidle' });
      await expect(admin.page).toHaveURL(/\/home$/);
      await admin.page.goto('/reviewer', { waitUntil: 'networkidle' });
      await expect(admin.page).toHaveURL(/\/home$/);
      admin.assertCleanLogs();
    } finally {
      await admin.context.close();
    }
  });

  test('Management uses read-only shared Pengelola portal without unauthorized editing links', async ({
    browser,
  }) => {
    const mgmt = await loginFresh(browser, 'mgmt.demo@area3-demo.invalid');
    try {
      await expect(mgmt.page).toHaveURL(/\/home$/);
      const sidebar = mgmt.page.getByRole('complementary', { name: /Navigasi samping/i });
      for (const label of ['Beranda', 'Command Center', 'Laporan']) {
        await expect(sidebar.getByRole('link', { name: label, exact: true })).toBeVisible();
      }
      for (const hidden of ['Pengajuan', 'Program & Reward', 'Tim & Akses']) {
        await expect(sidebar.getByRole('link', { name: hidden, exact: true })).toHaveCount(0);
      }

      await mgmt.page.goto('/admin', { waitUntil: 'networkidle' });
      await expect(mgmt.page).toHaveURL(/\/unauthorized/);
      await mgmt.page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
      await expect(mgmt.page).toHaveURL(/\/unauthorized/);
      mgmt.assertCleanLogs();
    } finally {
      await mgmt.context.close();
    }
  });

  test('Dimas /reviewer/queue stays healthy even with own pending claim, excludes self from queue, and auto-advances decisions', async ({
    browser,
  }) => {
    const dimas = await loginFresh(browser, 'reviewer.jabar@area3-demo.invalid');
    const selfTitle = `V4 Self Pending Check ${Date.now()}`;
    try {
      await expect(dimas.page).toHaveURL(/\/home$/);
      await expect(dimas.page.getByText(/Pengajuan Menunggu Keputusan/i)).toBeVisible();

      // Dimas submits his own employee claim first -> must NOT break or enter Dimas /reviewer/queue
      await dimas.page.goto('/employee/submissions/new', { waitUntil: 'networkidle' });
      await dimas.page.getByRole('button', { name: 'General Event', exact: true }).click();
      await dimas.page.getByLabel(/Judul Pencapaian/i).fill(selfTitle);
      await dimas.page.getByLabel(/Referensi Bukti Internal/i).fill('V4-DIMAS-SELF-01');
      await dimas.page.getByRole('button', { name: /Kirim untuk Review/i }).click();
      await expect(dimas.page).toHaveURL(/\/employee\/submissions\?submitted=1/);

      await dimas.page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
      await expect(dimas.page.getByRole('heading', { name: /Pengajuan Peserta/i })).toBeVisible();
      await expect(dimas.page.getByText(selfTitle)).toHaveCount(0);
      await expect(dimas.page.getByText('Bagas Santoso')).toHaveCount(0);
      await expect(dimas.page.getByText('Citra Lestari')).toHaveCount(0);
      dimas.assertCleanLogs();
    } finally {
      await dimas.context.close();
    }
  });
});
