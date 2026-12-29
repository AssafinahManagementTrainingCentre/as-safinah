const programmeIds = new Set(["management", "management-intro-am", "management-intro-pm", "management-intro-male-am", "management-intro-male-pm", "management-intro-female-am", "management-intro-female-pm", "leadership", "engineering", "it-digital", "education", "languages", "research"]);
const languages = new Set(["en", "ar", "tr", "ru"]);
const fundingRoutes = new Set(["organisation", "self"]);
const paymentMethods = new Set(["bank-transfer", "cash", "card-at-centre", "other", "sham-cash"]);
const emailPattern = /^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/u;
const controlPattern = /[\u0000-\u001f\u007f]/u;
const maxBodyBytes = 16384;
// Sham Cash holds Syrian pounds and US dollars.
const paymentCurrencies = new Set(["SYP", "USD"]);
// Courses with a limited number of seats: a booking past the limit joins the waiting list.
const seatedCourses = new Set(["management-intro-am", "management-intro-pm", "management-intro-male-am", "management-intro-male-pm", "management-intro-female-am", "management-intro-female-pm"]);

function paymentInstructions(quote, config) {
  const recipient = config.shamCashRecipient?.trim();
  const mode = config.shamCashMode?.trim();
  if (!recipient || recipient.length > 160 || controlPattern.test(recipient) ||
      !["test", "live"].includes(mode) || !paymentCurrencies.has(quote?.currency) ||
      typeof quote.amountMinor !== "string" || !/^[1-9]\d{0,13}$/.test(quote.amountMinor)) return undefined;
  return { amountMinor: Number(quote.amountMinor), currency: quote.currency, recipient, test: mode === "test" };
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) return null;
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => {});
  }
}

function validateApplication(data) {
  if (!data || typeof data !== "object" || data.consent !== true) return null;
  const fullName = typeof data.fullName === "string" ? data.fullName.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  const token = typeof data.turnstileToken === "string" ? data.turnstileToken : "";
  if (!fullName || Array.from(fullName).length > 120 || /[\u0000-\u001f\u007f]/u.test(fullName)) return null;
  if (email.length > 254 || !emailPattern.test(email)) return null;
  if (Array.from(message).length > 1000 || message.includes("\0") || !programmeIds.has(data.programmeId)) return null;
  if (!token || token.length > 2048) return null;
  const payment = validatePayment(data);
  const phone = line(data.phone, 40);
  const telegramContact = line(data.telegramContact, 120);
  const location = line(data.location, 120);
  if (seatedCourses.has(data.programmeId) &&
      (!["male", "female"].includes(data.gender) || !Number.isSafeInteger(data.age) || data.age < 18)) {
    return null;
  }
  if (/^management-intro-(male|female)-/.test(data.programmeId)) {
    if (!payment || !data.programmeId.startsWith('management-intro-' + data.gender + '-') ||
        payment.funding !== 'self' || !['cash', 'sham-cash'].includes(payment.paymentMethod) ||
        !/^(Professional|Student: .+)$/.test(message)) return null;
  }
  const lang = data.lang === undefined ? "en" : data.lang;
  if (!payment || phone === undefined || telegramContact === undefined || location === undefined || !languages.has(lang)) return null;
  // Requests from an already-open older form may omit this field during rollout.
  if (Object.hasOwn(data, "telegramContact") && !phone && !telegramContact) return null;
  return { fullName, email, message, token, programmeId: data.programmeId, payment, phone, telegramContact, location, lang,
    age: data.age, gender: data.gender };
}

// One line of optional text: absent or empty becomes null; too long or with control characters is invalid.
function line(value, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (Array.from(text).length > max || controlPattern.test(text)) return undefined;
  return text || null;
}

// Paid course: charged to the student's organisation, or self-funded with a chosen payment method.
// Sponsorship (part or full fee) is only a request flag; its application is handled separately.
// Card or bank details are never accepted; only the chosen method is recorded.
function validatePayment(data) {
  if (!fundingRoutes.has(data.funding)) return null;
  const note = typeof data.paymentNote === "string" ? data.paymentNote.trim() : data.paymentNote ?? "";
  if (typeof note !== "string" || Array.from(note).length > 500 || note.includes("\0")) return null;
  const payment = {
    funding: data.funding,
    organisationName: line(data.organisationName, 160),
    billingContact: line(data.billingContact, 120),
    billingEmail: line(typeof data.billingEmail === "string" ? data.billingEmail.toLowerCase() : data.billingEmail, 254),
    billingReference: line(data.billingReference, 80),
    paymentMethod: data.paymentMethod ?? null,
    paymentNote: note || null,
  };
  if (Object.values(payment).includes(undefined)) return null;
  if (data.sponsorship !== undefined && typeof data.sponsorship !== "boolean") return null;
  payment.sponsorship = data.sponsorship === true;
  const organisationFields = [payment.organisationName, payment.billingContact, payment.billingEmail, payment.billingReference];
  if (payment.funding === "organisation") {
    if (!payment.organisationName || !payment.billingContact || !emailPattern.test(payment.billingEmail ?? "")) return null;
    if (payment.paymentMethod !== null) return null;
  } else if (organisationFields.some(value => value !== null) || !paymentMethods.has(payment.paymentMethod)) {
    return null;
  }
  return payment;
}

export async function handleApplication(request, config, fetchRequest = fetch) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
  if (!config.origin || !config.turnstileSecret || !config.supabaseUrl || !config.serviceRoleKey) {
    return reply(503, { error: "unavailable" });
  }
  if (request.headers.get("Origin") !== config.origin) return reply(403, { error: "origin_not_allowed" });
  headers["Access-Control-Allow-Origin"] = config.origin;
  headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
  headers["Access-Control-Allow-Headers"] = "content-type";

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return reply(415, { error: "expected_json" });

  const application = validateApplication(await readBody(request));
  if (!application) return reply(400, { error: "invalid_application" });

  try {
    const verification = await fetchRequest("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: config.turnstileSecret, response: application.token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!verification.ok) return reply(503, { error: "unavailable" });
    const challenge = await verification.json();
    if (challenge.success !== true || challenge.hostname !== new URL(config.origin).hostname ||
        challenge.action !== "student-application") {
      return reply(403, { error: "challenge_failed" });
    }

    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(application.token));
    const challengeHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const intro = seatedCourses.has(application.programmeId);
    const rpc = intro ? "submit_intro_ticket" : "submit_verified_enrolment_with_contacts";
    const stored = await fetchRequest(new URL("/rest/v1/rpc/" + rpc, config.supabaseUrl), {
      method: "POST",
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_full_name: application.fullName,
        p_email: application.email,
        p_programme_id: application.programmeId,
        p_message: application.message,
        p_challenge_hash: challengeHash,
        p_funding_route: application.payment.funding,
        p_organisation_name: application.payment.organisationName,
        p_billing_contact: application.payment.billingContact,
        p_billing_email: application.payment.billingEmail,
        p_billing_reference: application.payment.billingReference,
        p_sponsorship_requested: application.payment.sponsorship,
        p_payment_method: application.payment.paymentMethod,
        p_payment_note: application.payment.paymentNote,
        p_lang: application.lang,
        p_phone: application.phone,
        p_telegram_contact: application.telegramContact,
        p_location: application.location,
        ...(intro ? { p_age: application.age, p_gender: application.gender } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!stored.ok) return reply(503, { error: "unavailable" });
    const saved = await stored.json();
    if (saved === null) return reply(429, { error: "submission_limited" });
    if (typeof saved.id !== "string" || !saved.id || typeof saved.reference !== "string" ||
        !/^AS-\d{4,}$/.test(saved.reference)) return reply(503, { error: "unavailable" });
    const body = { id: saved.id, reference: saved.reference,
      payment: intro
        ? undefined : paymentInstructions(saved.payment_quote, config) };
    if (seatedCourses.has(application.programmeId)) body.waitlisted = saved.waitlisted === true;
    return reply(201, body);
  } catch {
    return reply(503, { error: "unavailable" });
  }
}
