import { courses, getCourse } from './catalog.js';
import { translate as t } from './i18n.js';
import { icon, shipMark, wheel, courseCard, sectionLabel, breadcrumb, escapeHTML as esc, faq } from './components.js';

const aboutDecks = lang => `<div class="decks-grid">${['train', 'research', 'serve'].map((deck, index) => `<article class="deck"><span class="eyebrow">0${index + 1}${index === 0 ? ` · ${t(lang, 'here')}` : ''}</span><h3>${t(lang, deck)}</h3><p>${t(lang, `${deck}Text`)}</p></article>`).join('')}</div>`;
export function home(lang) {
  const heroText = t(lang, 'heroText');
  const heroTextMarkup = lang === 'en' ? heroText.replace('alone. ', 'alone.<br class="hero-break"> ').replace('module by module, ', 'module by module,<br class="hero-break"> ') : heroText;
  return `<section class="hero"><div class="hero-art"><div class="hero-orbit"></div><div class="hero-logo-stack" aria-label="As Safinah · السفينة"><img class="hero-logo hero-logo-cream" src="assets/logo.webp" width="480" height="722" alt=""><img class="hero-logo hero-logo-colour" src="assets/logo.webp" width="480" height="722" alt=""></div></div><div class="hero-copy"><p class="eyebrow">${t(lang, 'location')}</p><h1><span>${t(lang, 'hero')}</span> <em>${t(lang, 'heroAccent')}</em></h1><p class="lead">${heroTextMarkup}</p><div class="actions"><a class="button" href="#/programmes">${icon('compass')}${t(lang, 'choose')}</a><a class="outline-button" href="#/apply">${icon('log')}${t(lang, 'apply')}</a></div></div></section>
  <section class="before">${sectionLabel(t(lang, 'before'), 'compass')}<div class="before-layout"><div class="before-intro"><div class="before-wheel">${wheel(courses[0], lang)}</div><p>${t(lang, 'wheelNote')}</p></div><div><p class="lead before-lead">${t(lang, 'beforeText')}</p><div class="steps">${['ship', 'teaching', 'review'].map((key, index) => `<article><span class="step-symbol">${index === 0 ? shipMark() : icon(index === 1 ? 'chart' : 'anchor')}</span><span class="eyebrow">0${index + 1}</span><h3>${t(lang, key)}</h3><p>${t(lang, `${key}Text`)}</p></article>`).join('')}</div></div></div></section>
  <section>${sectionLabel(t(lang, 'flagships'))}<div class="flagship-grid">${courses.filter(c => c.flagship).map(c => courseCard(c, lang)).join('')}</div></section>
  <section>${sectionLabel(t(lang, 'specialists'), 'compass')}<div class="specialist-grid">${courses.filter(c => !c.flagship).map(c => courseCard(c, lang, true)).join('')}</div></section>
  <section class="home-bottom"><div>${sectionLabel(t(lang, 'about'), 'harbour')}<p>${t(lang, 'aboutText')}</p>${aboutDecks(lang)}</div>${faq(lang)}</section>`;
}
export function howPage(lang) { const sessionCards = t(lang, 'howSessionCards').split('|'); const sharedCards = t(lang, 'howSharedCards').split('|'); const formulaCards = t(lang, 'howFormulaCards').split('|'); const afterCards = t(lang, 'howAfterCards').split('|'); return `${breadcrumb([{ label: t(lang, 'how') }], lang)}<section class="how-page"><p class="eyebrow">${t(lang, 'howEyebrow')}</p><h1>${t(lang, 'howTitle')}</h1><p class="lead">${t(lang, 'howText')}</p><section class="voyage-decks"><div class="voyage-decks-heading"><p class="eyebrow">${t(lang, 'howVoyageLabel')}</p><em>${t(lang, 'howBuiltLabel')}</em></div><div class="voyage-decks-grid"><article><h2>${t(lang, 'howDeckOne')}</h2><p>${t(lang, 'howDeckOneText')}</p></article><article><h2>${t(lang, 'howDeckTwo')}</h2><p>${t(lang, 'howDeckTwoText')}</p></article></div></section><p class="how-details">${t(lang, 'howDetails')}</p><p class="eyebrow how-session-ends">${t(lang, 'howSessionEnds')}</p><div class="how-session-cards">${[0, 1, 2].map(index => `<article><strong>${sessionCards[index * 2]}</strong><span>${sessionCards[index * 2 + 1]}</span></article>`).join('')}</div><p class="eyebrow how-shared-modules">${t(lang, 'howSharedModules')}</p><div class="how-shared-cards">${[0, 1].map(index => `<article><p class="eyebrow">${sharedCards[index * 3]}</p><h2>${sharedCards[index * 3 + 1]}</h2><p>${sharedCards[index * 3 + 2]}</p></article>`).join('')}</div><section class="how-formula"><p class="eyebrow">${t(lang, 'howFormulaTitle')}</p><p class="how-formula-text">${t(lang, 'howFormulaText')}</p><div class="how-formula-grid">${[0, 1, 2, 3].map(index => `<article><strong>${formulaCards[index * 3]}</strong><h2>${formulaCards[index * 3 + 1]}</h2><p>${formulaCards[index * 3 + 2]}</p></article>`).join('')}</div></section><p class="eyebrow how-after-voyage">${t(lang, 'howAfterVoyage')}</p><div class="how-after-cards"><article><h2>${afterCards[0]}</h2><p>${afterCards[1]}</p></article><span aria-hidden="true">→</span><article><h2>${afterCards[2]}</h2><p>${afterCards[3]}</p></article></div><div class="steps">${['ship', 'teaching', 'review'].map((key, index) => `<article><span class="step-symbol">${index === 0 ? shipMark() : icon(index === 1 ? 'chart' : 'anchor')}</span><span class="eyebrow">0${index + 1}</span><h2>${t(lang, key)}</h2><p>${t(lang, `${key}Text`)}</p></article>`).join('')}</div></section>`; }
export function catalogue(lang) {
  return `${breadcrumb([{ label: t(lang, 'programmes') }], lang)}<header class="page-heading"><p class="eyebrow">As Safinah · 01 — 07</p><h1>${t(lang, 'catalogueTitle')}</h1><p class="lead">${t(lang, 'catalogueText')}</p></header><div class="catalogue-tools"><label class="search-label" for="course-search">${t(lang, 'search')}<span>${icon('search')}<input id="course-search" type="search" autocomplete="off" placeholder="${t(lang, 'search')}"></span></label><div class="filter-group" role="group" aria-label="${t(lang, 'programmes')}">${['all', 'flagships', 'specialists'].map((key, index) => `<button class="filter ${index === 0 ? 'selected' : ''}" data-filter="${key}" aria-pressed="${index === 0}">${t(lang, key)}</button>`).join('')}</div></div><div id="catalogue-results" class="catalogue-grid">${courses.map(c => courseCard(c, lang, true)).join('')}</div><p class="sr-only" id="search-status" role="status" aria-live="polite"></p>`;
}
function accessPanel(lang) { return `<aside class="access-panel">${icon('lock')}<div><p class="eyebrow">${t(lang, 'access')}</p><h2>${t(lang, 'preview')}</h2><p>${t(lang, 'accessText')}</p><p>${t(lang, 'paymentText')}</p><p class="notice">${t(lang, 'accessLater')}</p></div></aside>`; }
export function coursePage(id, lang) {
  const c = getCourse(id); if (!c) return notFound(lang);
  const applyLink = `<a class="button" href="#/apply/${esc(c.id)}">${icon('log')}${t(lang, 'apply')}</a>`;
  return `${breadcrumb([{ label: t(lang, 'programmes'), href: '#/programmes' }, { label: c.title[lang] }], lang)}<section class="course-hero"><div><p class="eyebrow">${t(lang, c.flagship ? 'flagship' : 'programme')} · ${c.number}</p><h1>${esc(c.title[lang])}</h1><p class="lead italic">${esc(c.description?.[lang] || t(lang, 'noOutline'))}</p>${c.audience ? `<p><strong>${t(lang, 'audience')}</strong><br>${esc(c.audience[lang])}</p>` : ''}${c.modules ? `<div class="badges"><span>6 ${t(lang, 'modules')}</span><span>${c.sections} ${t(lang, 'sections')}</span><span>${c.sessions} ${t(lang, 'sessions')}</span></div>` : ''}<div class="actions">${applyLink}${c.modules ? `<button class="outline-button" data-scroll="outline">${icon('compass')}${t(lang, 'outlineAvailable')}</button>` : ''}</div></div><div class="course-wheel">${wheel(c, lang, { large: true, links: true })}<p>${t(lang, c.modules ? 'wheelNote' : 'noOutline')}</p></div></section>
  ${c.modules ? `<section>${sectionLabel(t(lang, 'structure'), 'compass')}<div class="module-grid">${c.modules.map((m, i) => `<a class="module-card" href="#/course/${c.id}/module/${i + 1}"><span class="module-number">${i + 1}</span><div><h2>${esc(m[lang])}</h2><p>${t(lang, 'sectionLabel')} ${c.ranges[i]} · ${t(lang, 'sessionLabel')} ${c.sessionRanges[i]}</p>${i > 3 ? `<span class="eyebrow">${t(lang, 'shared')}</span>` : ''}</div>${icon('compass')}</a>`).join('')}</div></section><section class="parchment outline" id="outline" tabindex="-1"><h2>${icon('book')}${t(lang, 'outline')}</h2><div class="table-scroll" tabindex="0" role="region" aria-label="${t(lang, 'outline')}"><table><thead><tr><th scope="col">${t(lang, 'module')}</th><th scope="col">${t(lang, 'titleColumn')}</th><th scope="col">${t(lang, 'sectionLabel')}</th><th scope="col">${t(lang, 'sessionLabel')}</th></tr></thead><tbody>${c.modules.map((m, i) => `<tr><th scope="row">${i + 1}</th><td><a href="#/course/${c.id}/module/${i + 1}">${esc(m[lang])}</a>${i > 3 ? `<small>${t(lang, 'shared')}</small>` : ''}</td><td>${c.ranges[i]}</td><td>${c.sessionRanges[i]}</td></tr>`).join('')}</tbody></table></div></section>` : ''}${accessPanel(lang)}${faq(lang)}`;
}
export function modulePage(id, number, lang) {
  const c = getCourse(id), index = Number(number) - 1;
  if (!c?.modules || !Number.isInteger(index) || index < 0 || index > 5) return notFound(lang);
  const [first, last = first] = c.ranges[index].split('–').map(Number);
  const sections = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  return `${breadcrumb([{ label: c.title[lang], href: `#/course/${c.id}` }, { label: `${t(lang, 'module')} ${index + 1}` }], lang)}<section class="module-hero"><div>${wheel(c, lang, { active: index + 1, links: true })}</div><header><p class="eyebrow">${t(lang, 'module')} ${index + 1} · ${esc(c.title[lang])}</p><h1>${esc(c.modules[index][lang])}</h1><p class="lead">${t(lang, 'sectionLabel')} ${c.ranges[index]} · ${t(lang, 'sessionLabel')} ${c.sessionRanges[index]}</p>${index > 3 ? `<span class="status-pill">${t(lang, 'shared')}</span>` : ''}</header></section><nav class="section-links" aria-label="${t(lang, 'sectionLabel')}">${sections.map(n => `<a href="#/course/${c.id}/section/${n}">${icon('lock')}<span>${t(lang, 'section')} ${n}</span></a>`).join('')}</nav><section class="parchment locked-panel">${icon('lock')}<h2>${t(lang, 'closed')}</h2><p>${t(lang, 'accessText')}</p><p class="notice">${t(lang, 'accessLater')}</p><a class="button" href="#/course/${c.id}">${t(lang, 'backCourse')}</a></section>`;
}
export function about(lang) { const routePlaces = t(lang, 'aboutRoute').split('|'); const glance = t(lang, 'aboutGlance').split('|'); const glanceItems = Array.from({ length: 6 }, (_, index) => `<div><strong>${glance[index * 2]}</strong><span>${glance[index * 2 + 1]}</span></div>`).join(''); return `${breadcrumb([{ label: t(lang, 'about') }], lang)}<section class="about-hero"><div class="about-emblem">${shipMark()}</div><div><p class="eyebrow">${t(lang, 'location')}</p><h1>${t(lang, 'aboutTitle')}</h1><p class="lead">${t(lang, 'aboutText')}</p><p class="lead">${t(lang, 'aboutWhy')}</p><p class="lead">${t(lang, 'aboutOffer')}</p><p class="lead">${t(lang, 'aboutExperience')}</p></div></section><section class="about-team-route"><p class="eyebrow">${t(lang, 'aboutTeamTitle')}</p><div class="route-line">${routePlaces.map((place, index) => `<span class="route-stop ${index === 9 ? 'active' : ''}"><i aria-hidden="true"></i>${place}</span>`).join('')}</div></section><section class="about-glance"><p class="eyebrow">${t(lang, 'aboutGlanceTitle')}</p><div class="about-glance-grid">${glanceItems}</div></section><div class="about-divider" aria-hidden="true"><span></span><i></i><span></span></div><p class="about-closing">${t(lang, 'aboutClosing')}</p>`; }
export function contactPage(lang) {
  const cards = t(lang, 'contactCards').split('|');
  const passenger = t(lang, 'contactPassenger').split('|');
  const departs = t(lang, 'contactDeparts').split('|');
  const voyage = t(lang, 'contactVoyage').split('|');
  const destination = t(lang, 'contactDestination').split('|');
  const details = t(lang, 'contactDetails').split('|');
  const qrLabels = t(lang, 'contactQrLabels').split('|');
  const passQrLabels = t(lang, 'contactPassQrLabels').split('|');
  const pillarIcons = ['graduation', 'check', 'users', 'heart'];
  const pillars = [0, 1, 2, 3].map(index => `<article class="contact-pillar">${icon(pillarIcons[index], 'contact-pillar-icon')}<h2>${cards[index * 2]}</h2><p>${cards[index * 2 + 1]}</p></article>`).join('');
  const passField = ([label, value]) => `<div class="contact-pass-field"><span>${label}</span><strong>${value}</strong></div>`;
  const qrItem = (label, source = '') => `<div class="contact-qr-item">${source ? `<img class="contact-qr-image" src="assets/${source}" alt="${label}">` : `<div class="contact-qr" aria-label="${label}"><span>QR</span></div>`}<strong>${label}</strong></div>`;
  const passQr = passQrLabels.map((label, index) => qrItem(label, index === 0 ? 'qr-enrol.jpg' : 'qr-whatsapp.jpg')).join('');
  const bottomQrItems = qrLabels.map((label, index) => qrItem(label, index === 0 ? 'qr-website.jpg' : index === 1 ? 'qr-location.jpg' : index === 2 ? 'qr-arabic.jpg' : index === 3 ? 'qr-turkish.jpg' : ''));
  const mottoEnglish = t(lang, 'contactMottoEnglish').split('|');
  return `<section class="contact-page"><div class="contact-frame"><div class="contact-hero"><div class="contact-compass" aria-hidden="true">${icon('compass')}</div><span class="contact-star" aria-hidden="true">✦</span><div class="contact-hero-copy"><p class="eyebrow">${t(lang, 'contactEyebrow')}</p><h1>${t(lang, 'contactTitle')}</h1><h2>${t(lang, 'contactSubtitle')}</h2><p>${t(lang, 'contactIntro')}</p></div></div><div class="contact-pillars">${pillars}</div><section class="contact-pass"><div class="contact-pass-copy"><p class="eyebrow">${t(lang, 'contactPassTitle')}</p><div class="contact-pass-fields">${passField(passenger)}${passField(departs)}${passField(voyage)}${passField(destination)}</div><p>${t(lang, 'contactPassText')}</p></div><div class="contact-pass-qr">${passQr}</div></section><section class="contact-quote"><p class="contact-quote-arabic">${t(lang, 'contactQuoteArabic')}</p><p>${t(lang, 'contactQuote')}</p><strong>${t(lang, 'contactQuoteSource')}</strong></section><div class="contact-divider" aria-hidden="true"><span></span><i></i><span></span></div><section class="contact-details"><div><p class="eyebrow">${details[0]}</p><h2>${details[1]}</h2><p>${details[2]}</p><a href="mailto:${details[3]}">${details[3]}</a><a href="https://${details[4]}" target="_blank" rel="noopener noreferrer">${details[4]}</a></div><div><p class="eyebrow">${details[5]}</p><p class="contact-detail-accent">${details[6]} ${icon('phone')}</p><p>${details[7]}</p><p class="contact-detail-accent">${details[8]} ${icon('phone')}</p><p>${details[9]}</p><p class="contact-detail-accent">${details[10]} ${icon('message')}</p><p>${details[11]}</p></div><div><p class="eyebrow">${details[12]}</p><h2>${details[13]}</h2><p>${details[14]}</p></div></section><div class="contact-qr-bottom"><div class="contact-qr-group">${bottomQrItems[0]}${bottomQrItems[1]}</div><div class="contact-motto"><p>${t(lang, 'contactMottoArabic')}</p><span>${mottoEnglish[0]}</span><span>${mottoEnglish[1]}</span></div><div class="contact-qr-group">${bottomQrItems[2]}${bottomQrItems[3]}</div></div></div></section>`;
}
const involvementCards = { volunteer: 2, partner: 1, support: 3 };
export function involvementPage(lang, topic) {
  const index = involvementCards[topic] * 2;
  const cards = t(lang, 'contactCards').split('|');
  return `${breadcrumb([{ label: t(lang, topic) }], lang)}
    <section class="empty-state">
      <h1>${cards[index]}</h1>
      <p class="lead">${cards[index + 1]}</p>
      <a class="button" href="#/contact">${t(lang, 'contact')}</a>
    </section>`;
}
export function enrolmentPage(lang, online = false, accountAvailable = false, applicationContact = '', selectedCourse = '') {
  if (!online && !applicationContact) {
    return `${breadcrumb([{ label: t(lang, 'enrolTitle') }], lang)}
      <section class="enrolment-page">
        <header class="page-heading"><h1>${t(lang, 'enrolTitle')}</h1><p class="lead">${t(lang, 'enrolUnavailable')}</p></header>
        <a class="outline-button" href="#/contact">${t(lang, 'contact')}</a>
      </section>`;
  }
  const options = courses.map(course => `<option value="${esc(course.id)}"${course.id === selectedCourse ? ' selected' : ''}>${esc(course.title[lang])}</option>`).join('');
  const fields = `
    <label for="enrol-name">${t(lang, 'enrolName')}<input id="enrol-name" name="name" type="text" autocomplete="name" maxlength="120" required></label>
    <label for="enrol-email">${t(lang, 'enrolEmail')}<input id="enrol-email" name="email" type="email" autocomplete="email" maxlength="254" required></label>
    <label for="enrol-course">${t(lang, 'enrolCourse')}<select id="enrol-course" name="course" required><option value=""${selectedCourse ? '' : ' selected'} disabled>${t(lang, 'enrolSelectCourse')}</option>${options}</select></label>
    <label for="enrol-message">${t(lang, 'enrolMessage')}<textarea id="enrol-message" name="message" rows="4" maxlength="1000"></textarea></label>
    <p class="enrolment-privacy">${t(lang, online ? 'enrolOnlinePrivacy' : 'enrolPrivacy')}</p>
    <label class="enrolment-consent"><input name="consent" type="checkbox" required><span>${t(lang, 'enrolConsent')}</span></label>`;
  const controls = online
    ? `<fieldset class="enrolment-fields">${fields}<div id="enrol-turnstile"></div><button class="button" type="submit" disabled>${t(lang, 'enrolSend')}</button></fieldset>
       <p id="enrol-status" role="status" aria-atomic="true"></p>
       <section id="enrol-payment" aria-labelledby="enrol-payment-title" hidden>
         <h2 id="enrol-payment-title">${t(lang, 'enrolPaymentTitle')}</h2>
         <p class="notice" id="enrol-payment-test" hidden>${t(lang, 'enrolPaymentTest')}</p>
         <dl>
           <dt>${t(lang, 'enrolPaymentAmount')}</dt><dd id="enrol-payment-amount"></dd>
           <dt>${t(lang, 'enrolPaymentRecipient')}</dt><dd><bdi id="enrol-payment-recipient"></bdi></dd>
           <dt>${t(lang, 'enrolPaymentComment')}</dt><dd><bdi dir="ltr" id="enrol-payment-comment"></bdi></dd>
         </dl>
         <button type="button" class="outline-button" id="enrol-payment-copy" hidden>${t(lang, 'enrolPaymentCopy')}</button>
         <span id="enrol-payment-copy-status" role="status"></span>
         <p>${t(lang, 'enrolPaymentReview')}</p>
       </section>`
    : `${fields}<button class="button" type="submit">${t(lang, 'enrolSubmit')}</button>
       <div id="enrol-draft" hidden>
         <label for="enrol-draft-text">${t(lang, 'enrolDraft')}</label>
         <textarea id="enrol-draft-text" rows="6" readonly></textarea>
         <a id="enrol-open-email" class="outline-button">${t(lang, 'enrolOpenEmail')}</a>
         <p class="enrolment-fallback">${t(lang, 'enrolEmailFallback')} <a href="mailto:${esc(applicationContact)}">${esc(applicationContact)}</a></p>
       </div>`;
  return `${breadcrumb([{ label: t(lang, 'enrolTitle') }], lang)}
    <section class="enrolment-page">
      <header class="page-heading"><p class="eyebrow">${t(lang, 'contactPassTitle')}</p><h1>${t(lang, 'enrolTitle')}</h1><p class="lead">${t(lang, online ? 'enrolOnlineIntro' : 'enrolIntro')}</p></header>
      <form class="enrolment-form" id="enrolment-form">${controls}</form>
      ${accountAvailable ? `<p><a class="text-link" href="#/account">${t(lang, 'studentOpenAccount')}</a></p>` : ''}
    </section>`;
}
export function sectionPage(id, number, lang) {
  const c = getCourse(id), section = Number(number);
  if (!c?.modules || !Number.isInteger(section) || section < 1 || section > c.sections) return notFound(lang);
  const moduleIndex = c.ranges.findIndex(range => { const [start, end = start] = range.split('–').map(Number); return section >= start && section <= end; });
  return `${breadcrumb([{ label: c.title[lang], href: `#/course/${id}` }, { label: `${t(lang, 'module')} ${moduleIndex + 1}`, href: `#/course/${id}/module/${moduleIndex + 1}` }, { label: `${t(lang, 'section')} ${section}` }], lang)}<section class="lesson-shell"><div class="parchment locked-panel"><p class="eyebrow">${esc(c.title[lang])} · ${t(lang, 'module')} ${moduleIndex + 1}</p><h1>${t(lang, 'section')} ${section}</h1>${icon('lock')}<h2>${t(lang, 'closed')}</h2><p>${t(lang, 'accessText')}</p><p class="notice">${t(lang, 'accessLater')}</p><a class="button" href="#/course/${id}">${t(lang, 'backCourse')}</a></div><aside>${wheel(c, lang, { active: moduleIndex + 1, links: true })}<p>${esc(c.modules[moduleIndex][lang])}</p></aside></section><nav class="section-navigation" aria-label="${t(lang, 'sectionLabel')}">${section > 1 ? `<a class="text-link" href="#/course/${id}/section/${section - 1}">${t(lang, 'previous')} · ${section - 1}</a>` : '<span></span>'}${section < c.sections ? `<a class="text-link" href="#/course/${id}/section/${section + 1}">${t(lang, 'next')} · ${section + 1}</a>` : '<span></span>'}</nav>`;
}
export function keyPage(lang) { const symbols = [['compass', 'compass'], ['flag', 'flagships'], ['anchor', 'anchor'], ['knot', 'knot'], ['lighthouse', 'lighthouse'], ['log', 'log'], ['bell', 'bell'], ['harbour', 'about']]; return `${breadcrumb([{ label: t(lang, 'key') }], lang)}<header class="page-heading"><p class="eyebrow">${t(lang, 'key')}</p><h1>${t(lang, 'keyTitle')}</h1><p class="lead">${t(lang, 'keyText')}</p></header><div class="symbol-grid"><article>${shipMark()}<h2>${t(lang, 'ship')}</h2><p>${t(lang, 'partOf')}</p></article><article>${wheel(courses[0], lang)}<h2>${t(lang, 'wheelLabel')}</h2><p>${t(lang, 'wheelNote')}</p></article>${symbols.map(([symbol, key]) => `<article>${icon(symbol)}<h2>${t(lang, key)}</h2></article>`).join('')}</div>`; }
export function emptyPage(lang, account = false) { return `${breadcrumb([{ label: t(lang, account ? 'signIn' : 'voyage') }], lang)}<section class="empty-state">${icon(account ? 'lock' : 'log')}<p class="eyebrow">${t(lang, account ? 'signIn' : 'voyage')}</p><h1>${t(lang, account ? 'accountTitle' : 'voyageTitle')}</h1><p class="lead">${t(lang, account ? 'accountText' : 'voyageText')}</p><p class="notice">${t(lang, 'accessLater')}</p><a class="button" href="#/programmes">${icon('compass')}${t(lang, 'choose')}</a></section>`; }
export function notFound(lang) { return `<section class="empty-state">${icon('compass')}<p class="eyebrow">404</p><h1>${t(lang, 'notFound')}</h1><p class="lead">${t(lang, 'notFoundText')}</p><a class="button" href="#/">${t(lang, 'backHome')}</a></section>`; }
