// Builds the automatic reply for one registration, seat booking or enquiry. Pure functions: no network, no database.
// FAQ text comes from the public questions page through _shared/faq-copy.js.
import { faq, methods, programmes, topics } from "../_shared/faq-copy.js";

export const replyLanguages = ["en", "ar", "tr", "ru"];
export const contactEmail = "bilalsadik@as-safinah.org";
export const defaultSiteUrl = "https://assafinahmanagementtrainingcentre.github.io/as-safinah/public/";

// Enquiry topics, by their index in the enquiry form's list.
const topicCourses = 0, topicFees = 1, topicOther = 5;
const answerableTopics = new Set([topicCourses, topicFees, topicOther]);
const maxAnswers = 3;
const longMessage = 600;

// Words that point to each FAQ entry (by FAQ number). Latin and Cyrillic stems must start a word;
// Arabic stems may appear anywhere in a word, because Arabic attaches prefixes such as ال and و.
const keywords = {
  1: ["what programmes", "what programs", "which programmes", "which programs", "which courses", "what courses", "other courses", "courses do you", "leadership", "engineering", "برامجكم", "البرامج المتاحة", "الدورات المتاحة", "ما البرامج", "القيادة", "الهندسة", "hangi program", "hangi kurs", "liderlik", "mühendislik", "какие програм", "какие курс", "лидерств", "инженер"],
  2: ["who is it for", "who are the programmes for", "who can join", "who can attend", "suitable for", "لمن", "مناسب", "kimler için", "kimin için", "kimler katıl", "uygun mu", "для кого", "кто может", "подходит ли"],
  3: ["qualification", "requirement", "prerequisite", "degree", "experience", "مؤهل", "شروط", "شهادة جامعية", "خبرة", "ön koşul", "şart", "diploma", "deneyim", "квалификац", "требован", "условия поступ", "опыт"],
  4: ["how long", "duration", "how many sessions", "how many weeks", "weeks", "hours", "مدة", "كم جلسة", "أسابيع", "ساعات", "ne kadar sür", "süre", "kaç hafta", "kaç oturum", "сколько длится", "длительност", "недел", "сколько занятий"],
  5: ["online", "where", "location", "address", "in person", "remote", "zoom", "الإنترنت", "اونلاين", "أونلاين", "أين", "مكان", "عنوان", "عن بعد", "حضوري", "çevrim içi", "online", "nerede", "adres", "uzaktan", "yüz yüze", "онлайн", "где", "адрес", "дистанц", "очно"],
  6: ["language", "arabic", "english", "لغة", "اللغة", "العربية", "الإنجليزية", "الانجليزية", "dil", "arapça", "ingilizce", "язык", "арабск", "английск"],
  7: ["enrol", "enroll", "register", "registration", "sign up", "apply", "join", "تسجيل", "أسجل", "اسجل", "التحاق", "الانضمام", "kayıt", "kaydol", "başvur", "katıl", "записат", "запись", "регистрац", "поступ"],
  8: ["start", "begin", "next course", "when", "date", "متى", "يبدأ", "تبدأ", "موعد", "تاريخ", "başla", "ne zaman", "tarih", "когда", "начал", "начнёт", "начнет", "дата"],
  9: ["fee", "cost", "price", "how much", "free", "رسوم", "تكلفة", "سعر", "كم يكلف", "مجان", "ücret", "fiyat", "ne kadar tut", "maliyet", "bedava", "стоимост", "цена", "сколько стоит", "платн", "бесплатн"],
  10: ["organisation pay", "organization pay", "employer", "my company", "my organisation", "my organization", "مؤسستي", "جهة عملي", "شركتي", "kurumum", "işveren", "şirketim", "организац", "работодател", "компани"],
  11: ["sponsor", "scholarship", "discount", "afford", "waiver", "financial help", "رعاية", "منحة", "خصم", "إعفاء", "اعفاء", "sponsor", "burs", "indirim", "muaf", "спонсор", "стипенд", "скидк", "освобожд"],
  12: ["pay", "payment", "bank", "transfer", "cash", "card", "دفع", "أدفع", "ادفع", "تحويل", "نقد", "بطاقة", "ödeme", "öde", "havale", "nakit", "kart", "оплат", "перевод", "наличн", "карт"],
  // Only whole questions: "session" alone appears in many unrelated questions.
  13: ["what happens in a session", "what happens in the session", "what do we do in", "ماذا يحدث في الجلسة", "ماذا نفعل في الجلسة", "oturumda neler", "oturumda ne yap", "как проходит занятие", "что происходит на занятии"],
  14: ["certificate", "certification", "accredit", "شهادة", "sertifika", "belge", "сертификат", "диплом"],
  15: ["after the course", "after the programme", "follow up", "development plan", "بعد الدورة", "بعد البرنامج", "programdan sonra", "kurstan sonra", "после курса", "после программ"],
  16: ["material", "handbook", "book", "read online", "access code", "login", "مواد", "الكتاب", "كتاب", "دليل", "materyal", "kitap", "el kitab", "материал", "учебник", "книг"],
  17: ["partner", "volunteer", "donate", "donation", "zakat", "sadaqah", "شراكة", "شريك", "تطوع", "تبرع", "زكاة", "صدقة", "ortak", "gönüllü", "bağış", "zekat", "sadaka", "партнёр", "партнер", "волонт", "пожертв", "закят", "садака"],
  18: ["phone", "whatsapp", "telegram", "call you", "contact", "number", "هاتف", "واتساب", "تلغرام", "رقم", "اتصال", "telefon", "numara", "iletişim", "телефон", "ватсап", "телеграм", "номер", "связат"],
};

const arabicLetters = /[؀-ۿ]/u;
const arabicMarks = /[ً-ٰٟـ]/gu;

export function normalise(text) {
  return ` ${String(text ?? "").toLocaleLowerCase().normalize("NFC").replace(arabicMarks, "").replace(/[’'`]/gu, "'").replace(/\s+/gu, " ")} `;
}

function mentions(text, stem) {
  if (arabicLetters.test(stem)) return text.includes(stem);
  const index = text.indexOf(stem);
  if (index < 0) return false;
  // Every occurrence must be checked, not only the first.
  for (let at = index; at >= 0; at = text.indexOf(stem, at + 1)) {
    if (!/[\p{L}\p{N}]/u.test(text[at - 1] ?? " ")) return true;
  }
  return false;
}

// Returns FAQ numbers that the message asks about, best match first.
export function matchFaq(message) {
  const text = normalise(message);
  return Object.entries(keywords)
    .map(([id, stems]) => ({ id: Number(id), score: new Set(stems.filter(stem => mentions(text, stem))).size }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .map(entry => entry.id);
}

const copy = {
  en: {
    dear: name => `Dear ${name},`,
    regSubject: programme => `We received your registration for ${programme} | As Safinah`,
    regThanks: programme => `Thank you for registering for the ${programme} programme at As Safinah Management Training Centre. We have received your registration.`,
    next: "What happens next",
    start: "We announce the start date as soon as enough students have registered to form a group, and we will contact you then.",
    classes: "Classes are taught in person in Aqrabat: 16 sessions of about 90 minutes each, once or twice a week.",
    payOrg: organisation => `Payment: you told us ${organisation} will pay your fee. We will arrange payment with the contact person you gave us.`,
    paySelf: method => `Payment: you chose to pay the fee yourself (${method}). We will contact you about payment before the course starts.`,
    certificate: "You receive a Certificate of Completion when you attend at least 80% of the sessions and submit the required coursework.",
    questions: "If you have a question, reply to this email or read our questions page:",
    enqSubject: "We received your enquiry | As Safinah",
    enqThanks: "Thank you for contacting As Safinah Management Training Centre. We have received your enquiry.",
    answersIntro: "These answers from our questions page may help:",
    answersOutro: "If this does not answer your question, simply reply to this email and we will get back to you.",
    personal: "A member of our team will reply to you personally as soon as possible.",
    yourMessage: "Your message",
    closing: "Kind regards,",
    signature: "As Safinah Management Training Centre",
    automatic: "This is an automatic reply.",
  },
  ar: {
    dear: name => `عزيزي/عزيزتي ${name}،`,
    regSubject: programme => `استلمنا تسجيلك في برنامج ${programme} | السفينة`,
    regThanks: programme => `شكراً لتسجيلك في برنامج ${programme} في مركز السفينة للتدريب الإداري. لقد استلمنا تسجيلك.`,
    next: "الخطوات التالية",
    start: "نعلن موعد البدء فور اكتمال عدد كافٍ من المسجلين لتشكيل مجموعة، وسنتواصل معك حينها.",
    classes: "تُدرّس الصفوف حضورياً في عقربات: 16 جلسة تستغرق كل منها نحو 90 دقيقة، مرة أو مرتين في الأسبوع.",
    payOrg: organisation => `الدفع: أخبرتنا أن ${organisation} ستدفع رسومك. وسننسّق الدفع مع جهة الاتصال التي ذكرتها.`,
    paySelf: method => `الدفع: اخترت دفع الرسوم بنفسك (${method}). وسنتواصل معك بشأن الدفع قبل بدء الدورة.`,
    certificate: "تحصل على شهادة إتمام عند حضور ٨٠٪ على الأقل من الجلسات وتسليم الأعمال المطلوبة.",
    questions: "إن كان لديك سؤال، فردّ على هذه الرسالة أو اقرأ صفحة الأسئلة:",
    enqSubject: "استلمنا استفسارك | السفينة",
    enqThanks: "شكراً لتواصلك مع مركز السفينة للتدريب الإداري. لقد استلمنا استفسارك.",
    answersIntro: "قد تفيدك هذه الإجابات من صفحة الأسئلة:",
    answersOutro: "إن لم تجد فيها جواب سؤالك، فردّ على هذه الرسالة وسنعود إليك.",
    personal: "سيرد عليك أحد أعضاء فريقنا شخصياً في أقرب وقت ممكن.",
    yourMessage: "رسالتك",
    closing: "مع أطيب التحيات،",
    signature: "مركز السفينة للتدريب الإداري",
    automatic: "هذا رد تلقائي.",
  },
  tr: {
    dear: name => `Sayın ${name},`,
    regSubject: programme => `${programme} programı kaydınızı aldık | As Safinah`,
    regThanks: programme => `As Safinah Yönetim Eğitim Merkezi ${programme} programına kaydolduğunuz için teşekkür ederiz. Kaydınızı aldık.`,
    next: "Bundan sonra ne olacak",
    start: "Bir grup oluşturacak kadar öğrenci kaydolur kaydolmaz başlangıç tarihini duyuruyor ve sizinle iletişime geçiyoruz.",
    classes: "Dersler Aqrabat’ta yüz yüze yapılır: haftada bir veya iki kez, her biri yaklaşık 90 dakika süren 16 oturum.",
    payOrg: organisation => `Ödeme: ücretinizi ${organisation} kurumunun ödeyeceğini belirttiniz. Ödemeyi verdiğiniz irtibat kişisiyle ayarlayacağız.`,
    paySelf: method => `Ödeme: ücreti kendiniz ödemeyi seçtiniz (${method}). Program başlamadan önce ödeme için sizinle iletişime geçeceğiz.`,
    certificate: "Oturumların en az %80’ine katılıp istenen ödevleri teslim ettiğinizde Tamamlama Sertifikası alırsınız.",
    questions: "Bir sorunuz varsa bu e-postayı yanıtlayın veya sorular sayfamıza bakın:",
    enqSubject: "Mesajınızı aldık | As Safinah",
    enqThanks: "As Safinah Yönetim Eğitim Merkezi ile iletişime geçtiğiniz için teşekkür ederiz. Mesajınızı aldık.",
    answersIntro: "Sorular sayfamızdaki şu cevaplar işinize yarayabilir:",
    answersOutro: "Bunlar sorunuzu cevaplamıyorsa bu e-postayı yanıtlamanız yeterli, size dönüş yapacağız.",
    personal: "Ekibimizden biri en kısa sürede size bizzat cevap verecek.",
    yourMessage: "Mesajınız",
    closing: "Saygılarımızla,",
    signature: "As Safinah Yönetim Eğitim Merkezi",
    automatic: "Bu otomatik bir yanıttır.",
  },
  ru: {
    dear: name => `Здравствуйте, ${name}!`,
    regSubject: programme => `Мы получили вашу заявку на программу «${programme}» | As Safinah`,
    regThanks: programme => `Спасибо, что записались на программу «${programme}» в учебном центре менеджмента As Safinah. Мы получили вашу заявку.`,
    next: "Что дальше",
    start: "Дату начала мы объявим, как только наберётся достаточно студентов для группы, и тогда свяжемся с вами.",
    classes: "Занятия проходят очно в Акрабате: 16 занятий примерно по 90 минут, один или два раза в неделю.",
    payOrg: organisation => `Оплата: вы указали, что обучение оплачивает ${organisation}. Мы договоримся об оплате с указанным вами контактным лицом.`,
    paySelf: method => `Оплата: вы выбрали оплату самостоятельно (${method}). Мы свяжемся с вами по поводу оплаты до начала курса.`,
    certificate: "Сертификат об окончании выдаётся, если вы посетили не менее 80% занятий и сдали обязательные работы.",
    questions: "Если у вас есть вопрос, ответьте на это письмо или посмотрите страницу вопросов:",
    enqSubject: "Мы получили ваше обращение | As Safinah",
    enqThanks: "Спасибо, что обратились в учебный центр менеджмента As Safinah. Мы получили ваше обращение.",
    answersIntro: "Возможно, вам помогут эти ответы со страницы вопросов:",
    answersOutro: "Если они не отвечают на ваш вопрос, просто ответьте на это письмо, и мы свяжемся с вами.",
    personal: "Сотрудник нашей команды ответит вам лично как можно скорее.",
    yourMessage: "Ваше сообщение",
    closing: "С уважением,",
    signature: "Учебный центр менеджмента As Safinah",
    automatic: "Это автоматический ответ.",
  },
};

const sponsorshipNote = {
  en: "Sponsorship: you asked to apply for sponsorship. Sponsorship is a separate application, and we will send you the sponsorship form.",
  ar: "الرعاية: طلبت التقدم للحصول على رعاية. الرعاية طلب منفصل، وسنرسل إليك نموذج طلب الرعاية.",
  tr: "Sponsorluk: sponsorluk için başvurmak istediğinizi belirttiniz. Sponsorluk ayrı bir başvurudur; size sponsorluk başvuru formunu göndereceğiz.",
  ru: "Спонсорство: вы указали, что хотите подать заявку на спонсорскую поддержку. Это отдельная заявка, мы пришлём вам её форму.",
};

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

// FAQ answers hold only <a href="#/route">label</a> links. Turn them into absolute links.
function answerText(answer, siteUrl) {
  return answer.replace(/<a href="(#\/[^"]*)">([^<]*)<\/a>/gu, (_, href, label) => `${label} (${siteUrl}${href})`).replace(/<[^>]*>/gu, "");
}
function answerHtml(answer, siteUrl) {
  const parts = [];
  let last = 0;
  for (const match of answer.matchAll(/<a href="(#\/[^"]*)">([^<]*)<\/a>/gu)) {
    parts.push(escapeHtml(answer.slice(last, match.index).replace(/<[^>]*>/gu, "")));
    parts.push(`<a href="${escapeHtml(siteUrl + match[1])}">${escapeHtml(match[2])}</a>`);
    last = match.index + match[0].length;
  }
  parts.push(escapeHtml(answer.slice(last).replace(/<[^>]*>/gu, "")));
  return parts.join("");
}

// Blocks: strings are paragraphs; { list } is a bullet list; { qa } is a question and answer; { quote } is quoted text.
function render(lang, subject, blocks, siteUrl) {
  const dir = lang === "ar" ? "rtl" : "ltr";
  const text = blocks.map(block => {
    if (typeof block === "string") return block;
    if (block.list) return block.list.map(item => `- ${item}`).join("\n");
    if (block.qa) return `${block.qa.question}\n${answerText(block.qa.answer, siteUrl)}`;
    if (block.quote) return `${block.label}:\n${block.quote.split("\n").map(line => `> ${line}`).join("\n")}`;
    if (block.link) return `${block.label} ${block.link}`;
    return "";
  }).join("\n\n");
  const body = blocks.map(block => {
    if (typeof block === "string") return `<p>${escapeHtml(block)}</p>`;
    if (block.list) return `<ul>${block.list.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
    if (block.qa) return `<p><strong>${escapeHtml(block.qa.question)}</strong><br>${answerHtml(block.qa.answer, siteUrl)}</p>`;
    if (block.quote) return `<p>${escapeHtml(block.label)}:</p><blockquote style="border-inline-start:3px solid #c9a24a;margin:0;padding:0 12px;color:#444">${escapeHtml(block.quote).replace(/\n/gu, "<br>")}</blockquote>`;
    if (block.link) return `<p>${escapeHtml(block.label)} <a href="${escapeHtml(block.link)}">${escapeHtml(block.link)}</a></p>`;
    return "";
  }).join("");
  const html = `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>` +
    `<body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#102330;max-width:620px">${body}</body></html>`;
  return { subject, text, html };
}

const pick = lang => (replyLanguages.includes(lang) ? lang : "en");
const cleanName = name => String(name ?? "").replace(/[\u0000-\u001f\u007f]/gu, " ").trim().slice(0, 120);

export function composeRegistration(record, siteUrl = defaultSiteUrl) {
  const lang = pick(record.lang);
  const c = copy[lang];
  const programme = programmes[record.programmeId]?.[lang] ?? programmes.management[lang];
  const payment = record.funding === "organisation"
    ? c.payOrg(cleanName(record.organisationName) || "—")
    : c.paySelf(methods[lang][record.paymentMethod] ?? methods[lang].other);
  const steps = [c.start, c.classes, payment];
  if (record.sponsorship) steps.push(sponsorshipNote[lang]);
  steps.push(c.certificate);
  const subject = c.regSubject(programme);
  return {
    lang,
    faqIds: [],
    needsBilal: false,
    ...render(lang, subject, [
      c.dear(cleanName(record.fullName)),
      c.regThanks(programme),
      `${c.next}:`,
      { list: steps },
      { label: c.questions, link: `${siteUrl}#/enquiries` },
      `${c.closing}\n${c.signature}`,
      c.automatic,
    ], siteUrl),
  };
}

export function composeEnquiry(record, siteUrl = defaultSiteUrl) {
  const lang = pick(record.lang);
  const c = copy[lang];
  const message = String(record.message ?? "").trim();
  const topic = Number.isInteger(record.topic) ? record.topic : topicOther;
  const answerable = answerableTopics.has(topic) && message.length <= longMessage;
  let faqIds = answerable ? matchFaq(message).slice(0, maxAnswers) : [];
  // A fees question with no clearer match gets the fee and payment answers.
  if (answerable && !faqIds.length && topic === topicFees) faqIds = [9, 12];
  const needsBilal = faqIds.length === 0;
  const blocks = [c.dear(cleanName(record.fullName)), c.enqThanks];
  if (faqIds.length) {
    blocks.push(c.answersIntro);
    for (const id of faqIds) blocks.push({ qa: faq[lang][id - 1] });
    blocks.push(c.answersOutro);
  } else {
    blocks.push(c.personal);
  }
  if (message) blocks.push({ label: c.yourMessage, quote: message });
  blocks.push(`${c.closing}\n${c.signature}`, c.automatic);
  return { lang, faqIds, needsBilal, ...render(lang, c.enqSubject, blocks, siteUrl) };
}

// One-day "Introduction to Management" seat bookings: programme_id management-intro-am (morning group)
// or management-intro-pm (afternoon group).
export const bookingProgrammeId = "management-intro";
export const bookingFee = "$10";
export const bookingHoldHours = 72; // 3 days to pay (Bilal, 21 Dec 2026)
const pendingBookingCopy = {
  en: "We received your booking request. The centre will check the group and confirm your place. Your three-day payment period starts after that confirmation. Do not pay yet.",
  ar: "تلقّينا طلب حجزك. سيتحقق المركز من توفر مكان في المجموعة ويؤكد حجزك. تبدأ مهلة الدفع البالغة ثلاثة أيام بعد هذا التأكيد. يُرجى عدم الدفع الآن.",
  tr: "Rezervasyon talebinizi aldık. Merkez gruptaki yer durumunu kontrol edip yerinizi onaylayacak. Üç günlük ödeme süresi bu onaydan sonra başlar. Henüz ödeme yapmayın.",
  ru: "Мы получили запрос на бронирование. Центр проверит наличие места и подтвердит его. Три дня на оплату начнутся после этого подтверждения. Пока не оплачивайте.",
};

// Intro day: Saturday 23 January 2027 at the centre, two groups of up to 15 (also in public.course_sessions).
const introDay = "2027-01-23T12:00:00Z";
export const bookingGroups = {
  morning: { start: "09:00", end: "11:30" },
  afternoon: { start: "13:30", end: "16:00" },
};
export function bookingGroup(value) {
  const v = String(value ?? "").trim().toLowerCase();
  if (["morning", "am", "1", `${bookingProgrammeId}-am`].includes(v)) return "morning";
  if (["afternoon", "pm", "2", `${bookingProgrammeId}-pm`].includes(v)) return "afternoon";
  return null;
}

const bookingCopy = {
  en: {
    name: "Introduction to Management (one-day course)",
    subject: ref => `Your seat booking ${ref} | As Safinah`,
    waitSubject: ref => `You are on the waiting list (${ref}) | As Safinah`,
    thanks: name => `Thank you for booking a seat on ${name} at As Safinah Management Training Centre.`,
    reference: ref => `Your booking number: ${ref}`,
    when: (date, group) => `When: ${date}, ${group}, at the As Safinah centre.`,
    groups: { morning: "morning group, 9:00 to 11:30 AM", afternoon: "afternoon group, 1:30 to 4:00 PM", none: "morning group 9:00 to 11:30 AM or afternoon group 1:30 to 4:00 PM" },
    pay: (fee, days, until) => `Your seat is held for ${days} days, until ${until}. To confirm it, pay the ${fee} booking fee by Sham Cash or in cash at the centre within that time, and quote your booking number. If we do not receive payment in time, the seat is released.`,
    waitlist: "All seats are currently taken, so you are on the waiting list. We will contact you if a seat becomes free. You do not need to pay anything now.",
    questions: "If you have a question, reply to this email or read our questions page:",
  },
  ar: {
    name: "مقدمة في الإدارة (دورة ليوم واحد)",
    subject: ref => `حجز مقعدك ${ref} | السفينة`,
    waitSubject: ref => `أنت على قائمة الانتظار (${ref}) | السفينة`,
    thanks: name => `شكراً لحجزك مقعداً في ${name} في مركز السفينة للتدريب الإداري.`,
    reference: ref => `رقم حجزك: ${ref}`,
    when: (date, group) => `الموعد: ${date}، ${group}، في مركز السفينة.`,
    groups: { morning: "المجموعة الصباحية من 9:00 حتى 11:30 صباحاً", afternoon: "المجموعة المسائية من 1:30 حتى 4:00 عصراً", none: "المجموعة الصباحية 9:00 إلى 11:30 صباحاً أو المسائية 1:30 إلى 4:00 عصراً" },
    pay: (fee, days, until) => `نحجز مقعدك لمدة ${days} أيام، حتى ${until}. لتأكيده، ادفع رسوم الحجز ${fee} عبر شام كاش أو نقداً في المركز خلال هذه المدة، واذكر رقم حجزك. إن لم يصلنا الدفع في الوقت المحدد، يُلغى حجز المقعد.`,
    waitlist: "جميع المقاعد محجوزة حالياً، لذلك أنت على قائمة الانتظار. سنتواصل معك إن توفر مقعد. لا تحتاج إلى دفع أي شيء الآن.",
    questions: "إن كان لديك سؤال، فردّ على هذه الرسالة أو اقرأ صفحة الأسئلة:",
  },
  tr: {
    name: "Yönetime Giriş (bir günlük kurs)",
    subject: ref => `Koltuk rezervasyonunuz ${ref} | As Safinah`,
    waitSubject: ref => `Bekleme listesindesiniz (${ref}) | As Safinah`,
    thanks: name => `As Safinah Yönetim Eğitim Merkezi ${name} için yer ayırttığınız için teşekkür ederiz.`,
    reference: ref => `Rezervasyon numaranız: ${ref}`,
    when: (date, group) => `Ne zaman: ${date}, ${group}, As Safinah merkezinde.`,
    groups: { morning: "sabah grubu, 09:00-11:30", afternoon: "öğleden sonra grubu, 13:30-16:00", none: "sabah grubu 09:00-11:30 veya öğleden sonra grubu 13:30-16:00" },
    pay: (fee, days, until) => `Koltuğunuz ${days} gün, ${until} tarihine kadar ayrıldı. Onaylamak için ${fee} rezervasyon ücretini bu süre içinde Sham Cash ile veya merkezde nakit olarak ödeyin ve rezervasyon numaranızı belirtin. Ödeme zamanında ulaşmazsa koltuk serbest bırakılır.`,
    waitlist: "Şu anda tüm koltuklar dolu, bu yüzden bekleme listesindesiniz. Bir yer açılırsa sizinle iletişime geçeceğiz. Şimdi bir ödeme yapmanız gerekmiyor.",
    questions: "Bir sorunuz varsa bu e-postayı yanıtlayın veya sorular sayfamıza bakın:",
  },
  ru: {
    name: "Введение в менеджмент (однодневный курс)",
    subject: ref => `Ваше бронирование места ${ref} | As Safinah`,
    waitSubject: ref => `Вы в листе ожидания (${ref}) | As Safinah`,
    thanks: name => `Спасибо, что забронировали место на курсе «${name}» в учебном центре менеджмента As Safinah.`,
    reference: ref => `Номер бронирования: ${ref}`,
    when: (date, group) => `Когда: ${date}, ${group}, в центре As Safinah.`,
    groups: { morning: "утренняя группа, 9:00–11:30", afternoon: "дневная группа, 13:30–16:00", none: "утренняя группа 9:00–11:30 или дневная группа 13:30–16:00" },
    pay: (fee, days, until) => `Место закреплено за вами на ${days} дня, до ${until}. Чтобы подтвердить его, оплатите взнос ${fee} через Sham Cash или наличными в центре в течение этого времени и укажите номер бронирования. Если оплата не поступит вовремя, место освободится.`,
    waitlist: "Сейчас все места заняты, поэтому вы в листе ожидания. Мы свяжемся с вами, если место освободится. Сейчас ничего платить не нужно.",
    questions: "Если у вас есть вопрос, ответьте на это письмо или посмотрите страницу вопросов:",
  },
};

const dateLocales = { en: "en-GB", ar: "ar", tr: "tr-TR", ru: "ru-RU" };

export function isBooking(record) {
  return typeof record?.programmeId === "string" && record.programmeId.startsWith(bookingProgrammeId);
}

export function bookingReference(record) {
  const ref = String(record.referenceCode ?? "").trim();
  return ref || `AS-${String(record.id ?? "").replace(/-/gu, "").slice(0, 8).toUpperCase()}`;
}

export function holdUntil(record, lang = "en") {
  const created = new Date(record.approvedAt ?? record.createdAt ?? Date.now());
  const base = Number.isNaN(created.getTime()) ? new Date() : created;
  const until = new Date(base.getTime() + bookingHoldHours * 3600 * 1000);
  return new Intl.DateTimeFormat(dateLocales[lang] ?? "en-GB", {
    dateStyle: "long", timeStyle: "short", timeZone: "Asia/Damascus",
  }).format(until);
}

export function introDate(lang = "en") {
  return new Intl.DateTimeFormat(dateLocales[lang] ?? "en-GB", { dateStyle: "full", timeZone: "Asia/Damascus" }).format(new Date(introDay));
}

export function composeBooking(record, siteUrl = defaultSiteUrl) {
  const lang = pick(record.lang);
  const c = copy[lang];
  const b = bookingCopy[lang];
  const ref = bookingReference(record);
  const subject = record.waitlisted ? b.waitSubject(ref) : b.subject(ref);
  return {
    lang,
    faqIds: [],
    needsBilal: false,
    ...render(lang, subject, [
      c.dear(cleanName(record.fullName)),
      b.thanks(b.name),
      b.reference(ref),
      b.when(introDate(lang), b.groups[bookingGroup(record.group || record.programmeId) ?? "none"]),
      record.waitlisted ? b.waitlist : record.decisionStatus === "approved"
        ? b.pay(bookingFee, bookingHoldHours / 24, holdUntil(record, lang)) : pendingBookingCopy[lang],
      { label: b.questions, link: `${siteUrl}#/enquiries` },
      `${c.closing}\n${c.signature}`,
      c.automatic,
    ], siteUrl),
  };
}

// Note to the centre for every seat booking. Always in English.
export function composeBookingAlert(record, adminUrl, held = false) {
  const ref = bookingReference(record);
  const group = bookingGroup(record.group || record.programmeId);
  const state = record.waitlisted ? "waiting list (no seat free)" : record.decisionStatus === "approved"
    ? `seat held ${bookingHoldHours / 24} days, until ${holdUntil(record, "en")} (Damascus time)`
    : "awaiting staff place approval; the 72-hour payment period has not started";
  const subject = `${record.waitlisted ? "Waiting list" : "New seat booking"} ${ref}: ${cleanName(record.fullName)}`;
  const lines = [
    `A new booking for ${bookingCopy.en.name}.`,
    `Booking number: ${ref}`,
    `Status: ${state}`,
    `Group: ${group ? bookingCopy.en.groups[group] : "not given"}`,
    `Name: ${cleanName(record.fullName)}`,
    `Email: ${record.email}`,
    record.phone ? `Phone: ${record.phone}` : null,
    record.telegramContact ? `Telegram: ${record.telegramContact}` : null,
    record.location ? `City and country: ${record.location}` : null,
    record.paymentMethod ? `Preferred payment method: ${record.paymentMethod}` : null,
    record.message ? `Question or note: ${record.message}` : null,
    record.createdAt ? `Submitted at: ${record.createdAt}` : null,
    record.consentAt ? `Consent recorded at: ${record.consentAt}` : null,
    `Language: ${pick(record.lang)}`,
    held ? null : record.waitlisted ? "They were told they are on the waiting list and need not pay now." : "They were asked to wait for staff approval before paying.",
    held ? null : "Reply to this email to write to them directly. Bookings are listed on the admin page:",
    held ? null : adminUrl,
  ].filter(line => line !== null);
  const text = lines.join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">` +
    lines.map(line => (line === adminUrl ? `<p><a href="${escapeHtml(adminUrl)}">${escapeHtml(adminUrl)}</a></p>` : `<p>${escapeHtml(line)}</p>`)).join("") +
    "</body></html>";
  return { subject, text, html };
}

// Short note to the centre when an enquiry needs a personal answer. Always in English.
export function composeAlert(record, reply, adminUrl, held = false) {
  const topic = topics.en[record.topic] ?? topics.en[topicOther];
  const subject = `Enquiry needs your reply: ${topic} from ${cleanName(record.fullName)}`;
  const lines = [
    "A new enquiry did not match the questions page, so it needs a personal reply from you.",
    `Name: ${cleanName(record.fullName)}`,
    `Email: ${record.email}`,
    record.phone ? `Phone: ${record.phone}` : null,
    `Topic: ${topic}`,
    `Language: ${reply.lang}`,
    "",
    "Message:",
    String(record.message ?? ""),
    "",
    held ? null : "They were sent an automatic confirmation saying we will reply personally.",
    "Reply to them directly from your email, then mark it answered on the admin page:",
    held ? null : adminUrl,
  ].filter(line => line !== null);
  const text = lines.join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">` +
    lines.map(line => (line === adminUrl ? `<p><a href="${escapeHtml(adminUrl)}">${escapeHtml(adminUrl)}</a></p>` : `<p>${escapeHtml(line).replace(/\n/gu, "<br>")}</p>`)).join("") +
    "</body></html>";
  return { subject, text, html };
}

// Note to the centre when a reply is held for approval: what came in, and the draft that will be sent
// once the centre presses "Approve and send" on the admin page. Always in English.
export function composeApprovalAlert(record, reply, adminUrl, base = null) {
  const subject = base ? `Approve reply: ${base.subject}` : `Approve reply to ${cleanName(record.fullName)}: ${reply.subject}`;
  const intro = base ? base.text.split("\n") : [`Name: ${cleanName(record.fullName)}`, `Email: ${record.email}`];
  const lines = [
    ...intro,
    "",
    "Nothing has been sent to them yet. This is the reply waiting for your approval:",
    `Subject: ${reply.subject}`,
  ];
  const after = ["Approve and send it, or reply to them yourself, on the admin page:", adminUrl];
  const text = [...lines, "", reply.text, "", ...after].join("\n");
  const para = line => (line === adminUrl ? `<p><a href="${escapeHtml(adminUrl)}">${escapeHtml(adminUrl)}</a></p>` : `<p>${escapeHtml(line).replace(/\n/gu, "<br>")}</p>`);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">` +
    lines.filter(Boolean).map(para).join("") +
    `<blockquote style="border-inline-start:3px solid #c9a24a;margin:0;padding:0 12px;color:#444" dir="${reply.lang === "ar" ? "rtl" : "ltr"}">${escapeHtml(reply.text).replace(/\n/gu, "<br>")}</blockquote>` +
    after.map(para).join("") + "</body></html>";
  return { subject, text, html };
}
