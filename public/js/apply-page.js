// Apply (#/apply and #/apply/management-intro): book a seat on the one-day course.
// #/apply/<course>: register interest in a full course. Both are laid out as a boarding pass.
// Field names match application-form.js, which sends the form and shows the result.
import { courses, getCourse, introCourse } from './catalog.js';
import { translate as t } from './i18n.js';
import { escapeHTML as esc } from './components.js';

// The four ways to pay a full course fee. Each one fills the funding, paymentMethod and sponsorship
// fields the intake already accepts; support is reviewed on the separate form at #/sponsorship.
export const feeChoices = {
  'sham-cash': { label: 'enrolMethodShamCash', note: 'passPaySelfNote', stub: 'enrolMethodShamCash', funding: 'self', paymentMethod: 'sham-cash' },
  cash: { label: 'introPayCash', note: 'passPaySelfNote', stub: 'passPayCashShort', funding: 'self', paymentMethod: 'cash' },
  organisation: { label: 'passPayOrg', note: 'passPayOrgNote', stub: 'enrolFundingOrganisation', funding: 'organisation', paymentMethod: null },
  support: { label: 'passPaySupport', note: 'passPaySupportNote', stub: 'passPaySupportShort', funding: 'self', paymentMethod: 'other', sponsorship: true },
};
export const classLanguages = { ar: 'interestLangArabic', en: 'interestLangEnglish', either: 'interestLangEither' };

const sea = `<svg class="pass-waves" aria-hidden="true" viewBox="0 0 1280 90" preserveAspectRatio="none"><path d="M0 52C110 20 210 20 320 50S530 82 640 52 850 20 960 50s210 32 320 0v40H0Z" fill="#173a5a"/><path d="M0 74c90-24 180-26 280-4s200 24 320 2 210-26 320-2 230 22 360-2v22H0Z" fill="#1d4a6e"/></svg>`;
const field = (lang, id, name, label, attrs) => `<label class="pass-field" for="${id}">${t(lang, label)}<input id="${id}" name="${name}" ${attrs}></label>`;
const pick = (name, value, body, attrs = '') => `<label class="pass-pick"><input type="radio" name="${name}" value="${value}" required${attrs}><span>${body}</span></label>`;
const fact = (label, value, wide = false, attrs = '') => `<div${wide ? ' class="wide"' : ''}><dt>${label}</dt><dd${attrs}>${value}</dd></div>`;

function contactFields(lang) {
  return `<div class="pass-grid">${field(lang, 'enrol-name', 'name', 'enrolName', 'type="text" autocomplete="name" maxlength="120" required')}${field(lang, 'enrol-email', 'email', 'enrolEmail', 'type="email" dir="ltr" autocomplete="email" maxlength="254" placeholder="name@example.com" required')}<label class="pass-field" for="enrol-messenger">${t(lang, 'passMessenger')}<select id="enrol-messenger" name="messenger" required><option value="" selected disabled>${t(lang, 'enrolChooseOption')}</option><option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option></select></label><label class="pass-field" for="enrol-contact" id="enrol-contact-label" hidden>${t(lang, 'enrolContact')}<input id="enrol-contact" type="text" dir="ltr" disabled></label>${field(lang, 'enrol-location', 'location', 'enrolLocation', 'type="text" autocomplete="address-level2" maxlength="120"')}</div>`;
}
const consent = (lang, key) => `<label class="pass-consent"><input name="consent" type="checkbox" required><span>${t(lang, key)}</span></label>`;

// What the visitor sees once the form is sent. application-form.js shows the parts that apply.
function result(lang, intro) {
  const cash = intro ? `<section id="enrol-cash" class="pass-box" aria-labelledby="enrol-cash-title" hidden><h3 id="enrol-cash-title">${t(lang, 'introCashTitle')}</h3><p>${t(lang, 'introCashText')}</p><p class="pass-number"><bdi dir="ltr" id="enrol-cash-reference"></bdi></p></section>
    <p id="enrol-waitlisted" class="pass-result-title" hidden>${t(lang, 'introWaitlisted')}</p>` : '';
  const heading = intro ? `<div id="enrol-held" hidden><h3 class="pass-result-title">${t(lang, 'passHeldTitle')}</h3><p>${t(lang, 'introStep3')}</p></div>` :
    `<div id="enrol-thanks" hidden><h3 class="pass-result-title">${t(lang, 'passThanksTitle')}</h3><p>${t(lang, 'passThanksText')}</p></div>
    <div id="enrol-support" hidden><h3 class="pass-result-title">${t(lang, 'passSupportTitle')}</h3><p>${t(lang, 'passSupportText')}</p><a class="pass-button" id="enrol-support-link" href="#/sponsorship">${t(lang, 'passSupportButton')}</a><p>${t(lang, 'passSupportAfter')}</p></div>`;
  return `${heading}
    <section id="enrol-payment" class="pass-box pass-payment" aria-labelledby="enrol-payment-title" hidden>
      <img id="enrol-payment-qr" src="" width="220" height="289" alt="${t(lang, 'introShamCashQr')}" hidden>
      <div><h3 id="enrol-payment-title">${t(lang, 'enrolShamCashTitle')}</h3>
        <p class="notice" id="enrol-payment-test" hidden>${t(lang, 'enrolPaymentTest')}</p>
        <dl><div><dt>${t(lang, 'enrolPaymentAmount')}</dt><dd id="enrol-payment-amount"></dd></div><div><dt>${t(lang, 'enrolPaymentRecipient')}</dt><dd><bdi id="enrol-payment-recipient"></bdi></dd></div><div><dt>${t(lang, 'passTransferComment')}</dt><dd><bdi dir="ltr" id="enrol-payment-comment"></bdi></dd></div></dl>
        <button type="button" class="pass-outline-button" id="enrol-payment-copy" hidden>${t(lang, intro ? 'passCopyNumber' : 'enrolPaymentCopy')}</button>
        <span id="enrol-payment-copy-status" role="status"></span></div>
      <p>${t(lang, 'enrolPaymentReview')}</p>
    </section>
    ${cash}<p id="enrol-read-online" hidden>${t(lang, 'introReadOnline')}</p>`;
}

function ticket(lang, { intro, online, fields, facts, submit, note }) {
  const other = lang === 'ar' ? ['en', 'Boarding pass'] : ['ar', 'بطاقة الصعود'];
  return `<div class="pass-sea">${sea}<div class="pass-wrap"><form class="pass-ticket" id="enrolment-form" data-state="open">
    <div class="pass-main"><div class="pass-heading"><h2>${t(lang, 'passTitle')}</h2><span lang="${other[0]}">${other[1]}</span></div>
      <fieldset class="pass-fields" data-open-part>${fields}</fieldset>${result(lang, intro)}</div>
    <div class="pass-stub"><i aria-hidden="true"></i><i aria-hidden="true"></i><dl><div class="wide" id="pass-number" hidden><dt>${t(lang, intro ? 'passNumber' : 'passReference')}</dt><dd class="pass-number"><bdi dir="ltr" id="pass-reference"></bdi></dd></div>${fact(t(lang, 'passPassenger'), t(lang, 'passYourName'), true, ' class="pass-passenger" id="pass-passenger"')}${facts}</dl>
      <div class="pass-send"><div id="enrol-turnstile" data-open-part></div><button class="pass-button" type="submit" data-open-part disabled>${t(lang, submit)}</button>
        <p id="enrol-status" role="status" aria-atomic="true">${online ? '' : t(lang, 'enrolUnavailable')}</p><p class="pass-note" data-open-part>${t(lang, note)}</p></div></div>
  </form></div></div>`;
}

const introDay = (lang, options) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { timeZone: 'Asia/Damascus', numberingSystem: 'latn', ...options }).format(new Date(introCourse.date));
const introFee = lang => { const amount = introCourse.fee.amountMinor / 100; return lang === 'en' ? `$${amount}` : `${amount} $`; };

export function bookingPage(lang, online) {
  const groups = introCourse.groups.map((group, index) => pick('introGroup', group.id, `<b>${t(lang, group.key)}</b><span dir="ltr" class="pass-time">${group.time}</span><small data-booking-seats="${group.id}" hidden></small>`, index === 0 ? ' checked' : '')).join('');
  const pay = [['sham-cash', 'introPayShamCash'], ['cash', 'introPayCash']].map(([value, label], index) => pick('paymentMethod', value, t(lang, label), index === 0 ? ' checked' : '')).join('');
  const fields = `<input type="hidden" name="course" value="${introCourse.id}"><input type="hidden" name="funding" value="self">
    <fieldset class="intro-groups"><legend>${t(lang, 'introTimeLegend')}</legend><div class="pass-picks">${groups}</div></fieldset>${contactFields(lang)}
    <fieldset class="intro-payment"><legend>${t(lang, 'introPayLegend')}</legend><div class="pass-picks">${pay}</div></fieldset>${consent(lang, 'passIntroConsent')}`;
  const facts = fact(t(lang, 'passVoyage'), esc(introCourse.title[lang]), true) + fact(t(lang, 'introDate'), introDay(lang, { weekday: 'short', day: 'numeric', month: 'short' })) +
    fact(t(lang, 'passBoards'), `<bdi dir="ltr" id="pass-time">${introCourse.groups[0].time.split('–')[0]}</bdi>`) + fact(t(lang, 'passPort'), t(lang, 'passPortName')) + fact(t(lang, 'introFee'), `<bdi>${introFee(lang)}</bdi>`);
  const steps = [1, 2, 3, 4].map(n => `<li><strong>${t(lang, `passStep${n}`)}</strong><span>${t(lang, `passStep${n}Text`)}</span></li>`).join('');
  const rows = courses.map(course => `<li><a class="pass-course" href="#/course/${esc(course.id)}">${esc(course.title[lang])}</a><span>${t(lang, courseStatus(course))}</span><a href="#/apply/${esc(course.id)}" aria-label="${esc(`${t(lang, 'interestButton')}: ${course.title[lang]}`)}">${t(lang, 'interestButton')}</a></li>`).join('');
  return `<div class="enrolment-page pass-page" data-booking-groups="${introCourse.groups.map(group => group.id).join(' ')}">
    <section class="pass-hero pass-wrap"><div><h1>${esc(introCourse.title[lang])}</h1><p class="pass-lead">${t(lang, 'passIntroLead')}</p><p class="pass-when">${introDay(lang, { dateStyle: 'full' })}<br>${t(lang, 'introPlaceDefault')}</p></div><img src="assets/ship.webp" width="800" height="800" alt="${t(lang, 'passShipAlt')}"></section>
    ${ticket(lang, { intro: true, online, fields, facts, submit: 'passBook', note: 'passBookNote' })}
    <section class="pass-steps" aria-labelledby="pass-steps-title"><div class="pass-wrap"><h2 id="pass-steps-title">${t(lang, 'passStepsTitle')}</h2><ol>${steps}</ol></div></section>
    <section class="pass-courses" aria-labelledby="pass-courses-title"><div class="pass-wrap"><h2 id="pass-courses-title">${t(lang, 'passCoursesTitle')}</h2><p>${t(lang, 'passCoursesText')}</p><ul>${rows}</ul></div></section></div>`;
}

// Management takes early registrations first; the other courses are still being prepared.
export const courseStatus = course => course.status === 'open' ? 'enrolmentStatus' : 'passInDevelopment';

export function interestPage(lang, selected, online) {
  const chosen = getCourse(selected) || courses[0];
  const options = courses.map(course => `<option value="${esc(course.id)}" data-status="${t(lang, courseStatus(course))}"${course === chosen ? ' selected' : ''}>${esc(course.title[lang])}</option>`).join('');
  const languages = Object.entries(classLanguages).map(([value, label]) => pick('classLanguage', value, t(lang, label), value === 'either' ? ' checked' : '')).join('');
  const fees = Object.entries(feeChoices).map(([value, choice], index) => pick('fee', value, `<b>${t(lang, choice.label)}</b><small>${t(lang, choice.note)}</small>`, `${index === 0 ? ' checked' : ''} data-stub="${esc(t(lang, choice.stub))}"`)).join('');
  // Organisation fields stay disabled until that route is chosen, so they never block sending.
  const organisation = `<fieldset class="enrolment-route pass-grid" data-fee="organisation" hidden disabled>${field(lang, 'enrol-org-name', 'organisationName', 'enrolOrgName', 'type="text" autocomplete="organization" maxlength="160" required')}${field(lang, 'enrol-org-contact', 'billingContact', 'enrolOrgContact', 'type="text" maxlength="120" required')}${field(lang, 'enrol-org-email', 'billingEmail', 'enrolOrgEmail', 'type="email" dir="ltr" maxlength="254" required')}${field(lang, 'enrol-org-reference', 'billingReference', 'enrolOrgReference', 'type="text" maxlength="80"')}</fieldset>`;
  const fields = `<label class="pass-field pass-course-field" for="enrol-course">${t(lang, 'enrolCourse')}<select id="enrol-course" name="course" required>${options}</select><small id="pass-course-status">${t(lang, courseStatus(chosen))}</small></label>${contactFields(lang)}
    <fieldset><legend>${t(lang, 'interestClassLang')}</legend><div class="pass-picks pass-picks-small">${languages}</div></fieldset>
    <fieldset class="course-payment"><legend>${t(lang, 'passFeeLegend')}</legend><p>${t(lang, 'passFeeNote')}</p><div class="pass-picks pass-picks-wide">${fees}</div></fieldset>${organisation}
    <label class="pass-field" for="enrol-message">${t(lang, 'enrolMessage')}<textarea id="enrol-message" name="message" rows="2" maxlength="900"></textarea></label>${consent(lang, 'passInterestConsent')}`;
  const facts = fact(t(lang, 'passVoyage'), esc(chosen.title[lang]), true, ' id="pass-voyage"') + fact(t(lang, 'passLength'), t(lang, 'passSessions')) + fact(t(lang, 'passPort'), t(lang, 'passPortName')) +
    fact(t(lang, 'passDeparts'), t(lang, 'passDepartsWhen'), true) + fact(t(lang, 'passPayment'), t(lang, feeChoices['sham-cash'].stub), true, ' id="pass-payment"');
  return `<div class="enrolment-page pass-page"><section class="pass-hero pass-hero-plain pass-wrap"><div><a class="pass-back" href="#/apply">${t(lang, 'passBack')}</a><h1>${t(lang, 'interestTitle')}</h1><p class="pass-lead">${t(lang, 'passInterestLead')}</p></div></section>
    ${ticket(lang, { intro: false, online, fields, facts, submit: 'interestSubmit', note: 'passInterestNote' })}
    <section class="pass-steps" aria-labelledby="pass-steps-title"><div class="pass-wrap"><h2 id="pass-steps-title">${t(lang, 'passStepsTitle')}</h2><ol class="pass-steps-plain">${[1, 2, 3, 4].map(n => `<li><span>${t(lang, `enrolStep${n}`)}</span></li>`).join('')}</ol></div></section></div>`;
}

// Keeps the ticket stub in step with the form.
export function mountTicket(form, lang) {
  const show = (id, text) => { const part = form.querySelector(id); if (part) part.textContent = text; };
  form.addEventListener('input', ({ target }) => {
    if (target.name === 'name') show('#pass-passenger', target.value.trim() || t(lang, 'passYourName'));
    if (target.name === 'introGroup') show('#pass-time', introCourse.groups.find(group => group.id === target.value).time.split('–')[0]);
    if (target.name === 'course') {
      show('#pass-voyage', target.selectedOptions[0].text);
      show('#pass-course-status', target.selectedOptions[0].dataset.status);
    }
    if (target.name === 'fee') {
      show('#pass-payment', target.dataset.stub);
      form.querySelectorAll('[data-fee]').forEach(part => { part.hidden = part.disabled = part.dataset.fee !== target.value; });
    }
  });
}
