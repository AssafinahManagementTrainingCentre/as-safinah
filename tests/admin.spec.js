import { test, expect } from '@playwright/test';

// Supabase is replaced with route mocks: no network, no real accounts.
const supabaseUrl = 'https://handbook.test';
const session = { access_token: 'test-token', refresh_token: 'test-refresh', expires_at: 4102444800, email: 'staff@example.test' };
const overview = {
  enrolments: [{ email: 'student@example.test', course_id: 'management', full_name: 'Test Student', status: 'active', max_devices: 2, active_devices: 1, last_opened: '2026-12-14T10:00:00Z', created_at: '2026-12-14T09:00:00Z' }],
  log: [{ opened_at: '2026-12-14T10:00:00Z', email: 'student@example.test', course_id: 'management', section_number: 3, outcome: 'device_limit' }],
  sections: [{ course_id: 'management', section_number: 1, lang: 'en', title: 'Management', length: 1200, updated_at: '2026-12-14T08:00:00Z' }],
};

async function signedIn(page, lang) {
  await page.addInitScript(([url, saved, language]) => {
    window.SAFINAH_CONFIG = { supabaseUrl: url, supabaseKey: 'publishable-test-key' };
    localStorage.setItem('safinah-session', JSON.stringify(saved));
    if (language) localStorage.setItem('safinah-language', language);
  }, [supabaseUrl, session, lang || null]);
}

function mockRpc(page, name, respond, calls = []) {
  return page.route(`${supabaseUrl}/rest/v1/rpc/${name}`, route => {
    calls.push(route.request().postDataJSON());
    const reply = typeof respond === 'function' ? respond() : respond;
    route.fulfill(reply.status ? reply : { json: reply });
  });
}

test('signed-out visitors are asked to sign in before the admin area', async ({ page }) => {
  await page.addInitScript(url => { window.SAFINAH_CONFIG = { supabaseUrl: url, supabaseKey: 'publishable-test-key' }; }, supabaseUrl);
  await page.goto('/#/admin');
  await expect(page.locator('#admin-panel a[href="#/account"]')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('safinah-return'))).toBe('#/admin');
});

test('a signed-in non-admin sees no data', async ({ page }) => {
  await signedIn(page);
  await mockRpc(page, 'admin_overview', { status: 403, json: { message: 'Admins only' } });
  await page.goto('/#/admin');
  await expect(page.locator('#admin-panel .form-error')).toBeVisible();
  await expect(page.locator('.admin-table')).toHaveCount(0);
});

test('admin sees students, sections and the access log, and can block and add students', async ({ page }) => {
  await signedIn(page);
  await mockRpc(page, 'admin_overview', overview);
  const statusCalls = [], saveCalls = [], deviceCalls = [];
  await mockRpc(page, 'admin_set_status', {}, statusCalls);
  await mockRpc(page, 'admin_save_enrolment', {}, saveCalls);
  await mockRpc(page, 'admin_reset_devices', 1, deviceCalls);
  await page.goto('/#/admin');
  await expect(page.locator('.admin-table').first()).toContainText('Test Student');
  await expect(page.locator('#admin-panel')).toContainText('Too many devices');
  await expect(page.locator('#admin-panel')).toContainText('1 / 2');
  await page.locator('[data-admin="status"]').click();
  await expect(page.locator('.admin-notice')).toBeVisible();
  expect(statusCalls[0]).toEqual({ p_email: 'student@example.test', p_course_id: 'management', p_status: 'blocked' });
  await page.locator('[data-admin="devices"]').click();
  await expect.poll(() => deviceCalls.length).toBe(1);
  const form = page.locator('#admin-student-form');
  // The panel re-renders once the reset is saved; wait for it so the new values are not wiped.
  await expect(form.locator('button[type="submit"]')).toBeEnabled();
  await form.locator('[name="name"]').fill('New Student');
  await form.locator('[name="email"]').fill(' New@Example.test ');
  await form.locator('button[type="submit"]').click();
  await expect.poll(() => saveCalls.length).toBe(1);
  expect(saveCalls[0]).toEqual({ p_email: 'new@example.test', p_course_id: 'management', p_full_name: 'New Student', p_max_devices: 2 });
});

test('account page links admins to the admin area', async ({ page }) => {
  await signedIn(page);
  await mockRpc(page, 'is_admin', true);
  await mockRpc(page, 'my_enrolments', []);
  await page.goto('/#/account');
  await expect(page.locator('#account-panel a[href="#/admin"]')).toBeVisible();
});

test('Arabic admin page keeps right-to-left layout without overflow', async ({ page }) => {
  await signedIn(page, 'ar');
  await mockRpc(page, 'admin_overview', overview);
  await page.goto('/#/admin');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.admin-table').first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
