// Admin page section: automatic replies to registrations and enquiries.
// Every reply waits for approval, then shows what was sent, lists enquiries that still need a personal reply, and switches test mode.
// Data comes from the admin_replies function in Supabase; nothing is shown to non-admins.
import { translate as t } from './i18n.js';
import { escapeHTML as esc } from './components.js';
import { rpc } from './handbook.js';

const when = (value, lang) => value ? new Date(value).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }) : '';

function state(row) {
  if (row.to_approve) return ['repliesToApprove', 'is-waiting'];
  if (row.send_status === 'failed') return ['repliesFailed', 'is-blocked'];
  if (row.send_status !== 'sent') return ['repliesQueued', ''];
  if (row.waiting) return ['repliesWaiting', 'is-waiting'];
  if (row.needs_reply) return ['repliesAnswered', ''];
  return [row.kind === 'enquiry' ? 'repliesAnsweredAuto' : 'repliesConfirmed', ''];
}

function rowHtml(row, lang) {
  const [label, tone] = state(row);
  const details = [
    row.message ? `<p><strong>${t(lang, 'repliesTheirMessage')}</strong></p><p class="reply-text">${esc(row.message)}</p>` : '',
    row.body ? `<p><strong>${t(lang, row.to_approve ? 'repliesDraft' : 'repliesWhatWeSent')}</strong> <small>${esc(row.sent_to || '')}</small></p><p class="reply-text">${esc(row.body)}</p>` : '',
    row.last_error ? `<p class="form-error">${esc(row.last_error)}</p>` : '',
  ].join('');
  const actions = [
    row.to_approve ? `<button class="button" type="button" data-reply="approve" data-id="${esc(row.id)}">${t(lang, 'repliesApprove')}</button>` : '',
    row.waiting && row.email ? `<a class="text-link" href="mailto:${esc(row.email)}">${t(lang, 'repliesReplyByEmail')}</a>` : '',
    row.waiting ? `<button class="text-link" type="button" data-reply="answered" data-id="${esc(row.id)}">${t(lang, 'repliesMarkAnswered')}</button>` : '',
    row.send_status === 'failed' ? `<button class="text-link" type="button" data-reply="retry" data-id="${esc(row.id)}">${t(lang, 'repliesRetry')}</button>` : '',
  ].join('');
  return `<tr><td>${esc(when(row.created_at, lang))}</td><td>${esc(row.full_name || '')}<br><small>${esc(row.email || '')}</small></td><td>${t(lang, row.kind === 'enquiry' ? 'repliesEnquiry' : String(row.programme_id || '').startsWith('management-intro') ? 'repliesBooking' : 'repliesRegistration')}${row.topic ? `<br><small>${esc(row.topic)}</small>` : ''}</td><td><span class="status-pill ${tone}">${t(lang, label)}</span>${details ? `<details class="reply-details"${row.to_approve ? ' open' : ''}><summary>${t(lang, row.to_approve ? 'repliesDraft' : 'repliesWhatWeSent')}</summary>${details}</details>` : ''}</td><td class="admin-actions">${actions}</td></tr>`;
}

function render(box, lang, data, notice = '') {
  const settings = data.settings || {};
  const counts = data.counts || {};
  const rows = data.replies || [];
  const mode = settings.live
    ? `<p class="admin-notice">${t(lang, 'repliesLiveMode')} <button class="text-link" type="button" data-reply="live" data-live="false">${t(lang, 'repliesBackToTest')}</button></p>`
    : `<p class="admin-hint">${esc(t(lang, 'repliesTestMode')).replace('{email}', `<strong>${esc(settings.test_recipient || '')}</strong>`)} <button class="text-link" type="button" data-reply="live" data-live="true">${t(lang, 'repliesGoLive')}</button></p>`;
  const summary = `<p class="reply-counts"><span><strong>${Number(counts.to_approve) || 0}</strong> ${t(lang, 'repliesToApprove')}</span> · <span><strong>${Number(counts.waiting) || 0}</strong> ${t(lang, 'repliesWaiting')}</span> · <span><strong>${Number(counts.sent) || 0}</strong> ${t(lang, 'repliesSent')}</span> · <span><strong>${Number(counts.failed) || 0}</strong> ${t(lang, 'repliesFailed')}</span> · <span><strong>${Number(counts.queued) || 0}</strong> ${t(lang, 'repliesQueued')}</span></p>`;
  const table = rows.length
    ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>${t(lang, 'adminTime')}</th><th>${t(lang, 'enrolName')}</th><th>${t(lang, 'repliesType')}</th><th>${t(lang, 'adminStatus')}</th><th></th></tr></thead><tbody>${rows.map(row => rowHtml(row, lang)).join('')}</tbody></table></div>`
    : `<p class="admin-empty">${t(lang, 'adminEmpty')}</p>`;
  box.innerHTML = `<section class="admin-block"><h2>${t(lang, 'repliesTitle')}</h2>${notice}<p>${t(lang, 'repliesIntro')}</p>${mode}${summary}${table}</section>`;
}

async function load(box, lang, notice = '') {
  const data = await rpc('admin_replies');
  if (!box.isConnected) return;
  // Signed out, not an admin, or replies not installed yet: show nothing.
  if (!data || data.error) { box.innerHTML = ''; return; }
  render(box, lang, data, notice);
}

async function act(box, lang, name, args) {
  box.querySelectorAll('button').forEach(button => { button.disabled = true; });
  const result = await rpc(name, args);
  const ok = !result?.error;
  load(box, lang, `<p class="${ok ? 'admin-notice' : 'form-error'}" role="${ok ? 'status' : 'alert'}">${t(lang, ok ? 'adminSaved' : 'adminFailed')}</p>`);
}

export function mountReplies(lang) {
  const box = document.querySelector('#admin-replies');
  if (!box) return;
  box.addEventListener('click', event => {
    const button = event.target.closest('[data-reply]');
    if (!button) return;
    if (button.dataset.reply === 'approve') act(box, lang, 'admin_approve_reply', { p_id: button.dataset.id });
    if (button.dataset.reply === 'answered') act(box, lang, 'admin_mark_reply_answered', { p_id: button.dataset.id });
    if (button.dataset.reply === 'retry') act(box, lang, 'admin_retry_reply', { p_id: button.dataset.id });
    if (button.dataset.reply === 'live') act(box, lang, 'admin_set_replies_live', { p_live: button.dataset.live === 'true' });
  });
  load(box, lang);
}
