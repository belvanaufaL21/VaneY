import { expect, test, type Page } from '@playwright/test';

/**
 * Captures the redesign screenshots into docs/screenshots/<project>-<name>-<theme>.png.
 * Local Mode, emulated viewports (Pixel 7 for Android, 1366×768 for Windows) — not real devices.
 */
const OUT = 'docs/screenshots';

async function seed(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Nama panggilan').fill('Rani');
  await page.getByRole('button', { name: 'Mulai di perangkat ini' }).click();
  await expect(page.getByText(/Langkah 1 dari/)).toBeVisible();
}

async function createPeriod(page: Page) {
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.waitForURL(/\/periods\/new|\/$/);
  if (!/periods\/new/.test(page.url())) await page.goto('/periods/new');
  await page.getByLabel(/^Saldo awal/).fill('5000000');
  await page.getByLabel(/^Budget pengeluaran bulanan/).fill('3000000');
  await page.getByRole('button', { name: 'Buat periode' }).click();
  await expect(page.getByText('Saldo tersedia')).toBeVisible();
}

async function addExpense(page: Page, title: string, amount: string) {
  await page.locator('#main').getByRole('button', { name: 'Tambah Transaksi', exact: true }).click();
  await page.getByLabel(/^Nominal/).fill(amount);
  await page.getByLabel(/^Nama transaksi/).fill(title);
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Jenis transaksi' })).toBeHidden();
}

async function shot(page: Page, name: string, theme: string, project: string) {
  await page.waitForTimeout(700); // let entrance animations settle
  await page.screenshot({ path: `${OUT}/${project}-${name}-${theme}.png`, fullPage: false });
}

for (const theme of ['light', 'dark'] as const) {
  test(`capture ${theme}`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
    const p = info.project.name === 'android-mobile' ? 'android' : 'windows';
    await seed(page);
    await shot(page, 'onboarding', theme, p);
    await createPeriod(page);
    for (const [t, a] of [['KFC Kemang', '45000'], ['Gojek ke kantor', '28000'], ['Indomaret belanja', '132500'], ['Netflix', '65000']] as const) await addExpense(page, t, a);
    await page.goto('/');
    await expect(page.getByText('Saldo tersedia')).toBeVisible();
    await shot(page, 'dashboard', theme, p);
    await page.locator('#main').getByRole('button', { name: 'Tambah Transaksi', exact: true }).click();
    await expect(page.getByRole('radiogroup', { name: 'Jenis transaksi' })).toBeVisible();
    await shot(page, 'transaction-form', theme, p);
    await page.keyboard.press('Escape');
    for (const [route, name] of [['/scan', 'scanner'], ['/savings', 'savings'], ['/budget', 'budget'], ['/reports', 'reports'], ['/settings', 'settings'], ['/transactions', 'transactions'], ['/achievements', 'achievements']] as const) {
      await page.goto(route);
      await expect(page.locator('#main h1').first()).toBeVisible();
      await shot(page, name, theme, p);
    }
  });
}
