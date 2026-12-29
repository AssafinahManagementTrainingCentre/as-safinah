import assert from "node:assert/strict";
import { test } from "node:test";
import { courses } from "../../public/js/catalog.js";
import { handleApplication } from "../functions/submit-verified-application/handler.js";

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
  funding: "self",
  paymentMethod: "bank-transfer",
};
const noPayment = {
  p_funding_route: "self",
  p_organisation_name: null,
  p_billing_contact: null,
  p_billing_email: null,
  p_billing_reference: null,
  p_sponsorship_requested: false,
  p_payment_method: "bank-transfer",
  p_payment_note: null,
};

async function savedFields(body) {
  let saved = null;
  const response = await handleApplication(submit(body), config, async (url, options) => {
    if (String(url).includes("siteverify")) return Response.json(verifiedChallenge);
    saved = JSON.parse(options.body);
    return Response.json({ id: "test-application-id", reference: "AS-0001" });
  });
  return { status: response.status, saved };
}

function submit(body, origin = config.origin) {
  return new Request("https://database.example/functions/v1/submit-verified-application", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const verifiedChallenge = { success: true, hostname: "training.example", action: "student-application" };

test("the endpoint confirms a saved application for every programme open for enrolment", async () => {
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
        ...noPayment,
        p_lang: "en", p_phone: null, p_telegram_contact: null, p_location: null,
      });
      assert.match(saved.p_challenge_hash, /^[0-9a-f]{64}$/);
      return Response.json({ id: "test-application-id", reference: "AS-0001" });
    });
    assert.deepEqual(destinations, [
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      "https://database.example/rest/v1/rpc/submit_verified_enrolment_with_contacts",
    ]);
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { id: "test-application-id", reference: "AS-0001" });
  }
});

test("bad origin, missing consent, unknown programme and oversized bodies never reach external services", async () => {
  let called = false;
  const upstream = async () => { called = true; return Response.json({}); };
  for (const [request, status] of [
    [submit(application, "https://other.example"), 403],
    [submit({ ...application, consent: false }), 400],
    [submit({ ...application, programmeId: "unknown" }), 400],
    [submit({ ...application, funding: undefined }), 400],
    [submit({ ...application, funding: "card" }), 400],
    [submit({ ...application, paymentMethod: undefined }), 400],
    [submit({ ...application, paymentMethod: "crypto" }), 400],
    [submit({ ...application, funding: "exempt" }), 400],
    [submit({ ...application, sponsorship: "yes" }), 400],
    [submit({ ...application, organisationName: "Example Trust" }), 400],
    [submit({ ...application, funding: "organisation", paymentMethod: undefined, organisationName: "Trust", billingContact: "Finance" }), 400],
    [submit({ ...application, funding: "organisation", paymentMethod: undefined, organisationName: "Trust", billingContact: "Finance", billingEmail: "not-an-email" }), 400],
    [submit({ ...application, paymentNote: "a".repeat(501) }), 400],
    [submit({ ...application, paymentNote: 42 }), 400],
    [submit({ ...application, message: "a".repeat(16384) }), 400],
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
    billingReference: "", paymentNote: " Invoice in January ", sponsorship: true,
  });
  assert.equal(organisation.status, 201);
  assert.deepEqual({ ...organisation.saved, p_challenge_hash: null }, {
    p_email: "student@example.com", p_full_name: "Test Student", p_message: "Course inquiry",
    p_programme_id: "management", p_challenge_hash: null, p_funding_route: "organisation",
    p_organisation_name: "Example Trust", p_billing_contact: "Finance Team", p_billing_email: "billing@example.com",
    p_billing_reference: null, p_sponsorship_requested: true, p_payment_method: null, p_payment_note: "Invoice in January",
    p_lang: "en", p_phone: null, p_telegram_contact: null, p_location: null,
  });

  const sponsored = await savedFields({ ...application, paymentMethod: "cash", sponsorship: true });
  assert.equal(sponsored.status, 201);
  assert.equal(sponsored.saved.p_funding_route, "self");
  assert.equal(sponsored.saved.p_sponsorship_requested, true);
  assert.equal(sponsored.saved.p_payment_method, "cash");
  assert.equal(sponsored.saved.p_organisation_name, null);
});

test("a verified Sham Cash application returns its saved payment quote and contact fields", async () => {
  const response = await handleApplication(submit({ ...application, programmeId: "engineering",
    lang: "ar", phone: " +123 ", location: "Aqrabat", paymentMethod: "sham-cash" }),
    { ...config, shamCashMode: "test", shamCashRecipient: "TEST-RECIPIENT" }, async (url, options) => {
      if (String(url).includes("siteverify")) return Response.json(verifiedChallenge);
      const fields = JSON.parse(options.body);
      assert.equal(fields.p_programme_id, "engineering");
      assert.equal(fields.p_lang, "ar");
      assert.equal(fields.p_phone, "+123");
      assert.equal(fields.p_location, "Aqrabat");
      return Response.json({ id: "test-application-id", reference: "AS-0002", payment_quote: { amountMinor: "10000", currency: "SYP" } });
    });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { id: "test-application-id", reference: "AS-0002", payment: {
    amountMinor: 10000, currency: "SYP", recipient: "TEST-RECIPIENT", test: true,
  } });
});

test("a one-day booking waits for staff and does not show payment instructions", async () => {
  const response = await handleApplication(submit({ ...application, age: 18, gender: "male", programmeId: "management-intro-am", paymentMethod: "cash",
    phone: "+963 900 000 000" }),
    { ...config, shamCashMode: "test", shamCashRecipient: "TEST-RECIPIENT" }, async url => {
      if (String(url).includes("siteverify")) return Response.json(verifiedChallenge);
      return Response.json({ id: "test-booking-id", reference: "AS-0003", payment_quote: { amountMinor: "1000", currency: "USD" } });
    });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { id: "test-booking-id", reference: "AS-0003", waitlisted: false });
});

test("a one-day booking past the seat limit is saved to the waiting list without payment details", async () => {
  const response = await handleApplication(submit({ ...application, age: 18, gender: "male", programmeId: "management-intro-pm", paymentMethod: "sham-cash",
    phone: "+963 900 000 000" }),
    { ...config, shamCashMode: "test", shamCashRecipient: "TEST-RECIPIENT" }, async url => {
      if (String(url).includes("siteverify")) return Response.json(verifiedChallenge);
      return Response.json({ id: "test-booking-id", reference: "AS-0004", payment_quote: null, waitlisted: true });
    });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { id: "test-booking-id", reference: "AS-0004", waitlisted: true });
});

test("the four groups reach the booking RPC with the selected gender and time", async () => {
  for (const gender of ["male", "female"]) {
    for (const time of ["am", "pm"]) {
      const programmeId = `management-intro-${gender}-${time}`;
      const response = await handleApplication(submit({ ...application, age: 18, gender, programmeId,
        message: "Professional", paymentMethod: "cash", phone: "+963 900 000 000" }), config, async (url, init) => {
        if (String(url).includes("siteverify")) return Response.json(verifiedChallenge);
        assert.equal(url.pathname, "/rest/v1/rpc/submit_intro_ticket");
        const body = JSON.parse(init.body);
        assert.equal(body.p_gender, gender);
        assert.equal(body.p_programme_id, programmeId);
        return Response.json({ id: "test-booking-id", reference: "AS-0003", waitlisted: false });
      });
      assert.equal(response.status, 201);
    }
  }
});

test("intro bookings require an adult age and gender before verification", async () => {
  for (const fields of [{ age: 17 }, { age: 18.5 }, { age: null }, { gender: "" }]) {
    const response = await handleApplication(submit({ ...application, programmeId: "management-intro-am",
      paymentMethod: "cash", gender: "female", age: 18, ...fields }), config);
    assert.equal(response.status, 400);
  }
});
