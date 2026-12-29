const programmeNames = {
  management: "Management",
  "management-intro-male-am": "Introduction to Management (Men, 09:00-11:30)",
  "management-intro-male-pm": "Introduction to Management (Men, 13:30-16:00)",
  "management-intro-female-am": "Introduction to Management (Women, 09:00-11:30)",
  "management-intro-female-pm": "Introduction to Management (Women, 13:30-16:00)",
  "management-intro-am": "Introduction to Management (morning 9:00-11:30)",
  "management-intro-pm": "Introduction to Management (afternoon 13:30-16:00)",
  leadership: "Leadership",
  engineering: "Engineering",
  "it-digital": "IT & Digital Transformation",
  education: "Education",
  languages: "Languages",
  research: "Research & Development",
};

export function applicantContactButtons(job) {
  const buttons = [];
  if (typeof job.phone === "string") {
    const raw = job.phone.trim();
    const number = raw.replace(/[\s().-]/g, "").replace(/^\+/, "");
    if (/^\+?[\d\s().-]+$/.test(raw) && /^[1-9]\d{6,14}$/.test(number)) {
      buttons.push([{ text: "Open WhatsApp", url: `https://wa.me/${number}` }]);
    }
  }
  if (typeof job.telegram_contact === "string") {
    const raw = job.telegram_contact.trim();
    const match = /^(?:@|https:\/\/t\.me\/)([A-Za-z0-9_]{5,32})\/?$/i.exec(raw);
    if (match) buttons.push([{ text: "Open Telegram", url: `https://t.me/${match[1]}` }]);
  }
  return buttons;
}

async function secretsMatch(expected, received) {
  if (!expected || expected.length < 32 || !received || received.length > 256) return false;
  const encode = new TextEncoder();
  const digest = async value => new Uint8Array(await crypto.subtle.digest("SHA-256", encode.encode(value)));
  const [left, right] = await Promise.all([digest(expected), digest(received)]);
  return left.reduce((difference, byte, index) => difference | (byte ^ right[index]), 0) === 0;
}

async function sendDelivery(job, config, fetchRequest) {
  if (typeof job.reference_code !== "string" || !/^AS-\d{4,}$/.test(job.reference_code)) {
    throw new Error("Application reference missing");
  }
  const course = programmeNames[job.programme_id] ?? job.programme_id;
  const oneDayBooking = /^management-intro-(?:(?:male|female)-)?(am|pm)$/.test(job.programme_id);
  const sessionDate = oneDayBooking && job.session_starts_at
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Damascus' })
      .format(new Date(job.session_starts_at)) : null;
  if (job.channel === "telegram") {
    const text = [
      oneDayBooking ? "New one-day booking request" : "New course application",
      `Reference: ${job.reference_code}`,
      `Full name: ${job.full_name}`, `Email: ${job.email}`, `Course: ${course}`,
      sessionDate ? `Session: ${sessionDate} (Damascus time)` : null,
      oneDayBooking && job.gender ? `Gender: ${job.gender}\nAge: ${job.age}` : null,
      job.phone ? `WhatsApp: ${job.phone}` : null,
      job.telegram_contact ? `Telegram: ${job.telegram_contact}` : null,
      oneDayBooking ? `City and country: ${job.location || 'Not provided'}` : null,
      oneDayBooking ? `Preferred payment: ${job.payment_method === 'sham-cash' ? 'Sham Cash' : 'Cash at the centre'}` : null,
      oneDayBooking ? `Status: ${job.waitlisted ? 'Waiting list' : 'Awaiting staff place approval'}` : null,
      oneDayBooking ? `Language: ${job.lang}` : null,
      oneDayBooking ? `Consent recorded at: ${job.consent_at}` : null,
      job.message ? `Message: ${job.message}` : null,
    ].filter(Boolean).join("\n");
    const buttons = [];
    if (/^\d+$/.test(config.telegramChatId)) {
      if (oneDayBooking && !job.waitlisted && job.place_approval_required === true) buttons.push([{ text: "Approve place", callback_data: `booking:approve:${job.reference_code}` }]);
      if (job.payment_available === true) buttons.push([{ text: "Confirm payment", callback_data: `payment:${job.reference_code}` }]);
      buttons.push([{ text: "Manage application", callback_data: `access:menu:${job.reference_code}` }]);
    }
    buttons.push(...applicantContactButtons(job));
    const response = await fetchRequest(`https://api.telegram.org/bot${config.telegramToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: config.telegramChatId,
        text,
        link_preview_options: { is_disabled: true },
        reply_markup: buttons.length ? { inline_keyboard: buttons } : undefined,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    return {
      delivered: response.ok && result.ok === true,
      retryAfter: Number.isInteger(result.parameters?.retry_after) ? result.parameters.retry_after : 0,
    };
  }

  const paymentStatus = job.channel === "sheets_payment" ? "Paid" : undefined;
  // Apps Script ContentService redirects its response to script.googleusercontent.com.
  const posted = await fetchRequest(config.sheetsUrl, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret: config.sheetsSecret, id: job.application_id, reference: job.reference_code, createdAt: job.created_at,
      fullName: job.full_name, email: job.email, course, paymentStatus,
      whatsapp: job.phone, telegram: job.telegram_contact, message: job.message,
      ...(job.channel === "sheets" && oneDayBooking
        ? { bookingType: "one_day", location: job.location, paymentMethod: job.payment_method,
            language: job.lang, consentAt: job.consent_at, waitlisted: job.waitlisted === true,
            sessionDate: job.session_starts_at, gender: job.gender, age: job.age } : {}),
    }),
    signal: AbortSignal.timeout(10000),
  });
  let response = posted;
  if (posted.status === 302 || posted.status === 303) {
    const location = new URL(posted.headers.get("Location") ?? "", config.sheetsUrl);
    if (location.origin !== "https://script.googleusercontent.com") throw new Error("Unexpected Sheets redirect");
    response = await fetchRequest(location, { redirect: "error", signal: AbortSignal.timeout(5000) });
  }
  if (!response.ok) return { delivered: false, retryAfter: 0 };
  const result = await response.json();
  const delivered = result.ok === true && result.reference === job.reference_code &&
    (paymentStatus === undefined || result.paymentStatus === paymentStatus);
  return { delivered, retryAfter: 0 };
}

export async function handleDelivery(request, config, fetchRequest = fetch) {
  if (request.method !== "POST") return Response.json({ error: "method_not_allowed" }, { status: 405 });
  if (!await secretsMatch(config.workerSecret, request.headers.get("x-delivery-secret"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!config.supabaseUrl || !config.serviceRoleKey || !config.telegramToken ||
      !config.telegramChatId || !config.sheetsSecret || config.sheetsSecret.length < 32 ||
      !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.sheetsUrl ?? "")) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  async function rpc(name, body) {
    const response = await fetchRequest(new URL(`/rest/v1/rpc/${name}`, config.supabaseUrl), {
      method: "POST",
      headers: {
        apikey: config.serviceRoleKey, Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("RPC error");
    return response.json();
  }

  try {
    const jobs = await rpc("claim_application_deliveries_with_payment_buttons", {});
    const results = await Promise.allSettled(jobs.map(async job => {
      let result;
      try {
        result = await sendDelivery(job, config, fetchRequest);
      } catch {
        result = { delivered: false, retryAfter: 0 };
      }
      const saved = await rpc("finish_application_delivery", {
        p_lease_token: job.lease_token, p_delivered: result.delivered, p_retry_after: result.retryAfter,
      });
      if (saved !== true) throw new Error("Lease lost");
      return result.delivered;
    }));
    const unconfirmed = results.filter(result => result.status === "rejected").length;
    const delivered = results.filter(result => result.status === "fulfilled" && result.value).length;
    return Response.json({ claimed: jobs.length, delivered, retrying: jobs.length - delivered, unconfirmed },
      { status: unconfirmed ? 503 : 200 });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
