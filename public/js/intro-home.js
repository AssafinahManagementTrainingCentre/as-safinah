import { introTicketPage, mountIntroTicket } from './intro-ticket.js';
import { mountOnlineApplication, onlineApplicationEnabled } from './application-form.js';
import { mountBookingStatus } from './booking.js';
import { courses } from './catalog.js';
import { translate } from './i18n.js';

const copy = {
  "brandName": {
    "ar": "السفينة",
    "en": "AS SAFINAH",
    "tr": "AS SAFINAH",
    "ru": "AS SAFINAH"
  },
  "centre": {
    "ar": "مركز التدريب الإداري",
    "en": "Management Training Centre",
    "tr": "Yönetim Eğitim Merkezi",
    "ru": "Центр обучения управлению"
  },
  "home": {
    "ar": "الرئيسية",
    "en": "Home",
    "tr": "Ana sayfa",
    "ru": "Главная"
  },
  "book": {
    "ar": "احجز مقعدك",
    "en": "Book a seat",
    "tr": "Yer ayırt",
    "ru": "Забронировать"
  },
  "how": {
    "ar": "كيف يعمل",
    "en": "How it works",
    "tr": "Nasıl çalışır",
    "ru": "Как это работает"
  },
  "heroCourseTitle": {
    "ar": "مقدمة في الإدارة",
    "en": "Introduction to Management",
    "tr": "Yönetime Giriş",
    "ru": "Введение в управление"
  },
  "heroCourseText": {
    "ar": "يوم عملي أول: تعلّم التخطيط والتنظيم وقيادة عمل الفريق، واكتشف ما إذا كان برنامج الإدارة الكامل مناسبًا لك.",
    "en": "A practical first day: plan, organise and lead a team’s work, and see whether the full Management course is for you.",
    "tr": "Uygulamalı ilk gün: bir ekibin çalışmalarını planlamayı, düzenlemeyi ve yönetmeyi öğrenin; Yönetim programının size uygun olup olmadığını görün.",
    "ru": "Практический первый день: планируйте, организуйте и возглавляйте работу команды, чтобы понять, подходит ли вам полный курс управления."
  },
  "heroDate": {
    "ar": "السبت، ٢٣ يناير ٢٠٢٧",
    "en": "Saturday, 23 January 2027",
    "tr": "23 Ocak 2027 Cumartesi",
    "ru": "Суббота, 23 января 2027 года"
  },
  "heroVenue": {
    "ar": "مركز السفينة، عقربات",
    "en": "As Safinah Centre, Aqrabat",
    "tr": "As Safinah Merkezi, Aqrabat",
    "ru": "Центр As Safinah, Акрабат"
  },
  "soundOn": {
    "ar": "الصوت يعمل",
    "en": "Sound on",
    "tr": "Ses açık",
    "ru": "Звук включён"
  },
  "soundOff": {
    "ar": "الصوت متوقف",
    "en": "Sound off",
    "tr": "Ses kapalı",
    "ru": "Звук выключен"
  },
  "languageLabel": {
    "ar": "اللغة",
    "en": "Language",
    "tr": "Dil",
    "ru": "Язык"
  },
  "step1": {
    "ar": "احجز مقعدك",
    "en": "Book your seat",
    "tr": "Yerinizi ayırtın",
    "ru": "Забронируйте место"
  },
  "step2": {
    "ar": "ادفع 10 دولارات",
    "en": "Pay the $10",
    "tr": "10 $ ödeyin",
    "ru": "Оплатите $10"
  },
  "step3": {
    "ar": "نؤكد حجزك",
    "en": "We confirm",
    "tr": "Biz onaylarız",
    "ru": "Мы подтвердим"
  },
  "step4": {
    "ar": "???? ?????",
    "en": "Choose your course",
    "tr": "Kursunuzu se?in",
    "ru": "???????? ????"
  },
  "stepsTitle": {
    "ar": "ماذا يحدث بعد ذلك؟",
    "en": "What happens next",
    "tr": "Sonra ne olur?",
    "ru": "Что происходит дальше"
  },
  "fullCoursesTitle": {
    "ar": "الدورات الكاملة، ١٦ جلسة لكل دورة",
    "en": "Full courses, 16 sessions each",
    "tr": "Tam kurslar, her biri 16 oturum",
    "ru": "Полные курсы — по 16 занятий"
  },
  "fullCoursesIntro": {
    "ar": "اترك بياناتك لأي دورة وسنتواصل معك عند تشكيل المجموعة.",
    "en": "Leave your details for any course and we will contact you when a group is forming.",
    "tr": "İlgilendiğiniz kurs için bilgilerinizi bırakın; grup oluşturulurken sizinle iletişime geçelim.",
    "ru": "Оставьте данные для любого курса, и мы свяжемся с вами, когда начнётся набор группы."
  },
  "enrolmentSoon": {
    "ar": "يفتح التسجيل قريبًا",
    "en": "Enrolment opens soon",
    "tr": "Kayıt yakında açılıyor",
    "ru": "Набор скоро откроется"
  },
  "inDevelopment": {
    "ar": "قيد التطوير",
    "en": "In development",
    "tr": "Geliştirme aşamasında",
    "ru": "В разработке"
  },
  "registerInterest": {
    "ar": "سجّل اهتمامك",
    "en": "Register interest",
    "tr": "İlgi bildir",
    "ru": "Оставить заявку"
  },
  "footer": {
    "ar": "عقربات، سوريا · نتطلع إلى لقائكم",
    "en": "Aqrabat, Syria · We look forward to meeting you",
    "tr": "Aqrabat, Suriye · Sizi bekliyoruz",
    "ru": "Акрабат, Сирия · Будем рады встрече"
  }
};
const selector = document.querySelector('#language-select');
if (location.hash.startsWith('#/') && location.hash !== '#/') {
  location.replace('index.html' + location.hash);
}
const host = document.querySelector('#booking-form');
const sound = document.querySelector('.sound-toggle');
const wave = new Audio('assets/wave-deep.wav');
wave.loop = true;
let unmount;

function updateSound() {
  const label = copy[wave.paused ? 'soundOff' : 'soundOn'][selector.value];
  sound.setAttribute('aria-pressed', String(!wave.paused));
  sound.setAttribute('aria-label', label);
  sound.title = label;
}

sound.addEventListener('click', async () => {
  if (wave.paused) await wave.play().catch(() => {});
  else wave.pause();
  updateSound();
});

function render() {
  const lang = selector.value;
  document.documentElement.lang = lang;
  document.title = copy.heroCourseTitle[lang] + ' · ' + copy.brandName[lang];
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  selector.setAttribute('aria-label', copy.languageLabel[lang]);
  updateSound();
  for (const element of document.querySelectorAll('[data-i18n]')) {
    const key = element.dataset.i18n;
    if (!/^fullCourse\d+$/.test(key)) {
      element.textContent = copy[key]?.[lang] ?? translate(lang, key.replace(/^step(\d)Text$/, 'introStep$1'));
    }
  }
  const order = ['management', 'leadership', 'education', 'languages', 'it-digital', 'engineering', 'research'];
  document.querySelectorAll('.course-row').forEach((row, index) => {
    const course = courses.find(item => item.id === order[index]);
    row.firstElementChild.textContent = course.title[lang];
    row.querySelector('a').href = 'index.html#/apply/' + course.id;
  });

  const previous = host.querySelector('form');
  if (previous?.querySelector('fieldset').hidden) {
    const status = previous.querySelector('#enrol-status');
    const reference = status.querySelector('bdi');
    status.replaceChildren(translate(lang, 'enrolReceived'), ' ', reference);
    const waiting = previous.querySelector('#enrol-waitlisted');
    waiting.textContent = translate(lang, 'introWaitlisted');
    if (waiting.hidden) status.append(document.createElement('br'), translate(lang, 'enrolAwaitPlaceApproval'));
    return;
  }
  const values = previous && new FormData(previous);
  const contact = previous?.querySelector('#enrol-contact').value;
  unmount?.();
  host.innerHTML = introTicketPage(lang, onlineApplicationEnabled, true);
  const form = host.querySelector('form');
  mountIntroTicket(form, lang);
  mountBookingStatus(form.querySelector('.ticket'), lang);
  if (onlineApplicationEnabled) {
    unmount = mountOnlineApplication(form, lang, sending => { selector.disabled = sending; });
  }
  if (!values) return;
  for (const [key, value] of values) {
    const field = form.elements.namedItem(key);
    field.value = value;
    if (key === 'consent') field.checked = true;
  }
  form.elements.messenger.dispatchEvent(new Event('change'));
  const input = form.querySelector('#enrol-contact');
  input.value = contact;
  input.dispatchEvent(new Event('input'));
  form.elements.name.dispatchEvent(new Event('input'));
  form.querySelector('[name=introGroup]:checked').dispatchEvent(new Event('change'));
}

selector.addEventListener('change', render);
document.querySelector('.course-list').addEventListener('click', () => {
  try { localStorage.setItem('safinah-language', selector.value); } catch { /* Storage is optional. */ }
});
render();
