// Edge Function: sends automatic replies from the centre's own mailbox over SMTP (port 465, TLS).
// Secrets, set by the centre in Supabase → Edge Functions → Secrets (never in Git or chat):
//   REPLY_SMTP_HOST (smtp.gmail.com), REPLY_SMTP_USER (b.sadik.projects1448@gmail.com), REPLY_SMTP_PASS (a Google app password).
// Optional: REPLY_SMTP_PORT (465), REPLY_FROM_NAME, REPLY_SITE_URL.
import nodemailer from "npm:nodemailer@6.9.16";
import { handleSendReplies, restRpc } from "./handler.js";

const user = Deno.env.get("REPLY_SMTP_USER") ?? "";
const pass = Deno.env.get("REPLY_SMTP_PASS") ?? "";
const host = Deno.env.get("REPLY_SMTP_HOST") ?? "";
const port = Number(Deno.env.get("REPLY_SMTP_PORT") ?? "465");
const fromName = Deno.env.get("REPLY_FROM_NAME") ?? "As Safinah Management Training Centre";

const transport = host && user && pass
  ? nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } })
  : null;

const config = {
  supabaseUrl: Deno.env.get("SUPABASE_URL"),
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  siteUrl: Deno.env.get("REPLY_SITE_URL"),
  smtpReady: Boolean(transport),
};

Deno.serve((request) => handleSendReplies(request, config, {
  rpc: restRpc(config),
  sendMail: ({ to, subject, text, html, replyTo }) => transport!.sendMail({
    from: { name: fromName, address: user },
    to,
    subject,
    text,
    html,
    replyTo: replyTo || user,
  }),
}));
