import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { handlePaymentUpdate } from "../functions/confirm-telegram-payment/handler.js";

const config = {
  webhookSecret: "test-access-secret",
  supabaseUrl: "https://database.example.test",
  serviceRoleKey: "test-role",
  telegramToken: "test-bot",
};
const enrollmentId = "10000000-0000-4000-8000-000000000021";
const reference = "AS-0005";

function webhook(update, secret = config.webhookSecret) {
  return new Request("https://database.example.test/functions/v1/confirm-telegram-payment", {
    method: "POST",
    headers: { "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ update_id: 100, ...update }),
  });
}

function button(data, actor = 42, type = "private") {
  return webhook({ callback_query: {
    id: "callback-id", from: { id: actor }, message: { chat: { id: actor, type } }, data,
  } });
}

test("the application menu only offers permitted actions and a retry gets the same invitation", async () => {
  const issued = [];
  const fetcher = async (url, init) => {
    if (String(url).endsWith("/answerCallbackQuery")) return Response.json({ ok: true });
    assert.equal(url.pathname, "/rest/v1/rpc/telegram_student_access");
    const body = JSON.parse(init.body);
    assert.equal(body.p_telegram_user_id, 42);
    if (body.p_step === "menu") return Response.json({ status: "menu", reference, canInvite: true, canRevoke: false });
    issued.push(body);
    return Response.json({ status: "invitation", reference });
  };
  const message = { text: `/application ${reference}`, from: { id: 42 }, chat: { id: 42, type: "private" } };
  const menu = await (await handlePaymentUpdate(webhook({ message }), config, fetcher)).json();
  const actions = menu.reply_markup.inline_keyboard.flat();
  assert.deepEqual(actions.map(action => action.callback_data), [`access:invite:${reference}`]);
  const first = await (await handlePaymentUpdate(button(actions[0].callback_data), config, fetcher)).json();
  const retry = await (await handlePaymentUpdate(button(actions[0].callback_data), config, fetcher)).json();
  const token = first.text.match(/\b[0-9a-f]{64}\b/)[0];
  assert.equal(first.text, retry.text);
  assert.equal(issued[0].p_update_id, 100);
  assert.equal(issued[0].p_token_hash, createHash("sha256").update(token).digest("hex"));
  assert(!JSON.stringify(issued).includes(token));
});

test("revocation needs an intact, actor-bound confirmation from the private Telegram chat", async () => {
  const steps = [];
  const fetcher = async (url, init) => {
    if (String(url).endsWith("/answerCallbackQuery")) return Response.json({ ok: true });
    const body = JSON.parse(init.body);
    steps.push(body);
    if (body.p_step === "preview_revoke") return Response.json({ status: "preview_revoke", enrollmentId, reference });
    return Response.json({ status: "revoked", reference });
  };
  const start = await handlePaymentUpdate(button(`access:preview_revoke:${reference}`), config, fetcher);
  const confirm = (await start.json()).reply_markup.inline_keyboard[0][0].callback_data;
  assert(Buffer.byteLength(confirm) <= 64);
  assert.deepEqual(steps.map(step => step.p_step), ["preview_revoke"]);
  const tampered = confirm.slice(0, -1) + (confirm.endsWith("a") ? "b" : "a");
  for (const blocked of [button(confirm, 43), button(tampered), button(confirm, 42, "group")]) {
    await handlePaymentUpdate(blocked, config, fetcher);
  }
  const unsigned = webhook({ callback_query: { data: confirm } }, "wrong-secret");
  assert.equal((await handlePaymentUpdate(unsigned, config, fetcher)).status, 403);
  assert.equal(steps.length, 1);
  const approved = await handlePaymentUpdate(button(confirm), config, fetcher);
  assert.match((await approved.json()).text, /Доступ к курсу отозван/);
  assert.deepEqual(steps[1], { p_telegram_user_id: 42, p_step: "revoke", p_enrollment_id: enrollmentId });
});
