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
  assert.match((await wrong.json()).text, /does not match/);
  const candidate = await handlePaymentUpdate(webhook(details("100.00")), config, fetcher);
  const review = await candidate.json();
  assert.match(review.text, /AS-0005[\s\S]*100\.00 SYP[\s\S]*TEST-TX-01/);
  assert.equal(confirmedSteps.length, 0);
  const approve = review.reply_markup.inline_keyboard[0][0].callback_data;
  const result = await handlePaymentUpdate(webhook(callback(approve)), config, fetcher);
  assert.match((await result.json()).text, /Payment confirmed/);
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
    method: "sendMessage", chat_id: 42, text: "AS-0005 — Payment confirmed.",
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

test("email link opens the booking without approving it or exposing it to other users", async () => {
  const update = { message: { ...message, text: "/start booking_AS-0005" } };
  const open = status => handlePaymentUpdate(webhook(update), config, async (url, init) => {
    assert.equal(url.pathname, "/rest/v1/rpc/open_telegram_intro_booking");
    assert.deepEqual(JSON.parse(init.body), { p_telegram_user_id: 42, p_reference: "AS-0005" });
    return Response.json({ status, method: "cash" });
  });
  const pending = await (await open("pending")).json();
  assert.equal(pending.reply_markup.inline_keyboard[0][0].callback_data, "booking:approve:AS-0005");
  const denied = await (await open("forbidden")).json();
  assert.match(denied.text, /cannot manage bookings/);
  assert.doesNotMatch(denied.text, /AS-0005/);
  assert.equal(denied.reply_markup, undefined);
  assert.match((await (await open("waitlisted")).json()).text, /Waiting list/);
});

test("one-day place approval starts the 72-hour period", async () => {
  const callback = data => ({ callback_query: {
    id: "intro-approval", data, from: message.from, message: { chat: message.chat },
  } });
  const fetcher = async url => {
    if (String(url).endsWith("/answerCallbackQuery")) return Response.json({ ok: true });
    if (url.pathname.endsWith("/telegram_intro_booking")) {
      return Response.json({ status: "ready", method: "sham-cash", deadline: "2026-12-31 10:00" });
    }
    assert.equal(url.pathname, "/rest/v1/rpc/approve_intro_place");
    return Response.json("approved");
  };
  const result = await handlePaymentUpdate(webhook(callback("booking:approve-ok:AS-0005")), config, fetcher);
  assert.match((await result.json()).text, /Pay by 2026-12-31 10:00/);
});


test("cash confirmation requires an operator-bound second click and reuses the receipt", async () => {
  const actions = [];
  const send = async (data, id = 42) => {
    const update = { callback_query: { id: "click", data, from: { id }, message: { chat: { type: "private", id } } } };
    const result = await handlePaymentUpdate(webhook(update), config, async (url, init) => {
      if (String(url).endsWith("/answerCallbackQuery")) return Response.json({ ok: true });
      if (url.pathname.endsWith("/approve_intro_place")) return Response.json("approved");
      assert.equal(url.pathname, "/rest/v1/rpc/telegram_intro_booking");
      const args = JSON.parse(init.body);
      assert.equal(args.p_reference, "AS-0005");
      actions.push(args.p_action);
      const status = { menu: "ready", preview: "preview", confirm: "confirmed", confirmation: "paid" }[args.p_action];
      return Response.json({ status, method: "cash", classTime: "2027-01-23 09:00", receipt: "CASH-AS-0005" });
    });
    return result.json();
  };
  const approval = await send("booking:approve-ok:AS-0005");
  assert.match(approval.text, /Pay \$10 in cash/);
  const preview = await send(approval.reply_markup.inline_keyboard[0][0].callback_data);
  const confirm = preview.reply_markup.inline_keyboard[0][0].callback_data;
  assert.ok(confirm.length <= 64);
  assert.match((await send(confirm, 43)).text, /invalid/);
  assert.deepEqual(actions, ["menu", "preview"]);
  const paid = await send(confirm);
  assert.match(paid.text, /CASH-AS-0005/);
  assert.match(paid.text, /reserved until class on 2027-01-23 09:00/);
  assert.deepEqual(actions, ["menu", "preview", "confirm", "confirmation"]);
});

test("one-day Sham Cash button accepts only a transfer ID and previews the USD command", async () => {
  const draftId = "10000000-0000-4000-8000-000000000001";
  const callback = data => ({ callback_query: { id: "click", data, from: message.from, message: { chat: message.chat } } });
  const steps = [];
  const send = async update => (await handlePaymentUpdate(webhook(update), config, async (url, init) => {
    if (String(url).endsWith("/answerCallbackQuery")) return Response.json({ ok: true });
    const args = JSON.parse(init.body);
    if (args.p_action === "confirmation") return Response.json({ status: "paid", classTime: "2027-01-23 09:00" });
    steps.push(args.p_step);
    if (args.p_step === "open_intro") return Response.json({ status: "collect", reference: "AS-0005", draftId, intro: true });
    if (args.p_step === "confirm") return Response.json({ status: "confirmed", reference: "AS-0005", intro: true });
    assert.equal(args.p_amount_minor, 1000);
    assert.equal(args.p_transaction_reference, "TX-01");
    return Response.json({ status: "review", draftId, reference: "AS-0005", currency: "USD", amountMinor: 1000, transaction: "TX-01" });
  })).json();
  const prompt = await send(callback("intro-pay:AS-0005"));
  const invalid = await send({ message: { ...message, text: "120000 TX-01", reply_to_message: { from: { is_bot: true }, text: prompt.text } } });
  assert.match(invalid.text, /transfer ID only/);
  assert.deepEqual(steps, ["open_intro"]);
  const preview = await send({ message: { ...message, text: "TX-01", reply_to_message: { from: { is_bot: true }, text: prompt.text } } });
  assert.deepEqual(steps, ["open_intro", "review_usd"]);
  assert.ok(preview.text.includes("/confirm_intro AS-0005 10 USD TX-01"));
  const result = await send(callback(preview.reply_markup.inline_keyboard[0][0].callback_data));
  assert.match(result.text, /Payment confirmed\..*Payment received/s);
  assert.match(result.reply_markup.inline_keyboard[0][0].copy_text.text, /reserved until class/);
  assert.equal(steps.at(-1), "confirm");
});

test("one-day payment commands record the verified method and currency", async () => {
  for (const [command, method] of [["/confirm_intro", "sham_cash"], ["/confirm_intro_cash", "cash"]]) {
    const result = await handlePaymentUpdate(webhook({ message: {
      ...message, text: command + " AS-0005 10 USD RECEIPT-1",
    } }), config, async (url, init) => {
      if (url.pathname.endsWith("/telegram_intro_booking")) return Response.json({ status: "paid", classTime: "2027-01-23 09:00" });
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
