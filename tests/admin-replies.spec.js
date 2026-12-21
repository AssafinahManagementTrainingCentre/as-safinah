import { test, expect } from '@playwright/test';

// Supabase is replaced with route mocks: no network, no real accounts, no email.
const supabaseUrl = 'https://handbook.test';
const session = { access_token: 'test-token', refresh_token: 'test-refresh', expires_at: 4102444800, email: 'staff@example.test' };
const overview = { enrolments: [], log: [], sections: [] };
const replies = {
  settings: { live: false, test_recipient: 'office@example.test', alert_email: 'office@example.test' },
  counts: { waiting: 1, sent: 2, failed: 0, queued: 0 },
  replies: [
    { id: '11111111-1111-4111-8111-111111111111', kind: 'enquiry', created_at: '2026-12-14T10:00:00Z', send_status: 'sent', sent_to: 'office@example.test', body: 'Dear Sam,\nWe will reply personally.', needs_reply: true, waiting: true, email: 'sam@example.test', full_name: 'Sam <b>Test</b>', topic: 'Other', message: 'Can I bring my child?' },
    { id: '22222222-2222-4222-8222-222222222222', kind: 'enquiry', created_at: '2026-12-14T09:00:00Z', send_status: 'sent', sent_to: 'office@example.test', body: 'Do I get a certificate?', faq_ids: [14], needs_reply: false, waiting: false, email: 'lee@example.test', full_name: 'Lee', topic: 'Courses', message: 'Do I get a certificate?' },
    { id: '33333333-3333-4333-8333-333333333333', kind: 'registration', created_at: '2026-12-14T08:00:00Z', send_status: 'sent', sent_to: 'office@example.test', body: 'We received your registration', needs_reply: false, waiting: false, email: 'kim@example.test', full_name: 'Kim' },
  ],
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

test('admin sees automatic replies, test mode, and can mark an enquiry answered', async ({ page }) => {
  await signedIn(page);
  await mockRpc(page, 'admin_overview', overview);
  await mockRpc(page, 'admin_replies', replies);
  const answered = [], live = [];
  await mockRpc(page, 'admin_mark_reply_answered', {}, answered);
  await mockRpc(page, 'admin_set_replies_live', {}, live);
  await page.goto('/#/admin');
  const box = page.locator('#admin-replies');
  await expect(box).toContainText('Automatic replies');
  await expect(box).toContainText('office@example.test');
  await expect(box).toContainText('Waiting for your reply');
  await expect(box).toContainText('Answered from the questions page');
  await expect(box).toContainText('Confirmation sent');
  await expect(box).toContainText('Sam <b>Test</b>');
  await expect(box.locator('b')).toHaveCount(0);
  await expect(box.locator('a[href="mailto:sam@example.test"]')).toBeVisible();
  await box.locator('[data-reply="answered"]').click();
  await expect.poll(() => answered.length).toBe(1);
  expect(answered[0]).toEqual({ p_id: '11111111-1111-4111-8111-111111111111' });
  await box.locator('[data-reply="live"]').click();
  await expect.poll(() => live.length).toBe(1);
  expect(live[0]).toEqual({ p_live: true });
});

test('non-admins see no replies section', async ({ page }) => {
  await signedIn(page);
  await mockRpc(page, 'admin_overview', { status: 403, json: { message: 'Admins only' } });
  await mockRpc(page, 'admin_replies', { status: 403, json: { message: 'Admins only' } });
  await page.goto('/#/admin');
  await expect(page.locator('#admin-panel .form-error')).toBeVisible();
  await expect(page.locator('#admin-replies')).toBeEmpty();
  await expect(page.locator('#admin-replies')).toBeHidden();
});

test('Arabic replies section stays right-to-left without overflow', async ({ page }) => {
  await signedIn(page, 'ar');
  await mockRpc(page, 'admin_overview', overview);
  await mockRpc(page, 'admin_replies', replies);
  await page.goto('/#/admin');
  await expect(page.locator('#admin-replies')).toContainText('الردود التلقائية');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

test('admin approves a held booking reply before it is sent', async ({ page }) => {
  await signedIn(page);
  await mockRpc(page, 'admin_overview', overview);
  const held = {
    ...replies,
    settings: { ...replies.settings, require_approval: true },
    counts: { ...replies.counts, to_approve: 1 },
    replies: [{ id: '44444444-4444-4444-8444-444444444444', kind: 'registration', programme_id: 'management-intro-am', created_at: '2026-12-21T08:00:00Z', send_status: 'new', approval: 'waiting', to_approve: true, subject: 'Your seat booking AS-1042', body: 'Your booking number: AS-1042', needs_reply: false, waiting: false, email: 'huda@example.test', full_name: 'Huda' }],
  };
  await mockRpc(page, 'admin_replies', held);
  const approved = [];
  await mockRpc(page, 'admin_approve_reply', {}, approved);
  await page.goto('/#/admin');
  const box = page.locator('#admin-replies');
  await expect(box).toContainText('Waiting for your approval');
  await expect(box).toContainText('Seat booking');
  await expect(box).toContainText('Your booking number: AS-1042');
  await box.locator('[data-reply="approve"]').click();
  await expect.poll(() => approved.length).toBe(1);
  expect(approved[0]).toEqual({ p_id: '44444444-4444-4444-8444-444444444444' });
});
