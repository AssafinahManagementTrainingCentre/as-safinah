import { test, expect } from '@playwright/test';
import { handleApplication } from '../supabase/functions/submit-verified-application/handler.js';
import { handleDelivery } from '../supabase/functions/deliver-applications/handler.js';

const origin = 'https://example.org';
const application = {
  fullName: 'Test Student', email: 'student@example.test', programmeId: 'management',
  message: 'Please contact me.', consent: true, turnstileToken: 'test-token',
  funding: 'self', paymentMethod: 'cash', lang: 'en', phone: null, telegramContact: null,
};
const applicationRequest = data => new Request(origin, {
  method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});
const applicationConfig = {
  origin, turnstileSecret: 'test', supabaseUrl: 'https://test.supabase.co', serviceRoleKey: 'test',
};

test('new applications require a messenger and forward Telegram to the contact RPC', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(options.body) });
    return Response.json({ id: '11111111-1111-4111-8111-111111111111', reference: 'AS-0001' });
  };
  const missing = await handleApplication(applicationRequest(application), applicationConfig, fetcher);
  expect(missing.status).toBe(400);
  expect(calls).toHaveLength(0);

  const response = await handleApplication(applicationRequest({ ...application, telegramContact: '@teststudent' }),
    applicationConfig, async (url, options) => {
      if (String(url).includes('siteverify')) return Response.json({ success: true, hostname: 'example.org', action: 'student-application' });
      return fetcher(url, options);
    });
  expect(response.status).toBe(201);
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toContain('/rpc/submit_verified_enrolment_with_contacts');
  expect(calls[0].body).toMatchObject({ p_telegram_contact: '@teststudent', p_phone: null });
});

test('delivery includes contact details in Telegram and Sheets while preserving buttons', async () => {
  const sent = [];
  const job = {
    application_id: '11111111-1111-4111-8111-111111111111', reference_code: 'AS-0001',
    programme_id: 'management', full_name: 'Test Student', email: 'student@example.test',
    phone: '+963 900 000 000', telegram_contact: '@teststudent', message: 'Please contact me.',
    created_at: '2026-12-20T00:00:00Z', payment_available: true, lease_token: 'lease',
  };
  const fetcher = async (url, options) => {
    const target = String(url);
    if (target.endsWith('/claim_application_deliveries_with_payment_buttons')) {
      return Response.json([{ ...job, channel: 'telegram' }, { ...job, channel: 'sheets' }]);
    }
    if (target.endsWith('/finish_application_delivery')) return Response.json(true);
    sent.push({ url: target, body: JSON.parse(options.body) });
    return target.includes('telegram.org') ? Response.json({ ok: true }) :
      Response.json({ ok: true, reference: 'AS-0001' });
  };
  const secret = 'x'.repeat(32);
  const config = {
    workerSecret: secret, supabaseUrl: 'https://test.supabase.co', serviceRoleKey: 'test',
    telegramToken: 'test', telegramChatId: '123', sheetsSecret: secret,
    sheetsUrl: 'https://script.google.com/macros/s/test/exec',
  };
  const response = await handleDelivery(new Request(origin, {
    method: 'POST', headers: { 'x-delivery-secret': secret },
  }), config, fetcher);
  expect(response.status).toBe(200);
  expect((await response.json()).delivered).toBe(2);
  const telegram = sent.find(item => item.url.includes('telegram.org')).body;
  const sheets = sent.find(item => item.url.includes('script.google.com')).body;
  expect(telegram.text).toContain('WhatsApp: +963 900 000 000\nTelegram: @teststudent\nMessage: Please contact me.');
  expect(telegram.reply_markup.inline_keyboard[0][0].callback_data).toBe('payment:AS-0001');
  expect(sheets).toMatchObject({ whatsapp: '+963 900 000 000', telegram: '@teststudent', message: 'Please contact me.' });
});
