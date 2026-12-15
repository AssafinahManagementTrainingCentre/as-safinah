const programmeIds = new Set([
  "management", "leadership", "engineering", "it-digital", "education", "languages", "research",
]);
const maxBodyBytes = 8192;

function paymentInstructions(quote, config) {
  const recipient = config.shamCashRecipient?.trim();
  const mode = config.shamCashMode?.trim();
  if (!recipient || recipient.length > 160 || /[\u0000-\u001f\u007f]/u.test(recipient) ||
      !["test", "live"].includes(mode) || quote?.currency !== "SYP" ||
      typeof quote.amountMinor !== "string" || !/^[1-9]\d{0,13}$/.test(quote.amountMinor)) {
    return undefined;
  }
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
  if (email.length > 254 || !/^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/u.test(email)) return null;
  if (Array.from(message).length > 1000 || message.includes("\0") || !programmeIds.has(data.programmeId)) return null;
  if (!token || token.length > 2048) return null;
  return { fullName, email, message, token, programmeId: data.programmeId };
}

export async function handleApplication(request, config, fetchRequest = fetch) {
  const origin = config.origin?.trim().replace(/\/$/, "");
  const turnstileSecret = config.turnstileSecret?.trim();
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
  if (!origin || !turnstileSecret || !config.supabaseUrl || !config.serviceRoleKey) {
    return reply(503, { error: "unavailable" });
  }
  if (request.headers.get("Origin") !== origin) return reply(403, { error: "origin_not_allowed" });
  headers["Access-Control-Allow-Origin"] = origin;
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
      body: new URLSearchParams({ secret: turnstileSecret, response: application.token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!verification.ok) return reply(503, { error: "unavailable" });
    const challenge = await verification.json();
    if (challenge.success !== true || challenge.hostname !== new URL(origin).hostname ||
        challenge.action !== "student-application") {
      return reply(403, { error: "challenge_failed" });
    }

    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(application.token));
    const challengeHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const stored = await fetchRequest(new URL("/rest/v1/rpc/record_application_with_reference", config.supabaseUrl), {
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
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!stored.ok) return reply(503, { error: "unavailable" });
    const saved = await stored.json();
    if (saved === null) return reply(429, { error: "submission_limited" });
    if (!saved || typeof saved.id !== "string" || !saved.id ||
        typeof saved.reference !== "string" || !/^AS-\d{4,}$/.test(saved.reference)) {
      return reply(503, { error: "unavailable" });
    }
    return reply(201, { id: saved.id, reference: saved.reference, payment: paymentInstructions(saved.payment_quote, config) });
  } catch {
    return reply(503, { error: "unavailable" });
  }
}
