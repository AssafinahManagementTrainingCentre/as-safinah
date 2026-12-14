// Public metadata only. Never add lessons, tests, exercises, or full handbooks here.
export const languages = ['en', 'ar', 'tr', 'ru'];
const labels = (en, ar, tr, ru) => ({ en, ar, tr, ru });
const shared = [
  labels('Patterns of Renewal', 'أنماط التجديد', 'Yenilenme Örüntüleri', 'Закономерности обновления'),
  labels('Obligation and Purpose', 'المسؤولية والغاية', 'Sorumluluk ve Amaç', 'Ответственность и цель'),
];
export const courses = [
  { id: 'management', number: '01', flagship: true, icon: 'flag', status: 'open',
    title: labels('Management', 'الإدارة', 'Yönetim', 'Менеджмент'),
    description: labels('The working reality of management, not the theory of it.', 'واقع الإدارة العملي، وليس نظرياتها فحسب.', 'Yönetimin yalnızca teorisi değil, çalışma hayatındaki gerçekliği.', 'Практическая сторона управления, а не только теория.'),
    audience: labels('New managers, team leaders, administrators, trustees and students.', 'المديرون الجدد وقادة الفرق والإداريون والأمناء والطلاب.', 'Yeni yöneticiler, ekip liderleri, idareciler, mütevelliler ve öğrenciler.', 'Начинающие руководители, лидеры команд, администраторы, попечители и студенты.'),
    sections: 12, sessions: 16,
    modules: [labels('Foundations', 'الأسس', 'Temeller', 'Основы'), labels('The Manager’s Own Practice', 'ممارسة المدير الشخصية', 'Yöneticinin Kendi Uygulamaları', 'Практика руководителя'), labels('Solving and Improving', 'الحل والتحسين', 'Çözüm ve İyileştirme', 'Решение проблем и улучшение'), labels('The Systems That Hold It Together', 'الأنظمة التي تربط العمل', 'İşleyişi Bir Arada Tutan Sistemler', 'Системы, поддерживающие работу'), ...shared],
    ranges: ['1–3', '4–5', '6–7', '8–10', '11', '12'],
    sessionRanges: ['1–3', '4–7', '8–9', '10–12', '13–14', '15–16'],
  },
  { id: 'leadership', number: '02', flagship: true, icon: 'helm', status: 'building',
    title: labels('Leadership', 'القيادة', 'Liderlik', 'Лидерство'),
    description: labels('Leading people through calm water and storm, rooted in faith.', 'قيادة الناس في الهدوء والعاصفة، متجذّرة في الإيمان.', 'Sakin sularda ve fırtınada, inançla kök salmış insanlara liderlik etmek.', 'Лидерство в спокойствии и буре, укоренённое в вере.'),
  },
  { id: 'engineering', number: '03', icon: 'cog', status: 'building',
    title: labels('Engineering', 'الهندسة', 'Mühendislik', 'Инженерия'),
    description: labels('Drawing, digital design and building in the real world.', 'الرسم والتصميم الرقمي والبناء في الواقع العملي.', 'Teknik çizim, dijital tasarım ve gerçek dünyada inşa.', 'Черчение, цифровое проектирование и строительство.'),
    sections: 14, sessions: 16,
    modules: [labels('Drawing Foundations', 'أسس الرسم', 'Çizimin Temelleri', 'Основы черчения'), labels('Reading Drawings', 'قراءة الرسومات', 'Çizimleri Okuma', 'Чтение чертежей'), labels('Digital Design', 'التصميم الرقمي', 'Dijital Tasarım', 'Цифровое проектирование'), labels('Building in the Real World', 'البناء في الواقع العملي', 'Gerçek Dünyada İnşa', 'Строительство на практике'), ...shared],
  },
  { id: 'it-digital', number: '04', icon: 'laptop', status: 'building',
    title: labels('IT & Digital Transformation', 'تقنية المعلومات والتحول الرقمي', 'BT ve Dijital Dönüşüm', 'ИТ и цифровая трансформация'),
    description: labels('Digital foundations, infrastructure, security and practical change.', 'الأسس الرقمية والبنية التحتية والأمن والتحول العملي.', 'Dijital temeller, altyapı, güvenlik ve uygulamada dönüşüm.', 'Цифровые основы, инфраструктура, безопасность и преобразования.'),
    sections: 14, sessions: 16,
    modules: [labels('Digital Foundations', 'الأسس الرقمية', 'Dijital Temeller', 'Цифровые основы'), labels('Infrastructure and Security', 'البنية التحتية والأمن', 'Altyapı ve Güvenlik', 'Инфраструктура и безопасность'), labels('Building and Analysing', 'البناء والتحليل', 'Geliştirme ve Analiz', 'Разработка и анализ'), labels('Transformation in Practice', 'التحول في الممارسة', 'Uygulamada Dönüşüm', 'Преобразования на практике'), ...shared],
  },
  { id: 'education', number: '05', icon: 'book', status: 'building',
    title: labels('Education', 'التعليم', 'Eğitim', 'Образование'),
    description: labels('The teacher, every learner, and the school community.', 'المعلم وكل متعلم والمجتمع المدرسي.', 'Öğretmen, her öğrenci ve okul topluluğu.', 'Преподаватель, каждый ученик и школьное сообщество.'),
    sections: 14, sessions: 16,
    modules: [labels('The Teacher', 'المعلم', 'Öğretmen', 'Преподаватель'), labels('What and How We Teach', 'ماذا وكيف نعلّم', 'Neyi ve Nasıl Öğretiyoruz', 'Что и как мы преподаём'), labels('Every Learner', 'كل متعلم', 'Her Öğrenci', 'Каждый ученик'), labels('The School and Beyond', 'المدرسة وما بعدها', 'Okul ve Ötesi', 'Школа и окружающий мир'), ...shared],
  },
  { id: 'languages', number: '06', icon: 'chat', status: 'building', title: labels('Languages', 'اللغات', 'Diller', 'Языки') },
  { id: 'research', number: '07', icon: 'search', status: 'building', title: labels('Research & Development', 'البحث والتطوير', 'Araştırma ve Geliştirme', 'Исследования и разработки') },
];
for (const course of courses) {
  if (course.modules && !course.ranges) {
    course.ranges = ['1–3', '4–6', '7–9', '10–12', '13', '14'];
    course.sessionRanges = ['1–3', '4–6', '7–9', '10–12', '13–14', '15–16'];
  }
}
export const getCourse = id => courses.find(course => course.id === id);
// Programmes that accept student enrolment now. Keep in step with supabase/functions/submit-application/handler.js.
export const enrolmentOpen = ['management'];
