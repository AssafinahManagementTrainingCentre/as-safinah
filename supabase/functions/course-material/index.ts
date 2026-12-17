import { handleCourseMaterial } from "./handler.js";

Deno.serve((request) => handleCourseMaterial(request, {
  origin: Deno.env.get("COURSE_MATERIALS_ORIGIN"),
  managementPageCount: Deno.env.get("MANAGEMENT_PAGE_COUNT"),
  supabaseUrl: Deno.env.get("SUPABASE_URL"),
  clientKey: Deno.env.get("SUPABASE_ANON_KEY"),
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
}));
