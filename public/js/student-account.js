import { translate as t } from './i18n.js';
import { getBookable } from './catalog.js';
import { readSiteConfig } from './site-config.js';

const { projectUrl, publishableKey } = readSiteConfig();
export const studentAuthEnabled = Boolean(projectUrl && publishableKey);

const sessionKey = `safinah-student-session:${projectUrl}`;
let session = readSession();
let refreshing;
let pendingEmail = '';

function readSession() {
  if (!studentAuthEnabled) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    return typeof saved?.access_token === 'string' && typeof saved.refresh_token === 'string' &&
      Number.isFinite(saved.expires_at) ? saved : null;
  } catch {
    return null;
  }
}

function setSession(value) {
  session = value;
  try {
    if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value));
    else sessionStorage.removeItem(sessionKey);
  } catch { /* The current tab can still use the in-memory session. */ }
}

function saveSession(data) {
  if (typeof data?.access_token !== 'string' || typeof data.refresh_token !== 'string' ||
      !Number.isFinite(data.expires_in)) throw new Error('Invalid session response');
  setSession({
    access_token: data.access_token, refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
  });
}

async function request(path, options = {}) {
  const { body, token } = options;
  const headers = { apikey: publishableKey };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(projectUrl + path, {
    method: options.method ?? (body === undefined ? 'GET' : 'POST'),
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(options.pageImage ? 50000 : 12000),
  });
  if (!response.ok) throw Object.assign(new Error('Student account request failed'), { status: response.status });
  if (options.pageImage) {
    const count = Number(response.headers.get('X-Course-Page-Count'));
    if (response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg' ||
        !Number.isInteger(count) || count < 1 || count > 9999) throw new Error('Invalid course page response');
    return { image: await response.blob(), count };
  }
  return response.status === 204 ? null : response.json();
}

async function accessToken() {
  if (!session) return null;
  if (session.expires_at > Date.now() + 30000) return session.access_token;
  if (!refreshing) {
    const original = session;
    refreshing = request('/auth/v1/token?grant_type=refresh_token', {
      body: { refresh_token: original.refresh_token },
    }).then(data => {
      if (session === original) saveSession(data);
      return session?.access_token ?? null;
    }).catch(error => {
      if ([400, 401, 403].includes(error.status)) {
        if (session === original) setSession(null);
        return null;
      }
      throw error;
    }).finally(() => { refreshing = undefined; });
  }
  return refreshing;
}

export const studentSessionAvailable = () => Boolean(session);
export const getStudentAccessToken = () => accessToken();

export function studentAccountPage(lang) {
  return `<section class="enrolment-page" id="student-account">
    <header class="page-heading"><h1>${t(lang, 'accountTitle')}</h1><p class="lead">${t(lang, 'studentAuthIntro')}</p></header>
    <div hidden id="student-auth-request">
      <form class="enrolment-form" id="student-email-form">
        <label for="student-email">${t(lang, 'enrolEmail')}<input id="student-email" type="email" name="email" maxlength="254" autocomplete="email" required></label>
        <button type="submit" class="button">${t(lang, 'studentSendCode')}</button>
      </form>
    </div>
    <div hidden id="student-auth-verify">
      <form class="enrolment-form" id="student-otp-form">
        <label for="student-otp">${t(lang, 'studentEmailCode')}<input id="student-otp" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></label>
        <button type="submit" class="button">${t(lang, 'studentVerifyCode')}</button>
        <button type="button" class="outline-button" data-student-restart>${t(lang, 'studentChangeEmail')}</button>
      </form>
    </div>
    <div hidden id="student-auth-signed-in">
      <div id="student-admin-link"></div>
      <form class="enrolment-form" id="student-claim-form">
        <p dir="ltr" id="student-signed-in-email"></p>
        <label for="student-claim-code">${t(lang, 'studentClaimCode')}<input id="student-claim-code" name="code" dir="ltr" autocapitalize="off" spellcheck="false" maxlength="64" required></label>
        <button type="submit" class="button">${t(lang, 'studentLinkApplication')}</button>
        <button type="button" class="outline-button" data-student-sign-out>${t(lang, 'studentSignOut')}</button>
      </form>
      <section class="student-courses" aria-labelledby="student-courses-title">
        <h2 id="student-courses-title">${t(lang, 'studentCoursesTitle')}</h2>
        <p id="student-courses-note">${t(lang, 'studentCoursesLoading')}</p>
        <ul id="student-course-list" hidden></ul>
      </section>
      <section class="student-reader" id="student-reader" aria-labelledby="student-reader-title" tabindex="-1" hidden>
        <div class="student-reader-heading">
          <h2 id="student-reader-title">${t(lang, 'studentMaterialTitle')}</h2>
          <button class="outline-button" type="button" id="student-reader-close">${t(lang, 'studentReaderClose')}</button>
        </div>
        <div class="student-reader-controls">
          <button class="outline-button" type="button" id="student-reader-previous" disabled>${t(lang, 'previous')}</button>
          <label for="student-reader-page">${t(lang, 'studentReaderPage')}
            <input id="student-reader-page" type="number" min="1" value="1" inputmode="numeric" disabled>
          </label>
          <span id="student-reader-count"></span>
          <button class="outline-button" type="button" id="student-reader-next" disabled>${t(lang, 'next')}</button>
        </div>
        <p id="student-material-status" aria-live="polite"></p>
        <img id="student-reader-image" alt="" draggable="false" hidden>
      </section>
    </div>
    <p id="student-auth-status" class="notice" role="status" aria-atomic="true"></p>
  </section>`;
}

export function mountStudentAccount(root, lang) {
  const requestPanel = root.querySelector('#student-auth-request');
  const verifyPanel = root.querySelector('#student-auth-verify');
  const signedInPanel = root.querySelector('#student-auth-signed-in');
  const status = root.querySelector('#student-auth-status');
  const emailInput = root.querySelector('#student-email');
  const courseList = root.querySelector('#student-course-list');
  const courseNote = root.querySelector('#student-courses-note');
  const materialStatus = root.querySelector('#student-material-status');
  const reader = root.querySelector('#student-reader');
  const readerImage = root.querySelector('#student-reader-image');
  const readerPage = root.querySelector('#student-reader-page');
  const readerCount = root.querySelector('#student-reader-count');
  const readerPrevious = root.querySelector('#student-reader-previous');
  const readerNext = root.querySelector('#student-reader-next');
  let busy = false;
  let courseRequest = 0;
  let pageRequest = 0;
  let pageNumber = 1;
  let pageCount = 0;
  let pageUrl;
  let readerOpener;

  function show(panel, statusKey) {
    if (!root.isConnected) return;
    for (const item of [requestPanel, verifyPanel, signedInPanel]) item.hidden = panel !== item;
    status.textContent = statusKey ? t(lang, statusKey) : '';
  }

  function clearReaderPage() {
    if (pageUrl) URL.revokeObjectURL(pageUrl);
    pageUrl = undefined;
    readerImage.removeAttribute('src');
    readerImage.hidden = true;
  }

  function readerControls(loading) {
    readerPage.disabled = loading || !pageCount;
    readerPrevious.disabled = loading || pageNumber <= 1;
    readerNext.disabled = loading || pageNumber >= pageCount;
  }

  function closeReader(returnFocus = false) {
    pageRequest += 1;
    clearReaderPage();
    pageNumber = 1;
    pageCount = 0;
    readerPage.value = 1;
    readerCount.textContent = '';
    materialStatus.textContent = '';
    reader.hidden = true;
    readerControls(false);
    if (returnFocus) readerOpener?.focus();
    readerOpener = undefined;
  }

  async function showReaderPage(number) {
    if (reader.hidden || !Number.isInteger(number) || number < 1 || (pageCount && number > pageCount)) return;
    const revision = ++pageRequest;
    clearReaderPage();
    readerControls(true);
    materialStatus.textContent = t(lang, 'studentMaterialLoading');
    try {
      const token = await accessToken();
      if (revision !== pageRequest) return;
      if (!token) throw Object.assign(new Error('No session'), { status: 401 });
      const result = await request(`/functions/v1/course-material?id=management-handbook&page=${number}`, { token, pageImage: true });
      if (revision !== pageRequest || !reader.isConnected) return;
      pageCount = result.count;
      pageNumber = number;
      readerPage.value = number;
      readerPage.max = pageCount;
      readerCount.textContent = `/ ${pageCount}`;
      readerImage.alt = `${t(lang, 'studentReaderPage')} ${number}`;
      pageUrl = URL.createObjectURL(result.image);
      readerImage.src = pageUrl;
      readerImage.hidden = false;
      materialStatus.textContent = '';
    } catch (error) {
      if (revision === pageRequest && reader.isConnected) {
        const key = [401, 403].includes(error.status) ? 'studentMaterialDenied' : 'studentMaterialError';
        materialStatus.textContent = t(lang, key);
        readerPage.value = pageNumber;
      }
    } finally {
      if (revision === pageRequest) readerControls(false);
    }
  }

  root.querySelector('#student-reader-close').addEventListener('click', () => closeReader(true));
  readerPrevious.addEventListener('click', () => void showReaderPage(pageNumber - 1));
  readerNext.addEventListener('click', () => void showReaderPage(pageNumber + 1));
  readerPage.addEventListener('change', () => {
    const selected = readerPage.valueAsNumber;
    if (!readerPage.validity.valid || !Number.isInteger(selected)) readerPage.value = pageNumber;
    else void showReaderPage(selected);
  });

  async function showCourses(token) {
    const revision = ++courseRequest;
    courseList.replaceChildren();
    courseList.hidden = true;
    courseNote.hidden = false;
    courseNote.textContent = t(lang, 'studentCoursesLoading');
    try {
      const rows = await request('/rest/v1/rpc/list_student_course_access', { token, body: {} });
      if (!root.isConnected || revision !== courseRequest) return;
      for (const row of rows) {
        const course = getBookable(row.course_id);
        if (!course) continue;
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'text-link';
        link.href = row.course_id.startsWith('management-intro-') ? '#/apply/management-intro' : `#/course/${course.id}`;
        link.textContent = course.title[lang];
        item.append(link);
        if (row.course_id === 'management') {
          const open = document.createElement('button');
          open.type = 'button';
          open.className = 'outline-button';
          open.textContent = t(lang, 'studentMaterialRead');
          open.addEventListener('click', () => {
            readerOpener = open;
            reader.hidden = false;
            reader.focus();
            void showReaderPage(1);
          });
          item.append(open);
        }
        courseList.append(item);
      }
      courseList.hidden = courseList.childElementCount === 0;
      courseNote.hidden = !courseList.hidden;
      courseNote.textContent = t(lang, 'studentCoursesEmpty');
    } catch {
      if (root.isConnected && revision === courseRequest) courseNote.textContent = t(lang, 'studentCoursesError');
    }
  }

  async function showAccount() {
    const token = await accessToken();
    if (!token) {
      show(pendingEmail ? verifyPanel : requestPanel);
      return;
    }
    let user;
    try {
      user = await request('/auth/v1/user', { token });
    } catch (error) {
      if (![401, 403].includes(error.status)) throw error;
    }
    if (!user?.email || !user.email_confirmed_at) {
      setSession(null);
      show(requestPanel, 'studentAuthError');
      return;
    }
    root.querySelector('#student-signed-in-email').textContent = user.email;
    show(signedInPanel);
    const adminHost = root.querySelector('#student-admin-link');
    adminHost.replaceChildren();
    void request('/rest/v1/rpc/is_admin', { token, body: {} }).then(isAdmin => {
      if (!root.isConnected || session?.access_token !== token || isAdmin !== true) return;
      const link = document.createElement('a');
      link.className = 'outline-button';
      link.href = '#/admin';
      link.textContent = t(lang, 'adminOpen');
      adminHost.append(link);
    }).catch(() => {});
    void showCourses(token);
  }

  async function perform(button, action, errorKey) {
    if (busy) return;
    busy = true;
    button.disabled = true;
    try {
      await action();
    } catch (error) {
      if (root.isConnected) status.textContent = t(lang, error.status === 429 ? 'studentAuthWait' : errorKey);
    } finally {
      busy = false;
      button.disabled = false;
    }
  }

  root.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const data = new FormData(form);
    if (form.id === 'student-email-form') {
      void perform(button, async () => {
        const email = emailInput.value.trim();
        await request('/auth/v1/otp', { body: { email, create_user: true } });
        pendingEmail = email;
        show(verifyPanel, 'studentCodeSent');
        if (root.isConnected) root.querySelector('#student-otp').focus();
      }, 'studentAuthError');
    } else if (form.id === 'student-otp-form') {
      void perform(button, async () => {
        const dataFromAuth = await request('/auth/v1/verify', {
          body: { email: pendingEmail, token: data.get('code'), type: 'email' },
        });
        saveSession(dataFromAuth);
        pendingEmail = '';
        form.reset();
        await showAccount();
      }, 'studentCodeError');
    } else if (form.id === 'student-claim-form') {
      void perform(button, async () => {
        const token = await accessToken();
        if (!token) {
          show(requestPanel, 'studentAuthError');
          return;
        }
        const invitation = data.get('code').trim();
        const linked = /^[0-9a-f]{64}$/.test(invitation)
          && await request('/rest/v1/rpc/claim_application', { token, body: { p_token: invitation } });
        if (linked === true) {
          form.reset();
          void showCourses(token);
        }
        show(signedInPanel, linked === true ? 'studentLinked' : 'studentClaimError');
      }, 'studentClaimError');
    }
  });

  root.querySelector('[data-student-restart]').addEventListener('click', () => {
    if (busy) return;
    emailInput.value = pendingEmail;
    pendingEmail = '';
    root.querySelector('#student-otp-form').reset();
    show(requestPanel);
    emailInput.focus();
  });
  const signOut = root.querySelector('[data-student-sign-out]');
  signOut.addEventListener('click', () => {
    void perform(signOut, async () => {
      let token;
      try {
        token = await accessToken();
        if (token) await request('/auth/v1/logout?scope=local', { method: 'POST', token });
      } finally {
        setSession(null);
        try { localStorage.removeItem('safinah-session'); } catch { /* Legacy session may be unavailable. */ }
        courseRequest += 1;
        courseList.replaceChildren();
        closeReader();
        root.querySelector('#student-claim-form').reset();
        root.querySelector('#student-signed-in-email').textContent = '';
        show(requestPanel);
      }
    }, 'studentAuthError');
  });

  status.textContent = t(lang, 'studentAuthLoading');
  showAccount().catch(() => show(requestPanel, 'studentAuthError'));
  return closeReader;
}
