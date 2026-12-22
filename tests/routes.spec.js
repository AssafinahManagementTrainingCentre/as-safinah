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

test('Apply page books the one-day course and lists all seven programmes', async ({ page }) => {
  await page.goto('/#/apply');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Introduction to Management');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('.pass-courses li')).toHaveCount(7);
  await page.locator('.pass-courses a[href="#/apply/leadership"]').click();
  await expect(page.locator('#enrol-course')).toHaveValue('leadership');
  await expect(page.locator('#pass-voyage')).toHaveText('Leadership Development');
  await page.locator('#enrol-course').selectOption('management');
  await expect(page.locator('#pass-voyage')).toHaveText('Management Development');
  await expect(page.locator('#pass-course-status')).toHaveText('Enrolment opens soon');
  await page.getByRole('link', { name: 'Back to the one-day course' }).click();
  await expect(page).toHaveURL(/#\/apply$/);
});

test('Apply pages render in every language with no raw keys or sideways scrolling', async ({ page }) => {
  for (const code of ['en', 'ar', 'tr', 'ru']) {
    for (const place of ['/#/apply', '/#/apply/management']) {
      await page.goto(place);
      await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', code);
      await expect(page.locator('#enrolment-form')).toBeVisible();
      const text = await page.locator('.enrolment-page').innerText();
      expect(text).not.toMatch(/\b(apply|enrol|intro|interest|pass)[A-Z]|undefined/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  }
});

test('the full course form offers four ways to pay and asks for billing details only when needed', async ({ page }) => {
  await page.goto('/#/apply/management');
  await expect(page.locator('#enrol-course option')).toHaveCount(7);
  for (const id of ['#enrol-name', '#enrol-email', '[name="consent"]']) await expect(page.locator(id)).toHaveAttribute('required', '');
  await expect(page.locator('[name="fee"]')).toHaveCount(4);
  await expect(page.locator('#enrol-org-name')).toBeHidden();
  await page.getByLabel('My organisation pays').check();
  await expect(page.locator('#enrol-org-name')).toBeVisible();
  await page.getByLabel('Apply for support').check();
  await expect(page.locator('#enrol-org-name')).toBeHidden();
  await expect(page.locator('#pass-payment')).toHaveText('Support requested');
  await expect(page.locator('#enrolment-form button[type=submit]')).toBeDisabled();
  await expect(page.locator('#enrol-status')).toContainText('Online enrolment is unavailable');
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

test('the one-day booking offers Sham Cash and cash only and fills in the ticket', async ({ page }) => {
  await page.goto('/#/apply/management-intro');
  await expect(page.locator('.pass-when')).toContainText(/Saturday,? 2 January 2027/);
  await expect(page.locator('.pass-stub')).toContainText('$10');
  await expect(page.locator('.intro-payment input')).toHaveCount(2);
  await expect(page.locator('.intro-payment input:checked')).toHaveValue('sham-cash');
  await expect(page.locator('#enrolment-form')).not.toContainText('support');
  await page.locator('#enrol-name').fill('Test Student');
  await page.getByLabel('Afternoon').check();
  await expect(page.locator('#pass-passenger')).toHaveText('Test Student');
  await expect(page.locator('#pass-time')).toHaveText('13:30');
});
