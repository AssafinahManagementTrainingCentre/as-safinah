const reference = /^AS-\d{4,19}$/;
const accessButton = /^access:(menu|invite|preview_revoke):(AS-\d{4,19})$/;
const revokeButton = /^ar:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):([0-9a-z]{1,7}):([0-9a-f]{16})$/;
const encoder = new TextEncoder();
const hex = bytes => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");

const replies = new Map([
  ["not_found", "Заявка не найдена."],
  ["not_invitable", "Заявку уже привязали или она закрыта для приглашения."],
  ["invitation_unavailable", "Этот код уже недействителен. Выдайте новый из меню заявки."],
  ["no_access", "Активного доступа к этому курсу нет."],
  ["revoked", "Доступ к курсу отозван. Оплата сохранена."],
  ["invalid", "Не удалось выполнить действие. Откройте меню заявки заново."],
]);

export function accessCallback(data) {
  const action = accessButton.exec(data);
  if (action) return { step: action[1], reference: action[2] };
  const confirm = revokeButton.exec(data);
  return confirm ? { step: "revoke", enrollmentId: confirm[1], expires: confirm[2], signature: confirm[3] } : null;
}

export function accessCommand(tokens) {
  if (tokens[0] !== "/application") return null;
  if (tokens.length !== 2 || !reference.test(tokens[1])) return { step: "help" };
  return { step: "menu", reference: tokens[1] };
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

async function revokeSignature(secret, userId, enrollmentId, expires) {
  return (await hmac(secret, `revoke:v1:${userId}:${enrollmentId}:${expires}`)).slice(0, 16);
}

export async function studentAccessAction(action, { userId, updateId, secret, rpc }) {
  if (action.step === "help") return { text: "Чтобы открыть заявку, введите /application AS-0001 с её номером." };
  const now = Math.floor(Date.now() / 1000);
  const args = { p_telegram_user_id: userId, p_step: action.step };
  let invitation;
  if (action.step === "revoke") {
    const expected = await revokeSignature(secret, userId, action.enrollmentId, action.expires);
    const difference = [...expected].reduce((bits, value, index) => bits | (
      value.charCodeAt(0) ^ action.signature.charCodeAt(index)
    ), 0);
    if (difference !== 0 || parseInt(action.expires, 36) <= now) {
      return { text: "Подтверждение недействительно. Откройте меню заявки заново." };
    }
    args.p_enrollment_id = action.enrollmentId;
  } else {
    args.p_reference = action.reference;
  }
  if (action.step === "invite") {
    if (!Number.isSafeInteger(updateId) || updateId < 0) throw new Error("Invalid Telegram update");
    invitation = await hmac(secret, `invite:v1:${userId}:${action.reference}:${updateId}`);
    args.p_update_id = updateId;
    args.p_token_hash = hex(await crypto.subtle.digest("SHA-256", encoder.encode(invitation)));
  }

  const result = await rpc("telegram_student_access", args);
  if (result?.status === "forbidden") return { text: "У вас нет прав на это действие." };
  if (result?.status === "menu") {
    const buttons = [];
    if (result.canInvite) buttons.push([{ text: "Выдать код приглашения", callback_data: `access:invite:${result.reference}` }]);
    if (result.canRevoke) buttons.push([{ text: "Отозвать доступ", callback_data: `access:preview_revoke:${result.reference}` }]);
    return { text: `Заявка ${result.reference}.${buttons.length ? "" : " Сейчас нет доступных действий."}`, buttons };
  }
  if (result?.status === "invitation" && invitation) {
    return {
      text: `Заявка ${result.reference}. Передайте этот одноразовый код студенту лично:\n\n${invitation}\n\nКод действует 48 часов с момента выдачи. Студент вводит его в кабинете после входа с email из заявки.`,
    };
  }
  if (result?.status === "preview_revoke") {
    const expires = (now + 300).toString(36);
    const signature = await revokeSignature(secret, userId, result.enrollmentId, expires);
    return {
      text: `Отозвать доступ к курсу по заявке ${result.reference}? Оплата останется подтверждённой.`,
      buttons: [[{ text: "Да, отозвать", callback_data: `ar:${result.enrollmentId}:${expires}:${signature}` }]],
    };
  }
  const text = replies.get(result?.status);
  if (!text) throw new Error("Unexpected student access result");
  return { text: result.reference ? `${result.reference} — ${text}` : text };
}
