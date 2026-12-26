import { introCourse } from './catalog.js';
import { translate as t } from './i18n.js';

const dateFor = lang => new Intl.DateTimeFormat(lang, {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Damascus',
}).format(new Date(introCourse.date));

export function bookingDemographics(lang) {
  return `<label><span>${t(lang, 'bookingGender')}</span>
    <select name="gender" required>
      <option value="" disabled selected>${t(lang, 'bookingChoose')}</option>
      <option value="male">${t(lang, 'bookingMale')}</option>
      <option value="female">${t(lang, 'bookingFemale')}</option>
    </select></label>
    <label><span>${t(lang, 'bookingAge')}</span>
      <input type="number" name="age" min="18" step="1" required></label>`;
}

export function introTicketPage(lang, online, embedded = false) {
  const groups = introCourse.groups.map((group, index) => `
    <label class="ticket-option time">
      <input type="radio" name="introGroup" value="${group.id}" ${index === 0 ? 'checked' : ''} required>
      <span><b>${t(lang, group.key)}</b><strong dir="ltr">${group.time}</strong>
        <small data-booking-seats="${group.id}">${t(lang, 'introSeatsLoading')}</small></span>
    </label>`).join('');
  const payment = [['sham-cash', 'introPayShamCash'], ['cash', 'introPayCash']]
    .map(([value, key], index) => `
      <label class="ticket-option payment-option"><input type="radio" name="paymentMethod"
        value="${value}" ${index === 0 ? 'checked' : ''} required><span>${t(lang, key)}</span></label>`).join('');
  return `<section class="intro-ticket-page" aria-labelledby="${embedded ? 'home-heading' : 'intro-ticket-heading'}">
    ${embedded ? '' : `<header class="intro-ticket-heading"><p class="eyebrow">${t(lang, 'introBadge')}</p>
      <h1 id="intro-ticket-heading">${introCourse.title[lang]}</h1>
      <p>${t(lang, 'introLead')}</p></header>`}
    <form id="enrolment-form" class="intro-ticket-form">
      <fieldset class="enrolment-fields intro-ticket-fields"><legend class="sr-only">${t(lang, 'introBook')}</legend>
        <div class="ticket" data-booking-groups="${introCourse.groups.map(group => group.id).join(' ')}">
          <div class="ticket-main">
            <div class="ticket-title"><h2>${t(lang, 'introTicketTitle')}</h2><span lang="${lang === 'ar' ? 'en' : 'ar'}">${lang === 'ar' ? 'Boarding pass' : 'بطاقة الصعود'}</span></div>
            <fieldset class="ticket-group"><legend>${t(lang, 'introTimeLegend')}</legend>
              <div class="ticket-options">${groups}</div></fieldset>
            <div class="ticket-fields">
              <label class="ticket-field-name" for="enrol-name"><span>${t(lang, 'enrolName')}</span>
                <input id="enrol-name" name="name" type="text" autocomplete="name" maxlength="120" required></label>
              <label class="ticket-field-email" for="enrol-email"><span>${t(lang, 'enrolEmail')}</span>
                <input id="enrol-email" name="email" type="email" autocomplete="email" maxlength="254"
                  placeholder="name@example.com" dir="ltr" required></label>
              <label class="ticket-field-messenger" for="enrol-messenger"><span>${t(lang, 'enrolMessengerChoice')}</span>
                <select id="enrol-messenger" name="messenger" required>
                  <option value="" selected disabled>${t(lang, 'enrolMessengerSelect')}</option>
                  <option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option>
                </select></label>
              <label class="ticket-field-contact" for="enrol-contact" id="enrol-contact-label"><span>${t(lang, 'enrolContact')}</span>
                <input id="enrol-contact" type="text" dir="ltr" disabled></label>
              ${bookingDemographics(lang)}
              <label class="ticket-field-city" for="enrol-location"><span>${t(lang, 'enrolLocation')}</span>
                <input id="enrol-location" name="location" type="text" autocomplete="address-level2" maxlength="120"></label>
            </div>
            <input type="hidden" name="funding" value="self">
            <fieldset class="ticket-group payment-chooser"><legend>${t(lang, 'introPayLegend')}</legend>
              <div class="ticket-options">${payment}</div></fieldset>
            <label class="ticket-consent"><input name="consent" type="checkbox" required>
              <span>${t(lang, 'enrolConsent')}</span></label>
            <div id="enrol-turnstile"></div>
          </div>
          <aside class="ticket-side">
            <div class="ticket-fact"><span>${t(lang, 'introTicketPassenger')}</span>
              <strong id="ticket-passenger">${t(lang, 'introTicketYourName')}</strong></div>
            <div class="ticket-fact"><span>${t(lang, 'introTicketVoyage')}</span>
              <strong>${introCourse.title[lang]}</strong></div>
            <div class="ticket-fact-grid">
              <div class="ticket-fact"><span>${t(lang, 'introDate')}</span><strong data-intro-date>${dateFor(lang)}</strong></div>
              <div class="ticket-fact"><span>${t(lang, 'introTicketBoardsAt')}</span>
                <strong id="ticket-boarding" dir="ltr">09:00</strong></div>
              <div class="ticket-fact"><span>${t(lang, 'introPlace')}</span>
                <strong>${t(lang, 'introPlaceDefault')}</strong></div>
              <div class="ticket-fact"><span>${t(lang, 'introFee')}</span><strong dir="ltr">$10</strong></div>
            </div>
            <button class="button" type="submit" disabled>${t(lang, 'introBook')}</button>
            <p class="ticket-after">${t(lang, 'introTicketPayAfter')}</p>
          </aside>
        </div>
      </fieldset>
      <p id="enrol-status" role="status" aria-atomic="true">${online ? '' : t(lang, 'enrolUnavailable')}</p>
      <p id="enrol-waitlisted" class="notice" hidden>${t(lang, 'introWaitlisted')}</p>
      <p id="enrol-read-online" hidden>${t(lang, 'introReadOnline')}</p>
      <section id="enrol-payment" aria-labelledby="enrol-payment-title" hidden>
        <h2 id="enrol-payment-title">${t(lang, 'enrolShamCashTitle')}</h2>
        <p class="notice" id="enrol-payment-test" hidden>${t(lang, 'enrolPaymentTest')}</p>
        <dl><dt>${t(lang, 'enrolPaymentAmount')}</dt><dd id="enrol-payment-amount"></dd>
          <dt>${t(lang, 'enrolPaymentRecipient')}</dt><dd><bdi id="enrol-payment-recipient"></bdi></dd>
          <dt>${t(lang, 'enrolPaymentComment')}</dt><dd><bdi dir="ltr" id="enrol-payment-comment"></bdi></dd></dl>
        <button type="button" class="outline-button" id="enrol-payment-copy" hidden>${t(lang, 'enrolPaymentCopy')}</button>
        <span id="enrol-payment-copy-status" role="status"></span>
        <img id="enrol-payment-qr" src="" width="220" height="289" alt="${t(lang, 'introShamCashQr')}" hidden>
        <p>${t(lang, 'enrolPaymentReview')}</p>
      </section>
      <section id="enrol-cash" class="notice" hidden><h2>${t(lang, 'introCashTitle')}</h2>
        <p>${t(lang, 'introCashText')} <bdi dir="ltr" id="enrol-cash-reference"></bdi></p></section>
    </form>
  </section>`;
}

export function mountIntroTicket(form, lang) {
  const name = form.querySelector('#enrol-name');
  const passenger = form.querySelector('#ticket-passenger');
  const updateName = () => { passenger.textContent = name.value.trim() || t(lang, 'introTicketYourName'); };
  name.addEventListener('input', updateName);
  form.querySelectorAll('[name="introGroup"]').forEach(input => {
    input.addEventListener('change', () => {
      if (input.checked) form.querySelector('#ticket-boarding').textContent =
        introCourse.groups.find(group => group.id === input.value)?.time.slice(0, 5) || '';
    });
  });
}
