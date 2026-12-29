const reference = /^AS-\d{4,19}$/;
const accessButton = /^access:(menu|invite|preview_revoke):(AS-\d{4,19})$/;
const revokeButton = /^ar:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):([0-9a-z]{1,7}):([0-9a-f]{16})$/;
const encoder = new TextEncoder();
const hex = bytes => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");

const replies = new Map([
  ["not_found", "Application not found."],
  ["not_invitable", "This application is already linked or closed to invitations."],
  ["invitation_unavailable", "This code is no longer valid. Issue a new one from the application menu."],
  ["no_access", "There is no active access to this course."],
  ["revoked", "Course access revoked. Payment remains confirmed."],
  ["invalid", "Could not complete this action. Reopen the application menu."],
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

export async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

async function revokeSignature(secret, userId, enrollmentId, expires) {
  return (await hmac(secret, `revoke:v1:${userId}:${enrollmentId}:${expires}`)).slice(0, 16);
}

export async function studentAccessAction(action, { userId, updateId, secret, rpc }) {
  if (action.step === "help") return { text: "To open an application, enter /application AS-0001 using its reference number." };
  const now = Math.floor(Date.now() / 1000);
  const args = { p_telegram_user_id: userId, p_step: action.step };
  let invitation;
  if (action.step === "revoke") {
    const expected = await revokeSignature(secret, userId, action.enrollmentId, action.expires);
    const difference = [...expected].reduce((bits, value, index) => bits | (
      value.charCodeAt(0) ^ action.signature.charCodeAt(index)
    ), 0);
    if (difference !== 0 || parseInt(action.expires, 36) <= now) {
      return { text: "This confirmation is invalid. Reopen the application menu." };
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
  if (result?.status === "forbidden") return { text: "You do not have permission to do this." };
  if (result?.status === "menu") {
    const buttons = [];
    if (result.canInvite) buttons.push([{ text: "Issue invitation code", callback_data: `access:invite:${result.reference}` }]);
    if (result.canRevoke) buttons.push([{ text: "Revoke access", callback_data: `access:preview_revoke:${result.reference}` }]);
    return { text: `Application ${result.reference}.${buttons.length ? "" : " No actions are available right now."}`, buttons };
  }
  if (result?.status === "invitation" && invitation) {
    return {
      text: `Application ${result.reference}. Give this one-time code directly to the student:\n\n${invitation}\n\nThe code is valid for 48 hours. The student must sign in with the email used in the application and enter it in My account.`,
    };
  }
  if (result?.status === "preview_revoke") {
    const expires = (now + 300).toString(36);
    const signature = await revokeSignature(secret, userId, result.enrollmentId, expires);
    return {
      text: `Revoke course access for application ${result.reference}? Payment will remain confirmed.`,
      buttons: [[{ text: "Yes, revoke", callback_data: `ar:${result.enrollmentId}:${expires}:${signature}` }]],
    };
  }
  const text = replies.get(result?.status);
  if (!text) throw new Error("Unexpected student access result");
  return { text: result.reference ? `${result.reference} — ${text}` : text };
}
