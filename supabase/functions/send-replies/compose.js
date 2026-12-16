// Builds the automatic reply for one registration or enquiry. Pure functions: no network, no database.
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

// Short note to the centre when an enquiry needs a personal answer. Always in English.
export function composeAlert(record, reply, adminUrl) {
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
    "They were sent an automatic confirmation saying we will reply personally.",
    "Reply to them directly from your email, then mark it answered on the admin page:",
    adminUrl,
  ].filter(line => line !== null);
  const text = lines.join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">` +
    lines.map(line => (line === adminUrl ? `<p><a href="${escapeHtml(adminUrl)}">${escapeHtml(adminUrl)}</a></p>` : `<p>${escapeHtml(line).replace(/\n/gu, "<br>")}</p>`)).join("") +
    "</body></html>";
  return { subject, text, html };
}
