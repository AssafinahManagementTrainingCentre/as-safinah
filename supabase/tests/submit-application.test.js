import assert from "node:assert/strict";
import { test } from "node:test";
import { courses } from "../../public/js/catalog.js";
import { handleApplication } from "../functions/submit-application/handler.js";

const config = {
  origin: "https://training.example",
  turnstileSecret: "test-secret",
  supabaseUrl: "https://database.example",
  serviceRoleKey: "test-role",
};
const application = {
  fullName: " Test Student ",
  email: " Student@Example.com ",
  programmeId: "management",
  message: "Course inquiry",
  consent: true,
  turnstileToken: "test-challenge",
};

function submit(body, origin = config.origin) {
  return new Request("https://database.example/functions/v1/submit-application", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const verifiedChallenge = { success: true, hostname: "training.example", action: "student-application" };

test("preflight uses the configured origin with pasted whitespace removed", async () => {
  const request = new Request("https://database.example/functions/v1/submit-application", {
    method: "OPTIONS", headers: { Origin: config.origin },
  });
  const response = await handleApplication(request, { ...config, origin: ` ${config.origin}/ ` });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), config.origin);
});

test("the endpoint confirms a saved application for every programme in the client catalogue", async () => {
  for (const course of courses) {
    const destinations = [];
    const response = await handleApplication(submit({ ...application, programmeId: course.id }), config, async (url, options) => {
      destinations.push(String(url));
      if (destinations.length === 1) {
        assert.equal(options.body.get("response"), application.turnstileToken);
        return Response.json(verifiedChallenge);
      }
      assert.equal(options.headers.apikey, config.serviceRoleKey);
      const saved = JSON.parse(options.body);
      assert.deepEqual({ ...saved, p_challenge_hash: null }, {
        p_email: "student@example.com",
        p_full_name: "Test Student",
        p_message: "Course inquiry",
        p_programme_id: course.id,
        p_challenge_hash: null,
      });
      assert.match(saved.p_challenge_hash, /^[0-9a-f]{64}$/);
      return Response.json({ id: "test-application-id", reference: "AS-0001" });
    });
    assert.deepEqual(destinations, [
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      "https://database.example/rest/v1/rpc/record_application_with_reference",
    ]);
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { id: "test-application-id", reference: "AS-0001" });
  }
});

test("payment instructions use the saved SYP quote and require explicit recipient configuration", async () => {
  const saved = { id: "test-application-id", reference: "AS-0001" };
  const quote = { amountMinor: "10000", currency: "SYP" };
  const configured = { ...config, shamCashMode: "test", shamCashRecipient: "DEMO-RECIPIENT" };
  for (const [settings, paymentQuote, expected] of [
    [configured, quote, { amountMinor: 10000, currency: "SYP", recipient: "DEMO-RECIPIENT", test: true }],
    [configured, null, undefined],
    [configured, { ...quote, currency: "USD" }, undefined],
    [configured, { ...quote, amountMinor: "0" }, undefined],
    [config, quote, undefined],
    [{ ...configured, shamCashMode: "" }, quote, undefined],
  ]) {
    const response = await handleApplication(submit({ ...application, amountMinor: 25 }), settings,
      async url => String(url).includes("siteverify") ? Response.json(verifiedChallenge)
        : Response.json({ ...saved, payment_quote: paymentQuote }),
    );
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), expected ? { ...saved, payment: expected } : saved);
  }
});

test("bad origin, missing consent, unknown programme and oversized bodies never reach external services", async () => {
  let called = false;
  const upstream = async () => { called = true; return Response.json({}); };
  for (const [request, status] of [
    [submit(application, "https://other.example"), 403],
    [submit({ ...application, consent: false }), 400],
    [submit({ ...application, programmeId: "unknown" }), 400],
    [submit({ ...application, message: "a".repeat(8192) }), 400],
  ]) {
    assert.equal((await handleApplication(request, config, upstream)).status, status);
  }
  assert.equal(called, false);
});

test("an invalid challenge stops the request before storage", async () => {
  for (const challenge of [
    { ...verifiedChallenge, success: false },
    { ...verifiedChallenge, hostname: "other.example" },
    { ...verifiedChallenge, action: "login" },
  ]) {
    const response = await handleApplication(submit(application), config, async url => {
      assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
      return Response.json(challenge);
    });
    assert.equal(response.status, 403);
  }
});

test("storage errors and the submission limit do not produce a success confirmation", async () => {
  for (const [stored, status] of [[Response.json(null), 429], [new Response(null, { status: 500 }), 503]]) {
    const response = await handleApplication(submit(application), config, async url =>
      String(url).includes("siteverify") ? Response.json(verifiedChallenge) : stored
    );
    assert.equal(response.status, status);
  }
});
