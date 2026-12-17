// Voyage of Return (#/sham): the donor app for rebuilding Syria, part of the As Safinah voyage.
// Donors pick a fund (how they give), a project (what they build) and an amount or journey units.
// The site takes no payments: the final button opens the One Nation donation page that the
// Support page already uses, with the total and a reference to copy into that page.
import { icon, breadcrumb, escapeHTML as esc } from './components.js';
import { config } from './config.js';

const copy = {
  shamNav: ['Rebuild Syria', 'أعمار الشام', 'Suriye’yi yeniden inşa', 'Восстановить Сирию'],
  shamTitle: ['Voyage of Return', 'رحلة العودة', 'Dönüş Yolculuğu', 'Путешествие возвращения'],
  shamSubtitle: ['Rebuilding Bilad al-Sham with As Safinah', 'إعادة إعمار بلاد الشام مع السفينة', 'As Safinah ile Bilâd-ı Şam’ı yeniden inşa', 'Восстанавливаем Билад аш-Шам вместе с As Safinah'],
  shamEyebrow: ['AS SAFINAH · THE NEW VOYAGE · BILAD AL-SHAM', 'السفينة · الرحلة الجديدة · بلاد الشام', 'AS SAFINAH · YENİ YOLCULUK · BİLÂD-I ŞAM', 'AS SAFINAH · НОВОЕ ПУТЕШЕСТВИЕ · БИЛЯД АШ-ШАМ'],
  shamLead: [
    'Board the ship that carries hope home to Bilad al-Sham. Choose how you give, choose what you build, and sail with us to the blessed land.',
    'اصعد على متن السفينة التي تحمل الأمل إلى بلاد الشام. اختر طريقة عطائك، واختر ما تبنيه، وأبحر معنا إلى الأرض المباركة.',
    'Umudu Bilâd-ı Şam’a taşıyan gemiye binin. Nasıl vereceğinizi ve neyi inşa edeceğinizi seçin, mübarek topraklara bizimle yelken açın.',
    'Поднимитесь на борт корабля, который везёт надежду в Билад аш-Шам. Выберите, как давать и что строить, и отправляйтесь с нами в благословенную землю.',
  ],
  shamBoard: ['Board now', 'اصعد الآن', 'Şimdi binin', 'На борт'],
  shamLoungeLink: ['Enter the VIP Lounge', 'ادخل صالة كبار المسافرين', 'VIP Salonu’na girin', 'Войти в VIP-зал'],
  shamRoute: ['DEPARTS|Wherever you are|DESTINATION|Bilad al-Sham|CARGO|Hope and rebuilding', 'المغادرة|أينما كنت|الوجهة|بلاد الشام|الحمولة|الأمل وإعادة الإعمار', 'KALKIŞ|Neredeyseniz|VARIŞ|Bilâd-ı Şam|YÜK|Umut ve yeniden inşa', 'ОТПРАВЛЕНИЕ|Где бы вы ни были|НАЗНАЧЕНИЕ|Билад аш-Шам|ГРУЗ|Надежда и восстановление'],
  shamQuick: ['Plan your voyage', 'خطط لرحلتك', 'Yolculuğunuzu planlayın', 'Спланируйте путешествие'],
  shamQuickLinks: ['Why we sail|Funds|Projects|Boarding desk', 'لماذا نبحر|الصناديق|المشاريع|مكتب الصعود', 'Neden yola çıkıyoruz|Fonlar|Projeler|Biniş masası', 'Зачем мы плывём|Фонды|Проекты|Стойка посадки'],
  shamWhy: ['Why we sail', 'لماذا نبحر', 'Neden yola çıkıyoruz', 'Зачем мы плывём'],
  shamPurpose1Title: ['To help and support the poor and needy', 'لمساعدة الفقراء والمحتاجين ودعمهم', 'Yoksullara ve ihtiyaç sahiplerine yardım ve destek için', 'Чтобы помогать и поддерживать бедных и нуждающихся'],
  shamPurpose1Text: [
    'Families in Syria have lost homes, schools, clinics and livelihoods. Your gift helps them stand again with dignity, in the land they call home.',
    'فقدت العائلات في سوريا بيوتها ومدارسها وعياداتها وأرزاقها. يساعدها عطاؤك على الوقوف من جديد بكرامة، في الأرض التي تسميها وطنًا.',
    'Suriye’deki aileler evlerini, okullarını, kliniklerini ve geçim kaynaklarını kaybetti. Bağışınız, yurt bildikleri topraklarda onurla yeniden ayağa kalkmalarına yardım eder.',
    'Семьи в Сирии потеряли дома, школы, клиники и средства к существованию. Ваш дар помогает им снова встать на ноги с достоинством — на родной земле.',
  ],
  shamPurpose2Title: ['For us: the blessing of serving the blessed land', 'لنا: بركة خدمة الأرض المباركة', 'Bizim için: mübarek topraklara hizmet etmenin bereketi', 'Для нас: благословение служить благословенной земле'],
  shamPurpose2Text: [
    'To work and contribute in Bilad al-Sham is an opportunity, not only a duty. Every passenger shares in the reward of what is rebuilt. This is the VIP Lounge.',
    'العمل والمساهمة في بلاد الشام فرصة وليست واجبًا فحسب. كل مسافر يشارك في أجر ما يُعاد بناؤه. هذه هي صالة كبار المسافرين.',
    'Bilâd-ı Şam’da çalışmak ve katkı sunmak yalnızca bir görev değil, bir fırsattır. Her yolcu, yeniden inşa edilenin sevabına ortak olur. İşte VIP Salonu budur.',
    'Трудиться и вносить вклад в Билад аш-Шам — это не только долг, но и возможность. Каждый пассажир разделяет награду за то, что восстановлено. Это и есть VIP-зал.',
  ],
  shamLoungeEyebrow: ['THE VIP LOUNGE · VERY IMPORTANT PASSENGERS', 'صالة كبار المسافرين', 'VIP SALONU · ÇOK ÖNEMLİ YOLCULAR', 'VIP-ЗАЛ · ОЧЕНЬ ВАЖНЫЕ ПАССАЖИРЫ'],
  shamLoungeTitle: ['Blessed to serve, honoured to contribute', 'مباركون بالخدمة، مُكرَّمون بالمساهمة', 'Hizmet etmekle bereketlenen, katkı sunmakla onurlanan', 'Благословлены служить, почтены вносить вклад'],
  shamLoungeText: [
    'The Lounge is for everyone who boards: givers, workers and supporters who see rebuilding Syria as a gift to themselves as much as to others.',
    'الصالة لكل من يصعد على متن السفينة: المعطون والعاملون والداعمون الذين يرون إعمار سوريا هبةً لأنفسهم كما هي لغيرهم.',
    'Salon gemiye binen herkes içindir: Suriye’yi yeniden inşa etmeyi başkaları kadar kendilerine de bir armağan gören bağışçılar, çalışanlar ve destekçiler.',
    'Зал открыт для всех, кто поднялся на борт: дарителей, работников и сторонников, для которых восстановление Сирии — дар не только другим, но и себе.',
  ],
  shamDua: ['اللَّهُمَّ بَارِكْ لَنَا فِي شَامِنَا', 'اللَّهُمَّ بَارِكْ لَنَا فِي شَامِنَا', '“Allah’ım, Şam’ımızı bize mübarek kıl.”', '«О Аллах, благослови для нас наш Шам».'],
  shamDuaTranslation: ['“O Allah, bless us in our Sham.”', '«اللهم بارك لنا في شامنا»', '“Allah’ım, Şam’ımızı bize mübarek kıl.”', '«О Аллах, благослови для нас наш Шам».'],
  shamDuaSource: ['ṢAḤĪḤ AL-BUKHĀRĪ 1037', 'صحيح البخاري ١٠٣٧', 'SAHİH-İ BUHÂRÎ 1037', 'САХИХ АЛЬ-БУХАРИ 1037'],
  shamLoungeCards: [
    'A share in every brick|Sadaqah Jariyah keeps sailing long after the gift: every class taught and every home rebuilt.|Crew, not spectators|Give, volunteer or bring your skills. Every passenger has a place on deck.|One ship, one journey|Your gift joins the As Safinah voyage: training people and rebuilding communities together.',
    'نصيب في كل لبنة|تبقى الصدقة الجارية تبحر بعد العطاء بزمن طويل: كل درس يُعلَّم وكل بيت يُعاد بناؤه.|طاقم لا متفرجون|تبرّع أو تطوّع أو قدّم مهاراتك. لكل مسافر مكان على السطح.|سفينة واحدة ورحلة واحدة|ينضم عطاؤك إلى رحلة السفينة: تدريب الناس وإعادة بناء المجتمعات معًا.',
    'Her tuğlada bir pay|Sadaka-i câriye bağıştan çok sonra da yol almaya devam eder: verilen her ders, yeniden inşa edilen her ev.|Seyirci değil mürettebat|Bağış yapın, gönüllü olun ya da becerilerinizi getirin. Her yolcunun güvertede bir yeri var.|Tek gemi, tek yolculuk|Bağışınız As Safinah yolculuğuna katılır: insanları eğitmek ve toplulukları birlikte yeniden inşa etmek.',
    'Доля в каждом кирпиче|Садака джария продолжает плыть долго после дара: каждый проведённый урок и каждый восстановленный дом.|Экипаж, а не зрители|Жертвуйте, станьте волонтёром или поделитесь навыками. У каждого пассажира есть место на палубе.|Один корабль, одно путешествие|Ваш дар присоединяется к путешествию As Safinah: мы вместе обучаем людей и восстанавливаем общины.',
  ],
  shamVolunteer: ['Join the crew as a volunteer', 'انضم إلى الطاقم متطوعًا', 'Gönüllü olarak mürettebata katılın', 'Присоединиться к экипажу волонтёром'],
  shamPort: ['PORT', 'المحطة', 'LİMAN', 'ПОРТ'],
  shamFundsTitle: ['Choose your fund', 'اختر صندوقك', 'Fonunuzu seçin', 'Выберите фонд'],
  shamFundsText: ['How would you like to give?', 'كيف تحب أن تعطي؟', 'Nasıl vermek istersiniz?', 'Как вы хотите дать?'],
  shamFunds: [
    'Zakat|Your obligatory alms, passed only to eligible recipients.|Sadaqah|Voluntary charity, given at any time and in any amount.|Lillah|A gift for the sake of Allah, used for the cause where it is needed most.|Sadaqah Jariyah|Ongoing charity: schools, wells and clinics that keep giving.',
    'الزكاة|زكاتك الواجبة، تُصرف لمستحقيها فقط.|الصدقة|عطاء تطوعي في أي وقت وبأي مبلغ.|لله|عطاء لوجه الله، يُصرف في القضية حيث الحاجة أشد.|الصدقة الجارية|عطاء مستمر: مدارس وآبار وعيادات يدوم نفعها.',
    'Zekât|Farz sadakanız, yalnızca hak sahiplerine ulaştırılır.|Sadaka|Her zaman ve her miktarda verilebilen gönüllü bağış.|Lillah|Allah rızası için verilen, en çok ihtiyaç duyulan yerde kullanılan bağış.|Sadaka-i Câriye|Kalıcı hayır: faydası süren okullar, kuyular ve klinikler.',
    'Закят|Обязательная милостыня, передаётся только тем, кто имеет на неё право.|Садака|Добровольная милостыня в любое время и в любой сумме.|Лиллях|Дар ради Аллаха, направляется туда, где нужда сильнее всего.|Садака джария|Непрерывная милостыня: школы, колодцы и клиники, приносящие пользу долго.',
  ],
  shamProjectsTitle: ['Choose your project', 'اختر مشروعك', 'Projenizi seçin', 'Выберите проект'],
  shamProjectsText: ['What would you like to rebuild?', 'ماذا تحب أن تبني؟', 'Neyi yeniden inşa etmek istersiniz?', 'Что вы хотите восстановить?'],
  shamProjects: [
    'Where most needed|Let the crew send your gift to the most urgent work.|Education|Schools, teachers and training for a new generation.|Construction|Homes, classrooms and community buildings.|Medical|Clinics, medicines and care for the sick.|Water|Wells, pumps and clean water for villages.|Food and relief|Food baskets and emergency help for families.|Orphans and families|Care and steady support for orphans and widows.',
    'حيث الحاجة أشد|دع الطاقم يوجه عطاءك إلى العمل الأكثر إلحاحًا.|التعليم|مدارس ومعلمون وتدريب لجيل جديد.|البناء|بيوت وصفوف ومبانٍ مجتمعية.|الطب|عيادات وأدوية ورعاية للمرضى.|المياه|آبار ومضخات ومياه نظيفة للقرى.|الغذاء والإغاثة|سلال غذائية ومساعدة طارئة للعائلات.|الأيتام والأسر|رعاية ودعم مستمر للأيتام والأرامل.',
    'En çok ihtiyaç olan yer|Bağışınızı en acil işe mürettebat yönlendirsin.|Eğitim|Yeni bir nesil için okullar, öğretmenler ve eğitim.|İnşaat|Evler, derslikler ve toplum binaları.|Sağlık|Klinikler, ilaçlar ve hastalara bakım.|Su|Köyler için kuyular, pompalar ve temiz su.|Gıda ve yardım|Aileler için gıda kolileri ve acil yardım.|Yetimler ve aileler|Yetimlere ve dul kadınlara bakım ve düzenli destek.',
    'Где нужнее всего|Пусть экипаж направит ваш дар на самое срочное дело.|Образование|Школы, учителя и обучение для нового поколения.|Строительство|Дома, классы и общественные здания.|Медицина|Клиники, лекарства и уход за больными.|Вода|Колодцы, насосы и чистая вода для сёл.|Еда и помощь|Продуктовые наборы и срочная помощь семьям.|Сироты и семьи|Забота и постоянная поддержка сирот и вдов.',
  ],
  shamDeskTitle: ['Your boarding desk', 'مكتب الصعود', 'Biniş masanız', 'Ваша стойка посадки'],
  shamDeskText: ['Give any amount, or buy voyage units for the journey.', 'تبرّع بأي مبلغ، أو اشترِ وحدات الرحلة.', 'Dilediğiniz miktarı bağışlayın ya da yolculuk birimleri alın.', 'Пожертвуйте любую сумму или купите единицы путешествия.'],
  shamModeAmount: ['Give an amount', 'تبرّع بمبلغ', 'Bir miktar bağışlayın', 'Пожертвовать сумму'],
  shamModeUnits: ['Buy voyage units', 'اشترِ وحدات الرحلة', 'Yolculuk birimleri alın', 'Купить единицы путешествия'],
  shamAmountLabel: ['Choose an amount (£1 to £1,000,000,000)', 'اختر مبلغًا (من 1 إلى 1,000,000,000 جنيه إسترليني)', 'Bir miktar seçin (£1 ile £1.000.000.000 arası)', 'Выберите сумму (от £1 до £1 000 000 000)'],
  shamOther: ['Other amount', 'مبلغ آخر', 'Başka bir miktar', 'Другая сумма'],
  shamOtherLabel: ['Your amount in pounds', 'مبلغك بالجنيه الإسترليني', 'Pound cinsinden miktarınız', 'Ваша сумма в фунтах'],
  shamUnits: [
    'Unit|A plank for the ship|Token|A lantern for the deck|Pass|A cabin for a family|Ticket|A seat in the VIP Lounge',
    'وحدة|لوح خشب للسفينة|رمز|فانوس للسطح|تصريح|مقصورة لعائلة|تذكرة|مقعد في صالة كبار المسافرين',
    'Birim|Gemiye bir kalas|Jeton|Güverteye bir fener|Geçiş kartı|Bir aileye bir kamara|Bilet|VIP Salonu’nda bir koltuk',
    'Единица|Доска для корабля|Жетон|Фонарь для палубы|Пропуск|Каюта для семьи|Билет|Место в VIP-зале',
  ],
  shamEach: ['each', 'للواحدة', 'adet', 'за штуку'],
  shamLess: ['One fewer', 'نقص واحدة', 'Bir eksik', 'На одну меньше'],
  shamMore: ['One more', 'زد واحدة', 'Bir fazla', 'На одну больше'],
  shamPassTitle: ['BOARDING PASS · VOYAGE OF RETURN', 'بطاقة صعود · رحلة العودة', 'BİNİŞ KARTI · DÖNÜŞ YOLCULUĞU', 'ПОСАДОЧНЫЙ ТАЛОН · ПУТЕШЕСТВИЕ ВОЗВРАЩЕНИЯ'],
  shamPassFields: ['PASSENGER|You|FUND|PROJECT|DESTINATION|Bilad al-Sham|TOTAL', 'المسافر|أنت|الصندوق|المشروع|الوجهة|بلاد الشام|المجموع', 'YOLCU|Siz|FON|PROJE|VARIŞ|Bilâd-ı Şam|TOPLAM', 'ПАССАЖИР|Вы|ФОНД|ПРОЕКТ|НАЗНАЧЕНИЕ|Билад аш-Шам|ИТОГО'],
  shamChooseUnits: ['Add at least one unit to continue.', 'أضف وحدة واحدة على الأقل للمتابعة.', 'Devam etmek için en az bir birim ekleyin.', 'Добавьте хотя бы одну единицу, чтобы продолжить.'],
  shamAmountRange: ['Enter a whole amount from £1 to £1,000,000,000.', 'أدخل مبلغًا صحيحًا من 1 إلى 1,000,000,000 جنيه إسترليني.', '£1 ile £1.000.000.000 arasında tam bir miktar girin.', 'Введите целую сумму от £1 до £1 000 000 000.'],
  shamContinue: ['Continue to secure donation', 'تابع إلى التبرع الآمن', 'Güvenli bağışa devam edin', 'Перейти к безопасному пожертвованию'],
  shamHandoff: [
    'You will finish on One Nation UK’s secure donation page for As Safinah projects. Enter the total there and paste this reference in the note, so your gift reaches this voyage:',
    'ستُكمل التبرع على صفحة One Nation UK الآمنة لمشاريع السفينة. أدخل المجموع هناك والصق هذا المرجع في الملاحظة ليصل عطاؤك إلى هذه الرحلة:',
    'Bağışı One Nation UK’in As Safinah projeleri için güvenli sayfasında tamamlayacaksınız. Toplamı orada girin ve bağışınız bu yolculuğa ulaşsın diye bu referansı nota yapıştırın:',
    'Вы завершите пожертвование на защищённой странице One Nation UK для проектов As Safinah. Введите там итоговую сумму и вставьте эту ссылку в примечание, чтобы дар попал в это путешествие:',
  ],
  shamCopy: ['Copy reference', 'انسخ المرجع', 'Referansı kopyala', 'Скопировать ссылку'],
  shamCopied: ['Reference copied', 'تم نسخ المرجع', 'Referans kopyalandı', 'Ссылка скопирована'],
  shamQuestions: ['Questions before you board? Contact us.', 'هل لديك أسئلة قبل الصعود؟ تواصل معنا.', 'Binmeden önce sorunuz mu var? Bize ulaşın.', 'Есть вопросы перед посадкой? Свяжитесь с нами.'],
};
const langIndex = { en: 0, ar: 1, tr: 2, ru: 3 };
export const s = (lang, key) => copy[key]?.[langIndex[lang] ?? 0] ?? copy[key]?.[0] ?? key;
const pairs = (lang, key) => { const parts = s(lang, key).split('|'); return Array.from({ length: parts.length / 2 }, (_, i) => [parts[i * 2], parts[i * 2 + 1]]); };
export const shamKeys = Object.keys(copy);
export const shamCopy = copy;

const fundIds = ['zakat', 'sadaqah', 'lillah', 'jariyah'];
const fundIcons = ['check', 'heart', 'lighthouse', 'harbour'];
const projectIds = ['most-needed', 'education', 'construction', 'medical', 'water', 'relief', 'orphans'];
const projectIcons = ['compass', 'graduation', 'build', 'medical', 'water', 'basket', 'users'];
export const units = [['unit', 10, 'knot'], ['token', 50, 'lantern'], ['pass', 100, 'cabin'], ['ticket', 200, 'ticket']];
export const amounts = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1e6, 5e6, 1e7, 5e7, 1e8, 5e8, 1e9];
const localeOf = { en: 'en-GB', ar: 'ar', tr: 'tr-TR', ru: 'ru-RU' };
// Arabic shows the amount as an isolated left-to-right "£1,000" (the ar locale would print "UK£").
export const pounds = (lang, value) => lang === 'ar' ? `\u2066£${new Intl.NumberFormat('en-GB').format(value)}\u2069` : new Intl.NumberFormat(localeOf[lang] || 'en-GB', { style: 'currency', currency: 'GBP', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(value);

// Extra line icons for this page, in the same 24px stroke style as components.js.
const extra = {
  build: '<path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6M3 11l9-7 9 7"/>',
  medical: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M9 6V4h6v2M12 10v6m-3-3h6"/>',
  water: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  basket: '<path d="M3 10h18l-2 10H5L3 10ZM7 10l4-6m6 6-4-6M9 14v3m3-3v3m3-3v3"/>',
  lantern: '<path d="M9 5h6M12 2v3M8 8h8l1 10H7L8 8ZM7 21h10M10 12v3m4-3v3"/>',
  cabin: '<rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="8" cy="13" r="2.5"/><circle cx="16" cy="13" r="2.5"/><path d="M7 7V5h10v2"/>',
  ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Z"/><path d="M15 7v10" stroke-dasharray="2 2"/>',
};
const svg = name => extra[name] ? `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${extra[name]}</svg>` : icon(name);

const choiceCard = (group, id, iconName, [title, text], checked) => `<label class="sham-choice"><input type="radio" name="${group}" value="${id}" data-title="${esc(title)}"${checked ? ' checked' : ''}><span class="sham-porthole" aria-hidden="true">${svg(iconName)}</span><span class="sham-choice-text"><strong>${esc(title)}</strong><small>${esc(text)}</small></span></label>`;
const portHeading = (lang, number, id, title, text) => `<header class="sham-port-heading"><span class="sham-port-number" aria-hidden="true"><small>${s(lang, 'shamPort')}</small>${new Intl.NumberFormat(lang).format(number)}</span><div><h2 id="${id}">${s(lang, title)}</h2><p>${s(lang, text)}</p></div></header>`;

export function shamPage(lang) {
  const route = s(lang, 'shamRoute').split('|');
  const quick = s(lang, 'shamQuickLinks').split('|');
  const lounge = pairs(lang, 'shamLoungeCards');
  const funds = pairs(lang, 'shamFunds');
  const projects = pairs(lang, 'shamProjects');
  const unitNames = pairs(lang, 'shamUnits');
  const passFields = s(lang, 'shamPassFields').split('|');
  const amountOptions = amounts.map(value => `<option value="${value}"${value === 50 ? ' selected' : ''}>${pounds(lang, value)}</option>`).join('');
  return `${breadcrumb([{ label: s(lang, 'shamTitle') }], lang)}<div class="sham">
  <section class="sham-hero" aria-labelledby="sham-title">
    <div class="sham-hero-copy"><p class="eyebrow">${s(lang, 'shamEyebrow')}</p><h1 id="sham-title">${s(lang, 'shamTitle')}</h1><p class="sham-subtitle">${s(lang, 'shamSubtitle')}</p><p class="lead">${s(lang, 'shamLead')}</p>
      <div class="sham-actions"><button class="button" type="button" data-scroll="sham-desk">${svg('ticket')}${s(lang, 'shamBoard')}</button><button class="outline-button" type="button" data-scroll="sham-lounge">${s(lang, 'shamLoungeLink')} <span aria-hidden="true">→</span></button></div></div>
    <div class="sham-hero-art" aria-hidden="true"><img src="assets/logo.webp" alt="" width="480" height="722"><span class="sham-star">✦</span></div>
    <dl class="sham-route">${[0, 2, 4].map(i => `<div><dt>${route[i]}</dt><dd>${route[i + 1]}</dd></div>`).join('')}</dl>
  </section>
  <nav class="sham-quick" aria-label="${s(lang, 'shamQuick')}">${['sham-why', 'sham-funds', 'sham-projects', 'sham-desk'].map((id, i) => `<button type="button" data-scroll="${id}"><span aria-hidden="true">${new Intl.NumberFormat(lang).format(i + 1)}</span>${quick[i]}</button>`).join('')}</nav>
  <section class="sham-why" id="sham-why" tabindex="-1" aria-labelledby="sham-why-title"><h2 class="section-label" id="sham-why-title">${icon('compass')}<span>${s(lang, 'shamWhy')}</span></h2>
    <div class="sham-purposes"><article class="sham-purpose"><span class="sham-purpose-number" aria-hidden="true">${new Intl.NumberFormat(lang).format(1)}</span>${icon('heart')}<h3>${s(lang, 'shamPurpose1Title')}</h3><p>${s(lang, 'shamPurpose1Text')}</p></article><article class="sham-purpose sham-purpose-vip"><span class="sham-purpose-number" aria-hidden="true">${new Intl.NumberFormat(lang).format(2)}</span>${icon('lighthouse')}<h3>${s(lang, 'shamPurpose2Title')}</h3><p>${s(lang, 'shamPurpose2Text')}</p></article></div></section>
  <section class="sham-lounge" id="sham-lounge" tabindex="-1" aria-labelledby="sham-lounge-title"><div class="sham-lounge-head"><p class="eyebrow">${s(lang, 'shamLoungeEyebrow')}</p><h2 id="sham-lounge-title">${s(lang, 'shamLoungeTitle')}</h2><p>${s(lang, 'shamLoungeText')}</p></div>
    <blockquote class="sham-dua"><p lang="ar" dir="rtl">${copy.shamDua[0]}</p>${lang === 'ar' ? '' : `<p>${s(lang, 'shamDuaTranslation')}</p>`}<cite>${s(lang, 'shamDuaSource')}</cite></blockquote>
    <div class="sham-lounge-cards">${lounge.map(([title, text], i) => `<article>${icon(['anchor', 'users', 'helm'][i])}<h3>${esc(title)}</h3><p>${esc(text)}</p></article>`).join('')}</div>
    <a class="text-link sham-volunteer" href="#/volunteer">${s(lang, 'shamVolunteer')} <span aria-hidden="true">→</span></a></section>
  <form class="sham-form" id="sham-form" novalidate>
    <fieldset class="sham-port" id="sham-funds" tabindex="-1" aria-labelledby="sham-funds-title"><legend class="sr-only">${s(lang, 'shamFundsTitle')}</legend>${portHeading(lang, 1, 'sham-funds-title', 'shamFundsTitle', 'shamFundsText')}<div class="sham-choices sham-choices-funds">${funds.map((item, i) => choiceCard('fund', fundIds[i], fundIcons[i], item, i === 1)).join('')}</div></fieldset>
    <fieldset class="sham-port" id="sham-projects" tabindex="-1" aria-labelledby="sham-projects-title"><legend class="sr-only">${s(lang, 'shamProjectsTitle')}</legend>${portHeading(lang, 2, 'sham-projects-title', 'shamProjectsTitle', 'shamProjectsText')}<div class="sham-choices">${projects.map((item, i) => choiceCard('project', projectIds[i], projectIcons[i], item, i === 0)).join('')}</div></fieldset>
    <fieldset class="sham-port sham-desk" id="sham-desk" tabindex="-1" aria-labelledby="sham-desk-title"><legend class="sr-only">${s(lang, 'shamDeskTitle')}</legend>${portHeading(lang, 3, 'sham-desk-title', 'shamDeskTitle', 'shamDeskText')}
      <div class="sham-desk-grid"><div class="sham-desk-main">
        <div class="sham-modes" role="radiogroup" aria-label="${s(lang, 'shamDeskTitle')}"><label><input type="radio" name="mode" value="amount" checked><span>${s(lang, 'shamModeAmount')}</span></label><label><input type="radio" name="mode" value="units"><span>${s(lang, 'shamModeUnits')}</span></label></div>
        <div class="sham-mode-panel" data-mode="amount"><label for="sham-amount">${s(lang, 'shamAmountLabel')}<select id="sham-amount" name="amount">${amountOptions}<option value="other">${s(lang, 'shamOther')}</option></select></label>
          <label for="sham-other" class="sham-other" hidden>${s(lang, 'shamOtherLabel')}<span class="sham-other-input"><span aria-hidden="true">£</span><input id="sham-other" name="other" type="number" inputmode="numeric" min="1" max="1000000000" step="1" placeholder="1 – 1,000,000,000"></span></label></div>
        <div class="sham-mode-panel sham-units" data-mode="units" hidden>${units.map(([id, price, iconName], i) => `<div class="sham-unit"><span class="sham-porthole" aria-hidden="true">${svg(iconName)}</span><div class="sham-unit-text"><strong>${esc(unitNames[i][0])} · ${pounds(lang, price)}</strong><small>${esc(unitNames[i][1])}</small></div><div class="sham-stepper"><button type="button" data-step="-1" data-unit="${id}" aria-label="${s(lang, 'shamLess')}: ${esc(unitNames[i][0])}">−</button><input type="number" name="units-${id}" data-price="${price}" data-unit-name="${esc(unitNames[i][0])}" min="0" max="100000" step="1" value="0" inputmode="numeric" aria-label="${esc(unitNames[i][0])} (${pounds(lang, price)} ${s(lang, 'shamEach')})"><button type="button" data-step="1" data-unit="${id}" aria-label="${s(lang, 'shamMore')}: ${esc(unitNames[i][0])}">+</button></div></div>`).join('')}</div>
      </div>
      <aside class="sham-pass" aria-labelledby="sham-pass-title"><p class="sham-pass-title" id="sham-pass-title">${s(lang, 'shamPassTitle')}</p>
        <dl><div><dt>${passFields[0]}</dt><dd>${passFields[1]}</dd></div><div><dt>${passFields[2]}</dt><dd id="sham-pass-fund"></dd></div><div><dt>${passFields[3]}</dt><dd id="sham-pass-project"></dd></div><div><dt>${passFields[4]}</dt><dd>${passFields[5]}</dd></div></dl>
        <div class="sham-total"><span>${passFields[6]}</span><strong id="sham-total" aria-live="polite"></strong></div>
        <p class="sham-error" id="sham-error" role="alert" hidden></p>
        <a class="button sham-continue" id="sham-continue" href="${esc(config.donateUrl)}" target="_blank" rel="noopener noreferrer">${icon('heart')}${s(lang, 'shamContinue')}</a>
        <p class="sham-handoff">${s(lang, 'shamHandoff')}</p>
        <div class="sham-reference"><output id="sham-reference" dir="ltr"></output><button type="button" class="outline-button" id="sham-copy">${s(lang, 'shamCopy')}</button></div>
        <p class="sham-copied" id="sham-copied" role="status"></p>
      </aside></div>
    </fieldset>
  </form>
  <p class="sham-questions"><a class="text-link" href="#/enquiries">${s(lang, 'shamQuestions')} <span aria-hidden="true">→</span></a></p>
</div>`;
}

// Reads the form and returns the chosen fund, project and total (0 when nothing valid is chosen).
export function shamSummary(form) {
  const data = new FormData(form);
  const fund = form.querySelector('[name="fund"]:checked');
  const project = form.querySelector('[name="project"]:checked');
  const mode = data.get('mode');
  let total = 0;
  let detail = '';
  if (mode === 'units') {
    const picked = [...form.querySelectorAll('[data-price]')].map(input => [input, Math.max(0, Math.floor(Number(input.value) || 0))]).filter(([, count]) => count > 0);
    total = picked.reduce((sum, [input, count]) => sum + count * Number(input.dataset.price), 0);
    detail = picked.map(([input, count]) => `${count} x ${input.name.replace('units-', '')}`).join(', ');
  } else {
    const chosen = data.get('amount');
    const value = chosen === 'other' ? Number(data.get('other')) : Number(chosen);
    total = Number.isInteger(value) && value >= 1 && value <= 1e9 ? value : 0;
  }
  return { mode, total, fund: fund?.value, fundTitle: fund?.dataset.title, project: project?.value, projectTitle: project?.dataset.title, detail };
}

export function mountSham(lang) {
  const form = document.querySelector('#sham-form');
  if (!form) return;
  const update = () => {
    const mode = form.querySelector('[name="mode"]:checked').value;
    form.querySelectorAll('.sham-mode-panel').forEach(panel => { panel.hidden = panel.dataset.mode !== mode; });
    form.querySelector('.sham-other').hidden = form.querySelector('#sham-amount').value !== 'other';
    const summary = shamSummary(form);
    form.querySelector('#sham-pass-fund').textContent = summary.fundTitle || '';
    form.querySelector('#sham-pass-project').textContent = summary.projectTitle || '';
    form.querySelector('#sham-total').textContent = pounds(lang, summary.total);
    const error = form.querySelector('#sham-error');
    const otherEmpty = mode === 'amount' && form.querySelector('#sham-amount').value === 'other' && !form.querySelector('#sham-other').value;
    error.hidden = summary.total > 0 || otherEmpty;
    error.textContent = summary.total > 0 ? '' : s(lang, mode === 'units' ? 'shamChooseUnits' : 'shamAmountRange');
    const ready = summary.total > 0;
    const button = form.querySelector('#sham-continue');
    button.classList.toggle('is-disabled', !ready);
    button.setAttribute('aria-disabled', String(!ready));
    // The reference stays in English so the donation can be matched whatever the site language.
    const fundEn = shamCopy.shamFunds[0].split('|')[fundIds.indexOf(summary.fund) * 2];
    const projectEn = shamCopy.shamProjects[0].split('|')[projectIds.indexOf(summary.project) * 2];
    form.querySelector('#sham-reference').value = ready ? `Voyage of Return | ${fundEn} | ${projectEn} | £${summary.total.toLocaleString('en-GB')}${summary.detail ? ` (${summary.detail})` : ''}` : '';
    form.querySelector('#sham-copied').textContent = '';
  };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('click', event => {
    const step = event.target.closest('[data-step]');
    if (step) {
      const input = form.querySelector(`[name="units-${step.dataset.unit}"]`);
      input.value = Math.min(100000, Math.max(0, (Math.floor(Number(input.value)) || 0) + Number(step.dataset.step)));
      update();
    }
    const continueLink = event.target.closest('#sham-continue');
    if (continueLink && continueLink.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      const error = form.querySelector('#sham-error');
      error.hidden = false;
      error.textContent = s(lang, form.querySelector('[name="mode"]:checked').value === 'units' ? 'shamChooseUnits' : 'shamAmountRange');
    }
    if (event.target.closest('#sham-copy')) {
      const reference = form.querySelector('#sham-reference').value;
      if (!reference) return;
      navigator.clipboard?.writeText(reference).then(() => { form.querySelector('#sham-copied').textContent = s(lang, 'shamCopied'); }).catch(() => {});
    }
  });
  update();
}
