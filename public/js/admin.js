// Admin area: staff listed in Supabase public.admins manage students, devices and handbook sections.
// Every action is a checked Supabase function; the page itself holds no data or secrets.
import { courses, getBookable, languages } from './catalog.js';
import { translate as t } from './i18n.js';
import { escapeHTML as esc } from './components.js';
import { currentSession, rememberReturn, rpc } from './handbook.js';
import { sponsorshipChoices } from './sponsorship.js';

const outcomeKeys = { opened: 'adminOutcomeOpened', not_enrolled: 'adminOutcomeNotEnrolled', blocked: 'adminOutcomeBlocked', device_limit: 'adminOutcomeDeviceLimit', not_available: 'adminOutcomeNotAvailable' };
const openCourses = () => courses.filter(course => course.status === 'open' && course.modules);
const when = (value, lang) => value ? new Date(value).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }) : t(lang, 'adminNever');
const courseName = (id, lang) => getBookable(id)?.title[lang] || id;
const courseOptions = lang => openCourses().map(course => `<option value="${esc(course.id)}">${esc(course.title[lang])}</option>`).join('');
const empty = lang => `<p class="admin-empty">${t(lang, 'adminEmpty')}</p>`;

function studentsTable(rows, lang) {
  if (!rows.length) return empty(lang);
  return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>${t(lang, 'enrolName')}</th><th>${t(lang, 'enrolEmail')}</th><th>${t(lang, 'enrolCourse')}</th><th>${t(lang, 'adminStatus')}</th><th>${t(lang, 'adminDevicesInUse')}</th><th>${t(lang, 'adminLastOpened')}</th><th></th></tr></thead><tbody>${rows.map(row => `<tr><td>${esc(row.full_name)}</td><td>${esc(row.email)}</td><td>${esc(courseName(row.course_id, lang))}</td><td><span class="status-pill ${row.status === 'blocked' ? 'is-blocked' : ''}">${t(lang, row.status === 'blocked' ? 'adminBlocked' : 'adminActive')}</span></td><td>${Number(row.active_devices) || 0} / ${Number(row.max_devices) || 0}</td><td>${esc(when(row.last_opened, lang))}</td><td class="admin-actions"><button class="text-link" type="button" data-admin="status" data-email="${esc(row.email)}" data-course="${esc(row.course_id)}" data-status="${row.status === 'blocked' ? 'active' : 'blocked'}">${t(lang, row.status === 'blocked' ? 'adminUnblock' : 'adminBlock')}</button><button class="text-link" type="button" data-admin="devices" data-email="${esc(row.email)}">${t(lang, 'adminResetDevices')}</button></td></tr>`).join('')}</tbody></table></div>`;
}

function logTable(rows, lang) {
  if (!rows.length) return empty(lang);
  return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>${t(lang, 'adminTime')}</th><th>${t(lang, 'enrolEmail')}</th><th>${t(lang, 'enrolCourse')}</th><th>${t(lang, 'section')}</th><th>${t(lang, 'adminResult')}</th></tr></thead><tbody>${rows.map(row => `<tr><td>${esc(when(row.opened_at, lang))}</td><td>${esc(row.email)}</td><td>${esc(courseName(row.course_id, lang))}</td><td>${Number(row.section_number) || ''}</td><td>${t(lang, outcomeKeys[row.outcome] || 'adminResult')}</td></tr>`).join('')}</tbody></table></div>`;
}

function sectionsTable(rows, lang) {
  if (!rows.length) return empty(lang);
  return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>${t(lang, 'enrolCourse')}</th><th>${t(lang, 'section')}</th><th>${t(lang, 'language')}</th><th>${t(lang, 'adminSectionTitle')}</th><th>${t(lang, 'adminUpdated')}</th></tr></thead><tbody>${rows.map(row => `<tr><td>${esc(courseName(row.course_id, lang))}</td><td>${Number(row.section_number) || ''}</td><td>${esc(String(row.lang).toUpperCase())}</td><td>${esc(row.title)} <small>(${Number(row.length) || 0} ${t(lang, 'adminCharacters')})</small></td><td>${esc(when(row.updated_at, lang))}</td></tr>`).join('')}</tbody></table></div>`;
}

const sponsorshipStatuses = { new: 'adminSponNew', reviewing: 'adminSponReviewing', 'approved-part': 'adminSponApprovedPart', 'approved-full': 'adminSponApprovedFull', declined: 'adminSponDeclined' };
function sponsorshipsTable(rows, lang) {
  if (!rows.length) return empty(lang);
  const label = (choices, value) => choices[value] ? t(lang, choices[value]) : esc(value || '');
  return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>${t(lang, 'adminTime')}</th><th>${t(lang, 'enrolName')}</th><th>${t(lang, 'enrolEmail')}</th><th>${t(lang, 'enrolCourse')}</th><th>${t(lang, 'adminSponRequest')}</th><th>${t(lang, 'sponSituation')}</th><th>${t(lang, 'adminStatus')}</th></tr></thead><tbody>${rows.map(row => `<tr><td>${esc(when(row.created_at, lang))}</td><td>${esc(row.full_name)}${row.phone ? `<br><small>${esc(row.phone)}</small>` : ''}</td><td>${esc(row.email)}</td><td>${esc(courseName(row.programme_id, lang))}</td><td>${label(sponsorshipChoices.amount, row.amount)}${row.contribution ? `<br><small>${esc(row.contribution)}</small>` : ''}</td><td>${label(sponsorshipChoices.situation, row.situation)}${row.organisation_name ? `<br><small>${esc(row.organisation_name)}</small>` : ''}<details><summary>${t(lang, 'adminSponDetails')}</summary><p><strong>${t(lang, 'sponReason')}</strong><br>${esc(row.reason)}</p><p><strong>${t(lang, 'sponPlan')}</strong><br>${esc(row.plan)}</p></details></td><td><select data-sponsorship-status="${esc(row.id)}" aria-label="${t(lang, 'adminStatus')}">${Object.entries(sponsorshipStatuses).map(([value, key]) => `<option value="${value}"${value === row.status ? ' selected' : ''}>${t(lang, key)}</option>`).join('')}</select> <button class="outline-button" type="button" data-admin="sponsorship" data-id="${esc(row.id)}">${t(lang, 'adminSave')}</button></td></tr>`).join('')}</tbody></table></div>`;
}

function render(panel, lang, data, notice = '') {
  panel.innerHTML = `${notice}<section class="admin-block"><h2>${t(lang, 'adminStudents')}</h2>${studentsTable(data.enrolments || [], lang)}<form id="admin-student-form" class="account-form admin-form"><h3>${t(lang, 'adminAddStudent')}</h3><label>${t(lang, 'enrolName')}<input name="name" required maxlength="120" autocomplete="off"></label><label>${t(lang, 'enrolEmail')}<input name="email" type="email" required autocomplete="off"></label><label>${t(lang, 'enrolCourse')}<select name="course" required>${courseOptions(lang)}</select></label><label>${t(lang, 'adminDeviceLimit')}<input name="devices" type="number" min="1" max="5" value="2" required></label><button class="button" type="submit">${t(lang, 'adminSave')}</button></form></section><section class="admin-block"><h2>${t(lang, 'adminSponsorships')}</h2>${sponsorshipsTable(data.sponsorships || [], lang)}</section><section class="admin-block"><h2>${t(lang, 'adminSections')}</h2>${sectionsTable(data.sections || [], lang)}<form id="admin-section-form" class="account-form admin-form"><h3>${t(lang, 'adminSectionForm')}</h3><label>${t(lang, 'enrolCourse')}<select name="course" required>${courseOptions(lang)}</select></label><label>${t(lang, 'section')}<input name="number" type="number" min="1" max="99" value="1" required></label><label>${t(lang, 'language')}<select name="lang">${languages.map(code => `<option value="${code}">${code.toUpperCase()}</option>`).join('')}</select></label><label>${t(lang, 'adminSectionTitle')}<input name="title" required maxlength="200"></label><label>${t(lang, 'adminSectionBody')}<textarea name="body" rows="10" required maxlength="200000"></textarea></label><p class="admin-hint">${t(lang, 'adminSectionHint')}</p><button class="button" type="submit">${t(lang, 'adminSave')}</button></form></section><section class="admin-block"><h2>${t(lang, 'adminLog')}</h2>${logTable(data.log || [], lang)}</section>`;
}

async function load(panel, lang, notice = '') {
  const [data, sponsorships] = await Promise.all([rpc('admin_overview'), rpc('admin_list_sponsorships')]);
  if (!panel.isConnected) return;
  if (data?.error === 'signed_out') return askSignIn(panel, lang);
  if (data?.error || !data) { panel.innerHTML = `<p class="form-error" role="alert">${t(lang, 'adminDenied')}</p>`; return; }
  render(panel, lang, { ...data, sponsorships: Array.isArray(sponsorships) ? sponsorships : [] }, notice);
}

async function act(panel, lang, name, args) {
  panel.querySelectorAll('button').forEach(button => { button.disabled = true; });
  const result = await rpc(name, args);
  const ok = !result?.error;
  load(panel, lang, `<p class="${ok ? 'admin-notice' : 'form-error'}" role="${ok ? 'status' : 'alert'}">${t(lang, ok ? 'adminSaved' : 'adminFailed')}</p>`);
}

function askSignIn(panel, lang) {
  rememberReturn('#/admin');
  panel.innerHTML = `<p>${t(lang, 'adminSignIn')}</p><a class="button" href="#/account">${t(lang, 'signIn')}</a>`;
}

export function mountAdmin(lang) {
  const panel = document.querySelector('#admin-panel');
  if (!panel) return;
  if (!currentSession()) return askSignIn(panel, lang);
  panel.innerHTML = `<p>${t(lang, 'readerLoading')}</p>`;
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-admin]');
    if (!button) return;
    if (button.dataset.admin === 'status') act(panel, lang, 'admin_set_status', { p_email: button.dataset.email, p_course_id: button.dataset.course, p_status: button.dataset.status });
    if (button.dataset.admin === 'sponsorship') act(panel, lang, 'admin_update_sponsorship', { p_id: button.dataset.id, p_status: panel.querySelector(`[data-sponsorship-status="${CSS.escape(button.dataset.id)}"]`).value, p_staff_note: null });
    if (button.dataset.admin === 'devices') act(panel, lang, 'admin_reset_devices', { p_email: button.dataset.email });
  });
  panel.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.target);
    if (event.target.id === 'admin-student-form') act(panel, lang, 'admin_save_enrolment', { p_email: String(data.get('email')).trim().toLowerCase(), p_course_id: data.get('course'), p_full_name: String(data.get('name')).trim(), p_max_devices: Number(data.get('devices')) });
    if (event.target.id === 'admin-section-form') act(panel, lang, 'admin_save_section', { p_course_id: data.get('course'), p_section_number: Number(data.get('number')), p_lang: data.get('lang'), p_title: String(data.get('title')).trim(), p_body: String(data.get('body')) });
  });
  load(panel, lang);
}

// For the account page: show a link to the admin area only to admins.
export async function adminLink(lang) {
  const result = await rpc('is_admin');
  return result === true ? `<a class="outline-button" href="#/admin">${t(lang, 'adminOpen')}</a>` : '';
}
