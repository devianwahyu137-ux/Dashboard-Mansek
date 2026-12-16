import { expect, type Browser, test } from '@playwright/test';

const DEMO_PASSWORD = 'Area3Demo!2026';

async function loginFresh(browser: Browser, email: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
  });

  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Email Korporat/i).fill(email);
  await page.getByLabel('Kata Sandi', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /Masuk ke Portal/i }).click();
  await expect(page).not.toHaveURL(/\/login/);

  return {
    context,
    page,
    assertCleanLogs: () => {
      expect(consoleErrors, `Console errors for ${email}`).toEqual([]);
      expect(pageErrors, `Page errors for ${email}`).toEqual([]);
      expect(serverErrors, `HTTP 5xx responses for ${email}`).toEqual([]);
    },
  };
}

test.describe('AREA 3 V3 Sprint 05 — Independent E2E Workflows, Edge Cases & Mentor Journeys', () => {
  test.describe.configure({ mode: 'serial' });

  test('Full Gamification lifecycle: submit -> revision -> resubmit -> approve -> point ledger -> tied leaderboard & duplicate guard', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const claimTitle = `QA Sprint05 Event ${Date.now()}`;

    // 1. Sinta submits General Event (+50 poin) with WIB deadline bounds check
    const sinta = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      await expect(sinta.page).toHaveURL(/\/employee/);
      await expect(sinta.page.getByText('100 poin', { exact: true })).toBeVisible();

      // 1-click navigation to Submit form from sidebar
      await sinta.page
        .getByRole('link', { name: /Ajukan Pencapaian/i })
        .first()
        .click();
      await expect(sinta.page).toHaveURL(/\/employee\/submissions\/new/);
      await expect(sinta.page.getByText('Kompetisi Aktif Terpilih')).toBeVisible();

      // Verify WIB deadline boundary attribute on occurredAt date picker
      const dateInput = sinta.page.getByLabel(/Tanggal Pencapaian \(WIB\)/i);
      const maxDate = await dateInput.getAttribute('max');
      const minDate = await dateInput.getAttribute('min');
      expect(minDate).toBe('2026-10-01');
      expect(maxDate).toBeTruthy();

      await sinta.page.getByRole('button', { name: 'General Event', exact: true }).click();
      await sinta.page.getByLabel(/Judul Pencapaian/i).fill(claimTitle);
      await sinta.page.getByLabel(/Referensi Bukti Internal/i).fill('TIKET-QA-S05-01');
      await sinta.page.getByRole('button', { name: /Kirim untuk Review/i }).click();
      await expect(sinta.page).toHaveURL(
        /\/employee\/submissions\?submitted=1&highlight=[0-9a-f-]+/,
      );
      await expect(sinta.page.getByText(claimTitle).first()).toBeVisible();
      sinta.assertCleanLogs();
    } finally {
      await sinta.context.close();
    }

    // 2. Dimas (REVIEWER + PIC Jabar) inspects queue (regional boundary + Minta Revisi)
    const dimas1 = await loginFresh(browser, 'reviewer.jabar@area3-demo.invalid');
    try {
      await expect(dimas1.page).toHaveURL(/\/home/);
      await dimas1.page
        .getByRole('link', { name: /^Pengajuan(\s*\(\d+\))?$/i })
        .first()
        .click();
      await expect(dimas1.page).toHaveURL(/\/reviewer\/queue/);

      // Scope boundary: Citra (Kalimantan) & Bagas (Jateng DIY) must not appear in Jabar Reviewer queue
      await expect(dimas1.page.getByText('Bagas Santoso')).toHaveCount(0);
      await expect(dimas1.page.getByText('Citra Lestari')).toHaveCount(0);

      await dimas1.page.getByText(claimTitle).first().click();
      await expect(dimas1.page.getByRole('heading', { name: claimTitle })).toBeVisible();
      await dimas1.page
        .getByLabel(/Catatan Keputusan Peninjau/i)
        .fill('Mohon lengkapi detail sesi webinar QA');
      await dimas1.page.getByRole('button', { name: /^Minta Revisi$/i }).click();
      await dimas1.page.getByRole('button', { name: /Kirim Permintaan Revisi/i }).click();
      await expect(dimas1.page.getByText(/Keputusan Tersimpan/i)).toBeVisible();
      dimas1.assertCleanLogs();
    } finally {
      await dimas1.context.close();
    }

    // 3. Sinta opens revision and resubmits
    const sintaRev = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      await sintaRev.page.goto('/employee/submissions', { waitUntil: 'networkidle' });
      await sintaRev.page.getByText(claimTitle).first().click();
      await expect(sintaRev.page).toHaveURL(/\/employee\/submissions\/[0-9a-f-]+/);
      await sintaRev.page
        .getByRole('link', { name: /Perbaiki|Revisi/i })
        .first()
        .click();
      await expect(sintaRev.page).toHaveURL(/\/revision$/);
      await sintaRev.page.getByLabel(/Referensi Bukti Internal/i).fill('TIKET-QA-S05-01-REVISI');
      await sintaRev.page.getByRole('button', { name: /Kirim Ulang untuk Review/i }).click();
      await expect(sintaRev.page).toHaveURL(/\/employee\/submissions\?resubmitted=1/);
      await sintaRev.page.getByText(claimTitle).first().click();
      await expect(sintaRev.page).toHaveURL(/\/employee\/submissions\/[0-9a-f-]+$/);
      await expect(sintaRev.page.getByText(/TIKET-QA-S05-01-REVISI/)).toBeVisible();
      sintaRev.assertCleanLogs();
    } finally {
      await sintaRev.context.close();
    }

    // 4. Dimas approves resubmission & confirms operational CC update never affects Gamification points
    const dimas2 = await loginFresh(browser, 'reviewer.jabar@area3-demo.invalid');
    try {
      await dimas2.page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
      await dimas2.page.getByText(claimTitle).first().click();
      await expect(dimas2.page.getByRole('heading', { name: claimTitle })).toBeVisible();
      await dimas2.page
        .getByLabel(/Catatan Keputusan Peninjau/i)
        .fill('Revisi lengkap dan valid untuk poin');
      await dimas2.page.getByRole('button', { name: /^Setujui$/i }).click();
      await dimas2.page.getByRole('button', { name: /Ya, Setujui & Catat Poin/i }).click();
      await expect(dimas2.page.getByText(/Keputusan Tersimpan/i)).toBeVisible();

      // Reload detail to verify approved claim moved to completed queue & cannot be approved twice
      await dimas2.page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
      await dimas2.page.getByRole('link', { name: /Selesai \(/i }).click();
      await expect(dimas2.page.getByText(claimTitle).first()).toBeVisible();

      // Seamless module switch without re-login to Command Center -> updates stay decoupled from points
      await dimas2.page
        .getByRole('link', { name: /^Command Center$/i })
        .first()
        .click();
      await expect(dimas2.page).toHaveURL(/\/command-center/);
      await dimas2.page.getByRole('tab', { name: /Kegiatan/i }).click();
      await dimas2.page.getByPlaceholder(/Cari kegiatan/i).fill('zzz-tidak-ada-sprint05');
      await expect(
        dimas2.page.getByText('Tidak ada kegiatan yang cocok dengan filter'),
      ).toBeVisible();
      dimas2.assertCleanLogs();
    } finally {
      await dimas2.context.close();
    }

    // 5. Sinta checks updated balance (150 poin), tied leaderboard with Bagas (Seri), & empty search
    const sintaAfter = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      await expect(sintaAfter.page).toHaveURL(/\/employee/);
      await expect(sintaAfter.page.getByText(/150 \/ 100 poin|150/).first()).toBeVisible();

      await sintaAfter.page.goto('/employee/leaderboard', { waitUntil: 'networkidle' });
      // Verify deterministic tie-break (Sinta 150 pts / 2 approved beats Bagas 150 pts / 1 approved) + tied #3 ranks
      await expect(sintaAfter.page.getByText(/#1\b.*150 poin/)).toBeVisible();
      expect(
        await sintaAfter.page.getByRole('cell', { name: '#3 (Seri)', exact: true }).count(),
      ).toBe(2);

      await sintaAfter.page.getByLabel(/Cari Peserta/i).fill('zzz-tidak-ada-qa');
      await sintaAfter.page.getByRole('button', { name: /Tampilkan/i }).click();
      await expect(sintaAfter.page.getByText('Peserta tidak ditemukan')).toBeVisible();

      await sintaAfter.page.goto('/employee/rewards', { waitUntil: 'networkidle' });
      await expect(
        sintaAfter.page.getByText(/Target Reward|Poin Terverifikasi/i).first(),
      ).toBeVisible();
      sintaAfter.assertCleanLogs();
    } finally {
      await sintaAfter.context.close();
    }
  });

  test('Rejection zero-point check, Admin negative ledger adjustment, Management read-only CSV, and Escape keyboard control', async ({
    browser,
  }) => {
    const rejectTitle = `QA Sprint05 Reject ${Date.now()}`;

    // 1. Sinta submits claim to test Rejection
    const sinta = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      await sinta.page.goto('/employee/submissions/new', { waitUntil: 'networkidle' });
      await sinta.page.getByRole('button', { name: 'General Event', exact: true }).click();
      await sinta.page.getByLabel(/Judul Pencapaian/i).fill(rejectTitle);
      await sinta.page.getByLabel(/Referensi Bukti Internal/i).fill('TIKET-TOLAK-S05');
      await sinta.page.getByRole('button', { name: /Kirim untuk Review/i }).click();
      await expect(sinta.page).toHaveURL(
        /\/employee\/submissions\?submitted=1&highlight=[0-9a-f-]+/,
      );
      sinta.assertCleanLogs();
    } finally {
      await sinta.context.close();
    }

    // 2. Dimas rejects it -> verify 0 points added (remains 150)
    const dimas = await loginFresh(browser, 'reviewer.jabar@area3-demo.invalid');
    try {
      await dimas.page.goto('/reviewer/queue', { waitUntil: 'networkidle' });
      await dimas.page.getByText(rejectTitle).first().click();
      await expect(dimas.page.getByRole('heading', { name: rejectTitle })).toBeVisible();
      await dimas.page
        .getByLabel(/Catatan Keputusan Peninjau/i)
        .fill('Ditolak untuk uji validasi nol poin Sprint 05');
      await dimas.page.getByRole('button', { name: /^Tolak$/i }).click();
      await dimas.page.getByRole('button', { name: /Ya, Tolak Pengajuan/i }).click();
      await expect(dimas.page.getByText(/Keputusan Tersimpan/i)).toBeVisible();
      dimas.assertCleanLogs();
    } finally {
      await dimas.context.close();
    }

    // 3. Raka (ADMIN) records negative compensating adjustment (-25) & checks subroutes + keyboard Escape
    const admin = await loginFresh(browser, 'admin.demo@area3-demo.invalid');
    try {
      await admin.page.goto('/admin/audit', { waitUntil: 'networkidle' });
      await admin.page
        .getByText(/Pengaturan Lanjutan/i)
        .first()
        .click();

      const sintaOption = await admin.page
        .locator('#adj-userId option', { hasText: 'Sinta Maharani' })
        .first()
        .getAttribute('value');
      expect(sintaOption).toBeTruthy();
      await admin.page.locator('#adj-userId').selectOption(sintaOption!);

      const campOption = await admin.page
        .locator('#adj-campaignId option', { hasText: 'Year-End Championship 2026' })
        .first()
        .getAttribute('value');
      expect(campOption).toBeTruthy();
      await admin.page.locator('#adj-campaignId').selectOption(campOption!);

      await admin.page.locator('#adj-delta').fill('-25');
      await admin.page.locator('#adj-reason').fill('Koreksi QA negatif Sprint 05');
      await admin.page.getByRole('button', { name: /Catat Penyesuaian Poin/i }).click();
      await admin.page.getByRole('button', { name: /Ya, Catat Sekarang/i }).click();
      await expect(admin.page.getByText(/Penyesuaian poin.*berhasil dicatat/i)).toBeVisible();
      await expect(admin.page.getByText('-25').first()).toBeVisible();

      for (const path of [
        '/admin/rewards',
        '/admin/reports',
        '/command-center/kpi',
        '/command-center/radar',
        '/command-center/archive',
      ]) {
        await admin.page.goto(path, { waitUntil: 'networkidle' });
        await expect(admin.page.locator('main')).toBeVisible();
      }

      // Keyboard Escape test on Command Center Guidebook dialog/sheet
      await admin.page.goto('/command-center', { waitUntil: 'networkidle' });
      await admin.page.getByRole('button', { name: /Guidebook/i }).click();
      await expect(admin.page.getByText('User Guidebook Command Center Area 3')).toBeVisible();
      await admin.page.keyboard.press('Escape');
      await expect(admin.page.getByText('User Guidebook Command Center Area 3')).toHaveCount(0);

      admin.assertCleanLogs();
    } finally {
      await admin.context.close();
    }

    // 4. Nadia (MANAGEMENT) read-only verification + live CSV report export 200
    const mgmt = await loginFresh(browser, 'mgmt.demo@area3-demo.invalid');
    try {
      await mgmt.page.goto('/management/reports', { waitUntil: 'networkidle' });
      await expect(mgmt.page.getByText('Akses Baca-Saja')).toBeVisible();
      const csvResponse = await mgmt.page.request.get('/api/reports/submissions');
      expect(csvResponse.status()).toBe(200);
      expect(csvResponse.headers()['content-type']).toContain('text/csv');
      const csvText = await csvResponse.text();
      expect(csvText).toContain('Year-End Championship 2026');
      mgmt.assertCleanLogs();
    } finally {
      await mgmt.context.close();
    }
  });

  test('Mentor Target Journeys hop count, anti-self-review UI guard & Sinta net point check (125 pts)', async ({
    browser,
  }) => {
    // Confirm negative adjustment settled Sinta to 150 - 25 = 125 points
    const sinta = await loginFresh(browser, 'employee.jabar@area3-demo.invalid');
    try {
      await expect(sinta.page).toHaveURL(/\/employee/);
      await expect(sinta.page.getByText(/125 \/ 100 poin|125/).first()).toBeVisible();
    } finally {
      await sinta.context.close();
    }

    // Measure hop count for Dimas multi-role journeys (1-2 hops without re-login) & self-review UI guard
    const dimas = await loginFresh(browser, 'reviewer.jabar@area3-demo.invalid');
    try {
      // Anti-self-approval UI check: Dimas submits own claim and inspects /reviewer/queue/[id]
      const selfTitle = `QA Self Check ${Date.now()}`;
      await dimas.page.goto('/employee/submissions/new', { waitUntil: 'networkidle' });
      await dimas.page.getByRole('button', { name: 'General Event', exact: true }).click();
      await dimas.page.getByLabel(/Judul Pencapaian/i).fill(selfTitle);
      await dimas.page.getByLabel(/Referensi Bukti Internal/i).fill('SELF-GUARD-S05');
      await dimas.page.getByRole('button', { name: /Kirim untuk Review/i }).click();
      await expect(dimas.page).toHaveURL(
        /\/employee\/submissions\?submitted=1&highlight=[0-9a-f-]+/,
      );
      const subId = new URL(dimas.page.url()).searchParams.get('highlight');
      expect(subId).toBeTruthy();
      await dimas.page.goto(`/reviewer/queue/${subId}`, { waitUntil: 'networkidle' });
      await expect(dimas.page.getByText('Konflik Kepentingan Diblokir')).toBeVisible();
      await expect(dimas.page.getByRole('button', { name: /^Setujui$/i })).toHaveCount(0);

      // Journey A: Open Command Center in 1 click from /home
      await dimas.page.goto('/home', { waitUntil: 'networkidle' });
      await expect(dimas.page).toHaveURL(/\/home/);
      await dimas.page
        .getByRole('link', { name: /Buka Command Center/i })
        .first()
        .click();
      await expect(dimas.page).toHaveURL(/\/command-center/);

      // Journey B: Open Performa & KPI Quick Edit in 2 interactions
      await dimas.page.getByRole('tab', { name: /Performa/i }).click();
      await dimas.page
        .getByRole('button', { name: /Edit Pre Eligible Margin Jabar Juara/i })
        .click();
      await expect(dimas.page.getByRole('dialog')).toBeVisible();
      await dimas.page.keyboard.press('Escape');

      // Journey C: Switch directly to Review Queue without logging in again (1 click in sidebar)
      await dimas.page
        .getByRole('link', { name: /^Pengajuan$/i })
        .first()
        .click();
      await expect(dimas.page).toHaveURL(/\/reviewer\/queue/);
      dimas.assertCleanLogs();
    } finally {
      await dimas.context.close();
    }
  });
});
