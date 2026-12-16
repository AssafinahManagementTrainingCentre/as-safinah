import { handleDelivery } from "./handler.js";

Deno.serve((request) => handleDelivery(request, {
  workerSecret: Deno.env.get("APPLICATION_DELIVERY_SECRET"),
  supabaseUrl: Deno.env.get("SUPABASE_URL"),
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  telegramToken: Deno.env.get("APPLICATION_TELEGRAM_BOT_TOKEN"),
  telegramChatId: Deno.env.get("APPLICATION_TELEGRAM_CHAT_ID"),
  sheetsUrl: Deno.env.get("APPLICATION_SHEETS_URL"),
  sheetsSecret: Deno.env.get("APPLICATION_SHEETS_SECRET"),
}));
