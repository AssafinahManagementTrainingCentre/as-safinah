import { test, expect } from '@playwright/test';
import { shamCopy } from '../public/js/sham.js';

test('every Voyage of Return text has all four languages', () => {
  for (const [key, values] of Object.entries(shamCopy)) {
    expect(values, key).toHaveLength(4);
    values.forEach(value => expect(value.trim(), key).not.toBe(''));
  }
});

test('donor picks a fund, project and amount, then continues to the donation page', async ({ page }) => {
  await page.goto('/#/sham');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Voyage of Return');
  await expect(page.getByText('To help and support the poor and needy')).toBeVisible();
  await expect(page.locator('#sham-lounge')).toContainText('VIP LOUNGE');
  await page.locator('.sham-choice', { hasText: 'Zakat' }).click();
  await page.locator('.sham-choice', { hasText: 'Medical' }).click();
  await page.locator('#sham-amount').selectOption('1000000000');
  await expect(page.locator('#sham-total')).toHaveText('£1,000,000,000');
  await expect(page.locator('#sham-reference')).toHaveText('Voyage of Return | Zakat | Medical | £1,000,000,000');
  const link = page.locator('#sham-continue');
  await expect(link).toHaveAttribute('href', /donate\.onenationuk\.org/);
  await expect(link).toHaveAttribute('aria-disabled', 'false');
});

test('other amount must be between £1 and £1,000,000,000', async ({ page }) => {
  await page.goto('/#/sham');
  await page.locator('#sham-amount').selectOption('other');
  await page.locator('#sham-other').fill('0');
  await expect(page.locator('#sham-error')).toBeVisible();
  await expect(page.locator('#sham-continue')).toHaveAttribute('aria-disabled', 'true');
  await page.locator('#sham-other').fill('75');
  await expect(page.locator('#sham-total')).toHaveText('£75');
  await expect(page.locator('#sham-error')).toBeHidden();
});

test('journey units add up: unit £10, token £50, pass £100, ticket £200', async ({ page }) => {
  await page.goto('/#/sham');
  await page.getByRole('radio', { name: 'Buy voyage units' }).check();
  await expect(page.locator('#sham-continue')).toHaveAttribute('aria-disabled', 'true');
  for (const unit of ['unit', 'token', 'pass', 'ticket']) await page.locator(`[data-step="1"][data-unit="${unit}"]`).click();
  await page.locator('[data-step="1"][data-unit="ticket"]').click();
  await expect(page.locator('#sham-total')).toHaveText('£560');
  await expect(page.locator('#sham-reference')).toContainText('(1 x unit, 1 x token, 1 x pass, 2 x ticket)');
});

test('Arabic page is right to left and linked from the footer', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('safinah-language', 'ar'));
  await page.goto('/#/support');
  await page.locator('.site-footer a[href="#/sham"]').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('رحلة العودة');
  await expect(page.locator('body')).not.toContainText('sham');
});
