import { test, expect } from '@playwright/test';

// Supabase is replaced with route mocks: nothing is sent to the real project.
const supabaseUrl = 'https://sponsorship-test.supabase.co';

async function mockRpc(page, result) {
  const calls = [];
  await page.addInitScript(url => { window.SAFINAH_CONFIG = { supabaseUrl: url, supabaseKey: 'publishable-test-key' }; }, supabaseUrl);
  await page.route(`${supabaseUrl}/rest/v1/rpc/*`, route => {
    calls.push({ fn: route.request().url().split('/').pop(), body: route.request().postDataJSON() });
    if (result === 'error') return route.fulfill({ status: 500, json: { message: 'error' } });
    return route.fulfill({ json: result });
  });
  return calls;
}

async function fillSponsorship(page, amount = 'Part of the fee') {
  await page.goto('/#/sponsorship');
  await page.locator('#spon-name').fill('Test Learner');
  await page.locator('#spon-email').fill('Learner@Example.com');
  await page.locator('#spon-phone').fill(' +90 555 111 2222 ');
  await expect(page.locator('#spon-course')).toHaveValue('management');
  await page.getByRole('radio', { name: amount }).check();
  if (amount === 'Part of the fee') await page.locator('#spon-contribution').fill('About half');
  await page.locator('#spon-situation').selectOption('volunteer');
  await page.locator('#spon-organisation').fill('Local Relief Group');
  await page.locator('#spon-reason').fill('I volunteer full time and have no income.');
  await page.locator('#spon-plan').fill('To run our volunteer team better.');
  await page.locator('[name="declaration"]').check();
  await page.locator('[name="consent"]').check();
  await page.getByRole('button', { name: 'Send sponsorship application' }).click();
}

test('sponsorship application is saved to Supabase and the email draft is shown', async ({ page }) => {
  const calls = await mockRpc(page, '22222222-2222-4222-8222-222222222222');
  await fillSponsorship(page);
  await expect(page.locator('#spon-status')).toHaveText(/we have received this/);
  await expect(page.locator('#spon-open-email')).toHaveAttribute('href', /^mailto:b\.sadik\.projects1448@gmail\.com\?subject=%5BSponsorship%20application%5D/);
  expect(calls).toEqual([{ fn: 'submit_sponsorship', body: {
    p_full_name: 'Test Learner', p_email: 'Learner@Example.com', p_phone: '+90 555 111 2222', p_location: null,
    p_programme_id: 'management', p_amount: 'part', p_contribution: 'About half', p_situation: 'volunteer',
    p_organisation_name: 'Local Relief Group', p_reason: 'I volunteer full time and have no income.',
    p_plan: 'To run our volunteer team better.', p_lang: 'en',
  } }]);
  await expect(page.locator('#spon-draft-text')).toHaveValue(/How much of the fee do you need sponsored\? Part of the fee[\s\S]*About half[\s\S]*Declaration: confirmed/);
});

test('the contribution field only applies to part sponsorship, and failures fall back to email', async ({ page }) => {
  const calls = await mockRpc(page, 'error');
  await page.goto('/#/sponsorship');
  await expect(page.locator('#spon-contribution')).toBeHidden();
  await page.getByRole('radio', { name: 'Part of the fee' }).check();
  await expect(page.locator('#spon-contribution')).toBeVisible();
  await page.getByRole('radio', { name: 'The full fee' }).check();
  await expect(page.locator('#spon-contribution')).toBeHidden();
  await fillSponsorship(page, 'The full fee');
  await expect(page.locator('#spon-status')).toHaveText(/could not save/);
  expect(calls[0].body.p_amount).toBe('full');
  expect(calls[0].body.p_contribution).toBeNull();
});

test('required answers block sending', async ({ page }) => {
  const calls = await mockRpc(page, 'unused');
  await page.goto('/#/sponsorship');
  await page.getByRole('button', { name: 'Send sponsorship application' }).click();
  await expect(page.locator('#spon-draft')).toBeHidden();
  expect(calls).toHaveLength(0);
});

test('the form is linked from enrolment, the Management page and the footer', async ({ page }) => {
  await page.goto('/#/apply/management');
  await page.locator('#enrol-sponsorship-note a[href="#/sponsorship/management"]').click();
  await expect(page.locator('h1')).toHaveText('Sponsorship application');
  await page.goto('/#/course/management');
  await expect(page.locator('.course-sponsorship a')).toHaveAttribute('href', '#/sponsorship/management');
  await expect(page.locator('.site-footer a[href="#/sponsorship"]')).toHaveText('Sponsorship');
});

test('sponsorship page works in every language with no raw keys', async ({ page }) => {
  for (const code of ['ar', 'tr', 'ru']) {
    await page.goto('/#/sponsorship');
    await page.evaluate(lang => localStorage.setItem('safinah-language', lang), code);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('html')).toHaveAttribute('dir', code === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('.sponsorship-page')).not.toContainText(/spon[A-Z]|enrol[A-Z]|enqPhone/);
    await expect(page.locator('#spon-situation option')).toHaveCount(7);
  }
});
