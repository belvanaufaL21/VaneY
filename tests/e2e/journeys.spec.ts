import { expect, test, type Page } from '@playwright/test';

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1000) < 1024;

async function startLocal(page: Page, name = 'Rani') {
  await page.goto('/login');
  await page.getByLabel('Nama panggilan').fill(name);
  await page.getByRole('button', { name: 'Mulai di perangkat ini' }).click();
  await expect(page.getByText(/Langkah 1 dari/)).toBeVisible();
}

async function finishOnboardingAndCreatePeriod(page: Page) {
  await page.getByRole('button', { name: 'Lewati' }).click();
  await page.waitForURL(/\/periods\/new|\/$/);
  if (!/periods\/new/.test(page.url())) await page.goto('/periods/new');
  await page.getByLabel(/^Saldo awal/).fill('5000000');
  await page.getByLabel(/^Budget pengeluaran bulanan/).fill('3000000');
  await page.getByRole('button', { name: 'Buat periode' }).click();
  await expect(page.getByText('Saldo tersedia')).toBeVisible();
  await expect(page.getByText('Rp5.000.000').first()).toBeVisible();
}

async function openQuickAdd(page: Page) {
  // Dashboard hero action exists on both layouts; mobile also has the floating "+" in the bottom nav.
  await page.locator('#main').getByRole('button', { name: 'Tambah Transaksi', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Jenis transaksi' })).toBeVisible();
}

async function addExpense(page: Page, title: string, amount: string) {
  await openQuickAdd(page);
  await page.getByLabel(/^Nominal/).fill(amount);
  await page.getByLabel(/^Nama transaksi/).fill(title);
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Jenis transaksi' })).toBeHidden();
}

test.describe('Vaney core journeys (Local Mode)', () => {
  test('login → onboarding → period → expense updates balance and auto-categorizes', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startLocal(page);
    await finishOnboardingAndCreatePeriod(page);
    await addExpense(page, 'KFC Kemang', '45000');
    await expect(page.getByText('Rp4.955.000').first()).toBeVisible();
    await page.goto('/transactions');
    await expect(page.getByRole('button').filter({ hasText: 'KFC Kemang' })).toContainText('Makanan');
    expect(errors).toEqual([]);
  });

  test('duplicate period for the same month is blocked', async ({ page }) => {
    await startLocal(page);
    await finishOnboardingAndCreatePeriod(page);
    await page.goto('/periods/new');
    await expect(page.getByText(/sudah ada/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Buat periode' })).toBeDisabled();
  });

  test('validation: zero amount is rejected', async ({ page }) => {
    await startLocal(page);
    await finishOnboardingAndCreatePeriod(page);
    await openQuickAdd(page);
    await page.getByLabel(/^Nama transaksi/).fill('Kosong');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(page.getByRole('radiogroup', { name: 'Jenis transaksi' })).toBeVisible();
    await expect(page.getByRole('alert').first()).toBeVisible();
  });

  test('offline: transactions still save locally and the offline banner shows', async ({ page, context }) => {
    await startLocal(page);
    await finishOnboardingAndCreatePeriod(page);
    await context.setOffline(true);
    await expect(page.getByText(/Kamu sedang offline/)).toBeVisible();
    await addExpense(page, 'Parkir', '5000');
    await expect(page.getByText('Rp4.995.000').first()).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText(/Kamu sedang offline/)).toBeHidden();
  });

  test('all main routes render without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startLocal(page);
    await finishOnboardingAndCreatePeriod(page);
    for (const path of ['/transactions', '/budget', '/savings', '/reports', '/achievements', '/notifications', '/scan', '/settings', '/settings/install', '/settings/sync']) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('navigation matches the platform layout', async ({ page }) => {
    await startLocal(page);
    await finishOnboardingAndCreatePeriod(page);
    const nav = page.getByRole('navigation', { name: 'Navigasi utama' }).locator('visible=true');
    await expect(nav).toHaveCount(1);
    if (isMobile(page)) {
      await expect(nav.getByRole('link', { name: 'Beranda' })).toBeVisible();
    } else {
      await expect(nav.getByRole('link', { name: 'Pencapaian' })).toBeVisible();
    }
  });
});
