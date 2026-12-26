import { accessCallback, accessCommand, studentAccessAction } from "./student-access.js";

const usage = "After verifying the Sham Cash transfer, send /confirm_payment AS-0001 100.00 SYP TRANSFER_ID.";
const detailsUsage = "Reply with the amount received in SYP and the transfer ID, separated by a space. Example: 100.00 TEST-01";
const draftToken = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const startButton = /^payment:(AS-\d{4,19})$/;
const confirmButton = new RegExp(`^payment-ok:(${draftToken})$`);
const approvePlaceButton = /^booking:approve:(AS-\d{4,19})$/;
const approvePlaceConfirmButton = /^booking:approve-ok:(AS-\d{4,19})$/;
const detailsPrompt = new RegExp(`\n(?:Request ID|Код запроса): (${draftToken})$`);
const replies = new Map([
  ["not_required", "This reference is not a one-day booking."],
  ["booking_expired", "The 72-hour one-day seat hold has expired. Do not confirm this payment; contact the student about a new booking."],
  ["confirmed", "Payment confirmed."],
  ["already_confirmed", "This transfer has already been confirmed for this application."],
  ["already_paid", "A different payment has already been confirmed for this application."],
  ["not_found", "Application not found."],
  ["not_ready", "Approve the application and set the amount and currency before confirming payment."],
  ["quote_mismatch", "The amount or currency does not match the application."],
  ["duplicate_transfer", "This transfer ID has already been used."],
  ["invalid", usage],
  ["expired", "This request has expired. Select Confirm payment under the application again."],
  ["invalid_details", detailsUsage],
  ["review_locked", "The payment is ready for confirmation. Reopen the application to change the details."],
]);

function matchesSecret(actual, expected) {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

function reply(chatId, text, options = {}) {
  return Response.json({ method: "sendMessage", chat_id: chatId, text, ...options });
}

function collectDetails(chatId, text, draftId) {
  return reply(chatId, `${text}\n${detailsUsage}\nRequest ID: ${draftId}`, { reply_markup: { force_reply: true } });
}

function minorUnits(amount) {
  const decimal = /^(\d{1,12})(?:[.,](\d{1,2}))?$/.exec(amount || "");
  return decimal ? Number(decimal[1]) * 100 + Number((decimal[2] || "").padEnd(2, "0")) : 0;
}

function privateOperator(chat, from) {
  return chat?.type === "private" && Number.isSafeInteger(from?.id) && from.id > 0 &&
    !from.is_bot && chat.id === from.id;
}

async function acknowledgeButton(callbackId, telegramToken, fetcher) {
  // A retry may reach Telegram after the callback expires. The payment result still needs to be shown.
  try {
    await fetcher(`https://api.telegram.org/bot${telegramToken}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: callbackId }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {}
}

function paymentStepReply(chatId, step, draftId) {
  if (step?.status === "forbidden") return new Response(null, { status: 204 });
  if (step?.status === "collect") return collectDetails(chatId, `Application ${step.reference}`, step.draftId);
  if (step?.status === "review") {
    const amount = (step.amountMinor / 100).toFixed(2);
    return reply(chatId, `Confirm payment for application ${step.reference}?\nAmount: ${amount} SYP\nTransfer ID: ${step.transaction}`, {
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: "Yes, confirm", callback_data: `payment-ok:${step.draftId}` }]] },
    });
  }
  const text = replies.get(step?.status);
  if (!text) return new Response(null, { status: 502 });
  const detail = step.reference ? `${step.reference} — ${text}` : text;
  if (draftId && ["quote_mismatch", "duplicate_transfer"].includes(step.status)) return collectDetails(chatId, detail, draftId);
  return reply(chatId, detail);
}

export async function handlePaymentUpdate(request, config, fetcher = fetch) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const { webhookSecret, supabaseUrl, serviceRoleKey } = config;
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) return new Response(null, { status: 503 });
  const providedSecret = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!matchesSecret(providedSecret, webhookSecret)) return new Response(null, { status: 403 });

  const update = await request.json().catch(() => null);
  async function rpc(name, body) {
    const result = await fetcher(new URL(`/rest/v1/rpc/${name}`, supabaseUrl), {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) throw new Error("Telegram RPC unavailable");
    return result.json();
  }

  async function accessReply(chatId, action) {
    const view = await studentAccessAction(action, {
      userId: chatId, updateId: update.update_id, secret: webhookSecret, rpc,
    });
    return reply(chatId, view.text, view.buttons?.length ? { reply_markup: { inline_keyboard: view.buttons } } : {});
  }

  try {
    const callback = update?.callback_query;
    if (callback) {
      const chat = callback.message?.chat;
      if (!privateOperator(chat, callback.from) || typeof callback.id !== "string" || typeof callback.data !== "string") {
        return new Response(null, { status: 204 });
      }
      const reference = startButton.exec(callback.data)?.[1];
      const draftId = confirmButton.exec(callback.data)?.[1];
      const placeReference = approvePlaceButton.exec(callback.data)?.[1];
      const confirmedPlaceReference = approvePlaceConfirmButton.exec(callback.data)?.[1];
      const access = accessCallback(callback.data);
      if (!reference && !draftId && !access && !placeReference && !confirmedPlaceReference) return new Response(null, { status: 204 });
      if (!config.telegramToken) return new Response(null, { status: 503 });
      if (placeReference) {
        await acknowledgeButton(callback.id, config.telegramToken, fetcher);
        return reply(chat.id, `Approve a place for application ${placeReference}? This starts the 72-hour payment period.`, {
          reply_markup: { inline_keyboard: [[{ text: "Yes, approve place", callback_data: `booking:approve-ok:${placeReference}` }]] },
        });
      }
      if (confirmedPlaceReference) {
        const [status] = await Promise.all([
          rpc("approve_intro_place", { p_telegram_user_id: callback.from.id, p_reference: confirmedPlaceReference }),
          acknowledgeButton(callback.id, config.telegramToken, fetcher),
        ]);
        if (status === 'forbidden') return new Response(null, { status: 204 });
        if (status === 'already_approved') return reply(chat.id, confirmedPlaceReference + ': already approved. The original deadline still applies.');
        if (status === 'approved') {
          return reply(chat.id, `${confirmedPlaceReference}: one-day place approved. The 72-hour hold starts now. Send the student the $10 payment instructions manually. After verifying the transfer, use /confirm_intro ${confirmedPlaceReference} 10 USD TRANSFER_ID or /confirm_intro_cash ${confirmedPlaceReference} 10 USD RECEIPT_ID for cash. No full-course materials are unlocked.`);
        }
        return reply(chat.id, `${confirmedPlaceReference}: place approval failed (${status}).`);
      }
      if (access) {
        const [response] = await Promise.all([
          accessReply(chat.id, access),
          acknowledgeButton(callback.id, config.telegramToken, fetcher),
        ]);
        return response;
      }
      const [step] = await Promise.all([
        rpc("telegram_payment_step", {
          p_telegram_user_id: callback.from.id,
          ...(reference ? { p_step: "open", p_reference: reference } : { p_step: "confirm", p_draft_id: draftId }),
        }),
        acknowledgeButton(callback.id, config.telegramToken, fetcher),
      ]);
      return paymentStepReply(chat.id, step);
    }

    const message = update?.message;
    if (!privateOperator(message?.chat, message?.from) || message.forward_origin || typeof message.text !== "string") {
      return new Response(null, { status: 204 });
    }
    const userId = message.from.id;
    const chatId = message.chat.id;
    const tokens = message.text.trim().split(/\s+/);
    const access = accessCommand(tokens);
    if (access) return await accessReply(chatId, access);
    const prompt = message.reply_to_message;
    const draftId = prompt?.from?.is_bot && typeof prompt.text === "string" ? detailsPrompt.exec(prompt.text)?.[1] : undefined;
    if (draftId) {
      const [amount, transaction, extra] = tokens;
      const step = await rpc("telegram_payment_step", {
        p_telegram_user_id: userId,
        p_step: "review",
        p_draft_id: draftId,
        p_amount_minor: minorUnits(amount),
        p_transaction_reference: extra === undefined ? transaction : null,
      });
      if (step?.status === "invalid_details") return collectDetails(chatId, "Check the format of the payment details.", draftId);
      return paymentStepReply(chatId, step, draftId);
    }

    const [command, reference, amount, currency, transaction, extra] = tokens;
    if (command !== "/confirm_payment" && command !== "/confirm_intro" && command !== "/confirm_intro_cash") return new Response(null, { status: 204 });
    const minor = minorUnits(amount);
    if (extra !== undefined || !/^AS-\d{4,19}$/.test(reference || "") ||
        minor === 0 || !['SYP', 'USD'].includes(currency) || !/^[!-~]{1,120}$/.test(transaction || "")) {
      return reply(chatId, usage);
    }
    const intro = command !== "/confirm_payment";
    const status = await rpc(intro ? "confirm_intro_payment" : "confirm_sham_cash_payment", {
      p_telegram_user_id: userId, p_reference: reference, p_amount_minor: minor,
      p_currency: currency,
      p_transaction_reference: transaction,
      ...(intro ? { p_method: command === "/confirm_intro_cash" ? "cash" : "sham_cash" } : {}),
    });
    return paymentStepReply(chatId, { status, reference });
  } catch {
    // A non-success response allows Telegram to retry transient failures.
  }
  return new Response(null, { status: 502 });
}
