import { test, expect } from '@playwright/test';

// Supabase is replaced with route mocks: nothing is sent to the real project.
const supabaseUrl = 'https://intake-test.supabase.co';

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

async function fillEnrolment(page) {
  await page.goto('/#/apply/management');
  await page.locator('#enrol-name').fill('Test Student');
  await page.locator('#enrol-email').fill('student@example.com');
  await page.locator('#enrol-phone').fill(' +90 555 000 0000 ');
  await page.locator('#enrol-location').fill('Istanbul, Türkiye');
  await expect(page.locator('#enrol-course')).toHaveValue('management');
  await page.getByLabel('My organisation').check();
  await page.locator('#enrol-org-name').fill('Example Trust');
  await page.locator('#enrol-org-contact').fill('Finance Team');
  await page.locator('#enrol-org-email').fill('billing@example.com');
  await page.getByLabel('I would like to apply for sponsorship').check();
  await page.locator('[name="consent"]').check();
  await page.getByRole('button', { name: 'Send enrolment request' }).click();
}

test('enrolment is saved to Supabase and the email draft is still shown', async ({ page }) => {
  const calls = await mockIntake(page, '11111111-1111-4111-8111-111111111111');
  await fillEnrolment(page);
  await expect(page.locator('#enrol-status')).toHaveText(/we have received this/);
  await expect(page.locator('#enrol-open-email')).toHaveAttribute('href', /^mailto:/);
  expect(calls).toHaveLength(1);
  expect(calls[0].fn).toBe('submit_enrolment');
  expect(calls[0].headers.apikey).toBe('publishable-test-key');
  expect(calls[0].body).toEqual({
    p_full_name: 'Test Student', p_email: 'student@example.com', p_programme_id: 'management', p_message: null,
    p_funding_route: 'organisation', p_organisation_name: 'Example Trust', p_billing_contact: 'Finance Team',
    p_billing_email: 'billing@example.com', p_billing_reference: null, p_sponsorship_requested: true,
    p_payment_method: null, p_payment_note: null, p_lang: 'en',
    p_phone: '+90 555 000 0000', p_location: 'Istanbul, Türkiye',
  });
  await expect(page.locator('#enrol-draft-text')).toHaveValue(/Phone or WhatsApp \(optional\): \+90 555[\s\S]*City and country \(optional\): Istanbul/);
});

test('enrolment page explains what happens next in every language', async ({ page }) => {
  await page.goto('/#/apply/management');
  await expect(page.locator('.enrolment-steps li')).toHaveCount(4);
  await expect(page.locator('.enrolment-steps')).toContainText('80% attendance');
  for (const code of ['ar', 'tr', 'ru']) {
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('.enrolment-page')).not.toContainText(/enrol[A-Z]|enqPhone/);
    await expect(page.locator('#enrol-course')).toHaveValue('management');
  }
});

test('enrolment falls back to email when saving fails or is limited', async ({ page }) => {
  await mockIntake(page, 'error');
  await fillEnrolment(page);
  await expect(page.locator('#enrol-status')).toHaveText(/could not save this online/);
  await expect(page.locator('#enrol-draft-text')).toHaveValue(/Example Trust/);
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
