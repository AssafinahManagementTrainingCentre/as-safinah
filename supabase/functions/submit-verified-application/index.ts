import { handleApplication } from "./handler.js";

Deno.serve((request) => handleApplication(request, {
  origin: Deno.env.get("APPLICATION_SITE_ORIGIN"),
  turnstileSecret: Deno.env.get("APPLICATION_TURNSTILE_SECRET"),
  shamCashRecipient: Deno.env.get("APPLICATION_SHAM_CASH_RECIPIENT"),
  shamCashMode: Deno.env.get("APPLICATION_SHAM_CASH_MODE"),
  supabaseUrl: Deno.env.get("SUPABASE_URL"),
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
}));

