import { test, expect } from '@playwright/test';

const routes = [
  ['home', '#/'],
  ['about', '#/about'],
  ['contact', '#/contact'],
  ['how', '#/how'],
  ['programmes', '#/programmes'],
  ['student enrolment', '#/account'],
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

test('home header links to Contact us', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('header a[href="#/contact"]')).toHaveCount(2);
});

test('header Apply link opens the student enrolment form', async ({ page }) => {
  test.skip(test.info().project.name !== 'chromium', 'The header Apply button is hidden on mobile.');
  await page.goto('/#/');
  await page.locator('header a.apply-button').click();
  await expect(page).toHaveURL(/#\/account$/);
  await expect(page.locator('#enrolment-form')).toBeVisible();
});

test('mobile menu Apply link opens the student enrolment form', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chrome', 'Mobile menu is only shown in the mobile project.');
  await page.goto('/#/');
  await page.locator('#menu-toggle').click();
  await page.locator('#mobile-menu a[href="#/account"]').click();
  await expect(page).toHaveURL(/#\/account$/);
  await expect(page.locator('#enrolment-form')).toBeVisible();
});

test('contact page renders its main reference sections', async ({ page }) => {
  await page.goto('/#/contact');
  await expect(page.locator('.contact-frame')).toBeVisible();
  await expect(page.locator('.contact-pillar')).toHaveCount(4);
  await expect(page.locator('.contact-pass')).toBeVisible();
  await expect(page.locator('.contact-details')).toBeVisible();
});

test('student enrolment form lists courses and requires email consent', async ({ page }) => {
  await page.goto('/#/account');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('#enrol-course option')).toHaveCount(8);
  await expect(page.locator('#enrol-name')).toHaveAttribute('required', '');
  await expect(page.locator('#enrol-email')).toHaveAttribute('required', '');
  await expect(page.locator('[name="consent"]')).toHaveAttribute('required', '');
  await expect(page.locator('a[href="mailto:b.sadik.projects1448@gmail.com"]')).toBeVisible();
});

test('language switch changes document language and direction', async ({ page }) => {
  await page.goto('/#/how');
  await page.locator('[data-language="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
