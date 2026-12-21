// Public metadata only. Never add lessons, tests, exercises, or full handbooks here.
// Programme names, audiences, modules, outcomes and stages follow the 2027 centre brochure (EN/AR/TR; Russian translated from English).
export const languages = ['en', 'ar', 'tr', 'ru'];
const labels = (en, ar, tr, ru) => ({ en, ar, tr, ru });
const shared = [
  labels('Patterns of Renewal', 'أنماط التجديد', 'Yenilenme Örüntüleri', 'Закономерности обновления'),
  labels('Obligation and Purpose', 'الالتزام والغاية', 'Yükümlülük ve Amaç', 'Обязательство и цель'),
];
export const sharedModuleText = [
  labels('Learn from successful examples and apply those lessons to your own work and your team.', 'التعلّم من النماذج الناجحة وتطبيق دروسها على عملك وفريقك.', 'Başarılı örneklerden öğrenin ve bu dersleri kendi işinize ve ekibinize uygulayın.', 'Учиться на успешных примерах и применять эти уроки в своей работе и в команде.'),
  labels('How to develop your own system of motivation.', 'كيف تبني منظومتك الخاصة للدافعية.', 'Kendi motivasyon sisteminizi nasıl geliştireceğiniz.', 'Как выстроить собственную систему мотивации.'),
];
const area = {
  leadership: labels('Leadership', 'القيادات', 'Liderlik', 'Лидерство'),
  humanitarian: labels('Humanitarian', 'العمل الإنساني', 'İnsani Yardım', 'Гуманитарная работа'),
  education: labels('Education', 'التعليم', 'Eğitim', 'Образование'),
  partnership: labels('Partnership', 'الشراكات', 'Ortaklık', 'Партнёрство'),
  research: labels('Research', 'البحث', 'Araştırma', 'Исследования'),
  sustainable: labels('Sustainable Dev.', 'التنمية المستدامة', 'Sürdürülebilir Kalkınma', 'Устойчивое развитие'),
};
export const courses = [
  { id: 'management', porthole: 'portholes/management.webp', number: '01', flagship: true, icon: 'flag', status: 'open', stage: 1,
    title: labels('Management Development', 'تطوير الإدارة', 'Yönetim Gelişimi', 'Развитие менеджмента'),
    audience: labels('Managers, team leaders, and school and NGO administrators.', 'المديرون وقادة الفرق وإداريو المدارس والمنظمات غير الحكومية.', 'Yöneticiler, ekip liderleri, okul ve STK idarecileri.', 'Руководители, лидеры команд, администраторы школ и НКО.'),
    description: labels('Run a team and its systems well: plan, organise, solve problems and keep improving.', 'إدارة الفريق وأنظمته بكفاءة: التخطيط والتنظيم وحلّ المشكلات والتحسين المستمر.', 'Bir ekibi ve sistemlerini iyi yönetmek: planlamak, organize etmek, sorun çözmek ve sürekli iyileştirmek.', 'Умело руководить командой и её системами: планировать, организовывать, решать проблемы и постоянно улучшать работу.'),
    supports: [area.leadership, area.humanitarian],
    sections: 12, sessions: 16,
    modules: [labels('Foundations', 'الأسس', 'Temeller', 'Основы'), labels('The Manager’s Own Practice', 'ممارسة المدير الذاتية', 'Yöneticinin Kendi Pratiği', 'Собственная практика руководителя'), labels('Solving and Improving', 'الحلّ والتحسين', 'Çözme ve İyileştirme', 'Решение проблем и улучшение'), labels('The Systems That Hold It Together', 'الأنظمة التي تُمسك البناء', 'Yapıyı Ayakta Tutan Sistemler', 'Системы, которые всё скрепляют'), ...shared],
    ranges: ['1–3', '4–5', '6–7', '8–10', '11', '12'],
    sessionRanges: ['1–3', '4–7', '8–9', '10–12', '13–14', '15–16'],
  },
  { id: 'leadership', porthole: 'portholes/leadership.webp', number: '02', flagship: true, icon: 'helm', status: 'building', stage: 1,
    title: labels('Leadership Development', 'تنمية القيادات', 'Liderlik Gelişimi', 'Развитие лидерства'),
    audience: labels('Current and emerging leaders in schools, organisations and communities.', 'القادة الحاليون والناشئون في المدارس والمؤسسات والمجتمعات.', 'Okullarda, kurumlarda ve topluluklarda görev yapan mevcut ve yeni yetişen liderler.', 'Действующие и будущие лидеры в школах, организациях и сообществах.'),
    description: labels('Lead people with clear direction, sound character and trust: what systems alone cannot provide.', 'قيادة الناس بتوجّهٍ واضح وشخصيةٍ متينة وثقة: ما لا تستطيع الأنظمة وحدها تقديمه.', 'İnsanlara net bir yön, sağlam bir karakter ve güvenle liderlik etmek: sistemlerin tek başına sağlayamadığı şey.', 'Вести людей с ясным направлением, твёрдым характером и доверием — тем, чего не дадут одни лишь системы.'),
    supports: [area.leadership, area.humanitarian], sessions: 16,
    modules: [labels('Direction and Character', 'التوجّه والشخصية', 'Yön ve Karakter', 'Направление и характер'), labels('Values in Practice', 'القيم في الممارسة', 'Uygulamada Değerler', 'Ценности на практике'), labels('Owning the Work', 'تحمّل مسؤولية العمل', 'İşi Sahiplenmek', 'Ответственность за работу'), labels('Leading Forward', 'القيادة نحو الأمام', 'İleriye Liderlik', 'Лидерство вперёд'), ...shared],
  },
  { id: 'education', porthole: 'portholes/education.webp', number: '03', icon: 'book', status: 'building', stage: 2,
    title: labels('Teaching & Learning', 'التعليم والتعلّم', 'Öğretme ve Öğrenme', 'Преподавание и обучение'),
    audience: labels('Teachers and anyone who teaches or supports children and young people.', 'المعلمون وكل من يعلّم الأطفال والشباب أو يدعمهم.', 'Öğretmenler ve çocuklara ve gençlere ders veren ya da destek olan herkes.', 'Учителя и все, кто обучает или поддерживает детей и молодёжь.'),
    description: labels('Plan and deliver evidence-based lessons that reach every learner.', 'تخطيط دروسٍ قائمة على الأدلة وتقديمها بما يصل إلى كل متعلّم.', 'Her öğrenene ulaşan, kanıta dayalı dersler planlamak ve uygulamak.', 'Планировать и проводить уроки на основе доказательных методов, которые доходят до каждого ученика.'),
    supports: [area.education], sessions: 16,
    modules: [labels('The Teacher', 'المعلّم', 'Öğretmen', 'Учитель'), labels('What and How We Teach', 'ماذا نعلّم وكيف', 'Neyi ve Nasıl Öğretiriz', 'Что и как мы преподаём'), labels('Every Learner', 'كل متعلّم', 'Her Öğrenen', 'Каждый ученик'), labels('The School and Beyond', 'المدرسة وما بعدها', 'Okul ve Ötesi', 'Школа и за её пределами'), ...shared],
  },
  { id: 'languages', porthole: 'portholes/languages.webp', extraGraphic: 'portholes/four-languages.webp', number: '04', icon: 'chat', status: 'building', stage: 2,
    title: labels('Languages', 'اللغات', 'Diller', 'Языки'),
    audience: labels('Anyone who needs a language for study, work or service. Arabic, English, Turkish and Hebrew, each a separate 16-session course, at beginner and higher levels.', 'كل من يحتاج لغةً للدراسة أو العمل أو الخدمة: العربية والإنجليزية والتركية والعبرية، ولكلٍّ منها دورة مستقلة من 16 جلسة، للمبتدئين والمستويات الأعلى.', 'Eğitim, iş veya hizmet için bir dile ihtiyaç duyan herkes. Arapça, İngilizce, Türkçe ve İbranice; her biri 16 oturumluk ayrı bir kurs; başlangıç ve üst seviyeler.', 'Все, кому язык нужен для учёбы, работы или служения. Арабский, английский, турецкий и иврит — каждый отдельным курсом из 16 занятий, для начинающих и более высоких уровней.'),
    description: labels('Build practical communication skills for everyday situations, at your own level.', 'بناء مهارات تواصل عملية للمواقف اليومية، كلٌّ حسب مستواه.', 'Kendi seviyenizde, günlük durumlar için pratik iletişim becerileri geliştirmek.', 'Развить практические навыки общения для повседневных ситуаций на своём уровне.'),
    note: labels('Plus a weekly Conversation Club.', 'مع نادي محادثة أسبوعي.', 'Ayrıca haftalık Sohbet Kulübü.', 'А также еженедельный разговорный клуб.'),
    supports: [area.education, area.partnership], sessions: 16,
    modules: [labels('Spoken Language', 'اللغة المحكية', 'Konuşma Dili', 'Устная речь'), labels('Written Language', 'اللغة المكتوبة', 'Yazı Dili', 'Письменная речь'), labels('Building Blocks', 'اللبنات الأساسية', 'Yapı Taşları', 'Основы языка'), labels('Language in Use', 'اللغة في الاستخدام', 'Kullanımda Dil', 'Язык в действии'), ...shared],
  },
  { id: 'it-digital', porthole: 'portholes/it-digital.webp', number: '05', icon: 'laptop', status: 'building', stage: 3,
    title: labels('Digital Skills & IT Foundations', 'المهارات الرقمية وأساسيات تقنية المعلومات', 'Dijital Beceriler ve BT Temelleri', 'Цифровые навыки и основы ИТ'),
    audience: labels('Students and staff who need practical, everyday digital skills.', 'الطلاب والعاملون الذين يحتاجون مهارات رقمية عملية في حياتهم اليومية.', 'Pratik, günlük dijital becerilere ihtiyaç duyan öğrenciler ve çalışanlar.', 'Студенты и сотрудники, которым нужны практические повседневные цифровые навыки.'),
    description: labels('Use digital tools securely and confidently, and help your organisation work digitally.', 'استخدام الأدوات الرقمية بأمانٍ وثقة، ومساعدة مؤسستك على العمل رقميًا.', 'Dijital araçları güvenle ve özgüvenle kullanmak, kurumunuzun dijital çalışmasına yardımcı olmak.', 'Уверенно и безопасно пользоваться цифровыми инструментами и помогать своей организации работать в цифровом формате.'),
    supports: [area.education, area.research], sessions: 16,
    modules: [labels('Digital Foundations', 'الأسس الرقمية', 'Dijital Temeller', 'Цифровые основы'), labels('Infrastructure and Security', 'البنية التحتية والأمن', 'Altyapı ve Güvenlik', 'Инфраструктура и безопасность'), labels('Building and Analysing', 'البناء والتحليل', 'Geliştirme ve Analiz', 'Разработка и анализ'), labels('Transformation in Practice', 'التحوّل في الممارسة', 'Uygulamada Dönüşüm', 'Преобразования на практике'), ...shared],
  },
  { id: 'engineering', porthole: 'portholes/engineering.webp', number: '06', icon: 'cog', status: 'building', stage: 4, entryRequirement: true,
    title: labels('Introduction to Technical Drawing & Design', 'مدخل إلى الرسم والتصميم التقني', 'Teknik Çizim ve Tasarıma Giriş', 'Введение в техническое черчение и проектирование'),
    audience: labels('University students in their second year or above of engineering, architecture or a related technical subject (entry requirement).', 'طلاب الهندسة أو العمارة أو تخصص تقني مرتبط في السنة الثانية فما فوق (شرط القبول).', 'Mühendislik, mimarlık veya ilgili teknik bir bölümde ikinci sınıf ve üzeri üniversite öğrencileri (giriş şartı).', 'Студенты второго курса и старше инженерных, архитектурных или смежных технических специальностей (обязательное условие).'),
    description: labels('Produce and read technical drawings and simple digital models.', 'إعداد المخططات التقنية وقراءتها، وبناء نماذج رقمية بسيطة.', 'Teknik çizimler hazırlamak ve okumak, basit dijital modeller oluşturmak.', 'Выполнять и читать технические чертежи и создавать простые цифровые модели.'),
    supports: [area.education, area.sustainable], sessions: 16,
    modules: [labels('Drawing Foundations', 'أسس الرسم', 'Çizim Temelleri', 'Основы черчения'), labels('Reading Drawings', 'قراءة المخططات', 'Çizim Okuma', 'Чтение чертежей'), labels('Digital Design', 'التصميم الرقمي', 'Dijital Tasarım', 'Цифровое проектирование'), labels('Building in the Real World', 'البناء على أرض الواقع', 'Gerçek Dünyada İnşa', 'Строительство на практике'), ...shared],
  },
  { id: 'research', porthole: 'portholes/research.webp', number: '07', icon: 'search', status: 'building', stage: 5,
    title: labels('Research Skills & Applied Inquiry', 'مهارات البحث والاستقصاء التطبيقي', 'Araştırma Becerileri ve Uygulamalı İnceleme', 'Исследовательские навыки и прикладное исследование'),
    audience: labels('Students, teachers and practitioners who want to improve their work through evidence.', 'الطلاب والمعلمون والممارسون الذين يريدون تحسين عملهم بالاستناد إلى الأدلة.', 'İşlerini kanıta dayalı olarak geliştirmek isteyen öğrenciler, öğretmenler ve uygulayıcılar.', 'Студенты, учителя и практики, которые хотят улучшать свою работу на основе данных.'),
    description: labels('Plan and carry out a small research project, and use the findings to improve practice.', 'تخطيط مشروع بحثي صغير وتنفيذه، والإفادة من نتائجه في تحسين الممارسة.', 'Küçük bir araştırma projesi planlayıp yürütmek ve bulguları uygulamayı geliştirmek için kullanmak.', 'Спланировать и провести небольшое исследование и использовать его результаты для улучшения практики.'),
    supports: [area.research], sessions: 16,
    modules: [labels('Asking the Right Question', 'طرح السؤال الصحيح', 'Doğru Soruyu Sormak', 'Правильный вопрос'), labels('Methods', 'المناهج', 'Yöntemler', 'Методы'), labels('From Evidence to Answers', 'من الأدلة إلى الإجابات', 'Kanıttan Cevaplara', 'От данных к ответам'), labels('Sharing and Innovating', 'المشاركة والابتكار', 'Paylaşmak ve Yenilik', 'Обмен опытом и инновации'), ...shared],
  },
];
export const getCourse = id => courses.find(course => course.id === id);
// All seven programmes accept early applications through the verified intake.
export const enrolmentOpen = courses.map(course => course.id);
// The first groups are still being assembled; application does not imply a confirmed place.
export const enrolmentStage = 'soon';
// One-day course: book a seat online for a fixed booking fee. Seats, date and place come from
// the database (public.course_sessions); paying opens the Management handbook to read online.
export const introCourse = {
  id: 'management-intro', parent: 'management', oneDay: true, porthole: 'portholes/management.webp',
  fee: { amountMinor: 1000, currency: 'USD' }, date: '2027-01-02T09:00:00+03:00',
  // Two groups of up to 15 people; each group is its own course id in the database.
  groups: [
    { id: 'management-intro-am', key: 'introMorning', time: '09:00–11:30' },
    { id: 'management-intro-pm', key: 'introAfternoon', time: '13:30–16:00' },
  ],
  title: labels('Introduction to Management', 'مقدمة في الإدارة', 'Yönetime Giriş', 'Введение в менеджмент'),
};
// Courses a student can apply or book for: the one-day course first, then the seven programmes.
export const getBookable = id => id === introCourse.id || introCourse.groups.some(group => group.id === id) ? introCourse : getCourse(id);
