import { test, expect } from '@playwright/test';

const testOrigin = 'http://127.0.0.1:8080';
const enrolmentProject = 'https://enrolment-preview.supabase.co';
const turnstileKey = '1x00000000000000000000AA';

async function configureEnrolment(page, { url = '', siteKey = '', contact = '' } = {}) {
  await page.unroute(testOrigin + '/');
  await page.route(testOrigin + '/', async route => {
    const original = await route.fetch();
    const html = (await original.text())
      .replace(/name="safinah-supabase-url" content="[^"]*"/, `name="safinah-supabase-url" content="${url}"`)
      .replace(/name="safinah-supabase-publishable-key" content="[^"]*"/, 'name="safinah-supabase-publishable-key" content=""')
      .replace(/name="safinah-turnstile-site-key" content="[^"]*"/, `name="safinah-turnstile-site-key" content="${siteKey}"`)
      .replace(/name="safinah-application-contact" content="[^"]*"/, `name="safinah-application-contact" content="${contact}"`);
    await route.fulfill({ response: original, body: html });
  });
}

test.beforeEach(async ({ page }) => {
  await configureEnrolment(page, { url: enrolmentProject, siteKey: turnstileKey });
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `let callbacks, challenge = 0;
        window.turnstile = {
          render(host, options) { window.enrolSiteKey = options.sitekey; callbacks = options; options.callback('test-token-' + ++challenge); return 'widget'; },
          reset() { callbacks.callback('test-token-' + ++challenge); },
          remove() {},
        };`,
    })
  );
});

test('without online settings or a fallback address the application directs visitors to the centre', async ({ page }) => {
  await configureEnrolment(page);
  await page.goto('/#/apply');
  await expect(page.locator('#main')).toContainText('Online enrolment is unavailable');
  await expect(page.locator('#main a[href="#/contact"]')).toBeVisible();
  await expect(page.locator('#enrolment-form')).toHaveCount(0);
});

test('the offline email draft uses only the configured contact address', async ({ page }) => {
  await configureEnrolment(page, { contact: 'enrolment@example.test' });
  await page.goto('/#/apply');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.test');
  await page.locator('#enrol-course').selectOption('management');
  await page.locator('[name="consent"]').check();
  await page.getByRole('button', { name: 'Prepare enrolment email' }).click();
  await expect(page.locator('#enrol-open-email')).toHaveAttribute('href', /^mailto:enrolment@example\.test\?subject=/);
});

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

test('home Apply link opens the form without a separate Apply button in the header controls', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('header .header-controls a[href="#/apply"]')).toHaveCount(0);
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

test('all seven course pages use the same online enrolment form', async ({ page }) => {
  const submissions = [];
  await page.route(`${enrolmentProject}/functions/v1/submit-application`, async route => {
    submissions.push(route.request().postDataJSON().programmeId);
    await route.fulfill({
      status: 201,
      headers: { 'Access-Control-Allow-Origin': testOrigin },
      json: { id: '66ff9547-ae75-4147-ba3e-4eda14ec68dd', reference: 'AS-0001' },
    });
  });
  const courseIds = ['management', 'leadership', 'engineering', 'it-digital', 'education', 'languages', 'research'];
  for (const courseId of courseIds) {
    await page.goto(`/#/course/${courseId}`);
    await page.locator(`.course-hero a[href="#/apply/${courseId}"]`).click();
    await expect(page.locator('#enrol-course')).toHaveValue(courseId);
    await page.locator('#enrol-name').fill('Test Student');
    await page.locator('#enrol-email').fill('student@example.test');
    await page.locator('[name="consent"]').check();
    await page.getByRole('button', { name: 'Submit application' }).click();
    await expect(page.locator('#enrol-status')).toContainText('AS-0001');
  }
  expect(submissions).toEqual(courseIds);

  await page.goto('/#/apply/unknown-course');
  await expect(page.locator('#enrolment-form')).toHaveCount(0);
});

test('student enrolment form preserves values on failure and confirms only a saved application', async ({ page }) => {
  const submissions = [];
  const id = '66ff9547-ae75-4147-ba3e-4eda14ec68dd';
  const reference = 'AS-0001';
  await page.route(`${enrolmentProject}/functions/v1/submit-application`, async route => {
    submissions.push(route.request().postDataJSON());
    const response = submissions.length === 1
      ? { status: 503, json: { error: 'unavailable' } }
      : { status: 201, json: { id, reference } };
    await route.fulfill({ ...response, headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:8080' } });
  });
  await page.goto('/#/apply');
  await expect.poll(() => page.evaluate(() => window.enrolSiteKey)).toBe(turnstileKey);
  await expect(page.locator('#enrol-course option')).toHaveCount(8);
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-course').selectOption('management');
  await page.locator('#enrol-message').fill('Training inquiry');
  const send = page.getByRole('button', { name: 'Submit application' });
  await send.click();
  expect(submissions).toHaveLength(0);

  await page.locator('[name="consent"]').check();
  await send.click();
  await expect(page.locator('#enrol-status')).toContainText('could not confirm');
  await expect(page.locator('#enrol-name')).toHaveValue('Test Student');
  await expect(page.locator('#enrol-email')).toHaveValue('student@example.com');
  await expect(page.locator('#enrol-course')).toHaveValue('management');
  await expect(page.locator('#enrol-message')).toHaveValue('Training inquiry');
  await send.click();
  await expect(page.locator('#enrol-status')).toHaveText(`Application received. Reference: ${reference}`);
  await expect(send).toBeHidden();
  await expect(page.locator('#enrol-payment')).toBeHidden();
  expect(submissions).toEqual(['test-token-1', 'test-token-2'].map(turnstileToken => ({
    fullName: 'Test Student', email: 'student@example.com', programmeId: 'management',
    message: 'Training inquiry', consent: true, turnstileToken,
  })));
});

for (const [lang, title] of [
  ['en', 'Pay with Sham Cash'], ['ar', 'الدفع عبر شام كاش'],
  ['tr', 'Sham Cash ile ödeme'], ['ru', 'Оплата через Sham Cash'],
]) {
  test(`submitted application displays a test payment quote in ${lang}`, async ({ page }) => {
    await page.addInitScript(language => {
      if (language === 'ru') localStorage.setItem('safinah-language', language);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async text => { window.copiedReference = text; } },
      });
    }, lang);
    await page.route(`${enrolmentProject}/functions/v1/submit-application`, route => route.fulfill({
      status: 201,
      headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:8080' },
      json: {
        id: '66ff9547-ae75-4147-ba3e-4eda14ec68dd', reference: 'AS-0001',
        payment: { amountMinor: 10000, currency: 'SYP', recipient: 'DEMO-RECIPIENT', test: true },
      },
    }));
    await page.goto('/#/apply');
    if (lang === 'ar' || lang === 'tr') await page.locator(`[data-language="${lang}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('#enrol-payment')).toBeHidden();
    await page.locator('#enrol-name').fill('Test Student');
    await page.locator('#enrol-email').fill('student@example.test');
    await page.locator('#enrol-course').selectOption('management');
    await page.locator('[name="consent"]').check();
    await page.locator('#enrolment-form button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.locator('#enrol-payment-test')).toBeVisible();
    await expect(page.locator('#enrol-payment-amount')).toContainText('SYP');
    await expect(page.locator('#enrol-payment-recipient')).toHaveText('DEMO-RECIPIENT');
    await expect(page.locator('#enrol-payment-comment')).toHaveText('AS-0001');
    await page.locator('#enrol-payment-copy').click();
    await expect.poll(() => page.evaluate(() => window.copiedReference)).toBe('AS-0001');
  });
}

test('language switch changes document language and direction', async ({ page }) => {
  await page.goto('/#/how');
  await page.locator('[data-language="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
