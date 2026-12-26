import assert from "node:assert/strict";
import { test } from "node:test";
import { handleCourseMaterial } from "../functions/course-material/handler.js";

const config = {
  origin: "https://student.example.test",
  supabaseUrl: "https://project.example.test",
  clientKey: "test-public-key",
  serviceRoleKey: "test-server-key",
  managementPageCount: "105",
};
const legacyRoute = "https://project.example.test/functions/v1/course-material?id=management-handbook";
const materialRoute = legacyRoute + "&page=1";
const get = token => new Request(materialRoute, {
  headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), Origin: config.origin },
});

test("guests cannot reach Storage and a different course does not grant Management", async () => {
  const guest = await handleCourseMaterial(get(), config, () => assert.fail("No outbound request allowed"));
  assert.equal(guest.status, 401);
  for (const courses of [[], [{ course_id: "education" }], [{ course_id: "management-intro-am" }], [{ course_id: "management-intro-pm" }]]) {
    const result = await handleCourseMaterial(get("student-token"), config, async (url, request) => {
      assert.equal(url.pathname, "/rest/v1/rpc/list_student_course_access");
      assert.equal(request.headers.Authorization, "Bearer student-token");
      assert.equal(request.headers.apikey, config.clientKey);
      return Response.json(courses);
    });
    assert.equal(result.status, 403);
    assert.match(result.headers.get("Cache-Control"), /no-store/);
  }
});

test("the reader only serves private page images and checks for revocation on the next request", async () => {
  let authorized = true;
  let downloads = 0;
  const fetcher = async (url, request) => {
    if (url.pathname === "/rest/v1/rpc/list_student_course_access") {
      assert.equal(request.headers.Authorization, "Bearer student-token");
      return Response.json(authorized ? [{ course_id: "management" }] : []);
    }
    assert.equal(url.pathname, "/storage/v1/object/authenticated/course-materials/management/pages-v1/0001.jpg");
    assert.equal(request.headers.Authorization, `Bearer ${config.serviceRoleKey}`);
    assert.equal(request.redirect, "error");
    downloads++;
    return new Response("page bytes", { headers: { "Content-Type": "image/jpeg" } });
  };
  const result = await handleCourseMaterial(get("student-token"), config, fetcher);
  assert.equal(result.status, 200);
  assert.equal(await result.text(), "page bytes");
  assert.equal(result.headers.get("Content-Type"), "image/jpeg");
  assert.equal(result.headers.get("X-Course-Page-Count"), "105");
  assert.equal(result.headers.get("Content-Disposition"), null);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  authorized = false;
  assert.equal((await handleCourseMaterial(get("student-token"), config, fetcher)).status, 403);
  assert.equal(downloads, 1);
});

test("the old PDF route, out-of-range pages and path traversal are rejected before storage", async () => {
  for (const path of [legacyRoute, legacyRoute + "&page=106", legacyRoute + "&page=../Management.pdf"]) {
    const request = new Request(path, { headers: { Authorization: "Bearer student-token" } });
    const response = await handleCourseMaterial(request, config, () => assert.fail("No outbound request allowed"));
    assert.equal(response.status, 404);
  }
});
