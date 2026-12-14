// Fills the account panel and the handbook reader after each page render.
import { getCourse } from './catalog.js';
import { translate as t } from './i18n.js';
import { escapeHTML as esc } from './components.js';
import { adminLink } from './admin.js';
import { currentSession, requestCode, verifyCode, signOut, myEnrolments, readSection, renderBody, watermarkImage, protect, rememberReturn, takeReturn } from './handbook.js';

const errorLine = (lang, key) => `<p class="form-error" role="alert">${t(lang, key)}</p>`;

function showSignIn(panel, lang, error = '') {
  panel.innerHTML = `<form id="signin-form" class="account-form"><p>${t(lang, 'signInIntro')}</p><label for="signin-email">${t(lang, 'enrolEmail')}<input id="signin-email" name="email" type="email" autocomplete="email" required></label>${error}<button class="button" type="submit">${t(lang, 'sendCode')}</button></form>`;
  panel.querySelector('#signin-form').addEventListener('submit', async event => {
    event.preventDefault();
    const email = event.target.email.value.trim().toLowerCase();
    event.target.querySelector('button').disabled = true;
    try { await requestCode(email); showCode(panel, lang, email); }
    catch { showSignIn(panel, lang, errorLine(lang, 'codeSendFailed')); }
  });
}

function showCode(panel, lang, email, error = '') {
  panel.innerHTML = `<form id="code-form" class="account-form"><p>${t(lang, 'codeSent')} <strong>${esc(email)}</strong></p><label for="signin-code">${t(lang, 'codeLabel')}<input id="signin-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></label>${error}<button class="button" type="submit">${t(lang, 'signIn')}</button><button class="text-link" type="button" id="change-email">${t(lang, 'changeEmail')}</button></form>`;
  panel.querySelector('#change-email').addEventListener('click', () => showSignIn(panel, lang));
  panel.querySelector('#code-form').addEventListener('submit', async event => {
    event.preventDefault();
    event.target.querySelector('button[type="submit"]').disabled = true;
    try {
      await verifyCode(email, event.target.code.value.trim());
      const back = takeReturn();
      if (back) location.hash = back; else mountAccount(panel, lang);
    } catch { showCode(panel, lang, email, errorLine(lang, 'codeInvalid')); }
  });
}

async function mountAccount(panel, lang) {
  const session = currentSession();
  if (!session) return showSignIn(panel, lang);
  panel.innerHTML = `<p>${t(lang, 'readerLoading')}</p>`;
  const result = await myEnrolments();
  if (!panel.isConnected) return;
  if (result?.error === 'signed_out') return showSignIn(panel, lang);
  const list = Array.isArray(result) ? result.filter(row => getCourse(row.course_id)) : [];
  const items = list.map(row => {
    const course = getCourse(row.course_id);
    const action = row.status === 'blocked' ? `<span class="status-pill">${t(lang, 'accessPaused')}</span>`
      : course.status === 'open' && course.modules ? `<a class="button" href="#/course/${esc(course.id)}/section/1">${t(lang, 'openHandbook')}</a>`
      : `<span class="status-pill">${t(lang, 'building')}</span>`;
    return `<li><strong>${esc(course.title[lang])}</strong>${action}</li>`;
  }).join('');
  const admin = await adminLink(lang);
  if (!panel.isConnected) return;
  panel.innerHTML = `${admin}<p>${t(lang, 'signedInAs')} <strong>${esc(session.email)}</strong></p>${result?.error ? errorLine(lang, 'readerError') : items ? `<h2>${t(lang, 'myCourses')}</h2><ul class="account-courses">${items}</ul>` : `<p>${t(lang, 'noCourses')}</p><a class="outline-button" href="#/apply">${t(lang, 'apply')}</a>`}<button class="text-link" type="button" id="sign-out">${t(lang, 'signOut')}</button>`;
  panel.querySelector('#sign-out').addEventListener('click', async () => { await signOut(); showSignIn(panel, lang); });
}

const readerMessages = {
  not_enrolled: ['readerNotEnrolled', '#/apply', 'apply'],
  blocked: ['readerBlocked', '#/contact', 'contact'],
  device_limit: ['readerDeviceLimit', '#/contact', 'contact'],
  not_available: ['readerNotAvailable', null, null],
  network: ['readerError', null, null],
};

async function mountReader(reader, lang) {
  const content = reader.querySelector('.handbook-content');
  const showMessage = (key, href, label) => {
    reader.dataset.state = 'message';
    content.innerHTML = `<p>${t(lang, key)}</p>${href ? `<a class="button" href="${href}">${t(lang, label)}</a>` : ''}`;
  };
  const askSignIn = () => { rememberReturn(location.hash); showMessage('readerSignIn', '#/account', 'signIn'); };
  if (!currentSession()) return askSignIn();
  const result = await readSection(reader.dataset.course, Number(reader.dataset.section), lang);
  if (!reader.isConnected) return;
  if (result?.error === 'signed_out') return askSignIn();
  if (result?.error || typeof result?.body !== 'string') return showMessage(...(readerMessages[result?.error] || readerMessages.network));
  reader.dataset.state = 'open';
  const textLang = ['en', 'ar', 'tr', 'ru'].includes(result.lang) ? result.lang : lang;
  content.innerHTML = `<h1 lang="${textLang}">${esc(result.title)}</h1><div class="handbook-text" lang="${textLang}" dir="${textLang === 'ar' ? 'rtl' : 'ltr'}">${renderBody(result.body)}</div><p class="handbook-print-note">${t(lang, 'readerNoPrint')}</p>`;
  const mark = document.createElement('div');
  mark.className = 'handbook-watermark';
  mark.setAttribute('aria-hidden', 'true');
  mark.style.backgroundImage = watermarkImage(result.reader || {});
  reader.append(mark);
  protect(reader);
}

export function mountStudent(lang) {
  const panel = document.querySelector('#account-panel');
  if (panel) mountAccount(panel, lang);
  const reader = document.querySelector('.handbook-reader');
  if (reader) mountReader(reader, lang);
}
