// Sponsorship application (#/sponsorship): a learner asks for part or all of a course fee to be covered.
// It is separate from enrolment; the enrolment form only flags the request and links here.
// Submissions are saved through public.submit_sponsorship and an email draft is still shown.
import { courses, enrolmentOpen } from './catalog.js';
import { translate as t } from './i18n.js';
import { icon, breadcrumb, escapeHTML as esc } from './components.js';

export const sponsorshipEmail = 'b.sadik.projects1448@gmail.com';
export const sponsorshipChoices = {
  amount: { part: 'sponAmountPart', full: 'sponAmountFull' },
  situation: { employed: 'sponSituationEmployed', 'self-employed': 'sponSituationSelf', 'seeking-work': 'sponSituationSeeking', student: 'sponSituationStudent', volunteer: 'sponSituationVolunteer', other: 'sponSituationOther' },
};

export function sponsorshipPage(lang, selected = '') {
  if (!enrolmentOpen.includes(selected)) selected = enrolmentOpen.length === 1 ? enrolmentOpen[0] : '';
  const options = courses.map(course => enrolmentOpen.includes(course.id) ? `<option value="${esc(course.id)}"${course.id === selected ? ' selected' : ''}>${esc(course.title[lang])}</option>` : `<option value="${esc(course.id)}" disabled>${esc(course.title[lang])} · ${t(lang, 'preparing')}</option>`).join('');
  const field = (id, name, label, attrs) => `<label for="${id}">${t(lang, label)}<input id="${id}" name="${name}" ${attrs}></label>`;
  const area = (id, name, label, hint, attrs) => `<label for="${id}">${t(lang, label)}${hint ? `<small class="field-hint" id="${id}-hint">${t(lang, hint)}</small>` : ''}<textarea id="${id}" name="${name}" ${hint ? `aria-describedby="${id}-hint" ` : ''}${attrs}></textarea></label>`;
  return `${breadcrumb([{ label: t(lang, 'sponTitle') }], lang)}<section class="enrolment-page sponsorship-page"><header class="page-heading"><p class="eyebrow">${t(lang, 'sponEyebrow')}</p><h1>${t(lang, 'sponTitle')}</h1><p class="lead">${t(lang, 'sponIntro')}</p></header>
    <section class="enrolment-steps" aria-labelledby="spon-steps-title"><h2 id="spon-steps-title" class="section-label">${icon('compass')}<span>${t(lang, 'enrolStepsTitle')}</span></h2><ol>${[1, 2, 3].map(n => `<li>${t(lang, `sponStep${n}`)}</li>`).join('')}</ol><p><a href="#/apply${selected ? `/${esc(selected)}` : ''}">${t(lang, 'sponEnrolLink')} <span aria-hidden="true">→</span></a></p></section>
    <form class="enrolment-form" id="sponsorship-form">
    <fieldset class="enrolment-payment"><legend>${t(lang, 'sponAboutYou')}</legend>${field('spon-name', 'name', 'enrolName', 'type="text" autocomplete="name" maxlength="120" required')}${field('spon-email', 'email', 'enrolEmail', 'type="email" autocomplete="email" maxlength="254" required')}${field('spon-phone', 'phone', 'enqPhone', 'type="tel" autocomplete="tel" maxlength="40"')}${field('spon-location', 'location', 'enrolLocation', 'type="text" autocomplete="address-level2" maxlength="120"')}</fieldset>
    <fieldset class="enrolment-payment"><legend>${t(lang, 'sponRequest')}</legend><label for="spon-course">${t(lang, 'enrolCourse')}<select id="spon-course" name="course" required><option value=""${selected ? '' : ' selected'} disabled>${t(lang, 'enrolSelectCourse')}</option>${options}</select></label>
      <fieldset class="enrolment-funding"><legend>${t(lang, 'sponAmount')}</legend>${Object.entries(sponsorshipChoices.amount).map(([value, label]) => `<label class="enrolment-choice"><input type="radio" name="amount" value="${value}" required><span>${t(lang, label)}</span></label>`).join('')}</fieldset>
      <fieldset class="enrolment-route" data-amount="part" hidden disabled>${field('spon-contribution', 'contribution', 'sponContribution', 'type="text" maxlength="300"')}</fieldset></fieldset>
    <fieldset class="enrolment-payment"><legend>${t(lang, 'sponSituationTitle')}</legend><label for="spon-situation">${t(lang, 'sponSituation')}<select id="spon-situation" name="situation" required><option value="" selected disabled>${t(lang, 'enrolChooseOption')}</option>${Object.entries(sponsorshipChoices.situation).map(([value, label]) => `<option value="${value}">${t(lang, label)}</option>`).join('')}</select></label>${field('spon-organisation', 'organisation', 'sponOrganisation', 'type="text" autocomplete="organization" maxlength="160"')}${area('spon-reason', 'reason', 'sponReason', 'sponReasonHint', 'rows="5" maxlength="2000" required')}${area('spon-plan', 'plan', 'sponPlan', '', 'rows="4" maxlength="2000" required')}</fieldset>
    <p class="enrolment-privacy">${t(lang, 'enrolPrivacy')}</p><label class="enrolment-consent"><input name="declaration" type="checkbox" required><span>${t(lang, 'sponDeclaration')}</span></label><label class="enrolment-consent"><input name="consent" type="checkbox" required><span>${t(lang, 'sponConsent')}</span></label><button class="button" type="submit">${t(lang, 'sponSubmit')}</button>
    <div id="spon-draft" hidden>
      <p class="form-status" id="spon-status" role="status"></p>
      <label for="spon-draft-text">${t(lang, 'enrolDraft')}</label>
      <textarea id="spon-draft-text" rows="8" readonly></textarea>
      <a id="spon-open-email" class="outline-button">${t(lang, 'enrolOpenEmail')}</a>
      <p class="enrolment-fallback">${t(lang, 'enrolEmailFallback')} <a href="mailto:${sponsorshipEmail}">${sponsorshipEmail}</a></p>
    </div></form></section>`;
}

// Shows the email draft and returns the Supabase intake parameters. The draft is labelled in the
// visitor's language like the enrolment draft; stored values are the fixed English codes.
export function sponsorshipDraft(form, lang) {
  const data = new FormData(form);
  const text = name => (data.get(name) || '').trim() || null;
  const course = form.querySelector('[name="course"]').selectedOptions[0].text;
  const amount = data.get('amount');
  const subject = `[Sponsorship application] ${course}`;
  const body = [
    `${t(lang, 'enrolName')}: ${data.get('name')}`,
    `${t(lang, 'enrolEmail')}: ${data.get('email')}`,
    ...[['phone', 'enqPhone'], ['location', 'enrolLocation']].filter(([name]) => text(name)).map(([name, label]) => `${t(lang, label)}: ${text(name)}`),
    `${t(lang, 'enrolCourse')}: ${course}`,
    `${t(lang, 'sponAmount')} ${t(lang, sponsorshipChoices.amount[amount])}`,
    ...(amount === 'part' && text('contribution') ? [`${t(lang, 'sponContribution')}: ${text('contribution')}`] : []),
    `${t(lang, 'sponSituation')}: ${t(lang, sponsorshipChoices.situation[data.get('situation')])}`,
    ...(text('organisation') ? [`${t(lang, 'sponOrganisation')}: ${text('organisation')}`] : []),
    '',
    `${t(lang, 'sponReason')}`, `${text('reason')}`,
    '',
    `${t(lang, 'sponPlan')}`, `${text('plan')}`,
    '',
    t(lang, 'sponDeclared'),
  ].join('\n');
  const draft = form.querySelector('#spon-draft');
  const draftText = draft.querySelector('#spon-draft-text');
  draftText.value = body;
  draft.querySelector('#spon-open-email').href = `mailto:${sponsorshipEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  draft.hidden = false;
  draftText.focus();
  return {
    p_full_name: data.get('name'), p_email: data.get('email'), p_phone: text('phone'), p_location: text('location'),
    p_programme_id: data.get('course'), p_amount: amount, p_contribution: amount === 'part' ? text('contribution') : null,
    p_situation: data.get('situation'), p_organisation_name: text('organisation'),
    p_reason: text('reason'), p_plan: text('plan'), p_lang: lang,
  };
}
