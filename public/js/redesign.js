import {courses} from './catalog.js';
import {mountOnlineApplication, onlineApplicationEnabled} from './application-form.js';
import {translate} from './i18n.js';
const lang = ['ar','en','tr','ru'].includes(location.search.slice(1)) ? location.search.slice(1) : 'ar';
document.documentElement.lang = lang;
document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
const t = key => translate(lang,key);
const l = (...values) => values[['en','ar','tr','ru'].indexOf(lang)];
const booking = l('Request your seat','اطلب مقعدك','Yer talep edin','Заявка на место');
const before = l('Before you book','قبل أن تحجز','öncesi','Перед бронированием');
const navigation = `<nav><a href="#top">${l('Home','الرئيسية','Ana sayfa','Главная')}</a><a href="#courses">${l('Courses','الدورات','Kurslar','Курсы')}</a><a href="#steps">${t('how')}</a><a href="#before">${before}</a><a href="#contact">${l('Contact','تواصل معنا','İletişim','Контакты')}</a><a href="index.html#/account">${l('Sign in','تسجيل الدخول','Giriş yap','Войти')}</a></nav>`;
const men = l('Men','الرجال','Erkekler','Мужчины');
const women = l('Women','النساء','Kadınlar','Женщины');
const day = n => new Date(2027,0,n).toLocaleDateString(lang==='en'?'en-GB':lang,{dateStyle:'full'});
const icon = path => `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const calendar = icon('<path d="M3 5h18v16H3zM3 9h18M7 2v5m10-5v5M6 13h6m-6 4h10"/>');
const locationIcon = icon('<path d="M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12Z"/><circle cx="12" cy="10" r="3"/>');
const feeIcon = icon('<path d="M2 6h20v12H2zM5 15h1m12 0h1"/><circle cx="12" cy="12" r="3"/>');
const people = icon('<circle cx="8" cy="7" r="3"/><path d="M1 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 7m0 3q6 1 6 7"/>');
const chat = icon('<path d="M4 17a10 10 0 1 1 4 4l-6 1zM8 7l2 3-1 1 4 4 1-1 3 2c-2 4-12-4-9-9Z"/>');
const centreMapUrl = 'https://www.google.com/maps/dir/36.279388,36.688666/36.279411,36.688713/@36.279487,36.6861884,17z/data=!3m1!4b1!4m6!4m5!1m1!4e1!1m1!4e1!3e0?entry=ttu&amp;g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D';
const classLabel = l('Choose your class','اختر الدرس','Dersinizi seçin','Выберите группу');
const times = ['09:00–11:30','13:30–16:00'];
const icons = {
  day: [calendar, calendar],
  time: [
    icon('<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>'),
    icon('<path d="M2 19h20M5 15a7 7 0 0 1 14 0M12 1v4M3 6l2 2m14 0 2-2M1 14h2m18 0h2"/>'),
  ],
  channel: [chat,icon('<path d="M2 11L22 3l-5 18-7-6-3 3v-5zM7 13L22 3 10 15"/>')],
  role: [icon('<path d="M1 8l11-5 11 5-11 6zM5 10v7q7 5 14 0v-7M22 9v7"/>'),icon('<path d="M2 7h20v14H2zM8 7V3h8v4M2 13h20M10 12v3h4v-3"/>')],
};
const pair = (key,a,b) => `<div class="grid two ${key}">${[a,b].map((v,i)=>`
  <label class="choice"><input name="${key}" type="radio" value="${i}" required>
    ${icons[key]?.[i] || ''}<span>${v}</span></label>`).join('')}</div>`;
const field = (name,label,type='text',placeholder='') => `<label><span>${label}</span><input id="enrol-${name}" name="${name}" type="${type}" placeholder="${placeholder}" ${name==='city'?'':'required'} ${type==='number'?'min="18" step="1"':'maxlength="120"'}></label>`;
const details = [men+' · '+day(23),women+' · '+day(24),t('introPlaceDefault'),t('introFee')+' $10'];
const benefits = [
  {
    icon: icon('<path d="M5 2h14v20H5zM8 7h8m-8 5h8m-8 5h4"/>'),
    title: l('See the full course','تعرّف على الدورة الكاملة','Kursun tamamını tanıyın','Обзор полного курса'),
    text: l('We show you the outline of the main Management course and how it works.','نعرض لك محاور دورة الإدارة الرئيسية وطريقة سيرها.','Yönetim kursunun içeriğini ve nasıl işlediğini anlatıyoruz.','Покажем программу курса менеджмента и расскажем, как проходят занятия.'),
  },
  {
    icon: icon('<path d="M12 21q0-2-3-2H2V4h7q3 0 3 2 0-2 3-2h7v15h-7q-3 0-3 2V6"/>'),
    title: l('Learn the basics','تعلّم الأساسيات','Temelleri öğrenin','Основы управления'),
    text: l('Take away the basics of management: planning, organising and leading a team’s work.','تخرج بأساسيات الإدارة: التخطيط والتنظيم وقيادة عمل الفريق.','Yönetimin temellerini öğrenin: ekip çalışmalarını planlama, düzenleme ve yönetme.','Освойте основы управления: планирование, организацию и руководство работой команды.'),
  },
  {
    icon: icon('<circle cx="12" cy="12" r="10"/><path d="M8 16l2-6 6-2-2 6z"/>'),
    title: l('Try before you commit','جرّب قبل أن تلتزم','Karar vermeden önce deneyin','Попробуйте перед записью'),
    text: l('Decide whether the full course suits you. You do not have to continue.','قرّر إن كانت الدورة الكاملة تناسبك. لست ملزمًا بالاستمرار.','Tam kursun size uygun olup olmadığına karar verin. Devam etmek zorunda değilsiniz.','Решите, подходит ли вам полный курс. Продолжать обучение необязательно.'),
  },
];
document.body.innerHTML = `<header><a class="row brand" href="#top"><img width="55" src="assets/ship.webp" alt=""><b>${lang==='ar'?'السفينة':'As Safinah'}<small>${l('Management Training Centre','مركز التدريب الإداري','Yönetim Eğitim Merkezi','Центр обучения управлению')}</small></b></a>${navigation}<details><summary aria-label="${t('menu')}"><span></span></summary>${navigation}</details><div class="languages" dir="ltr"><a href="?ar">العربية</a><a href="?en">EN</a><a href="?tr">TR</a></div></header>
<section class="dark"><div class="banner" dir="ltr">
  <div class="banner-brand"><img width="108" src="assets/ship.webp" alt=""><span lang="ar">السفينة</span><strong>AS SAFINAH</strong></div>
  <a href="#booking" class="banner-action">
    <svg width="46" height="44" viewBox="0 0 46 44" aria-hidden="true">
      <path fill="currentColor" d="M1 14C1 -3 45 -3 45 14Q45 23 38 23H8Q1 23 1 14M7 24H39V32H7ZM8 34H38Q34 43 23 43Q12 43 8 34"/>
      <path fill="#201e3b" d="M22 3V14H14ZM24 3L32 14H24ZM13 16H33L29 20H17ZM10 28H36V29H10Z"/>
    </svg>
    <b><span>ENROL NOW</span><span lang="ar">سجّل الآن</span></b>
    <i aria-hidden="true"></i>
    <div class="banner-centre"><span>MANAGEMENT TRAINING CENTRE</span><span lang="ar">مركز التدريب الإداري</span></div>
  </a>
  <div class="banner-code"><img width="140" src="assets/qr-enrol.jpg" alt="QR"><span>${l('Scan to enrol','امسح للتسجيل','Kayıt için tarayın','Сканируйте для записи')}</span></div>
</div>
<div class="grid two overview">
  <div>
    <p class="warn">${icon('<circle cx="12" cy="12" r="10"/><path d="M12 6v8m0 2v2"/>')}${l('Limited places only: 15 in each class','الأماكن محدودة: 15 مقعدًا فقط في كل درس','Kontenjan sınırlı: her grupta 15 yer','Всего 15 мест в каждой группе')}</p>
    <h1>${l('Introduction to<br>Management','مقدمة في الإدارة','Yönetime Giriş','Введение в менеджмент')}</h1>
    <p>${l('One practical class of two and a half hours, taught in Arabic. Learn to plan, organise and lead a team’s work, and see whether the full Management course is for you.','درس عملي واحد باللغة العربية مدته ساعتان ونصف. تعلّم كيف تخطّط لعمل الفريق وتنظّمه وتقوده، واكتشف إن كانت دورة الإدارة الكاملة مناسبة لك.','Arapça iki buçuk saatlik uygulamalı ders. Ekip çalışmalarını planlamayı, düzenlemeyi ve yönetmeyi öğrenin. Tam yönetim kursunun size uygun olup olmadığını keşfedin.','Практическое занятие на арабском языке длится два с половиной часа. Научитесь планировать, организовывать и направлять работу команды и решите, подходит ли вам полный курс менеджмента.')}</p>
  </div>
  <div class="overview-facts">
    <p>${calendar}<span>${men}: ${day(23)}</span></p>
    <p>${calendar}<span>${women}: ${day(24)}</span></p>
    <p>${locationIcon}<a href="${centreMapUrl}" target="_blank" rel="noopener noreferrer">${t('introPlaceDefault')}</a></p>
    <p>${feeIcon}${l('$10 booking fee','رسوم الحجز 10 دولارات','10 dolar rezervasyon ücreti','Бронь за $10')}</p>
    <p>${people}${l('For university students, teachers and managers','لطلاب الجامعات والمعلمين والمديرين','Üniversite öğrencileri, öğretmenler ve yöneticiler için','Для студентов вузов, преподавателей и руководителей')}</p>
    <a class="ask" target="_blank" rel="noopener noreferrer" href="https://wa.me/963956274983">${chat}<span>${l('Ask on WhatsApp','اسألنا عبر واتساب','WhatsApp’tan sorun','Спросить в WhatsApp')}</span></a>
  </div>
</div></section>
<section class="benefits">
  <h2>${l('Why start with this introduction?','لماذا تبدأ بهذا الدرس التمهيدي؟','Neden bu ders?','Зачем начинать с вводного занятия?')}</h2>
  <p>${l('The full Management course is 16 sessions. This class lets you see what it involves before you decide.','دورة الإدارة الكاملة 16 جلسة. يتيح لك هذا الدرس التعرّف عليها قبل أن تقرّر.','Yönetim kursu 16 oturumdan oluşur. Bu ders, karar vermeden önce kursu tanımanızı sağlar.','Полный курс менеджмента состоит из 16 занятий. На вводном занятии вы познакомитесь с программой и сможете решить, стоит ли продолжать.')}</p>
  <div class="grid">${benefits.map(item => `
    <div class="benefit">${item.icon}<div><h3>${item.title}</h3><p>${item.text}</p></div></div>
  `).join('')}</div>
</section>
<section class="cream" id="booking"><h2>${booking}</h2>
<p>${l('It takes about two minutes. Do not pay yet: we first confirm that there is a place.','يستغرق الأمر نحو دقيقتين. لا تدفع الآن، فنحن نؤكد توفر مكان لك أولًا.','Yaklaşık iki dakika sürer. Yeriniz onaylanana kadar ödeme yapmayın.','Это займёт около двух минут. Дождитесь подтверждения места перед оплатой.')}</p>
<div class="booking"><form><fieldset>
<b>${classLabel}</b>${pair('day',men+'<small>'+day(23)+'</small>',women+'<small>'+day(24)+'</small>')}
<b>${l('Choose your time','اختر الوقت','Saat seçin','Выберите время')}</b>
${pair('time',...[t('introMorning'),t('introAfternoon')].map((v,i)=>v+'<strong dir="ltr">'+times[i]+'</strong><small>'+l('15 seats in each class','15 مقعدًا في كل درس','Her grupta 15 yer','15 мест в группе')+'</small>'))}
<div class="grid two">${field('name',t('enrolName'))}${field('email',t('enrolEmail'),'email','name@example.com')}</div>
<b>${l('How should we reach you?','كيف نتواصل معك؟','Size nasıl ulaşalım?','Как с вами связаться?')}</b>
${pair('channel','WhatsApp','Telegram')}${field('contact',t('enrolContact'))}
<b>${l('I am a…','أنا…','Ben…','Я…')}</b>
${pair('role',l('Student','طالب / طالبة','Öğrenci','Студент'),l('Professional','صاحب مهنة','Profesyonel','Специалист'))}
${field('study',l('Field of study','مجال الدراسة','Çalışma alanı','Направление обучения'),'text',l('For example: engineering','مثال: الهندسة','Örneğin: mühendislik','Например, инженерия'))}
<div class="grid two">${field('age',t('bookingAge'),'number')}${field('city',l('City (optional)','المدينة (اختياري)','Şehir (isteğe bağlı)','Город (необязательно)'))}</div>
<b>${t('introPayLegend')}</b>${pair('payment','Sham Cash',t('introPayCash'))}
<label class="consent"><input type="checkbox" name="consent" required> ${t('enrolConsent')}</label>
<input type="hidden" name="funding" value="self"><input type="hidden" name="introGroup"><input type="hidden" name="gender">
<input type="hidden" name="paymentMethod"><input type="hidden" name="message"><input type="hidden" name="location">
<input type="hidden" id="enrol-messenger" name="messenger">
<div id="enrol-turnstile"></div>
<button type="submit" disabled>${l('Send my request','أرسل طلبي','Talebimi gönder','Отправить заявку')}</button>
<p>${t('introTicketPayAfter')} ${t('introStep3')} ${l('The $10 booking fee is non-refundable.','رسوم الحجز البالغة 10 دولارات غير قابلة للاسترداد.','10 dolarlık rezervasyon ücreti iade edilmez.','Взнос $10 не возвращается.')}</p>
</fieldset><p id="enrol-status" role="status"></p><p id="enrol-waitlisted" hidden>${t('introWaitlisted')}</p><p id="enrol-read-online" hidden></p></form>
<div class="booking-sidebar">
<aside><h3>${l('Your booking request','طلب الحجز','Rezervasyon talebiniz','Ваша заявка')}</h3>
${[t('enrolName'),l('Class','الدرس','Ders','Занятие'),t('introDate'),l('Time','الوقت','Saat','Время'),t('introPlace')].map(label=>`<small>${label}</small><strong></strong>`).join('')}</aside>
<div class="booking-photos">
  <img src="assets/booking-corridor.jpg" width="960" height="1280" loading="lazy" alt="${l('Training room with windows','قاعة تدريب بنوافذ','Pencereli eğitim salonu','Учебный зал с окнами')}">
  <img src="assets/booking-classroom.jpg" width="960" height="1280" loading="lazy" alt="${l('Classroom','قاعة الدرس','Derslik','Учебная аудитория')}">
</div>
</div></div></section>
<section id="before">
  <h2>${before}</h2>
  <div class="grid">
    <div><h3>${l('Who is the trainer?','من المدرّب؟','Eğitmen kim?','Кто ведёт занятие?')}</h3>
      ${l('Bilal Sadik, Director of the centre.','بلال صادق، مدير المركز.','Merkezin müdürü Bilal Sadik.','Билал Садик, директор центра.')}</div>
    <div><h3>${l('What language is the class in?','ما لغة الدرس؟','Ders hangi dilde?','На каком языке проходит занятие?')}</h3>
      ${l('Arabic.','العربية.','Arapça.','На арабском.')}</div>
    <div><h3>${l('Are men and women taught together?','هل يدرس الرجال والنساء معًا؟','Kadınlar ve erkekler birlikte mi eğitim alıyor?','Мужчины и женщины учатся вместе?')}</h3>
      ${l('No. The men’s class is on Saturday 23 January and the women’s class is on Sunday 24 January.','لا. درس الرجال يوم السبت 23 يناير، ودرس النساء يوم الأحد 24 يناير.','Hayır. Erkeklerin dersi 23 Ocak Cumartesi, kadınların dersi 24 Ocak Pazar günü.','Нет. Мужчины учатся в субботу, 23 января, а женщины в воскресенье, 24 января.')}</div>
    <div><h3>${l('Do I get a certificate?','هل أحصل على شهادة؟','Sertifika alacak mıyım?','Я получу сертификат?')}</h3>
      ${l('Not for this introduction. The full course gives a Certificate of Completion.','لا توجد شهادة لهذا الدرس التمهيدي. تمنح الدورة الكاملة شهادة إتمام.','Bu giriş dersi için sertifika verilmez. Tam kursu bitirince tamamlama belgesi alırsınız.','За вводное занятие сертификат не выдают. Его можно получить по окончании полного курса.')}</div>
    <div><h3>${l('Can I get my $10 back?','هل يمكنني استرداد 10 دولارات؟','10 doları geri alabilir miyim?','Можно вернуть $10?')}</h3>
      ${l('No. Your seat is booked when you pay, and the $10 is then not refunded.','لا. يُحجز مقعدك عند الدفع، ولا تُسترد الرسوم بعد ذلك.','Hayır. Ödeme yaptığınızda yeriniz ayrılır ve 10 dolar iade edilmez.','Нет. После оплаты место закрепляется за вами, а взнос $10 не возвращается.')}</div>
    <div><h3>${l('Can I get help with a full course fee?','هل يمكنني الحصول على دعم لرسوم الدورة الكاملة؟','Tam kurs ücreti için destek alabilir miyim?','Можно получить помощь с оплатой полного курса?')}</h3>
      ${l('Yes. You can apply for support. Each fee is shown beside its course below.','نعم. يمكنك التقدّم بطلب دعم. تجد رسوم كل دورة بجانبها أدناه.','Evet. Destek için başvurabilirsiniz. Ücretler aşağıda her kursun yanında gösteriliyor.','Да. Вы можете подать заявку на поддержку. Стоимость каждого курса указана ниже рядом с его названием.')}</div>
  </div>
  <div class="nonprofit">
    ${icon('<path d="M12 22C-5 11 2 -4 12 6C22 -4 29 11 12 22Z"/>')}
    <p><strong>${l('As Safinah is a non-profit organisation.','السفينة مؤسسة غير ربحية.','As Safinah kâr amacı gütmeyen bir kuruluştur.','As Safinah — некоммерческая организация.')}</strong>
    ${l('All fees and donations we collect go back into this project.','تُعاد جميع الرسوم والتبرعات التي نجمعها إلى هذا المشروع.','Topladığımız tüm ücret ve bağışlar bu projeye aktarılır.','Все взносы и пожертвования идут на развитие проекта.')}</p>
  </div>
</section>
<section class="steps" id="steps">
  <h2>${l('What happens next','ماذا يحدث بعد ذلك؟','Sonraki adımlar','Что дальше')}</h2>
  <div class="grid four">
    <div>
      ${icon('<path d="M6 3h12v18H6zM9 8h6m-6 4h6m-6 4h3"/>')}
      <h3>${l('Send your request','أرسل طلبك','Başvurunuzu gönderin','Отправьте заявку')}</h3>
      <p>${l('Choose a time and fill in the form.','اختر الوقت واملأ النموذج.','Bir saat seçin ve formu doldurun.','Выберите время и заполните форму.')}</p>
    </div>
    <div>
      ${icon('<circle cx="12" cy="12" r="10"/><path d="m7 12 4 4 6-8"/>')}
      <h3>${l('We confirm a place','نؤكد توفر مكان','Yer durumunu teyit ederiz','Мы подтвердим наличие места')}</h3>
      <p>${l('We write to you on WhatsApp or Telegram within 48 hours.','نراسلك عبر واتساب أو تيليغرام خلال 48 ساعة.','48 saat içinde WhatsApp veya Telegram üzerinden size yazarız.','В течение 48 часов мы напишем вам в WhatsApp или Telegram.')}</p>
    </div>
    <div>
      ${icon('<rect x="3" y="6" width="18" height="12"/><circle cx="12" cy="12" r="3"/>')}
      <h3>${l('Pay $10 to book your seat','ادفع 10 دولارات لحجز مقعدك','Yerinizi ayırtmak için $10 ödeyin','Заплатите $10 за бронь')}</h3>
      <p>${t('introStep2')}</p>
    </div>
    <div>
      ${icon('<path d="m2 9 10-5 10 5-10 5zM6 11v5q6 5 12 0v-5m4-2v7"/>')}
      <h3>${l('Come to class','احضر الدرس','Derse gelin','Приходите на занятие')}</h3>
      <p>${t('introStep3')}</p>
    </div>
  </div>
</section>
<section id="courses">
  <h2>${l('Full courses coming soon','الدورات الكاملة قريبًا','Tam kurslar yakında','Скоро откроются полные курсы')}</h2>
  <div class="course-intro">
    <div>
      <p>${l('Currently in development. Register your interest and we will contact you when a group is forming.','قيد التطوير حاليًا. سجّل اهتمامك وسنتواصل معك عند تشكيل المجموعة.','Kurslar hazırlanıyor. İlginizi bildirin, grup oluşturulurken size ulaşalım.','Программы готовятся. Оставьте заявку, и мы свяжемся с вами при наборе группы.')}</p>
      <strong>${l('All courses are for university students, teachers and managers.','جميع الدورات لطلاب الجامعات والمعلمين والمديرين.','Tüm kurslar üniversite öğrencileri, öğretmenler ve yöneticiler içindir.','Все курсы предназначены для студентов вузов, преподавателей и руководителей.')}</strong>
    </div>
    <div class="course-controls">
      <button type="button" aria-label="${l('Previous course','الدورة السابقة','Önceki kurs','Предыдущий курс')}">${icon('<path d="m15 5-7 7 7 7"/>')}</button>
      <button type="button" aria-label="${l('Next course','الدورة التالية','Sonraki kurs','Следующий курс')}">${icon('<path d="m9 5 7 7-7 7"/>')}</button>
    </div>
  </div>
  <div class="cards">
    ${['management','leadership','engineering','it-digital','education','languages','research'].map((id,i)=>{
      const c = courses.find(course=>course.id===id);
      const title = {
        engineering:l('Engineering','الهندسة','Mühendislik','Инженерное дело'),
        'it-digital':l('IT & Digital Transformation','تقنية المعلومات والتحول الرقمي','BT ve Dijital Dönüşüm','ИТ и цифровая трансформация')
      }[id] || c.title[lang];
      const fee = {management:200,leadership:160,engineering:160}[id];
      const symbol = [
        '<path d="M5 21V3h14l-3 4 3 4H5"/>',
        '<circle cx="12" cy="12" r="10"/><path d="m8 16 2-6 6-2-2 6z"/>',
        '<path d="m4 20 1-5L17 3l4 4L9 19zM14 6l4 4"/>',
        '<path d="M4 4h16v11H4zM1 19h22"/>',
        '<path d="m2 9 10-5 10 5-10 5zM6 11v5q6 5 12 0v-5"/>',
        '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2q-10 10 0 20 10-10 0-20"/>',
        '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'
      ][i];
      return `<article>
        <div class="course-top">${icon(symbol)}<span>${l('Coming soon','قريبًا','Yakında','Скоро')}</span></div>
        <h3>${i+1}. ${title}</h3>
        <p>${id==='leadership' && lang==='en' ? 'Lead people with clear direction, sound character and trust.' : c.description[lang]}</p>
        <p class="course-fact">${icon('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>')}${l('16 sessions of about 90 minutes','16 جلسة، مدة كل منها نحو 90 دقيقة','Yaklaşık 90 dakikalık 16 oturum','16 занятий по 90 минут')}</p>
        <p class="course-fact">${icon('<rect x="2" y="6" width="20" height="12"/><circle cx="12" cy="12" r="3"/>')}<span>${l('Course fee:','رسوم الدورة:','Kurs ücreti:','Стоимость курса:')} ${fee ? `<strong>${lang==='ar' ? fee+' دولار' : '$'+fee}</strong>` : l('To be confirmed','تُحدّد لاحقًا','Belirlenecek','Уточняется')}</span></p>
        <div class="course-actions">
          <a href="index.html#/course/${id}">${l('Details','التفاصيل','Detaylar','Подробнее')}</a>
          <a href="index.html#/apply/${id}">${l('Register interest','سجّل اهتمامك','İlginizi bildirin','Оставить заявку')}</a>
        </div>
      </article>`;
    }).join('')}
  </div>
  <input type="range" min="0" value="0" aria-label="${l('Browse courses','تصفح الدورات','Kurslara göz atın','Просмотр курсов')}">
</section>
<footer id="contact">
  <h2>${l('Talk to us','تواصل معنا','Bize ulaşın','Свяжитесь с нами')}</h2>
  <p>${l('Contact us or find the centre.','تواصل معنا أو اعرف موقع المركز.','Bize ulaşın veya merkezin yerini öğrenin.','Напишите нам или найдите центр на карте.')}</p>
  <div class="contact-links">
    ${['WhatsApp','Telegram'].map((name,i)=>`
      <a href="${i ? 'https://t.me/+963956274983' : 'https://wa.me/963956274983'}" target="_blank" rel="noopener noreferrer">
        ${icons.channel[i]}<strong>${name}</strong>
        <span class="contact-message">${l('Message us','راسلنا','Mesaj gönder','Написать')}</span>
      </a>`).join('')}
    <a href="${centreMapUrl}" target="_blank" rel="noopener noreferrer">
      ${locationIcon}
      <span><strong>${l('Open the map','افتح الخريطة','Haritayı aç','Открыть карту')}</strong>
        ${l('Aqrabat, Syria','عقربات، سوريا','Akrabat, Suriye','Акрабат, Сирия')}</span>
    </a>
  </div>
  <div class="contact-photos">
    <img src="assets/one.jpg" alt="${l('Centre grounds','ساحة المركز','Merkezin bahçesi','Территория центра')}">
    <img src="assets/three.jpg" alt="${l('Centre facade','واجهة المركز','Merkezin cephesi','Фасад центра')}">
  </div>
  <div class="contact-legal">
    <span>© ${l('As Safinah Centre for Humanitarian Excellence','مركز السفينة للتميز الإنساني','As Safinah İnsani Mükemmeliyet Merkezi','Центр гуманитарного мастерства As Safinah')}</span>
    <span>${l('Registration no. 2228 · Aqrabat, Syria','رقم التسجيل 2228 · عقربات، سوريا','Kayıt no. 2228 · Akrabat, Suriye','Регистрационный номер 2228 · Акрабат, Сирия')}</span>
  </div>
</footer>`;
const form=document.querySelector('form');
function update(){
 const f=form.elements;
 f.study.disabled=f.study.parentElement.hidden=f.role.value!=='0';
 f.gender.value=['male','female'][f.day.value] || '';
 f.introGroup.value=f.gender.value && f.time.value ? 'management-intro-'+f.gender.value+'-'+['am','pm'][f.time.value] : '';
 f.paymentMethod.value=['sham-cash','cash'][f.payment.value] || '';
 f.location.value=f.city.value;
 f.message.value=f.role.value==='1'?'Professional':f.role.value==='0'?'Student: '+f.study.value.trim():'';
 const whatsapp = f.channel.value==='0';
 const channel = ['whatsapp','telegram'][f.channel.value] || '';
 if (f.messenger.value!==channel) {
   f.messenger.value=channel;
   f.messenger.dispatchEvent(new Event('change'));
 }
 f.contact.disabled=f.contact.parentElement.hidden=!channel;
 f.contact.placeholder=!channel?'':whatsapp?'+963 …':'@username';
 f.contact.parentElement.querySelector('span').textContent=!channel?t('enrolContact'):whatsapp ?
   l('Your WhatsApp number','رقمك على واتساب','WhatsApp numaranız','Ваш номер WhatsApp') :
   l('Your Telegram username','اسم المستخدم في تيليجرام','Telegram kullanıcı adınız','Имя пользователя Telegram');
 const values=[f.name.value||t('introTicketYourName'),document.querySelector('h1').innerText, f.day.value?day(23+Number(f.day.value)):classLabel,times[f.time.value] || l('Choose a time','اختر الوقت','Saat seçin','Выберите время'),details[2]];
 document.querySelectorAll('.booking aside strong').forEach((element,i)=>{element.textContent=values[i]});
}
form.addEventListener('input',update);
form.addEventListener('reset',()=>queueMicrotask(update));
if (onlineApplicationEnabled) mountOnlineApplication(form,lang);
else form.querySelector('#enrol-status').textContent=t('enrolUnavailable');
document.body.id = 'top';

const track = document.querySelector('#courses .cards');
const slider = document.querySelector('#courses input');
const [previous,next] = document.querySelectorAll('.course-controls button');
const direction = lang === 'ar' ? -1 : 1;
const stride = () => Math.abs(track.children[1].offsetLeft - track.children[0].offsetLeft);
function syncCourses() {
  slider.max = track.scrollWidth - track.clientWidth;
  slider.value = Math.round(Math.abs(track.scrollLeft));
  previous.disabled = Number(slider.value) <= 1;
  next.disabled = Number(slider.value) >= Number(slider.max)-1;
}
previous.onclick = () => track.scrollBy({left:-direction*stride(),behavior:'smooth'});
next.onclick = () => track.scrollBy({left:direction*stride(),behavior:'smooth'});
slider.oninput = () => {
  const position = slider.value === slider.max ? Number(slider.max) : Math.round(slider.value/stride())*stride();
  track.scrollLeft = direction*position;
};
track.addEventListener('scroll',syncCourses);
new ResizeObserver(syncCourses).observe(track);
update();

const menu = document.querySelector('header details');
document.querySelector('header .brand').addEventListener('click', () => { menu.open = false; });
const header = menu.closest('header');
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
}).observe(header);
menu.querySelector('nav').addEventListener('click', () => { menu.open = false; });
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
