// Sends the automatic replies waiting in public.reply_queue.
// Called every minute by pg_cron (see migration 20261214000600_create_reply_queue.sql) and safe to call more often:
// rows are claimed in the database, so two runs never send the same reply.
import { composeAlert, composeApprovalAlert, composeBooking, composeBookingAlert, composeEnquiry, composeRegistration, defaultSiteUrl, isBooking } from "./compose.js";
import { topics } from "../_shared/faq-copy.js";

const batchSize = 10;
const emailPattern = /^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/u;

const text = (value, max = 2000) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// Enquiry forms may store the topic as its list number or as its label in any language.
export function topicIndex(value) {
  if (Number.isInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/u.test(value.trim())) return Number(value.trim());
  const label = text(value).toLocaleLowerCase();
  for (const list of Object.values(topics)) {
    const index = list.findIndex(item => item.toLocaleLowerCase() === label);
    if (index >= 0) return index;
  }
  return 5;
}

// The queue keeps a copy of the source row (to_jsonb(new)); read it whatever the column names.
export function readPayload(kind, payload) {
  const p = payload ?? {};
  const common = {
    fullName: text(p.full_name ?? p.fullName ?? p.name, 120),
    email: text(p.email, 254).toLowerCase(),
    lang: text(p.lang ?? p.language, 5) || "en",
  };
  if (kind === "registration") {
    return {
      ...common,
      programmeId: text(p.programme_id ?? p.programmeId ?? p.course_id, 40) || "management",
      funding: text(p.funding_route ?? p.funding, 20),
      organisationName: text(p.organisation_name ?? p.organisationName, 160),
      paymentMethod: text(p.payment_method ?? p.paymentMethod, 20),
      sponsorship: p.sponsorship_requested === true || p.sponsorship === true,
      id: text(p.id, 64),
      referenceCode: text(p.reference_code ?? p.referenceCode, 32),
      createdAt: text(p.created_at ?? p.createdAt, 40),
      phone: text(p.phone, 40),
      telegramContact: text(p.telegram_contact ?? p.telegramContact, 120),
      location: text(p.location, 120),
      message: text(p.message, 1000),
      consentAt: text(p.consent_at ?? p.consentAt, 40),
      decisionStatus: text(p.decision_status ?? p.decisionStatus, 30),
      approvedAt: text(p.intro_approved_at ?? p.introApprovedAt, 40),
      holdExpiresAt: text(p.intro_hold_expires_at ?? p.introHoldExpiresAt, 40),
      waitlisted: p.waitlisted === true,
      group: text(p.session_group ?? p.intro_group ?? p.booking_group ?? p.group ?? p.time_slot, 20),
    };
  }
  return {
    ...common,
    phone: text(p.phone, 40),
    topic: topicIndex(p.topic ?? p.topic_index ?? p.subject),
    message: text(p.message ?? p.body, 2000),
  };
}

export async function handleSendReplies(request, config, deps) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
  if (!config.supabaseUrl || !config.serviceRoleKey || !config.smtpReady) return reply(503, { error: "unavailable" });

  const siteUrl = config.siteUrl || defaultSiteUrl;
  const settings = await deps.rpc("reply_settings_for_sender", {});
  const rows = await deps.rpc("claim_replies", { p_limit: batchSize });
  const results = { sent: 0, held: 0, failed: 0, needsReply: 0 };

  for (const row of rows ?? []) {
    const record = readPayload(row.kind, row.payload);
    let composed = null;
    try {
      if (!emailPattern.test(record.email)) throw new Error("invalid_email");
      const booking = row.kind === "registration" && isBooking(record);
      composed = booking ? composeBooking(record, siteUrl)
        : row.kind === "registration" ? composeRegistration(record, siteUrl) : composeEnquiry(record, siteUrl);
      const adminUrl = `${siteUrl}#/admin`;
      // Bilal approves every reply before it goes to a student (21 Dec 2026). A new reply is kept as a draft
      // and the centre gets an email with the draft; "Approve and send" on the admin page releases it.
      if (settings?.require_approval !== false && row.approval !== "approved") {
        await deps.rpc("hold_reply", {
          p_id: row.id, p_subject: composed.subject, p_body: composed.text,
          p_faq_ids: composed.faqIds, p_needs_reply: composed.needsBilal,
        });
        results.held += 1;
        if (settings?.alert_email) {
          try {
            const base = booking ? composeBookingAlert(record, adminUrl, true)
              : composed.needsBilal ? composeAlert(record, composed, adminUrl, true) : null;
            const alert = composeApprovalAlert(record, composed, adminUrl, base);
            await deps.sendMail({ to: settings.alert_email, subject: alert.subject, text: alert.text, html: alert.html, replyTo: record.email });
          } catch {
            /* The draft still shows on the admin page. */
          }
        }
        continue;
      }
      // Until Bilal switches replies on, every email goes to the test address instead of the student.
      const live = settings?.live === true;
      const to = live ? record.email : settings?.test_recipient;
      if (!to) throw new Error("no_test_recipient");
      const subject = live ? composed.subject : `[TEST for ${record.email}] ${composed.subject}`;
      await deps.sendMail({ to, subject, text: composed.text, html: composed.html, replyTo: settings?.reply_to });
      // An approved reply already alerted the centre when it was drafted.
      const alertFor = row.approval === "approved" ? null
        : booking ? () => composeBookingAlert(record, adminUrl)
        : composed.needsBilal ? () => composeAlert(record, composed, adminUrl) : null;
      if (alertFor && settings?.alert_email) {
        // The student's email is already sent, so a failed alert must not make the row retry.
        // The enquiry still shows as waiting on the admin page.
        try {
          const alert = alertFor();
          await deps.sendMail({ to: settings.alert_email, subject: alert.subject, text: alert.text, html: alert.html, replyTo: record.email });
        } catch {
          /* Reported on the admin page instead. */
        }
      }
      await deps.rpc("finish_reply", {
        p_id: row.id, p_ok: true, p_to: to, p_subject: subject, p_body: composed.text,
        p_faq_ids: composed.faqIds, p_needs_reply: composed.needsBilal, p_error: null,
      });
      results.sent += 1;
      if (composed.needsBilal) results.needsReply += 1;
    } catch (error) {
      await deps.rpc("finish_reply", {
        p_id: row.id, p_ok: false, p_to: null, p_subject: composed?.subject ?? null, p_body: null,
        p_faq_ids: composed?.faqIds ?? [], p_needs_reply: true, p_error: String(error?.message ?? error).slice(0, 300),
      });
      results.failed += 1;
    }
  }
  return reply(200, results);
}

// Calls a Postgres function through the REST API with the service role.
export function restRpc(config, fetchRequest = fetch) {
  return async (name, args) => {
    const response = await fetchRequest(new URL(`/rest/v1/rpc/${name}`, config.supabaseUrl), {
      method: "POST",
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`rpc_${name}_${response.status}`);
    const body = await response.text();
    return body ? JSON.parse(body) : null;
  };
}
