import { test, expect } from '@playwright/test';

const routes = [
  ['home', '#/'],
  ['about', '#/about'],
  ['how', '#/how'],
  ['programmes', '#/programmes'],
];

for (const [name, hash] of routes) {
  test(`${name} route renders without a visible error`, async ({ page }) => {
    await page.goto(`/${hash}`);
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('#main')).not.toContainText('undefined');
    await expect(page.locator('#main')).not.toContainText('aboutWhy');
  });
}

test('How it works links to a course route', async ({ page }) => {
  await page.goto('/#/how');
  await expect(page.locator('.how-choose-voyage')).toBeVisible();
  await expect(page.locator('.how-choose-voyage a[href="#/course/management"]')).toBeVisible();
});

test('language switch changes document language and direction', async ({ page }) => {
  await page.goto('/#/how');
  await page.locator('[data-language="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
