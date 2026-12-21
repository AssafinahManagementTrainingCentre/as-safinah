const materials = new Map([
  // A paid one-day Introduction to Management booking also opens the Management handbook.
  ["management-handbook", { courses: ["management", "management-intro-am", "management-intro-pm"], directory: "management/pages-v1" }],
]);

export async function handleCourseMaterial(request, config, fetchRequest = fetch) {
  const origin = config.origin?.trim();
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
  const error = (status, code) => Response.json({ error: code }, { status, headers });
  if (!origin || !config.supabaseUrl || !config.clientKey || !config.serviceRoleKey) return error(503, "unavailable");
  const requestOrigin = request.headers.get("Origin");
  if (requestOrigin && requestOrigin !== origin) return error(403, "origin_not_allowed");
  headers["Access-Control-Allow-Origin"] = origin;
  headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
  headers["Access-Control-Allow-Headers"] = "apikey, authorization";
  headers["Access-Control-Expose-Headers"] = "X-Course-Page-Count";
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "GET") return error(405, "method_not_allowed");

  const authorization = request.headers.get("Authorization");
  if (!authorization || !/^Bearer [\w.-]+$/i.test(authorization) || authorization.length > 8192) {
    return error(401, "sign_in_required");
  }
  const query = new URL(request.url).searchParams;
  const material = materials.get(query.get("id"));
  if (!material) return error(404, "not_found");
  const page = query.get("page");
  const pageCount = Number(config.managementPageCount);
  if (!/^[1-9]\d{0,3}$/.test(page ?? "")) return error(404, "not_found");
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 9999) return error(503, "unavailable");
  if (Number(page) > pageCount) return error(404, "not_found");

  try {
    const access = await fetchRequest(new URL("/rest/v1/rpc/list_student_course_access", config.supabaseUrl), {
      method: "POST",
      headers: { apikey: config.clientKey, Authorization: authorization, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(6000),
    });
    if (access.status === 401) return error(401, "sign_in_required");
    if (access.status === 403) return error(403, "access_required");
    if (!access.ok) return error(503, "unavailable");
    const courses = await access.json();
    if (!Array.isArray(courses)) return error(503, "unavailable");
    if (!courses.some(course => material.courses.includes(course.course_id))) return error(403, "access_required");

    const pagePath = `${material.directory}/${page.padStart(4, "0")}.jpg`;
    const object = await fetchRequest(new URL(`/storage/v1/object/authenticated/course-materials/${pagePath}`, config.supabaseUrl), {
      headers: { apikey: config.serviceRoleKey, Authorization: `Bearer ${config.serviceRoleKey}` },
      redirect: "error",
      signal: AbortSignal.timeout(45000),
    });
    if (object.status === 404) return error(404, "not_found");
    if (!object.ok || object.headers.get("Content-Type")?.split(";")[0] !== "image/jpeg" || !object.body) {
      return error(503, "unavailable");
    }
    return new Response(object.body, { headers: {
      ...headers, "Content-Type": "image/jpeg", "X-Course-Page-Count": String(pageCount),
    } });
  } catch {
    return error(503, "unavailable");
  }
}
