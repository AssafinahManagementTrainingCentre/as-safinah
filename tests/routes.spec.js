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

test('header Apply link opens the student enrolment form', async ({ page }) => {
  test.skip(test.info().project.name !== 'chromium', 'The header Apply button is hidden on mobile.');
  await page.goto('/#/');
  await page.locator('header a.apply-button').click();
  await expect(page).toHaveURL(/#\/apply$/);
  await expect(page.locator('.choice-card')).toHaveCount(7);
});

test('mobile menu Apply link opens the student enrolment form', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chrome', 'Mobile menu is only shown in the mobile project.');
  await page.goto('/#/');
  await page.locator('#menu-toggle').click();
  await page.locator('#mobile-menu a[href="#/apply"]').click();
  await expect(page).toHaveURL(/#\/apply$/);
  await expect(page.locator('.choice-card')).toHaveCount(7);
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
  await expect(page.locator('.choice-card')).toHaveCount(7);
});

test('contact page renders its main reference sections', async ({ page }) => {
  await page.goto('/#/contact');
  await expect(page.locator('.contact-frame')).toBeVisible();
  await expect(page.locator('.contact-pillar')).toHaveCount(4);
  await expect(page.locator('.contact-pass')).toBeVisible();
  await expect(page.locator('.contact-details')).toBeVisible();
});

test('Apply page lists every programme: Management to enrol, the rest to register interest', async ({ page }) => {
  await page.goto('/#/apply');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Courses on offer');
  await expect(page.locator('.choice-card')).toHaveCount(7);
  await expect(page.locator('.choice-card.is-open')).toHaveCount(1);
  await expect(page.locator('.choice-card.is-open h2')).toHaveText('Management Development');
  await expect(page.locator('.choice-card:not(.is-open) .choice-action')).toHaveCount(6);
  await page.locator('.choice-card.is-open .choice-action').click();
  await expect(page).toHaveURL(/#\/apply\/management$/);
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await page.getByRole('link', { name: 'Choose another programme' }).click();
  await page.locator('.choice-card', { hasText: 'Leadership Development' }).locator('.choice-action').click();
  await expect(page).toHaveURL(/#\/apply\/leadership$/);
  await expect(page.locator('#interest-form')).toBeVisible();
  await expect(page.locator('#enrolment-form')).toHaveCount(0);
  for (const code of ['ar', 'tr', 'ru']) {
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.goto('/#/apply');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('.course-chooser')).not.toContainText(/apply[A-Z]|openModules|interestButton/);
  }
});

test('student enrolment form lists courses and requires email consent', async ({ page }) => {
  await page.goto('/#/apply/management');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('#enrol-course option')).toHaveCount(8);
  await expect(page.locator('#enrol-course option:not([disabled])')).toHaveCount(1);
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
  await expect(page.locator('#enrol-payment-method option')).toHaveCount(1);
  await expect(page.locator('#enrol-payment-method')).toHaveValue('cash');
  const prepare = page.getByRole('button', { name: 'Send enrolment request' });
  await prepare.click();
  await expect(page.locator('#enrol-draft')).toBeHidden();
  await page.locator('[name="consent"]').check();
  await prepare.click();
  await expect(page).toHaveURL(/#\/apply\/management$/);
  await expect(page.getByRole('textbox', { name: 'Email draft' })).toHaveValue(/Test Student[\s\S]*student@example\.com[\s\S]*Management[\s\S]*Training inquiry[\s\S]*Myself \(self-funded\)[\s\S]*Payment method: Cash at the centre/);
  await expect(page.getByRole('link', { name: 'Open in your email app' })).toHaveAttribute('href', /^mailto:b\.sadik\.projects1448@gmail\.com\?subject=.*&body=/);
  await page.locator('#enrol-message').fill('Updated inquiry');
  await expect(page.locator('#enrol-draft')).toBeHidden();
});

test('organisation-billed enrolment needs billing details and can request sponsorship', async ({ page }) => {
  await page.goto('/#/apply/management');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-course').selectOption('management');
  await page.locator('[name="consent"]').check();
  const prepare = page.getByRole('button', { name: 'Send enrolment request' });
  await page.getByLabel('My organisation').check();
  await prepare.click();
  await expect(page.locator('#enrol-draft')).toBeHidden();
  await page.locator('#enrol-org-name').fill('Example Trust');
  await page.locator('#enrol-org-contact').fill('Finance Team');
  await page.locator('#enrol-org-email').fill('billing@example.com');
  await prepare.click();
  await expect(page.getByRole('textbox', { name: 'Email draft' })).toHaveValue(/My organisation[\s\S]*Organisation name: Example Trust[\s\S]*Billing contact email: billing@example\.com/);
  await expect(page.getByRole('textbox', { name: 'Email draft' })).not.toHaveValue(/Sponsorship requested/);
  await page.getByLabel('I would like to apply for sponsorship').check();
  await page.getByLabel('Myself (self-funded)').check();
  await page.locator('#enrol-payment-method').selectOption('cash');
  await prepare.click();
  const draft = page.getByRole('textbox', { name: 'Email draft' });
  await expect(draft).toHaveValue(/Payment method: Cash at the centre[\s\S]*Sponsorship requested: yes/);
  await expect(draft).not.toHaveValue(/Example Trust/);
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
  await expect(page.locator('#enq-open-email')).toHaveAttribute('href', /^mailto:bilalsadik@as-safinah\.org\?subject=%5BEnquiry%5D/);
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
