import { courses, languages, getCourse } from './catalog.js';
import { translate as t, readPreference, savePreference } from './i18n.js';
import { icon, shipMark, courseCard } from './components.js';
import { mountOnlineApplication, onlineApplicationEnabled } from './application-form.js';
import { mountStudentAccount, studentAccountPage, studentAuthEnabled } from './student-account.js';
import { readSiteConfig } from './site-config.js';
import { home, catalogue, coursePage, modulePage, sectionPage, about, contactPage, howPage, keyPage, emptyPage, enrolmentPage, involvementPage, notFound } from './pages.js';

const savedLanguage = readPreference('safinah-language', 'en');
const { applicationContact } = readSiteConfig();
let lang = languages.includes(savedLanguage) ? savedLanguage : 'en';
let theme = readPreference('safinah-theme', 'dark') === 'light' ? 'light' : 'dark';
let filter = 'all';
let unmountApplication;
let unmountStudentAccount;
const languageNames = { en: 'English', ar: 'العربية', tr: 'Türkçe', ru: 'Русский' };
const app = document.querySelector('#app');
const waveAudio = new Audio(new URL('../assets/wave-deep.wav', import.meta.url));
waveAudio.preload = 'auto';
let waveEnabled = true;
const navItems = [['home', '#/'], ['programmes', '#/programmes'], ['how', '#/how'], ['about', '#/about'], ['contact', '#/contact']];
function route() {
  const path = location.hash.slice(1) || '/';
  if (path === 'main') return { page: 'home', title: 'home', html: home(lang) };
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) return { page: 'home', title: 'home', html: home(lang) };
  if (parts[0] === 'course' && parts.length === 2) return { page: 'programmes', title: getCourse(parts[1])?.title[lang] || 'notFound', html: coursePage(parts[1], lang), literal: true };
  if (parts[0] === 'course' && parts[2] === 'module' && parts.length === 4) return { page: 'programmes', title: getCourse(parts[1])?.modules?.[Number(parts[3]) - 1]?.[lang] || 'notFound', html: modulePage(parts[1], parts[3], lang), literal: true };
  if (parts[0] === 'course' && parts[2] === 'section' && parts.length === 4) return { page: 'programmes', title: `${t(lang, 'section')} ${Number(parts[3]) || ''}`, html: sectionPage(parts[1], parts[3], lang), literal: true };
  if (parts[0] === 'apply' && (parts.length === 1 || (parts.length === 2 && getCourse(parts[1])))) {
    return { page: 'apply', title: 'enrolTitle', html: enrolmentPage(lang, onlineApplicationEnabled, studentAuthEnabled, applicationContact, parts[1]) };
  }
  const pages = { programmes: () => catalogue(lang), voyage: () => emptyPage(lang), about: () => about(lang), contact: () => contactPage(lang), how: () => howPage(lang), key: () => keyPage(lang), account: () => studentAuthEnabled ? studentAccountPage(lang) : emptyPage(lang, true), volunteer: () => involvementPage(lang, 'volunteer'), partner: () => involvementPage(lang, 'partner'), support: () => involvementPage(lang, 'support') };
  return parts.length === 1 && pages[parts[0]] ? { page: parts[0], title: parts[0] === 'account' ? 'accountTitle' : parts[0], html: pages[parts[0]]() } : { page: '404', title: 'notFound', html: notFound(lang) };
}
function render(focusMain = false) {
  unmountApplication?.();
  unmountApplication = undefined;
  unmountStudentAccount?.();
  unmountStudentAccount = undefined;
  const current = route();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = theme;
  document.title = `${current.literal && current.title !== 'notFound' ? current.title : t(lang, current.title)} · ${t(lang, 'name')} — ${t(lang, 'centre')}`;
  const footerLine = t(lang, 'footerLine').replace('as-safinah.org', '<a href="https://as-safinah.org/" target="_blank" rel="noopener noreferrer">as-safinah.org</a>');
  document.querySelector('#skip-link').textContent = t(lang, 'skip');
  app.innerHTML = `<header class="site-header"><div class="header-inner"><a href="#/" class="brand" aria-label="${t(lang, 'name')} — ${t(lang, 'centre')}">${shipMark()}<span><strong>${t(lang, 'name')}</strong><small>${t(lang, 'centre')}</small></span></a><nav class="desktop-nav" aria-label="${t(lang, 'menu')}">${navItems.map(([key, href]) => `<a href="${href}" ${current.page === key ? 'aria-current="page"' : ''}>${t(lang, key)}</a>`).join('')}</nav><div class="header-controls"><div class="language-switcher" role="group" aria-label="${t(lang, 'language')}">${['en','ar','tr'].map(code => `<button type="button" class="language-option ${lang === code ? 'selected' : ''}" data-language="${code}" aria-pressed="${lang === code}">${code === 'en' ? 'EN' : code === 'ar' ? 'العربية' : 'TR'}</button>`).join('')}</div><button class="icon-button sound-toggle" id="sound-toggle" type="button" aria-pressed="${waveEnabled}" aria-label="${t(lang, waveEnabled ? 'soundOn' : 'soundOff')}">${icon(waveEnabled ? 'volume' : 'volumeOff')}</button><button class="icon-button menu-button" id="menu-toggle" aria-expanded="false" aria-controls="mobile-menu" aria-label="${t(lang, 'menu')}">${icon('menu')}</button></div></div><nav id="mobile-menu" class="mobile-nav" aria-label="${t(lang, 'menu')}" hidden>${navItems.map(([key, href]) => `<a href="${href}" ${current.page === key ? 'aria-current="page"' : ''}>${t(lang, key)}</a>`).join('')}<a href="#/apply" ${current.page === 'apply' ? 'aria-current="page"' : ''}>${t(lang, 'apply')}</a></nav></header><main id="main" class="container" tabindex="-1">${current.html}</main><footer class="site-footer"><div class="footer-wave" aria-hidden="true"></div><div class="container footer-inner"><div class="footer-brand">${icon('harbour')}<div><p>${t(lang, 'partOf')}</p><small>${footerLine}</small></div></div><nav class="footer-primary" aria-label="${t(lang, 'about')}"><a href="#/programmes">${t(lang, 'learn')}</a><a href="#/volunteer" ${current.page === 'volunteer' ? 'aria-current="page"' : ''}>${t(lang, 'volunteer')}</a><a href="#/partner" ${current.page === 'partner' ? 'aria-current="page"' : ''}>${t(lang, 'partner')}</a><a href="#/support" ${current.page === 'support' ? 'aria-current="page"' : ''}>${t(lang, 'support')}</a><a href="#/voyage">${t(lang, 'voyage')}</a><a href="#/key">${t(lang, 'key')}</a></nav></div><div class="container footer-bottom"><span>© As Safinah Centre for Humanitarian Excellence</span></div></footer>`;
  if (current.page === 'apply' && onlineApplicationEnabled) {
    unmountApplication = mountOnlineApplication(app.querySelector('#enrolment-form'), lang);
  }
  if (current.page === 'account' && studentAuthEnabled) {
    unmountStudentAccount = mountStudentAccount(app.querySelector('#student-account'), lang);
  }
  if (current.page === 'home') {
    const visualStrip = document.createElement('section');
    visualStrip.className = 'visual-strip';
    visualStrip.setAttribute('aria-label', 'Learning spaces');
    visualStrip.innerHTML = `
      <div class="visual-card visual-card-one"><img src="assets/one.jpg" alt="${t(lang, 'visualBuildingAlt')}" width="1280" height="720" loading="lazy"></div>
      <div class="visual-card visual-card-two"><img src="assets/three.jpg" alt="${t(lang, 'visualFacadeAlt')}" width="2560" height="1440" loading="lazy"></div>
      <div class="visual-card visual-card-three"><img src="assets/two.jpg" alt="${t(lang, 'visualTerraceAlt')}" width="960" height="1280" loading="lazy"></div>`;
    const beforeSection = app.querySelector('.before');
    if (beforeSection) beforeSection.before(visualStrip);
  }
  if (current.page === 'how') {
    app.querySelector('.how-page .steps')?.remove();
    const choiceValues = t(lang, 'howVoyageChoices').split('|');
    const courseIds = ['management', 'leadership', 'education', 'languages', 'it-digital', 'engineering', 'research'];
    const choiceSection = document.createElement('section');
    choiceSection.className = 'how-choose-voyage';
    choiceSection.innerHTML = `<div class="how-choose-heading"><p class="eyebrow">${t(lang, 'howChooseVoyage')}</p><em>${t(lang, 'howChooseText')}</em></div><div class="how-choose-grid">${courseIds.map((id, index) => `<a href="#/course/${id}"><span>${choiceValues[index * 2]}</span><strong>→ ${choiceValues[index * 2 + 1]}</strong></a>`).join('')}<div class="how-choose-help"><strong>${lang === 'en' ? 'Not sure? Talk to us.' : t(lang, 'howChooseHelp')}</strong><span>${lang === 'en' ? 'Contact details on the back page.' : t(lang, 'howChooseHelpText')}</span></div></div>`;
    app.querySelector('.how-page')?.append(choiceSection);
  }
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
  const draft = event.target.closest('#enrolment-form')?.querySelector('#enrol-draft');
  if (draft) draft.hidden = true;
});
app.addEventListener('submit', event => {
  const form = event.target.closest('#enrolment-form');
  if (!form || event.defaultPrevented) return;
  event.preventDefault();
  const draft = form.querySelector('#enrol-draft');
  if (!draft || !applicationContact) return;
  const data = new FormData(form);
  const course = form.querySelector('[name="course"]');
  const subject = `[Student enrolment] ${course.selectedOptions[0].text}`;
  const body = [
    `${t(lang, 'enrolName')}: ${data.get('name')}`,
    `${t(lang, 'enrolEmail')}: ${data.get('email')}`,
    `${t(lang, 'enrolCourse')}: ${course.selectedOptions[0].text}`,
    `${t(lang, 'enrolMessage')}: ${data.get('message') || '-'}`,
  ].join('\n');
  const draftText = draft.querySelector('#enrol-draft-text');
  draftText.value = body;
  draft.querySelector('#enrol-open-email').href = `mailto:${applicationContact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  draft.hidden = false;
  draftText.focus();
});
app.addEventListener('click', event => {
  if (event.target.closest('#sound-toggle')) { waveEnabled = !waveEnabled; render(); return; }
  if (event.target.closest('#menu-toggle')) { const button = document.querySelector('#menu-toggle'), menu = document.querySelector('#mobile-menu'); const open = button.getAttribute('aria-expanded') === 'true'; button.setAttribute('aria-expanded', String(!open)); menu.hidden = open; }
  if (event.target.closest('[data-scroll="outline"]')) { const outline = document.querySelector('#outline'); outline.focus({ preventScroll: true }); outline.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }
  const filterButton = event.target.closest('[data-filter]');
  if (filterButton) { filter = filterButton.dataset.filter; document.querySelectorAll('[data-filter]').forEach(button => { button.classList.toggle('selected', button === filterButton); button.setAttribute('aria-pressed', String(button === filterButton)); }); updateResults(); }
  if (event.target.closest('#clear-search')) { document.querySelector('#course-search').value = ''; filter = 'all'; document.querySelectorAll('[data-filter]').forEach(button => { const selected = button.dataset.filter === 'all'; button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected)); }); updateResults(); document.querySelector('#course-search').focus(); }
  if (event.target.closest('#mobile-menu a')) { document.querySelector('#mobile-menu').hidden = true; document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('#mobile-menu').hidden) { document.querySelector('#mobile-menu').hidden = true; document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false'); document.querySelector('#menu-toggle').focus(); } });
document.querySelector('#skip-link').addEventListener('click', event => { event.preventDefault(); document.querySelector('#main').focus(); });
window.addEventListener('hashchange', () => render(true));
render();
