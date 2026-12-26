import assert from "node:assert/strict";
import { test } from "node:test";
import { handlePaymentUpdate } from "../functions/confirm-telegram-payment/handler.js";

const config = {
  webhookSecret: "test-secret",
  supabaseUrl: "https://example.test",
  serviceRoleKey: "test-role",
  telegramToken: "test-telegram-token",
};
const command = "/confirm_payment AS-0005 100,05 SYP TEST-TX-01";
const message = {
  text: command,
  from: { id: 42 },
  chat: { id: 42, type: "private" },
};

function webhook(update, secret = config.webhookSecret) {
  return new Request("https://example.test/functions/v1/confirm-telegram-payment", {
    method: "POST",
    headers: { "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify(update),
  });
}

test("rejects unsigned requests and ignores groups, forwarded updates and inconsistent private IDs", async () => {
  const noFetch = () => assert.fail("The database must not receive this message");
  assert.equal((await handlePaymentUpdate(webhook({ message }, "bad-secret"), config, noFetch)).status, 403);
  for (const update of [
    { message: { ...message, chat: { id: 42, type: "group" } } },
    { message: { ...message, chat: { id: 41, type: "private" } } },
    { message: { ...message, forward_origin: { type: "user" } } },
    { edited_message: message },
  ]) {
    assert.equal((await handlePaymentUpdate(webhook(update), config, noFetch)).status, 204);
  }
});

test("the bot collects transfer details and asks for final approval before recording payment", async () => {
  const draftId = "10000000-0000-4000-8000-000000000001";
  const callback = data => ({
    callback_query: { id: "callback-1", data, from: message.from, message: { chat: message.chat } },
  });
  const confirmedSteps = [];
  const fetcher = async (url, init) => {
    const body = JSON.parse(init.body);
    if (String(url).endsWith("/answerCallbackQuery")) {
      assert.deepEqual(body, { callback_query_id: "callback-1" });
      return Response.json({ ok: true });
    }
    assert.equal(url.pathname, "/rest/v1/rpc/telegram_payment_step");
    assert.equal(body.p_telegram_user_id, 42);
    if (body.p_step === "open") {
      assert.equal(body.p_reference, "AS-0005");
      return Response.json({ status: "collect", draftId, reference: "AS-0005" });
    }
    if (body.p_step === "review") {
      assert.equal(body.p_draft_id, draftId);
      assert.equal(body.p_transaction_reference, "TEST-TX-01");
      if (body.p_amount_minor === 9900) return Response.json({ status: "quote_mismatch", reference: "AS-0005" });
      assert.equal(body.p_amount_minor, 10000);
      return Response.json({ status: "review", reference: "AS-0005", draftId, amountMinor: 10000, transaction: "TEST-TX-01" });
    }
    assert.equal(body.p_step, "confirm");
    assert.equal(body.p_draft_id, draftId);
    confirmedSteps.push(body.p_step);
    return Response.json({ status: "confirmed", reference: "AS-0005" });
  };

  const start = await handlePaymentUpdate(webhook(callback("payment:AS-0005")), config, fetcher);
  const prompt = await start.json();
  assert.equal(prompt.reply_markup.force_reply, true);
  const details = amount => ({ message: { ...message, text: `${amount} TEST-TX-01`,
    reply_to_message: { from: { is_bot: true }, text: prompt.text } } });
  const wrong = await handlePaymentUpdate(webhook(details("99")), config, fetcher);
  assert.match((await wrong.json()).text, /не совпадает/);
  const candidate = await handlePaymentUpdate(webhook(details("100.00")), config, fetcher);
  const review = await candidate.json();
  assert.match(review.text, /AS-0005[\s\S]*100\.00 SYP[\s\S]*TEST-TX-01/);
  assert.equal(confirmedSteps.length, 0);
  const approve = review.reply_markup.inline_keyboard[0][0].callback_data;
  const result = await handlePaymentUpdate(webhook(callback(approve)), config, fetcher);
  assert.match((await result.json()).text, /Оплата подтверждена/);
  assert.deepEqual(confirmedSteps, ["confirm"]);
});

test("converts a decimal amount to minor units and takes the actor from Telegram", async () => {
  const response = await handlePaymentUpdate(webhook({ message }), config, (url, request) => {
    assert.equal(url.pathname, "/rest/v1/rpc/confirm_sham_cash_payment");
    assert.deepEqual(JSON.parse(request.body), {
      p_telegram_user_id: 42,
      p_reference: "AS-0005",
      p_amount_minor: 10005,
      p_currency: "SYP",
      p_transaction_reference: "TEST-TX-01",
    });
    return Response.json("confirmed");
  });
  assert.deepEqual(await response.json(), {
    method: "sendMessage", chat_id: 42, text: "AS-0005 — Оплата подтверждена.",
  });
});

test("handles invalid amounts, forbidden users and retryable database failures", async () => {
  const invalid = { message: { ...message, text: command.replace("100,05", "100.005") } };
  const usageResponse = await handlePaymentUpdate(webhook(invalid), config, () => assert.fail("Invalid command"));
  assert.match((await usageResponse.json()).text, /\/confirm_payment/);
  const denied = await handlePaymentUpdate(webhook({ message }), config, () => Response.json("forbidden"));
  assert.equal(denied.status, 204);
  const failure = await handlePaymentUpdate(webhook({ message }), config, () => Response.json({}, { status: 503 }));
  assert.equal(failure.status, 502);
});

test("one-day place approval starts the 72-hour hold", async () => {
  const callback = data => ({ callback_query: {
    id: "intro-approval", data, from: message.from, message: { chat: message.chat },
  } });
  const fetcher = async url => {
    if (String(url).endsWith("/answerCallbackQuery")) return Response.json({ ok: true });
    assert.equal(url.pathname, "/rest/v1/rpc/approve_intro_place");
    return Response.json("approved");
  };
  const result = await handlePaymentUpdate(webhook(callback("booking:approve-ok:AS-0005")), config, fetcher);
  assert.match((await result.json()).text, /72-hour hold starts now/);
});


test("one-day payment commands record the verified method and currency", async () => {
  for (const [command, method] of [["/confirm_intro", "sham_cash"], ["/confirm_intro_cash", "cash"]]) {
    const result = await handlePaymentUpdate(webhook({ message: {
      ...message, text: command + " AS-0005 10 USD RECEIPT-1",
    } }), config, async (url, init) => {
      assert.equal(url.pathname, "/rest/v1/rpc/confirm_intro_payment");
      const body = JSON.parse(init.body);
      assert.equal(body.p_method, method);
      assert.equal(body.p_amount_minor, 1000);
      assert.equal(body.p_currency, "USD");
      return Response.json("confirmed");
    });
    assert.equal(result.status, 200);
  }
});
