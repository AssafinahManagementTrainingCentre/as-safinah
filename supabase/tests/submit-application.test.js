import assert from "node:assert/strict";
import { test } from "node:test";
import { courses, enrolmentOpen } from "../../public/js/catalog.js";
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
  funding: "other",
  paymentMethod: "bank-transfer",
};
const noPayment = {
  p_funding_route: "other",
  p_organisation_name: null,
  p_billing_contact: null,
  p_billing_email: null,
  p_billing_reference: null,
  p_exemption_reason: null,
  p_payment_method: "bank-transfer",
  p_payment_note: null,
};

async function savedFields(body) {
  let saved = null;
  const response = await handleApplication(submit(body), config, async (url, options) => {
    if (String(url).includes("siteverify")) return Response.json(verifiedChallenge);
    saved = JSON.parse(options.body);
    return Response.json("test-application-id");
  });
  return { status: response.status, saved };
}

function submit(body, origin = config.origin) {
  return new Request("https://database.example/functions/v1/submit-application", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const verifiedChallenge = { success: true, hostname: "training.example", action: "student-application" };

test("the endpoint confirms a saved application for every programme open for enrolment", async () => {
  for (const course of courses.filter(c => enrolmentOpen.includes(c.id))) {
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
        ...noPayment,
      });
      assert.match(saved.p_challenge_hash, /^[0-9a-f]{64}$/);
      return Response.json("test-application-id");
    });
    assert.deepEqual(destinations, [
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      "https://database.example/rest/v1/rpc/record_application",
    ]);
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { id: "test-application-id" });
  }
});

test("bad origin, missing consent, unknown programme and oversized bodies never reach external services", async () => {
  let called = false;
  const upstream = async () => { called = true; return Response.json({}); };
  for (const [request, status] of [
    [submit(application, "https://other.example"), 403],
    [submit({ ...application, consent: false }), 400],
    [submit({ ...application, programmeId: "unknown" }), 400],
    [submit({ ...application, programmeId: "education" }), 400],
    [submit({ ...application, funding: undefined }), 400],
    [submit({ ...application, funding: "card" }), 400],
    [submit({ ...application, paymentMethod: undefined }), 400],
    [submit({ ...application, paymentMethod: "crypto" }), 400],
    [submit({ ...application, exemptionReason: "staff" }), 400],
    [submit({ ...application, organisationName: "Example Trust" }), 400],
    [submit({ ...application, funding: "exempt", paymentMethod: undefined }), 400],
    [submit({ ...application, funding: "organisation", paymentMethod: undefined, organisationName: "Trust", billingContact: "Finance" }), 400],
    [submit({ ...application, funding: "organisation", paymentMethod: undefined, organisationName: "Trust", billingContact: "Finance", billingEmail: "not-an-email" }), 400],
    [submit({ ...application, paymentNote: "a".repeat(501) }), 400],
    [submit({ ...application, paymentNote: 42 }), 400],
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

test("each fee route saves only its own payment fields", async () => {
  const organisation = await savedFields({
    ...application, funding: "organisation", paymentMethod: undefined,
    organisationName: " Example Trust ", billingContact: "Finance Team", billingEmail: " Billing@Example.com ",
    billingReference: "", paymentNote: " Invoice in January ",
  });
  assert.equal(organisation.status, 201);
  assert.deepEqual({ ...organisation.saved, p_challenge_hash: null }, {
    p_email: "student@example.com", p_full_name: "Test Student", p_message: "Course inquiry",
    p_programme_id: "management", p_challenge_hash: null, p_funding_route: "organisation",
    p_organisation_name: "Example Trust", p_billing_contact: "Finance Team", p_billing_email: "billing@example.com",
    p_billing_reference: null, p_exemption_reason: null, p_payment_method: null, p_payment_note: "Invoice in January",
  });

  const exempt = await savedFields({ ...application, funding: "exempt", paymentMethod: undefined, exemptionReason: "hardship" });
  assert.equal(exempt.status, 201);
  assert.equal(exempt.saved.p_funding_route, "exempt");
  assert.equal(exempt.saved.p_exemption_reason, "hardship");
  assert.equal(exempt.saved.p_payment_method, null);
  assert.equal(exempt.saved.p_organisation_name, null);
});
