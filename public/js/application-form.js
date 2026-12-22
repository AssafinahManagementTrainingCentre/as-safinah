import { translate as t } from './i18n.js';
import { config } from './config.js';
import { introCourse } from './catalog.js';
import { feeChoices } from './apply-page.js';

const { applicationSupabaseUrl, applicationTurnstileSiteKey } = config;
const endpoint = applicationSupabaseUrl + '/functions/v1/submit-verified-application';
export const onlineApplicationEnabled = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(applicationSupabaseUrl) &&
  Boolean(applicationTurnstileSiteKey);

let widgetScript;
function loadTurnstile() {
  if (!widgetScript) {
    widgetScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile unavailable'));
      script.onerror = () => reject(new Error('Turnstile unavailable'));
      document.head.append(script);
    });
  }
  return widgetScript;
}

function showPayment(form, payment, reference, lang) {
  if (!['SYP', 'USD'].includes(payment?.currency) || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 ||
      typeof payment.recipient !== 'string' || !payment.recipient.trim() || typeof payment.test !== 'boolean') return;
  form.querySelector('#enrol-payment-amount').textContent = new Intl.NumberFormat(lang, {
    style: 'currency', currency: payment.currency, currencyDisplay: 'code',
    minimumFractionDigits: payment.amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(payment.amountMinor / 100);
  form.querySelector('#enrol-payment-recipient').textContent = payment.recipient;
  form.querySelector('#enrol-payment-comment').textContent = reference;
  form.querySelector('#enrol-payment-test').hidden = !payment.test;
  // The centre's Sham Cash receive QR, when one is set in the public config.
  if (config.shamCashQrUrl) {
    const qr = form.querySelector('#enrol-payment-qr');
    qr.src = config.shamCashQrUrl;
    qr.hidden = false;
  }
  const copyButton = form.querySelector('#enrol-payment-copy');
  if (navigator.clipboard?.writeText) {
    copyButton.hidden = false;
    copyButton.addEventListener('click', async () => {
      let key = 'enrolPaymentCopied';
      try {
        await navigator.clipboard.writeText(reference);
      } catch {
        key = 'enrolPaymentCopyFailed';
      }
      form.querySelector('#enrol-payment-copy-status').textContent = t(lang, key);
    });
  }
  form.querySelector('#enrol-payment').hidden = false;
}

// Replaces the form with the next step: pay, wait, or fill in the support form.
function showResult(form, { reference, payment, waitlisted }, { booking, fee, courseId, lang }) {
  const show = id => { form.querySelector(id).hidden = false; };
  form.reset();
  form.dataset.state = 'sent';
  form.querySelectorAll('[data-open-part]').forEach(part => { part.hidden = true; });
  const number = document.createElement('bdi');
  number.dir = 'ltr';
  number.textContent = reference;
  form.querySelector('#enrol-status').replaceChildren(t(lang, 'enrolReceived'), ' ', number);
  form.querySelector('#pass-reference').textContent = reference;
  show('#pass-number');
  if (waitlisted === true) {
    show('#enrol-waitlisted');
  } else if (fee.sponsorship) {
    form.querySelector('#enrol-support-link').href = `#/sponsorship/${courseId}`;
    show('#enrol-support');
  } else {
    const cash = booking && fee.paymentMethod === 'cash';
    if (cash) {
      form.querySelector('#enrol-cash-reference').textContent = reference;
      show('#enrol-cash');
    } else {
      showPayment(form, payment, reference, lang);
    }
    const canPay = cash || !form.querySelector('#enrol-payment').hidden;
    if (booking && canPay) {
      show('#enrol-held');
      show('#enrol-read-online');
    }
    if (!booking && !canPay) show('#enrol-thanks');
    // Without payment details to show, the plain confirmation stays on screen.
    if (booking && !canPay) form.dataset.state = 'received';
  }
  form.scrollIntoView({ block: 'start' });
}

export function mountOnlineApplication(form, lang) {
  const status = form.querySelector('#enrol-status');
  const button = form.querySelector('button[type="submit"]');
  const host = form.querySelector('#enrol-turnstile');
  const messenger = form.querySelector('#enrol-messenger');
  const contact = form.querySelector('#enrol-contact');
  let turnstile;
  let widgetId;
  let token = '';
  let sending = false;
  let complete = false;

  const setStatus = key => { status.textContent = key ? t(lang, key) : ''; };
  const updateButton = () => { button.disabled = !token || sending || complete; };
  const updateContactValidity = () => {
    const errorKey = messenger.value === 'whatsapp' ? 'enrolWhatsappRequired' : 'enrolTelegramRequired';
    contact.setCustomValidity(messenger.value && !contact.value.trim() ? t(lang, errorKey) : '');
  };
  messenger.addEventListener('change', () => {
    const isWhatsapp = messenger.value === 'whatsapp';
    contact.value = '';
    contact.type = isWhatsapp ? 'tel' : 'text';
    contact.autocomplete = isWhatsapp ? 'tel' : 'off';
    contact.maxLength = isWhatsapp ? 40 : 120;
    contact.placeholder = isWhatsapp ? '+963 …' : '@username';
    contact.disabled = false;
    contact.closest('label').hidden = false;
    updateContactValidity();
  });
  contact.addEventListener('input', updateContactValidity);
  setStatus('enrolCheckLoading');

  loadTurnstile().then(api => {
    if (!form.isConnected) return;
    turnstile = api;
    widgetId = api.render(host, {
      sitekey: applicationTurnstileSiteKey,
      action: 'student-application',
      language: lang,
      size: host.clientWidth < 300 ? 'compact' : 'flexible',
      'response-field': false,
      callback(responseToken) {
        token = responseToken;
        if (!sending && ['enrolCheckLoading', 'enrolCheckError'].some(key => status.textContent === t(lang, key))) {
          setStatus();
        }
        updateButton();
      },
      'expired-callback'() {
        token = '';
        updateButton();
      },
      'error-callback'() {
        token = '';
        if (!sending && !complete) setStatus('enrolCheckError');
        updateButton();
        return true;
      },
    });
  }).catch(() => {
    if (form.isConnected) setStatus('enrolCheckError');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!token || sending || complete) return;
    sending = true;
    updateButton();
    setStatus('enrolSending');
    const data = new FormData(form);
    const booking = data.get('course') === introCourse.id;
    // A full course has one fee question; a booking has its own payment method.
    const fee = booking ? { funding: 'self', paymentMethod: data.get('paymentMethod') } : feeChoices[data.get('fee')];
    // The preferred class language has no field of its own, so staff read it with the message.
    const classLanguage = { ar: 'Arabic', en: 'English' }[data.get('classLanguage')];
    const message = [classLanguage && `Preferred class language: ${classLanguage}`, data.get('message')?.trim()].filter(Boolean).join('\n');
    const optional = name => data.get(name)?.trim() || null;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: data.get('name'), email: data.get('email'), programmeId: data.get('introGroup') || data.get('course'),
          message, consent: data.get('consent') === 'on', turnstileToken: token,
          lang, phone: messenger.value === 'whatsapp' ? contact.value.trim() : null,
          telegramContact: messenger.value === 'telegram' ? contact.value.trim() : null,
          location: optional('location'),
          funding: fee.funding, organisationName: optional('organisationName'),
          billingContact: optional('billingContact'), billingEmail: optional('billingEmail'),
          billingReference: optional('billingReference'), paymentMethod: fee.paymentMethod,
          paymentNote: null, sponsorship: Boolean(fee.sponsorship),
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!form.isConnected) return;
      const result = await response.json();
      if (response.status === 201 && typeof result.reference === 'string' && /^AS-\d{4,}$/.test(result.reference)) {
        complete = true;
        turnstile.remove(widgetId);
        widgetId = undefined;
        showResult(form, result, { booking, fee, courseId: data.get('course'), lang });
      } else {
        const key = result.error === 'challenge_failed' ? 'enrolCheckRetry'
          : response.status === 429 ? 'enrolRateLimit' : 'enrolSendError';
        setStatus(key);
      }
    } catch {
      if (form.isConnected) setStatus('enrolSendError');
    } finally {
      sending = false;
      token = '';
      updateButton();
      if (form.isConnected && !complete && widgetId !== undefined) turnstile.reset(widgetId);
    }
  });

  return () => {
    if (widgetId !== undefined) turnstile.remove(widgetId);
  };
}
