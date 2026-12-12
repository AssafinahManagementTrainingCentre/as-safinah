import { test, expect } from '@playwright/test';

const routes = [
  ['home', '#/'],
  ['about', '#/about'],
  ['contact', '#/contact'],
  ['how', '#/how'],
  ['programmes', '#/programmes'],
  ['student enrolment', '#/apply'],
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
  await expect(page).toHaveURL(/#\/apply$/);
  await expect(page.locator('#enrolment-form')).toBeVisible();
});

test('mobile menu Apply link opens the student enrolment form', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chrome', 'Mobile menu is only shown in the mobile project.');
  await page.goto('/#/');
  await page.locator('#menu-toggle').click();
  await page.locator('#mobile-menu a[href="#/apply"]').click();
  await expect(page).toHaveURL(/#\/apply$/);
  await expect(page.locator('#enrolment-form')).toBeVisible();
});

test('footer links open their own information pages', async ({ page }) => {
  for (const [route, link, heading] of [
    ['volunteer', 'Volunteer', 'Volunteer & teach'],
    ['partner', 'Partner', 'Partner'],
    ['support', 'Support', 'Support'],
  ]) {
    await page.goto('/#/');
    await page.locator('.footer-primary').getByRole('link', { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#/${route}$`));
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.locator('#main a[href="#/contact"]')).toBeVisible();
    await expect(page.locator('#enrolment-form')).toHaveCount(0);
  }
});

test('account page has no enrolment form', async ({ page }) => {
  await page.goto('/#/account');
  await expect(page.locator('#main h1')).toBeVisible();
  await expect(page.locator('#enrolment-form')).toHaveCount(0);
});

test('legacy welcome link opens Apply', async ({ page }) => {
  await page.goto('/welcome.html');
  await expect(page).toHaveURL(/#\/apply$/);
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
  await page.goto('/#/apply');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('#enrol-course option')).toHaveCount(8);
  await expect(page.locator('#enrol-name')).toHaveAttribute('required', '');
  await expect(page.locator('#enrol-email')).toHaveAttribute('required', '');
  await expect(page.locator('[name="consent"]')).toHaveAttribute('required', '');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-course').selectOption('management');
  await page.locator('#enrol-message').fill('Training inquiry');
  const prepare = page.getByRole('button', { name: 'Prepare enrolment email' });
  await prepare.click();
  await expect(page.locator('#enrol-draft')).toBeHidden();
  await page.locator('[name="consent"]').check();
  await prepare.click();
  await expect(page).toHaveURL(/#\/apply$/);
  await expect(page.getByRole('textbox', { name: 'Email draft' })).toHaveValue(/Test Student[\s\S]*student@example\.com[\s\S]*Management[\s\S]*Training inquiry/);
  await expect(page.getByRole('link', { name: 'Open in your email app' })).toHaveAttribute('href', /^mailto:b\.sadik\.projects1448@gmail\.com\?subject=.*&body=/);
  await page.locator('#enrol-message').fill('Updated inquiry');
  await expect(page.locator('#enrol-draft')).toBeHidden();
});

test('language switch changes document language and direction', async ({ page }) => {
  await page.goto('/#/how');
  await page.locator('[data-language="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
