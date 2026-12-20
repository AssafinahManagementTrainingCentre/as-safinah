// Student sign-in (emailed one-time code) and the protected handbook reader.
// Handbook text is never part of this repository: it is fetched per section from Supabase,
// which checks enrolment, the device limit and blocks, and records every request.
import { config } from './config.js';
import { escapeHTML as esc } from './components.js';
import { studentAuthEnabled, studentSessionAvailable, getStudentAccessToken } from './student-account.js';

const SESSION_KEY = 'safinah-session';
const DEVICE_KEY = 'safinah-device';
const RETURN_KEY = 'safinah-return';

function readJSON(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
function writeJSON(key, value) { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } }

export function deviceId() {
  let id = null;
  try { id = localStorage.getItem(DEVICE_KEY); } catch { /* storage blocked */ }
  if (!/^[0-9a-f-]{36}$/i.test(id || '')) {
    id = crypto.randomUUID();
    try { localStorage.setItem(DEVICE_KEY, id); } catch { /* storage blocked */ }
  }
  return id;
}

export function rememberReturn(hash) { try { sessionStorage.setItem(RETURN_KEY, hash); } catch { /* storage blocked */ } }
export function takeReturn() {
  try { const hash = sessionStorage.getItem(RETURN_KEY); sessionStorage.removeItem(RETURN_KEY); return hash?.startsWith('#/') ? hash : null; } catch { return null; }
}

async function call(path, { method = 'POST', body, token } = {}) {
  const response = await fetch(`${config.supabaseUrl}${path}`, {
    method,
    headers: { apikey: config.supabaseKey, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) { const error = new Error(data?.msg || data?.message || `HTTP ${response.status}`); error.status = response.status; throw error; }
  return data;
}

function saveSession(data) {
  const session = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600), email: data.user?.email || '' };
  writeJSON(SESSION_KEY, session);
  return session;
}

export function currentSession() {
  if (studentAuthEnabled) return studentSessionAvailable() ? { access_token: 'managed' } : null;
  const session = readJSON(SESSION_KEY);
  return session?.access_token ? session : null;
}

async function freshToken() {
  if (studentAuthEnabled) return getStudentAccessToken();
  const session = currentSession();
  if (!session) return null;
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  try { return saveSession(await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh_token } })).access_token; }
  catch { writeJSON(SESSION_KEY, null); return null; }
}

export const requestCode = email => call('/auth/v1/otp', { body: { email, create_user: true } });
export async function verifyCode(email, token) { return saveSession(await call('/auth/v1/verify', { body: { type: 'email', email, token } })); }
export async function signOut() {
  const token = currentSession()?.access_token;
  writeJSON(SESSION_KEY, null);
  if (token) await call('/auth/v1/logout', { token }).catch(() => {});
}

export async function rpc(name, args = {}) {
  const token = await freshToken();
  if (!token) return { error: 'signed_out' };
  try { return await call(`/rest/v1/rpc/${name}`, { body: args, token }); }
  catch (error) { if (error.status === 401) { writeJSON(SESSION_KEY, null); return { error: 'signed_out' }; } return { error: 'network' }; }
}

export const myEnrolments = () => rpc('my_enrolments');
export const readSection = (courseId, section, lang) => rpc('read_handbook_section', { p_course_id: courseId, p_section_number: section, p_lang: lang, p_device_id: deviceId() });

// "## " heading, "- " list item, blank line = new paragraph. Everything else is escaped text.
export function renderBody(text) {
  return String(text).replace(/\r\n?/g, '\n').split(/\n{2,}/).map(block => block.trim()).filter(Boolean).map(block => {
    const lines = block.split('\n');
    if (lines.every(line => line.startsWith('- '))) return `<ul>${lines.map(line => `<li>${esc(line.slice(2))}</li>`).join('')}</ul>`;
    if (lines.length === 1 && block.startsWith('## ')) return `<h2>${esc(block.slice(3))}</h2>`;
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('');
}

function xml(text) { return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]); }
export function watermarkImage(reader) {
  const label = `${reader.name || ''} · ${reader.email || ''} · ${new Date().toISOString().slice(0, 10)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220"><text x="210" y="110" text-anchor="middle" transform="rotate(-24 210 110)" font-family="sans-serif" font-size="15" fill="#8a8a8a" fill-opacity="0.32">${xml(label)}</text></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Discourage copying, saving and printing while a section is on screen. Screenshots cannot be blocked;
// the personal watermark makes a shared copy traceable.
const blockedEvents = ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'];
export function protect(element) {
  blockedEvents.forEach(type => element.addEventListener(type, event => event.preventDefault()));
}
document.addEventListener('keydown', event => {
  if (!document.querySelector('.handbook-reader[data-state="open"]')) return;
  if ((event.ctrlKey || event.metaKey) && ['p', 's', 'c', 'a', 'u'].includes(event.key.toLowerCase())) event.preventDefault();
});
