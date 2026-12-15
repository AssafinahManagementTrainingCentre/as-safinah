import { test, expect } from '@playwright/test';

// Supabase is replaced with route mocks: no network, no real accounts or handbook text.
const supabaseUrl = 'https://handbook.test';
const session = { access_token: 'test-token', refresh_token: 'test-refresh', expires_at: 4102444800, email: 'student@example.test' };
const section = {
  title: 'Section one',
  body: '## Opening\n\nFirst paragraph <b>not markup</b>.\n\n- Point one\n- Point two',
  lang: 'en',
  reader: { name: 'Test Student', email: 'student@example.test' },
};

async function enableReader(page, { signedIn = false } = {}) {
  await page.addInitScript(([url, saved]) => {
    window.SAFINAH_CONFIG = { supabaseUrl: url, supabaseKey: 'publishable-test-key' };
    if (saved) localStorage.setItem('safinah-session', JSON.stringify(saved));
  }, [supabaseUrl, signedIn ? session : null]);
}

function mockRpc(page, name, body, calls = []) {
  return page.route(`${supabaseUrl}/rest/v1/rpc/${name}`, route => {
    calls.push({ headers: route.request().headers(), body: route.request().postDataJSON() });
    route.fulfill({ json: body });
  });
}

test('without Supabase settings the section stays a locked preview', async ({ page }) => {
  // The live site has settings in config.js; blank them to check the switched-off state.
  await page.addInitScript(() => { window.SAFINAH_CONFIG = { supabaseUrl: '', supabaseKey: '' }; });
  await page.goto('/#/course/management/section/1');
  await expect(page.locator('.locked-panel')).toBeVisible();
  await expect(page.locator('.handbook-reader')).toHaveCount(0);
  await page.goto('/#/account');
  await expect(page.locator('#signin-form')).toHaveCount(0);
});

test('student signs in with an emailed code and returns to the section', async ({ page }) => {
  await enableReader(page);
  const sent = [];
  await page.route(`${supabaseUrl}/auth/v1/otp`, route => { sent.push(route.request().postDataJSON()); route.fulfill({ json: {} }); });
  await page.route(`${supabaseUrl}/auth/v1/verify`, route => route.fulfill({ json: { access_token: 'test-token', refresh_token: 'r', expires_in: 3600, user: { email: 'student@example.test' } } }));
  await mockRpc(page, 'read_handbook_section', section);

  await page.goto('/#/course/management/section/1');
  await expect(page.locator('.handbook-reader')).toContainText('Sign in with your enrolled email');
  await page.locator('.handbook-reader a[href="#/account"]').click();
  await page.locator('#signin-email').fill('Student@Example.test');
  await page.locator('#signin-form button').click();
  await expect(page.locator('#code-form')).toContainText('student@example.test');
  expect(sent[0].email).toBe('student@example.test');
  await page.locator('#signin-code').fill('123456');
  await page.locator('#code-form button[type="submit"]').click();
  await expect(page).toHaveURL(/#\/course\/management\/section\/1$/);
  await expect(page.locator('.handbook-reader h1')).toHaveText('Section one');
});

test('signed-in student reads a protected section with a personal watermark', async ({ page }) => {
  await enableReader(page, { signedIn: true });
  const calls = [];
  await mockRpc(page, 'read_handbook_section', section, calls);
  await page.goto('/#/course/management/section/1');

  const reader = page.locator('.handbook-reader');
  await expect(reader).toHaveAttribute('data-state', 'open');
  await expect(reader.locator('.handbook-text h2')).toHaveText('Opening');
  await expect(reader.locator('.handbook-text li')).toHaveCount(2);
  await expect(reader.locator('.handbook-text b')).toHaveCount(0);
  expect(calls[0].headers.authorization).toBe('Bearer test-token');
  expect(calls[0].body).toMatchObject({ p_course_id: 'management', p_section_number: 1, p_lang: 'en' });
  expect(calls[0].body.p_device_id).toMatch(/^[0-9a-f-]{36}$/);

  const watermark = decodeURIComponent(await reader.locator('.handbook-watermark').evaluate(el => el.style.backgroundImage));
  expect(watermark).toContain('Test Student · student@example.test');

  const blocked = await reader.evaluate(el => ['copy', 'contextmenu', 'selectstart'].map(type => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    el.querySelector('.handbook-text p').dispatchEvent(event);
    return event.defaultPrevented;
  }));
  expect(blocked).toEqual([true, true, true]);

  await page.emulateMedia({ media: 'print' });
  await expect(reader.locator('.handbook-text')).toBeHidden();
  await expect(reader.locator('.handbook-print-note')).toBeVisible();
});

for (const [error, text] of [
  ['not_enrolled', 'for students enrolled in this course'],
  ['blocked', 'access to this handbook is paused'],
  ['device_limit', 'maximum number of devices'],
  ['not_available', 'not been published yet'],
]) {
  test(`reader explains the ${error} answer`, async ({ page }) => {
    await enableReader(page, { signedIn: true });
    await mockRpc(page, 'read_handbook_section', { error });
    await page.goto('/#/course/management/section/2');
    await expect(page.locator('.handbook-reader')).toContainText(text);
    await expect(page.locator('.handbook-text')).toHaveCount(0);
  });
}

test('only Management opens the reader; other courses stay in development', async ({ page }) => {
  await enableReader(page, { signedIn: true });
  await page.goto('/#/course/it-digital/section/1');
  // Programmes still in development have no handbook sections yet, so the section route has nothing to open.
  await expect(page.locator('.empty-state')).toBeVisible();
  await expect(page.locator('.handbook-reader')).toHaveCount(0);
});

test('account page lists the student courses and signs out', async ({ page }) => {
  await enableReader(page, { signedIn: true });
  await mockRpc(page, 'my_enrolments', [{ course_id: 'management', status: 'active' }]);
  await page.route(`${supabaseUrl}/auth/v1/logout`, route => route.fulfill({ status: 204 }));
  await page.goto('/#/account');
  await expect(page.locator('#account-panel')).toContainText('student@example.test');
  await expect(page.locator('.account-courses a[href="#/course/management/section/1"]')).toBeVisible();
  await page.locator('#sign-out').click();
  await expect(page.locator('#signin-form')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('safinah-session'))).toBeNull();
});

test('Arabic reader page keeps right-to-left layout', async ({ page }) => {
  await enableReader(page, { signedIn: true });
  await page.addInitScript(() => localStorage.setItem('safinah-language', 'ar'));
  await mockRpc(page, 'read_handbook_section', { ...section, title: 'القسم الأول', lang: 'ar' });
  await page.goto('/#/course/management/section/1');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.handbook-text')).toHaveAttribute('dir', 'rtl');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
