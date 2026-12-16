import { expect, type Browser, type Page, test } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';

async function loginFresh(
  browser: Browser,
  email: string,
  viewport = { width: 1440, height: 900 },
) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const server5xx: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 500) server5xx.push(`${res.status()} ${res.url()}`);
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
      expect(consoleErrors, `Console errors for ${email}`).toEqual([]);
      expect(pageErrors, `Page errors for ${email}`).toEqual([]);
      expect(server5xx, `HTTP 5xx for ${email}`).toEqual([]);
    },
  };
}

async function assertZeroOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow at ${label}: ${metrics.scrollWidth} > ${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

test.describe('AREA 3 V4 Sprint 03 — Release QA, Security Gate & Full Verification', () => {
  test.describe.configure({ mode: 'serial' });

  test('Security gate: signup disabled live, role-scoped API 401/403, and route isolation', async ({
    browser,
    request,
  }) => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
    if (anonKey) {
      const signupRes = await request.post(`${supabaseUrl}/auth/v1/signup`, {
        headers: {
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        data: {
          email: `intruder.${Date.now()}@area3-demo.invalid`,
          password: 'IntruderPass!2026',
        },
      });
      expect([400, 403, 422]).toContain(signupRes.status());
      const signupBody = await signupRes.text();
      expect(signupBody.toLowerCase()).toContain('signup');
    }

    // Unauthenticated API checks fail closed 401
    expect((await request.get('/api/reports/submissions')).status()).toBe(401);
    expect((await request.get('/api/command-center/kpi-export')).status()).toBe(401);

    // Pure Employee (Sinta) fails closed (403 on both API exports + /unauthorized on Admin rewards)
    const sinta = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      expect((await sinta.page.request.get('/api/reports/submissions')).status()).toBe(403);
      expect((await sinta.page.request.get('/api/command-center/kpi-export')).status()).toBe(403);
      await sinta.page.goto('/admin/rewards', { waitUntil: 'networkidle' });
      await expect(sinta.page).toHaveURL(/\/unauthorized/);
      sinta.assertCleanLogs();
    } finally {
      await sinta.context.close();
    }

    // Reviewer + PIC Jabar (Dimas): 403 on Admin/Mgmt submission CSV, 200 on CC KPI JSON export
    const dimas = await loginFresh(browser, 'reviewer.jabar@area3-demo.invalid');
    try {
      expect((await dimas.page.request.get('/api/reports/submissions')).status()).toBe(403);
      expect((await dimas.page.request.get('/api/command-center/kpi-export')).status()).toBe(200);
      dimas.assertCleanLogs();
    } finally {
      await dimas.context.close();
    }
  });

  test('Command Center KPI Quick Edit live recalculation, concurrent CONFLICT_VERSION guard, and Command View exit', async ({
    browser,
  }) => {
    const admin = await loginFresh(browser, 'admin.demo@area3-demo.invalid');
    const adminStale = await loginFresh(browser, 'admin.demo@area3-demo.invalid');
    try {
      // Tab B loads stale Matrix first before Tab A edits scope status
      await adminStale.page.goto('/command-center?tab=kegiatan', { waitUntil: 'networkidle' });
      await expect(
        adminStale.page.getByRole('button', { name: /Ubah status Area 3 untuk/i }).first(),
      ).toBeVisible();

      // Tab A navigates to Performa -> edits Pre Eligible Margin Jabar actual 7 -> 8 (Area 3 113.3% -> 120.0%)
      await admin.page.goto('/command-center?tab=performa', { waitUntil: 'networkidle' });
      await admin.page
        .getByRole('button', { name: /Edit Pre Eligible Margin Jabar Juara/i })
        .click();
      await expect(admin.page.getByRole('dialog')).toBeVisible();
      await admin.page.locator('#kpi-edit-val').fill('8');
      await admin.page
        .locator('#kpi-edit-note')
        .fill('Uji rilis Sprint 03 perhitungan rasio Area 3');
      await admin.page.getByRole('button', { name: /Simpan Nilai KPI/i }).click();
      await expect(admin.page.getByRole('dialog')).toHaveCount(0);
      await expect(admin.page.getByText('120.0%').first()).toBeVisible();

      await admin.page.reload({ waitUntil: 'networkidle' });
      await admin.page.getByRole('tab', { name: /Performa/i }).click();
      await expect(admin.page.getByText('120.0%').first()).toBeVisible();

      // Tab A updates Mass to Pareto (Demo) Jabar status -> version increments
      await admin.page.getByRole('tab', { name: /Kegiatan/i }).click();
      await admin.page
        .getByRole('button', { name: 'Ubah status Jabar Juara untuk Mass to Pareto (Demo)' })
        .first()
        .click();
      await admin.page.getByRole('button', { name: 'Disetujui', exact: true }).click();
      await admin.page.getByRole('button', { name: /Simpan Status/i }).click();
      await expect(admin.page.getByText(/Status Jabar diperbarui/i).first()).toBeVisible();

      // Tab B attempts stale update on identical program+scope -> blocked by CONFLICT_VERSION without silent overwrite
      await adminStale.page
        .getByRole('button', { name: 'Ubah status Jabar Juara untuk Mass to Pareto (Demo)' })
        .first()
        .click();
      await adminStale.page.getByRole('button', { name: 'Open', exact: true }).click();
      await adminStale.page.getByRole('button', { name: /Simpan Status/i }).click();
      await expect(
        adminStale.page.getByText(/Data telah diperbarui oleh pengguna lain/i).first(),
      ).toBeVisible();

      // Verify Command View fullscreen cockpit + clean Standard View exit
      await admin.page
        .getByRole('button', { name: /Command View/i })
        .first()
        .click();
      await expect(admin.page.getByLabel('Command View Operasional')).toBeVisible();
      await admin.page
        .getByRole('button', { name: /Standard View/i })
        .first()
        .click();
      await expect(admin.page.getByLabel('Command View Operasional')).toHaveCount(0);

      // Verify Tablet Landscape 1194x834 zero horizontal overflow across Command Center
      await admin.page.setViewportSize({ width: 1194, height: 834 });
      await assertZeroOverflow(admin.page, 'ipad-landscape-1194-command-center');

      admin.assertCleanLogs();
      adminStale.assertCleanLogs();
    } finally {
      await admin.context.close();
      await adminStale.context.close();
    }
  });

  test('Admin Reward catalog creation -> Employee Reward visibility + WebKit 1194px & 390px layout QA', async ({
    browser,
    browserName,
  }) => {
    const rewardTitle = `Apresiasi QA Sprint 03 (${Date.now()})`;
    const admin = await loginFresh(browser, 'admin.demo@area3-demo.invalid');
    try {
      await admin.page.goto('/admin/rewards?tab=catalog', { waitUntil: 'networkidle' });
      await admin.page.locator('#rew-title').fill(rewardTitle);
      await admin.page.locator('#rew-minPoints').fill('50');
      await admin.page.locator('#rew-desc').fill('Syarat minimal 50 poin terverifikasi.');
      await admin.page.getByRole('button', { name: /Tambah ke Katalog Reward/i }).click();
      await expect(admin.page.getByText(rewardTitle).first()).toBeVisible();

      await admin.page.setViewportSize({ width: 1194, height: 834 });
      await assertZeroOverflow(admin.page, `${browserName}-admin-rewards-1194`);
      admin.assertCleanLogs();
    } finally {
      await admin.context.close();
    }

    const sinta = await loginFresh(browser, 'employee.jabar@area3-demo.invalid', {
      width: 390,
      height: 844,
    });
    try {
      await sinta.page.goto('/employee/rewards', { waitUntil: 'networkidle' });
      await expect(sinta.page.getByText(rewardTitle).first()).toBeVisible();
      await assertZeroOverflow(sinta.page, `${browserName}-employee-rewards-390`);
      sinta.assertCleanLogs();
    } finally {
      await sinta.context.close();
    }
  });
});
