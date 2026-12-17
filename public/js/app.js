import { courses, languages, getCourse } from './catalog.js';
import { translate as t, readPreference, savePreference } from './i18n.js';
import { icon, shipMark, courseCard } from './components.js';
import { home, catalogue, coursePage, modulePage, sectionPage, about, contactPage, howPage, keyPage, emptyPage, enrolmentPage, enquiriesPage, enquiryEmail, involvementPage, accountPage, adminPage, notFound, paymentChoices, interestClassLanguages } from './pages.js';
import { sponsorshipPage, sponsorshipDraft } from './sponsorship.js';
import { mountStudent } from './student.js';
import { mountAdmin } from './admin.js';
import { mountReplies } from './admin-replies.js';
import { shamPage, mountSham, s as sham } from './sham.js';
import { config } from './config.js';

const savedLanguage = readPreference('safinah-language', 'en');
let lang = languages.includes(savedLanguage) ? savedLanguage : 'en';
let theme = readPreference('safinah-theme', 'dark') === 'light' ? 'light' : 'dark';
let filter = 'all';
const languageNames = { en: 'English', ar: 'العربية', tr: 'Türkçe', ru: 'Русский' };
const app = document.querySelector('#app');
const waveAudio = new Audio(new URL('../assets/wave-deep.wav', import.meta.url));
waveAudio.preload = 'auto';
// Sound is off until the visitor turns it on; the choice is remembered.
let waveEnabled = readPreference('safinah-sound', 'off') === 'on';
const navItems = [['home', '#/'], ['programmes', '#/programmes'], ['how', '#/how'], ['about', '#/about'], ['contact', '#/contact']];
function route() {
  const path = location.hash.slice(1) || '/';
  if (path === 'main') return { page: 'home', title: 'home', html: home(lang) };
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) return { page: 'home', title: 'home', html: home(lang) };
  if (parts[0] === 'course' && parts.length === 2) return { page: 'programmes', title: getCourse(parts[1])?.title[lang] || 'notFound', html: coursePage(parts[1], lang), literal: true };
  if (parts[0] === 'course' && parts[2] === 'module' && parts.length === 4) return { page: 'programmes', title: getCourse(parts[1])?.modules?.[Number(parts[3]) - 1]?.[lang] || 'notFound', html: modulePage(parts[1], parts[3], lang), literal: true };
  if (parts[0] === 'course' && parts[2] === 'section' && parts.length === 4) return { page: 'programmes', title: `${t(lang, 'section')} ${Number(parts[3]) || ''}`, html: sectionPage(parts[1], parts[3], lang), literal: true };
  if (parts[0] === 'apply' && parts.length === 2) return { page: 'apply', title: getCourse(parts[1])?.title[lang] || 'applyTitle', literal: Boolean(getCourse(parts[1])), html: enrolmentPage(lang, parts[1]) };
  if (parts[0] === 'sponsorship' && parts.length <= 2) return { page: 'sponsorship', title: 'sponTitle', html: sponsorshipPage(lang, parts[1]) };
  if (path === 'sham' || path === '/sham') return { page: 'sham', title: sham(lang, 'shamTitle'), literal: true, html: shamPage(lang) };
  const pages = { programmes: () => catalogue(lang), voyage: () => emptyPage(lang), about: () => about(lang), contact: () => contactPage(lang), how: () => howPage(lang), key: () => keyPage(lang), account: () => accountPage(lang), admin: () => adminPage(lang), apply: () => enrolmentPage(lang), enquiries: () => enquiriesPage(lang), volunteer: () => involvementPage(lang, 'volunteer'), partner: () => involvementPage(lang, 'partner'), support: () => involvementPage(lang, 'support') };
  return parts.length === 1 && pages[parts[0]] ? { page: parts[0], title: ({ apply: 'applyTitle', account: 'accountTitle', admin: 'adminTitle', enquiries: 'enqTitle' })[parts[0]] || parts[0], html: pages[parts[0]]() } : { page: '404', title: 'notFound', html: notFound(lang) };
}
function render(focusMain = false) {
  const current = route();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = theme;
  document.body.classList.toggle('sham-mode', current.page === 'sham');
  document.title = `${current.literal && current.title !== 'notFound' ? current.title : t(lang, current.title)} · ${t(lang, 'name')} — ${t(lang, 'centre')}`;
  const footerLine = t(lang, 'footerLine').replace('as-safinah.org', '<a href="https://as-safinah.org/" target="_blank" rel="noopener noreferrer">as-safinah.org</a>');
  document.querySelector('#skip-link').textContent = t(lang, 'skip');
  app.innerHTML = `<header class="site-header"><div class="header-inner"><a href="#/" class="brand" aria-label="${t(lang, 'name')} — ${t(lang, 'centre')}">${shipMark()}<span><strong${lang === 'ar' ? '' : ' lang="en"'}>${t(lang, 'name')}</strong><small>${t(lang, 'centre')}</small></span></a><nav class="desktop-nav" aria-label="${t(lang, 'menu')}">${navItems.map(([key, href]) => `<a href="${href}" ${current.page === key ? 'aria-current="page"' : ''}>${t(lang, key)}</a>`).join('')}</nav><div class="header-controls"><div class="language-switcher" role="group" aria-label="${t(lang, 'language')}">${['en','ar','tr'].map(code => `<button type="button" class="language-option ${lang === code ? 'selected' : ''}" data-language="${code}" aria-pressed="${lang === code}">${code === 'en' ? 'EN' : code === 'ar' ? 'العربية' : 'TR'}</button>`).join('')}</div><button class="icon-button sound-toggle" id="sound-toggle" type="button" aria-pressed="${waveEnabled}" aria-label="${t(lang, waveEnabled ? 'soundOn' : 'soundOff')}">${icon(waveEnabled ? 'volume' : 'volumeOff')}</button><a class="apply-button" href="#/apply" ${current.page === 'apply' ? 'aria-current="page"' : ''}>${icon('log')}${t(lang, 'applyShort')}</a><button class="icon-button menu-button" id="menu-toggle" aria-expanded="false" aria-controls="mobile-menu" aria-label="${t(lang, 'menu')}">${icon('menu')}</button></div></div><nav id="mobile-menu" class="mobile-nav" aria-label="${t(lang, 'menu')}" hidden>${navItems.map(([key, href]) => `<a href="${href}" ${current.page === key ? 'aria-current="page"' : ''}>${t(lang, key)}</a>`).join('')}<a href="#/apply" ${current.page === 'apply' ? 'aria-current="page"' : ''}>${t(lang, 'apply')}</a></nav></header><main id="main" class="container" tabindex="-1">${current.html}</main><footer class="site-footer"><div class="footer-wave" aria-hidden="true"></div><div class="container footer-inner"><div class="footer-brand">${icon('harbour')}<div><p>${t(lang, 'partOf')}</p><small>${footerLine}</small></div></div><nav class="footer-primary" aria-label="${t(lang, 'about')}"><a href="#/programmes">${t(lang, 'learn')}</a><a href="#/volunteer" ${current.page === 'volunteer' ? 'aria-current="page"' : ''}>${t(lang, 'volunteer')}</a><a href="#/partner" ${current.page === 'partner' ? 'aria-current="page"' : ''}>${t(lang, 'partner')}</a><a href="#/support" ${current.page === 'support' ? 'aria-current="page"' : ''}>${t(lang, 'support')}</a><a href="#/enquiries" ${current.page === 'enquiries' ? 'aria-current="page"' : ''}>${t(lang, 'enqShort')}</a><a href="#/sponsorship" ${current.page === 'sponsorship' ? 'aria-current="page"' : ''}>${t(lang, 'sponShort')}</a><a href="#/sham" ${current.page === 'sham' ? 'aria-current="page"' : ''}>${sham(lang, 'shamNav')}</a><a href="#/voyage">${t(lang, 'voyage')}</a><a href="#/key">${t(lang, 'key')}</a></nav></div><div class="container footer-bottom"><span>© ${t(lang, 'copyrightName')}</span></div></footer>`;
  if (current.page === 'how') {
    app.querySelector('.how-page .steps')?.remove();
    const choiceValues = t(lang, 'howVoyageChoices').split('|');
    const courseIds = ['management', 'leadership', 'education', 'languages', 'it-digital', 'engineering', 'research'];
    const choiceSection = document.createElement('section');
    choiceSection.className = 'how-choose-voyage';
    choiceSection.innerHTML = `<div class="how-choose-heading"><p class="eyebrow">${t(lang, 'howChooseVoyage')}</p><em>${t(lang, 'howChooseText')}</em></div><div class="how-choose-grid">${courseIds.map((id, index) => `<a href="#/course/${id}"><span>${choiceValues[index * 2]}</span><strong>→ ${choiceValues[index * 2 + 1]}</strong></a>`).join('')}<div class="how-choose-help"><strong>${lang === 'en' ? 'Not sure? Talk to us.' : t(lang, 'howChooseHelp')}</strong><span>${lang === 'en' ? 'Contact details on the back page.' : t(lang, 'howChooseHelpText')}</span></div></div>`;
    app.querySelector('.how-page')?.append(choiceSection);
  }
  mountStudent(lang);
  mountAdmin(lang);
  mountReplies(lang);
  mountSham(lang);
  filter = 'all';
  if (focusMain) { document.querySelector('#main').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
}
function updateResults() {
  const input = document.querySelector('#course-search'); if (!input) return;
  const query = input.value.trim().toLocaleLowerCase(lang);
  const matches = courses.filter(c => (filter === 'all' || (filter === 'flagships' ? c.flagship : !c.flagship)) && `${c.title[lang]} ${c.title.en}`.toLocaleLowerCase(lang).includes(query));
  document.querySelector('#catalogue-results').innerHTML = matches.length ? matches.map(c => courseCard(c, lang, true)).join('') : `<div class="no-results"><p>${t(lang, 'noResults')}</p><button class="button" id="clear-search">${t(lang, 'clear')}</button></div>`;
  document.querySelector('#search-status').textContent = `${matches.length} / ${courses.length}`;
}
app.addEventListener('click', event => { const option = event.target.closest('[data-language]'); if (option) { lang = languages.includes(option.dataset.language) ? option.dataset.language : 'en'; savePreference('safinah-language', lang); render(); } });
document.addEventListener('click', event => {
  const interactive = event.target.closest('a, button, summary');
  if (!interactive || interactive.hasAttribute('disabled')) return;
  if (interactive.id === 'sound-toggle' || !waveEnabled) return;
  waveAudio.currentTime = 0;
  waveAudio.play().catch(() => {});
});
app.addEventListener('input', event => {
  if (event.target.id === 'course-search') updateResults();
  if (event.target.name === 'funding' || event.target.name === 'amount') {
    const key = event.target.name;
    event.target.form.querySelectorAll(`.enrolment-route[data-${key}]`).forEach(route => {
      const selected = route.dataset[key] === event.target.value;
      route.hidden = !selected;
      route.disabled = !selected;
    });
  }
  const draft = event.target.closest('#enrolment-form')?.querySelector('#enrol-draft') || event.target.closest('#enquiry-form')?.querySelector('#enq-draft') || event.target.closest('#interest-form')?.querySelector('#interest-draft') || event.target.closest('#sponsorship-form')?.querySelector('#spon-draft');
  if (draft) draft.hidden = true;
});
// Save a form submission to Supabase through a public intake function; the email draft is still shown.
async function saveSubmission(fn, params) {
  if (!config.supabaseUrl || !config.supabaseKey) return 'failed';
  try {
    const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: config.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return 'failed';
    return (await response.json()) ? 'saved' : 'limited';
  } catch {
    return 'failed';
  }
}
async function submitWithStatus(form, status, fn, params) {
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = t(lang, 'formSaving');
  status.dataset.state = 'saving';
  status.closest('[hidden]')?.removeAttribute('hidden');
  const result = await saveSubmission(fn, params);
  status.dataset.state = result;
  status.textContent = t(lang, result === 'saved' ? 'formSaved' : result === 'limited' ? 'formSaveLimited' : 'formSaveFailed');
  button.disabled = false;
}
// Register-interest sign-ups (every programme not yet open for enrolment) are saved as an enquiry with the
// topic "Course interest: <programme>", and the email draft to the enquiries inbox is still shown.
// Labels stay in English so the inbox and the reports can be sorted; the visitor's language is recorded too.
function interestDraft(form) {
  const data = new FormData(form);
  const course = getCourse(form.dataset.course);
  const classLanguage = Object.fromEntries(interestClassLanguages)[data.get('classLanguage')];
  const learn = form.querySelector('[name="learnLanguage"]');
  const subject = `[Interest] ${course.title.en}`;
  const body = [
    `Programme: ${course.number} ${course.title.en}`,
    `${t('en', 'enrolName')}: ${data.get('name')}`,
    `${t('en', 'enrolEmail')}: ${data.get('email')}`,
    `${t('en', 'enqPhone')}: ${data.get('phone') || '-'}`,
    ...(learn ? [`${t('en', 'interestWhichLanguage')} ${learn.selectedOptions[0].text}`] : []),
    `${t('en', 'interestClassLang')}: ${t('en', classLanguage)}`,
    `Site language: ${lang}`,
    `Message: ${data.get('message') || '-'}`,
  ].join('\n');
  const draft = form.querySelector('#interest-draft');
  const draftText = draft.querySelector('#interest-draft-text');
  draftText.value = body;
  draft.querySelector('#interest-open-email').href = `mailto:${enquiryEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  draft.hidden = false;
  draftText.focus();
  submitWithStatus(form, draft.querySelector('#interest-status'), 'submit_enquiry', {
    p_full_name: data.get('name'), p_email: data.get('email'), p_phone: (data.get('phone') || '').trim() || null,
    p_topic: `Course interest: ${course.title.en}`, p_message: body, p_lang: lang,
  });
}
app.addEventListener('submit', event => {
  const interest = event.target.closest('#interest-form');
  if (interest) { event.preventDefault(); interestDraft(interest); return; }
  const sponsorship = event.target.closest('#sponsorship-form');
  if (sponsorship) {
    event.preventDefault();
    submitWithStatus(sponsorship, sponsorship.querySelector('#spon-status'), 'submit_sponsorship', sponsorshipDraft(sponsorship, lang));
    return;
  }
  const enquiry = event.target.closest('#enquiry-form');
  if (enquiry) {
    event.preventDefault();
    const data = new FormData(enquiry);
    const topic = enquiry.querySelector('[name="topic"]').selectedOptions[0].text;
    const subject = `[Enquiry] ${topic}`;
    const body = [
      `${t(lang, 'enrolName')}: ${data.get('name')}`,
      `${t(lang, 'enrolEmail')}: ${data.get('email')}`,
      `${t(lang, 'enqPhone')}: ${data.get('phone') || '-'}`,
      `${t(lang, 'enqTopic')}: ${topic}`,
      `${t(lang, 'enqMessage')}: ${data.get('message')}`,
    ].join('\n');
    const draft = enquiry.querySelector('#enq-draft');
    const draftText = draft.querySelector('#enq-draft-text');
    draftText.value = body;
    draft.querySelector('#enq-open-email').href = `mailto:${enquiryEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    draft.hidden = false;
    draftText.focus();
    submitWithStatus(enquiry, draft.querySelector('#enq-status'), 'submit_enquiry', {
      p_full_name: data.get('name'), p_email: data.get('email'), p_phone: data.get('phone') || null,
      p_topic: t('en', 'enqTopics').split('|')[Number(data.get('topic'))] || topic, p_message: data.get('message'), p_lang: lang,
    });
    return;
  }
  const form = event.target.closest('#enrolment-form');
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form);
  const course = form.querySelector('[name="course"]');
  const subject = `[Student enrolment] ${course.selectedOptions[0].text}`;
  const body = [
    `${t(lang, 'enrolName')}: ${data.get('name')}`,
    `${t(lang, 'enrolEmail')}: ${data.get('email')}`,
    ...['phone', 'location'].filter(name => data.get(name)?.trim()).map(name => `${t(lang, name === 'phone' ? 'enqPhone' : 'enrolLocation')}: ${data.get(name).trim()}`),
    `${t(lang, 'enrolCourse')}: ${course.selectedOptions[0].text}`,
    `${t(lang, 'enrolMessage')}: ${data.get('message') || '-'}`,
    '',
    `${t(lang, 'enrolFunding')} ${t(lang, paymentChoices.funding[data.get('funding')])}`,
    ...[['organisationName', 'enrolOrgName'], ['billingContact', 'enrolOrgContact'], ['billingEmail', 'enrolOrgEmail'], ['billingReference', 'enrolOrgReference']]
      .filter(([name]) => data.get(name)).map(([name, label]) => `${t(lang, label)}: ${data.get(name)}`),
    ...(data.get('paymentMethod') ? [`${t(lang, 'enrolPaymentMethod')}: ${t(lang, paymentChoices.paymentMethod[data.get('paymentMethod')])}`] : []),
    ...(data.get('sponsorship') ? [t(lang, 'enrolSponsorshipYes')] : []),
    ...(data.get('paymentNote') ? [`${t(lang, 'enrolPaymentNote')}: ${data.get('paymentNote')}`] : []),
  ].join('\n');
  const draft = form.querySelector('#enrol-draft');
  const draftText = draft.querySelector('#enrol-draft-text');
  draftText.value = body;
  draft.querySelector('#enrol-open-email').href = `mailto:b.sadik.projects1448@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  draft.hidden = false;
  draftText.focus();
  const text = name => (data.get(name) || '').trim() || null;
  submitWithStatus(form, draft.querySelector('#enrol-status'), 'submit_enrolment', {
    p_full_name: data.get('name'), p_email: data.get('email'), p_programme_id: data.get('course'), p_message: text('message'),
    p_funding_route: data.get('funding'), p_organisation_name: text('organisationName'), p_billing_contact: text('billingContact'),
    p_billing_email: text('billingEmail'), p_billing_reference: text('billingReference'), p_sponsorship_requested: data.get('sponsorship') === 'yes',
    p_payment_method: data.get('funding') === 'self' ? data.get('paymentMethod') : null, p_payment_note: text('paymentNote'), p_lang: lang,
    p_phone: text('phone'), p_location: text('location'),
  });
});
app.addEventListener('click', event => {
  if (event.target.closest('#sound-toggle')) { waveEnabled = !waveEnabled; savePreference('safinah-sound', waveEnabled ? 'on' : 'off'); render(); return; }
  if (event.target.closest('#menu-toggle')) { const button = document.querySelector('#menu-toggle'), menu = document.querySelector('#mobile-menu'); const open = button.getAttribute('aria-expanded') === 'true'; button.setAttribute('aria-expanded', String(!open)); menu.hidden = open; }
  const scrollButton = event.target.closest('[data-scroll]');
  if (scrollButton) { const target = document.getElementById(scrollButton.dataset.scroll); if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); } }
  const filterButton = event.target.closest('[data-filter]');
  if (filterButton) { filter = filterButton.dataset.filter; document.querySelectorAll('[data-filter]').forEach(button => { button.classList.toggle('selected', button === filterButton); button.setAttribute('aria-pressed', String(button === filterButton)); }); updateResults(); }
  if (event.target.closest('#clear-search')) { document.querySelector('#course-search').value = ''; filter = 'all'; document.querySelectorAll('[data-filter]').forEach(button => { const selected = button.dataset.filter === 'all'; button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected)); }); updateResults(); document.querySelector('#course-search').focus(); }
  if (event.target.closest('#mobile-menu a')) { document.querySelector('#mobile-menu').hidden = true; document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('#mobile-menu').hidden) { document.querySelector('#mobile-menu').hidden = true; document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false'); document.querySelector('#menu-toggle').focus(); } });
document.querySelector('#skip-link').addEventListener('click', event => { event.preventDefault(); document.querySelector('#main').focus(); });
window.addEventListener('hashchange', () => render(true));
render();
