import { handlePaymentUpdate } from "./handler.js";

Deno.serve((request) => handlePaymentUpdate(request, {
  webhookSecret: Deno.env.get("APPLICATION_TELEGRAM_WEBHOOK_SECRET"),
  telegramToken: Deno.env.get("APPLICATION_TELEGRAM_BOT_TOKEN"),
  shamCashRecipient: Deno.env.get("APPLICATION_SHAM_CASH_RECIPIENT"),
  shamCashMode: Deno.env.get("APPLICATION_SHAM_CASH_MODE"),
  supabaseUrl: Deno.env.get("SUPABASE_URL"),
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
}));
