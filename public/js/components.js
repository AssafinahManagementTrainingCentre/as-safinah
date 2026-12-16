import { translate as t } from './i18n.js';
import { enrolmentOpen } from './catalog.js';

export const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const paths = {
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>',
  flag: '<path d="M5 21V3m0 1h14l-4 4 4 4H5"/>',
  helm: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>',
  cog: '<path d="m10 3-1 3-3 1-3 3 2 2-1 4 3 1 2 4 3-1 3 1 2-4 3-1-1-4 2-2-3-3-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  laptop: '<rect x="4" y="4" width="16" height="12" rx="1"/><path d="M2 20h20l-2-4H4ZM10 8l-2 2 2 2m4-4 2 2-2 2"/>',
  book: '<path d="M12 5C8 3 4 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-2-1-6-1-10 1Zm0 0v15"/>',
  chat: '<path d="M3 3h13v10H8l-5 4V3Zm15 5h3v13l-5-4h-5v-2"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M10 6v8m-4-4h8"/>',
  anchor: '<circle cx="12" cy="4" r="2"/><path d="M12 6v15M7 10h10M3 14c0 9 18 9 18 0M3 14l-1 4m1-4 4 1m14-1 1 4m-1-4-4 1"/>',
  knot: '<path d="m4 20 5-5m6-6 5-5M4 4l5 5m6 6 5 5"/><ellipse cx="12" cy="12" rx="4" ry="8" transform="rotate(40 12 12)"/><path d="m8 11 5 5m-2-8 5 5"/>',
  chart: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m7 15 3-3 2 2 5-6M7 18h10"/>',
  lighthouse: '<path d="m7 21 2-12h6l2 12ZM9 9V5h6v4M8 5l4-3 4 3M4 7 1 5m19 2 3-2M3 12l-2 1m20-1 2 1M9 15h6"/>',
  log: '<rect x="5" y="3" width="15" height="18" rx="1"/><path d="M3 6h4m-4 6h4m-4 6h4M10 8h6m-6 4h6m-6 4h4"/>',
  bell: '<path d="M6 17V9a6 6 0 0 1 12 0v8l2 2H4l2-2ZM10 22h4M12 1V0"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  volume: '<path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="M17 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  volumeOff: '<path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="m18 9 4 6m0-6-4 6"/>',
  harbour: '<path d="M2 20q3-4 6 0t6 0 8 0M8 17V9l4-3 4 3v8M10 13h4M12 6V2M3 14v-3m18 3v-3"/>',
  graduation: '<path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 11v5c3 2 7 2 10 0v-5M21 10v6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  users: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 2.5-5 6-5s6 2 6 5M15 15c3 0 5 2 5 5"/>',
  heart: '<path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>',
  phone: '<path d="M6.5 3.5 9 3l2 5-2.2 1.6a15 15 0 0 0 5.1 5.1l1.6-2.2 5 2-.5 2.5c-.2 1-1.1 1.7-2.1 1.6C10 17.8 6.2 14 4.4 5.6c-.2-1 .5-1.9 1.5-2.1Z"/>',
  message: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>',
};
export function icon(name, className = '') { return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.compass}</svg>`; }
export function shipMark() { return '<span class="ship-mark" aria-hidden="true"><img src="assets/logo.webp" alt="" width="480" height="722"></span>'; }
export function wheel(course, lang, { active = 0, links = false, large = false } = {}) {
  const rtl = lang === 'ar';
  const point = (angle, radius) => [160 + radius * Math.cos(angle * Math.PI / 180), 160 + radius * Math.sin(angle * Math.PI / 180)];
  const label = `${course.title[lang]} — ${t(lang, 'wheelLabel')}`;
  const wedges = Array.from({ length: 6 }, (_, index) => {
    const number = index + 1;
    const angle = -90 + (rtl ? -index : index) * 60;
    const a = point(angle - 30, 137), b = point(angle + 30, 137), center = point(angle, 108);
    const title = course.modules?.[index]?.[lang];
    const path = `<path class="wedge ${index > 3 ? 'shared-wedge' : ''} ${active === number ? 'active-wedge' : ''}" d="M160 160 L${a.join(' ')} A137 137 0 0 1 ${b.join(' ')} Z"/><text x="${center[0]}" y="${center[1] + 8}" text-anchor="middle">${new Intl.NumberFormat(lang).format(number)}</text>`;
    return links && title ? `<a href="#/course/${course.id}/module/${number}" aria-label="${escapeHTML(`${t(lang, 'module')} ${number}: ${title}`)}"><title>${escapeHTML(title)}</title>${path}</a>` : `<g>${path}</g>`;
  }).join('');
  const rivets = Array.from({ length: 12 }, (_, i) => { const p = point(i * 30, 150); return `<circle cx="${p[0]}" cy="${p[1]}" r="2.4" class="rivet"/>`; }).join('');
  return `<div class="wheel ${large ? 'wheel-large' : ''} ${!course.modules ? 'wheel-preparing' : ''}"><svg viewBox="0 0 320 320" ${links ? `role="group" aria-label="${escapeHTML(label)}"` : 'aria-hidden="true"'}><circle cx="160" cy="160" r="153" class="outer-ring"/><circle cx="160" cy="160" r="145" class="inner-ring"/>${wedges}${rivets}<circle cx="160" cy="160" r="54" class="hub"/><circle cx="160" cy="160" r="47" class="hub-line"/></svg><span class="wheel-ship" aria-hidden="true"><img src="assets/logo.webp" alt="" width="480" height="722"></span></div>`;
}
export function courseCard(course, lang, compact = false) {
  const cardTypeLabel = 'programme';
  const eyebrow = course.flagship ? `${t(lang, 'flagship')} · ${t(lang, cardTypeLabel)} ${course.number}` : `${t(lang, cardTypeLabel)} · ${course.number}`;
  const meta = compact ? t(lang, enrolmentOpen.includes(course.id) ? 'enrolmentStatus' : 'launchingSoon') : course.flagship ? (course.modules ? `6 ${t(lang, 'decks')} · ${course.sections ? `${course.sections} ${t(lang, 'stations')} · ` : ''}${course.sessions} ${t(lang, 'briefings')}` : `6 ${t(lang, 'decks')} · ${t(lang, 'chartingRoute')}`) : '';
  const action = compact ? '' : course.modules ? `<a class="button course-action" href="#/course/${course.id}">${t(lang, 'boardCourse')} <span aria-hidden="true">→</span></a>` : `<a class="outline-button course-action opening-soon" href="#/course/${course.id}">${shipMark()}${t(lang, 'openingSoon')}</a>`;
  return `<article class="course-card ${compact ? 'compact' : 'flagship-card'}"><div class="card-eyebrow">${icon(course.flagship ? 'flag' : course.icon)}<span>${eyebrow}</span></div>${wheel(course, lang)}<h3><a href="#/course/${course.id}">${escapeHTML(course.title[lang])}</a></h3>${!compact && course.description ? `<p class="card-description">${escapeHTML(course.description[lang])}</p>` : ''}<p class="card-meta">${meta}</p>${action}</article>`;
}
export const sectionLabel = (label, symbol = 'flag') => `<h2 class="section-label">${icon(symbol)}<span>${escapeHTML(label)}</span></h2>`;
export function breadcrumb(items, lang) { return `<nav class="breadcrumbs" aria-label="${escapeHTML(t(lang, 'home'))}"><a href="#/">${t(lang, 'home')}</a>${items.map(item => `<span aria-hidden="true">/</span>${item.href ? `<a href="${item.href}">${escapeHTML(item.label)}</a>` : `<span aria-current="page">${escapeHTML(item.label)}</span>`}`).join('')}</nav>`; }
export function faq(lang) { return `<section class="faq">${sectionLabel(t(lang, 'faq'), 'bell')}${[9, 5, 6, 14].map(number => `<details><summary>${t(lang, `enqQ${number}`)}<span aria-hidden="true">+</span></summary><p>${t(lang, `enqA${number}`)}</p></details>`).join('')}<a class="outline-button faq-action" href="#/enquiries">${icon('bell')}${t(lang, 'faqButton')}</a></section>`; }
