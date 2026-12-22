import { test, expect } from '@playwright/test';

// Supabase is replaced with route mocks: nothing is sent to the real project.
const supabaseUrl = 'https://intake-test.supabase.co';
const applicationEndpoint = supabaseUrl + '/functions/v1/submit-verified-application';

async function mockIntake(page, result) {
  const calls = [];
  await page.addInitScript(url => { window.SAFINAH_CONFIG = { supabaseUrl: url, supabaseKey: 'publishable-test-key' }; }, supabaseUrl);
  await page.route(`${supabaseUrl}/rest/v1/rpc/*`, route => {
    calls.push({ fn: route.request().url().split('/').pop(), headers: route.request().headers(), body: route.request().postDataJSON() });
    if (result === 'error') return route.fulfill({ status: 500, json: { message: 'error' } });
    return route.fulfill({ json: result });
  });
  return calls;
}

async function mockApplication(page, respond) {
  const calls = [];
  await page.addInitScript(url => {
    window.SAFINAH_CONFIG = { applicationSupabaseUrl: url, applicationTurnstileSiteKey: 'test-sitekey' };
  }, supabaseUrl);
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'let verify, count = 0; window.turnstile = { render(_, options) { verify = options.callback; verify("test-token-" + ++count); return "widget"; }, reset() { verify("test-token-" + ++count); }, remove() {} };',
  }));
  await page.route(applicationEndpoint, route => {
    calls.push(route.request().postDataJSON());
    return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, ...respond(calls.length) });
  });
  return calls;
}
async function fillEnrolment(page) {
  await page.goto('/#/apply/management');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-messenger').selectOption('whatsapp');
  await page.locator('#enrol-contact').fill(' +90 555 000 0000 ');
  await page.locator('#enrol-location').fill('Istanbul, Türkiye');
  await expect(page.locator('#enrol-course')).toHaveValue('management');
  await page.getByLabel('My organisation pays').check();
  await page.locator('#enrol-org-name').fill('Example Trust');
  await page.locator('#enrol-org-contact').fill('Finance Team');
  await page.locator('#enrol-org-email').fill('billing@example.com');
  await page.locator('[name="consent"]').check();
  await page.getByRole('button', { name: 'Register interest' }).click();
}

test('the verified form preserves billing and contact details and returns a reference', async ({ page }) => {
  const calls = await mockApplication(page, () => ({ status: 201, json: { id: 'saved', reference: 'AS-0001' } }));
  await fillEnrolment(page);
  await expect(page.locator('#enrol-status')).toContainText('AS-0001');
  await expect(page.locator('#enrol-payment')).toBeHidden();
  expect(calls).toEqual([{
    fullName: 'Test Student', email: 'student@example.com', programmeId: 'management', message: '',
    lang: 'en', phone: '+90 555 000 0000', telegramContact: null, location: 'Istanbul, Türkiye',
    funding: 'organisation', organisationName: 'Example Trust', billingContact: 'Finance Team',
    billingEmail: 'billing@example.com', billingReference: null, sponsorship: false,
    paymentMethod: null, paymentNote: null, consent: true, turnstileToken: 'test-token-1',
  }]);
});

test('all seven programmes submit through the same verified application route', async ({ page }) => {
  const calls = await mockApplication(page, () => ({
    status: 201, json: { id: 'saved', reference: 'AS-0001',
      payment: { amountMinor: 10000, currency: 'SYP', recipient: 'TEST-RECIPIENT', test: true } },
  }));
  const ids = ['management', 'leadership', 'education', 'languages', 'it-digital', 'engineering', 'research'];
  for (const id of ids) {
    await page.goto('/#/');
    await page.goto('/#/apply/management', { waitUntil: 'domcontentloaded' });
    await page.locator('#enrol-course').selectOption(id);
    await expect(page.locator('#enrol-course')).toHaveValue(id);
    await page.locator('#enrol-name').fill('Test Student');
    await page.locator('#enrol-email').fill('student@example.test');
    await page.locator('#enrol-messenger').selectOption('telegram');
    await page.locator('#enrol-contact').fill('@teststudent');
    await page.locator('[name="fee"][value="sham-cash"]').check();
    await page.locator('#enrolment-form [name=consent]').check();
    await page.locator('#enrolment-form button[type=submit]').click();
    await expect(page.locator('#enrol-payment-test')).toBeVisible();
    await expect(page.locator('#enrol-payment-comment')).toHaveText('AS-0001');
  }
  expect(calls.map(call => call.programmeId)).toEqual(ids);
  expect(calls.every(call => call.telegramContact === '@teststudent')).toBe(true);
});

test('Apply requires WhatsApp or Telegram in addition to email', async ({ page }) => {
  const calls = await mockApplication(page, () => ({ status: 201, json: { id: 'saved', reference: 'AS-0001' } }));
  await page.goto('/#/apply/leadership');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.test');
  await expect(page.locator('#enrol-contact')).toBeHidden();
  await page.locator('#enrol-messenger').selectOption('whatsapp');
  await expect(page.locator('#enrol-contact')).toBeVisible();
  await expect(page.locator('#enrol-contact')).toHaveAttribute('type', 'tel');
  await page.locator('#enrol-course').selectOption('management');
  await page.locator('[name="fee"][value="cash"]').check();
  await page.locator('[name="consent"]').check();
  await page.locator('#enrolment-form button[type="submit"]').click();
  expect(calls).toHaveLength(0);
  await expect(page.locator('#enrol-contact')).toHaveJSProperty('validationMessage', 'Enter your WhatsApp number.');
  await page.locator('#enrol-contact').fill('+963 900 000 000');
  await page.locator('#enrol-messenger').selectOption('telegram');
  await expect(page.locator('#enrol-contact')).toBeVisible();
  await expect(page.locator('#enrol-contact')).toHaveAttribute('type', 'text');
  await expect(page.locator('#enrol-contact')).toHaveValue('');
  await page.locator('#enrolment-form button[type="submit"]').click();
  expect(calls).toHaveLength(0);
  await expect(page.locator('#enrol-contact')).toHaveJSProperty('validationMessage', 'Enter your Telegram username or link.');
  await page.locator('#enrol-contact').fill('@teststudent');
  await page.locator('#enrolment-form button[type="submit"]').click();
  await expect(page.locator('#enrol-status')).toContainText('AS-0001');
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ phone: null, telegramContact: '@teststudent' });
});

test('enrolment page explains what happens next in every language', async ({ page }) => {
  await page.goto('/#/apply/management');
  await expect(page.locator('.pass-steps li')).toHaveCount(4);
  await expect(page.locator('.pass-steps')).toContainText('80% attendance');
  for (const code of ['ar', 'tr', 'ru']) {
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('.enrolment-page')).not.toContainText(/enrol[A-Z]|enqPhone/);
    await expect(page.locator('#enrol-course')).toHaveValue('management');
  }
});

test('failed verification preserves the form and can be retried', async ({ page }) => {
  const calls = await mockApplication(page, attempt => attempt === 1
    ? { status: 403, json: { error: 'challenge_failed' } }
    : { status: 201, json: { id: 'saved', reference: 'AS-0002' } });
  await fillEnrolment(page);
  await expect(page.locator('#enrol-status')).toContainText(/verification/i);
  await expect(page.locator('#enrol-org-name')).toHaveValue('Example Trust');
  await page.getByRole('button', { name: 'Register interest' }).click();
  await expect(page.locator('#enrol-status')).toContainText('AS-0002');
  expect(calls.map(call => call.turnstileToken)).toEqual(['test-token-1', 'test-token-2']);
});

test('enquiry is saved with its English topic and the visitor language', async ({ page }) => {
  const calls = await mockIntake(page, null);
  await page.goto('/#/enquiries');
  await page.locator('[data-language="tr"]').click();
  await page.locator('#enq-name').fill('Test Visitor');
  await page.locator('#enq-email').fill('visitor@example.com');
  await page.locator('#enq-topic').selectOption('2');
  await page.locator('#enq-message').fill('Can my employer pay?');
  await page.locator('#enquiry-form [name="consent"]').check();
  await page.locator('#enquiry-form button[type="submit"]').click();
  await expect(page.locator('#enq-status')).toContainText('son bir saatte', { ignoreCase: true });
  expect(calls).toHaveLength(1);
  expect(calls[0].fn).toBe('submit_enquiry');
  expect(calls[0].body).toMatchObject({ p_full_name: 'Test Visitor', p_email: 'visitor@example.com', p_phone: null, p_message: 'Can my employer pay?', p_lang: 'tr' });
  const topics = await page.evaluate(async () => (await import('/js/i18n.js')).translate('en', 'enqTopics').split('|'));
  expect(calls[0].body.p_topic).toBe(topics[2]);
});

async function bookIntro(page, method) {
  await page.goto('/#/apply/management-intro');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-messenger').selectOption('telegram');
  await page.locator('#enrol-contact').fill('@student');
  await page.locator('.intro-groups').getByLabel('Morning').check();
  if (method === 'cash') await page.locator('.intro-payment').getByLabel('Cash at the centre').check();
  await page.locator('[name="consent"]').check();
  await page.getByRole('button', { name: 'Book my seat' }).click();
}
const usdQuote = { amountMinor: 1000, currency: 'USD', recipient: 'TEST-RECIPIENT', test: true };

test('a one-day booking paid by Sham Cash shows the $10 amount, reference and QR code', async ({ page }) => {
  const calls = await mockApplication(page, () => ({ status: 201, json: { id: 'saved', reference: 'AS-0010', waitlisted: false, payment: usdQuote } }));
  await bookIntro(page, 'sham-cash');
  await expect(page.locator('#enrol-payment')).toBeVisible();
  await expect(page.locator('#enrol-payment-amount')).toContainText('10');
  await expect(page.locator('#enrol-payment-amount')).toContainText('USD');
  await expect(page.locator('#enrol-payment-comment')).toHaveText('AS-0010');
  await expect(page.locator('#enrol-payment-qr')).toBeVisible();
  await expect(page.locator('#enrol-read-online')).toBeVisible();
  expect(calls[0]).toMatchObject({ programmeId: 'management-intro-am', funding: 'self', paymentMethod: 'sham-cash', telegramContact: '@student' });
});

test('a one-day booking paid in cash shows the centre instructions', async ({ page }) => {
  await mockApplication(page, () => ({ status: 201, json: { id: 'saved', reference: 'AS-0011', waitlisted: false } }));
  await bookIntro(page, 'cash');
  await expect(page.locator('#enrol-cash')).toBeVisible();
  await expect(page.locator('#enrol-cash-reference')).toHaveText('AS-0011');
  await expect(page.locator('#enrol-payment')).toBeHidden();
});

test('a one-day booking past the seat limit joins the waiting list without payment details', async ({ page }) => {
  await mockApplication(page, () => ({ status: 201, json: { id: 'saved', reference: 'AS-0012', waitlisted: true } }));
  await bookIntro(page, 'sham-cash');
  await expect(page.locator('#enrol-waitlisted')).toBeVisible();
  await expect(page.locator('#enrol-payment')).toBeHidden();
  await expect(page.locator('#enrol-read-online')).toBeHidden();
});

test('the booking card shows seats left in each group from the database', async ({ page }) => {
  const calls = await mockIntake(page, { courseId: 'x', startsAt: '2027-01-02T06:00:00Z', venue: 'As Safinah Centre, Aqrabat', seatLimit: 15, seatsLeft: 12, holdHours: 48, amountMinor: 1000, currency: 'USD' });
  await page.goto('/#/apply/management-intro');
  await expect(page.locator('[data-booking-seats="management-intro-am"]')).toHaveText('12 of 15 seats left');
  await expect(page.locator('[data-booking-seats="management-intro-pm"]')).toHaveText('12 of 15 seats left');
  expect(calls.map(call => call.body.p_course_id).sort()).toEqual(['management-intro-am', 'management-intro-pm']);
});

test('asking for support saves the request and leads to the support form', async ({ page }) => {
  const calls = await mockApplication(page, () => ({ status: 201, json: { id: 'saved', reference: 'AS-0013' } }));
  await page.goto('/#/apply/leadership');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-messenger').selectOption('telegram');
  await page.locator('#enrol-contact').fill('@student');
  await page.getByRole('radio', { name: 'Arabic' }).check();
  await page.getByLabel('Apply for support').check();
  await page.locator('#enrol-message').fill('Evenings suit me.');
  await page.locator('[name="consent"]').check();
  await page.getByRole('button', { name: 'Register interest' }).click();
  await expect(page.locator('#enrol-support')).toBeVisible();
  await expect(page.locator('#enrol-thanks')).toBeHidden();
  await expect(page.locator('#pass-reference')).toHaveText('AS-0013');
  expect(calls[0]).toMatchObject({ programmeId: 'leadership', funding: 'self', paymentMethod: 'other', sponsorship: true, message: 'Preferred class language: Arabic\nEvenings suit me.' });
  await page.locator('#enrol-support-link').click();
  await expect(page).toHaveURL(/#\/sponsorship\/leadership$/);
  await expect(page.locator('#spon-course')).toHaveValue('leadership');
});
