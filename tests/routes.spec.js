import { test, expect } from '@playwright/test';

// Never send test submissions to the real Supabase project.
test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/rpc/submit_*', route => route.fulfill({ json: '00000000-0000-4000-8000-000000000000' }));
});

const routes = [
  ['home', '#/'],
  ['about', '#/about'],
  ['contact', '#/contact'],
  ['how', '#/how'],
  ['programmes', '#/programmes'],
  ['student enrolment', '#/apply'],
  ['enquiries', '#/enquiries'],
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

test('Apply stays out of the header and the hero opens the student enrolment form', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('header a.apply-button')).toHaveCount(0);
  await page.locator('.hero a[href="#/apply"]').click();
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

test('legacy welcome link opens the redesigned booking page', async ({ page }) => {
  await page.goto('/welcome.html');
  await expect(page).toHaveURL(/\/intro-home\.html$/);
  await expect(page.locator('#booking form')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('contact page renders its main reference sections', async ({ page }) => {
  await page.goto('/#/contact');
  await expect(page.locator('.contact-frame')).toBeVisible();
  await expect(page.locator('.contact-pillar')).toHaveCount(4);
  await expect(page.locator('.contact-pass')).toBeVisible();
  await expect(page.locator('.contact-details')).toBeVisible();
});

test('Apply page shows the enrolment form with the one-day course and all seven programmes', async ({ page }) => {
  await page.goto('/#/apply');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Courses on offer');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('#enrol-course')).toHaveValue('');
  await expect(page.locator('#enrol-course option:not([disabled])')).toHaveCount(8);
  await page.locator('#enrol-course').selectOption('leadership');
  await expect(page.locator('#enrol-course')).toHaveValue('leadership');
  await page.goto('/#/apply/management');
  await expect(page.locator('#enrol-course')).toHaveValue('management');
  await page.getByRole('link', { name: 'Choose another programme' }).click();
  await expect(page).toHaveURL(/#\/apply$/);
  await expect(page.locator('#enrol-course')).toHaveValue('');
  for (const code of ['ar', 'tr', 'ru']) {
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.goto('/#/apply');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('#enrolment-form')).toBeVisible();
    await expect(page.locator('.enrolment-page')).not.toContainText(/apply[A-Z]|enrol[A-Z]/);
  }
});

test('student enrolment form lists courses and requires email consent', async ({ page }) => {
  await page.goto('/#/apply/management');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('#enrol-course option')).toHaveCount(9);
  await expect(page.locator('#enrol-course option:not([disabled])')).toHaveCount(8);
  await expect(page.locator('#enrol-course option[value="management"]')).toBeEnabled();
  await expect(page.locator('#enrol-name')).toHaveAttribute('required', '');
  await expect(page.locator('#enrol-email')).toHaveAttribute('required', '');
  await expect(page.locator('[name="consent"]')).toHaveAttribute('required', '');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-course').selectOption('management');
  await page.locator('#enrol-message').fill('Training inquiry');
  for (const route of await page.locator('.enrolment-route').all()) await expect(route).toBeHidden();
  await expect(page.locator('.enrolment-route')).toHaveCount(2);
  await page.getByLabel('My organisation').check();
  await expect(page.locator('#enrol-org-name')).toBeVisible();
  await expect(page.locator('#enrol-payment-method')).toBeHidden();
  await page.getByLabel('Myself (self-funded)').check();
  await expect(page.locator('#enrol-org-name')).toBeHidden();
  await expect(page.locator('#enrol-payment-method')).toBeVisible();
  await expect(page.locator('#enrol-payment-method option:not([disabled])')).toHaveCount(2);
  await page.locator('#enrol-payment-method').selectOption('cash');
  await expect(page.locator('#enrolment-form button[type=submit]')).toBeDisabled();
  await expect(page.locator('#enrol-status')).toContainText(/Online enrolment is unavailable|Verification could not load/);
});

test('payment section has every label in Arabic, Turkish and Russian', async ({ page }) => {
  await page.goto('/#/apply/management');
  for (const code of ['ar', 'tr', 'ru']) {
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('.enrolment-payment')).not.toContainText(/enrol[A-Z]/);
    await expect(page.locator('.enrolment-payment legend').first()).not.toHaveText('Fees and payment');
  }
});

test('language switch changes document language and direction', async ({ page }) => {
  await page.goto('/#/how');
  await page.locator('[data-language="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('enquiries page shows grouped FAQ and prepares an enquiry email', async ({ page }) => {
  await page.goto('/#/enquiries');
  await expect(page.locator('.enquiry-faq-group')).toHaveCount(4);
  await expect(page.locator('.enquiry-faq details')).toHaveCount(18);
  await page.locator('#faq-10 summary').click();
  await expect(page.locator('#faq-10 p')).toContainText('organisation');
  await page.locator('#enq-name').fill('Test Visitor');
  await page.locator('#enq-email').fill('visitor@example.com');
  await page.locator('#enq-topic').selectOption({ label: 'Fees, payment and sponsorship' });
  await page.locator('#enq-message').fill('Can my employer pay?');
  await page.locator('#enquiry-form [name="consent"]').check();
  await page.getByRole('button', { name: 'Prepare enquiry email' }).click();
  await expect(page.locator('#enq-draft-text')).toHaveValue(/Test Visitor[\s\S]*visitor@example\.com[\s\S]*Fees, payment and sponsorship[\s\S]*Can my employer pay\?/);
  await expect(page.locator('#enq-open-email')).toHaveAttribute('href', /^mailto:b\.sadik\.projects1448@gmail\.com\?subject=%5BEnquiry%5D/);
});

test('home FAQ links to the enquiries page and every language renders it', async ({ page }) => {
  await page.goto('/#/');
  await page.locator('.faq-action').click();
  await expect(page).toHaveURL(/#\/enquiries$/);
  for (const code of ['ar', 'tr']) {
    await page.locator(`[data-language="${code}"]`).click();
    await expect(page.locator('#main')).not.toContainText(/enq[A-Z]/);
    await expect(page.locator('.enquiry-faq details')).toHaveCount(18);
  }
});

test('one-day Introduction to Management booking shows its details and a short payment choice', async ({ page }) => {
  await page.goto('/#/apply');
  await expect(page.locator('.intro-booking')).toContainText('Introduction to Management');
  await expect(page.locator('.intro-booking')).toContainText('$10');
  await page.locator('.intro-booking a.button').click();
  await expect(page).toHaveURL(/#\/apply\/management-intro$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Introduction to Management');
  await expect(page.locator('.intro-ticket-page .ticket')).toBeVisible();
  await expect(page.locator('[name="introGroup"]:checked')).toHaveValue('management-intro-am');
  await expect(page.locator('[name="paymentMethod"]:checked')).toHaveValue('sham-cash');
  for (const code of ['ar', 'tr', 'ru']) {
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.goto('/#/apply/management-intro');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('.intro-ticket-page')).not.toContainText(/intro[A-Z]|enrol[A-Z]|apply[A-Z]/);
  }
});

test('one-day ticket fits a narrow Arabic screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('safinah-language', 'ar'));
  await page.goto('/#/apply/management-intro');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.intro-ticket-page .ticket')).toBeVisible();
  await expect(page.locator('[name="introGroup"]')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
