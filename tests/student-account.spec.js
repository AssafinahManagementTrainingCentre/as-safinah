import { test, expect } from '@playwright/test';

const project = 'https://account-preview.supabase.co';
const student = { email: 'student@example.test', email_confirmed_at: '2026-12-15T10:00:00Z' };

test('verified email can link an application, reload the session and sign out', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  let verified = false;
  let claims = 0;
  let refreshed = false;
  let materialAllowed = true;
  const viewedPages = [];
  const invitation = 'a'.repeat(64);
  await page.route(`${origin}/`, async route => {
    const original = await route.fetch();
    const html = (await original.text())
      .replace(/name="safinah-supabase-url" content="[^"]*"/, `name="safinah-supabase-url" content="${project}"`)
      .replace(/name="safinah-supabase-publishable-key" content="[^"]*"/, 'name="safinah-supabase-publishable-key" content="sb_publishable_test"');
    await route.fulfill({ response: original, body: html });
  });
  await page.route(`${project}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'Access-Control-Allow-Origin': origin };
    const reply = (status, json) => route.fulfill({ status, headers, json });
    expect(request.headers().apikey).toBe('sb_publishable_test');
    switch (url.pathname) {
      case '/auth/v1/otp':
        expect(request.postDataJSON()).toEqual({ email: student.email, create_user: true });
        return reply(200, {});
      case '/auth/v1/verify':
        if (request.postDataJSON().token !== '123456') return reply(400, {});
        expect(request.postDataJSON()).toEqual({ email: student.email, token: '123456', type: 'email' });
        verified = true;
        return reply(200, { access_token: 'test-access', refresh_token: 'test-refresh', expires_in: 3600 });
      case '/auth/v1/user':
        expect(request.headers().authorization).toBe('Bearer test-access');
        return verified ? reply(200, student) : reply(401, {});
      case '/auth/v1/token':
        expect(url.searchParams.get('grant_type')).toBe('refresh_token');
        expect(request.postDataJSON()).toEqual({ refresh_token: 'test-refresh' });
        refreshed = true;
        return reply(200, { access_token: 'test-access', refresh_token: 'rotated-refresh', expires_in: 3600 });
      case '/rest/v1/rpc/claim_application':
        expect(request.headers().authorization).toBe('Bearer test-access');
        expect(request.postDataJSON()).toEqual({ p_token: invitation });
        claims++;
        return reply(200, claims === 1);
      case '/rest/v1/rpc/list_student_course_access':
        expect(request.headers().authorization).toBe('Bearer test-access');
        return reply(200, claims > 0 ? [{ course_id: 'management' }] : []);
      case '/rest/v1/rpc/read_handbook_section':
        expect(request.headers().authorization).toBe('Bearer test-access');
        return reply(200, { title: 'Management section', body: 'Protected lesson text', lang: 'en', reader: { name: 'Test Student', email: student.email } });
      case '/functions/v1/course-material':
        expect(request.headers().authorization).toBe('Bearer test-access');
        expect(url.searchParams.get('id')).toBe('management-handbook');
        viewedPages.push(url.searchParams.get('page'));
        if (!materialAllowed) return reply(403, {});
        return route.fulfill({ status: 200, headers: {
          ...headers,
          'Access-Control-Expose-Headers': 'X-Course-Page-Count',
          'X-Course-Page-Count': '3',
        }, contentType: 'image/jpeg', body: 'test page image' });
      case '/auth/v1/logout':
        expect(request.headers().authorization).toBe('Bearer test-access');
        verified = false;
        return route.fulfill({ status: 204, headers });
      default:
        return reply(404, {});
    }
  });

  await page.goto('/#/account');
  await page.getByLabel('Email address', { exact: true }).fill(student.email);
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  await expect(page.getByRole('status')).toHaveText('Check your inbox for the code.');
  await page.getByLabel('Code from email').fill('987654');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Could not verify');
  await page.getByLabel('Code from email').fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('#student-signed-in-email')).toHaveText(student.email);
  await expect(page.locator('#student-courses-note')).toContainText('confirms payment');
  await expect(page.locator('#student-course-list')).toBeHidden();

  await page.getByLabel('Application invitation code').fill(invitation);
  await page.getByRole('button', { name: 'Link application' }).click();
  await expect(page.getByRole('status')).toHaveText('Application linked to your account.');
  const courseList = page.locator('#student-course-list');
  await expect(courseList.getByRole('link', { name: 'Management' })).toHaveAttribute('href', '#/course/management');
  await expect(courseList.getByRole('link')).toHaveCount(1);
  await courseList.getByRole('button', { name: 'Read handbook' }).click();
  await expect(page.locator('#student-reader-image')).toHaveAttribute('alt', 'Page 1');
  await page.locator('#student-reader-next').click();
  await expect(page.locator('#student-reader-image')).toHaveAttribute('alt', 'Page 2');
  materialAllowed = false;
  await page.locator('#student-reader-next').click();
  await expect(page.locator('#student-material-status')).toContainText('does not have access');
  await expect(page.locator('#student-reader-image')).toBeHidden();
  expect(viewedPages).toEqual(['1', '2', '3']);
  await page.getByRole('button', { name: 'Close reader' }).click();
  await expect(page.locator('#student-reader')).toBeHidden();
  await page.evaluate(url => {
    const key = `safinah-student-session:${url}`;
    const data = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.setItem(key, JSON.stringify({ ...data, expires_at: 0 }));
  }, project);
  await page.reload();
  await expect(page.locator('#student-signed-in-email')).toHaveText(student.email);
  await expect(courseList.getByRole('link', { name: 'Management' })).toBeVisible();
  expect(refreshed).toBe(true);
  await page.goto('/#/course/management/section/1');
  await expect(page.locator('.handbook-reader[data-state="open"]')).toContainText('Protected lesson text');
  await page.goto('/#/account');
  await page.getByLabel('Application invitation code').fill(invitation);
  await page.getByRole('button', { name: 'Link application' }).click();
  await expect(page.getByRole('status')).toContainText('Could not link');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(courseList).toBeHidden();
  await expect(page.getByRole('button', { name: 'Send sign-in code' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Send sign-in code' })).toBeVisible();
});
