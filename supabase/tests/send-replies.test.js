import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildReplyCopy, replyCopyPath } from "../../scripts/sync-reply-copy.mjs";
import { composeBooking, composeEnquiry, composeRegistration, matchFaq } from "../functions/send-replies/compose.js";
import { handleSendReplies, readPayload, topicIndex } from "../functions/send-replies/handler.js";

const site = "https://site.example/";

test("FAQ copy in the Edge Function matches the questions page", () => {
  assert.equal(readFileSync(replyCopyPath, "utf8"), buildReplyCopy(), "run: node scripts/sync-reply-copy.mjs");
});

test("questions are matched to FAQ answers in all four languages", () => {
  assert.deepEqual(matchFaq("How much does it cost?"), [9]);
  assert.deepEqual(matchFaq("Is there an online option?"), [5]);
  assert.deepEqual(matchFaq("هل أحصل على شهادة؟"), [14]);
  assert.deepEqual(matchFaq("متى تبدأ الدورة القادمة؟"), [8]);
  assert.deepEqual(matchFaq("Kurs ücreti ne kadar?"), [9]);
  assert.deepEqual(matchFaq("Сколько стоит обучение?"), [9]);
  assert.deepEqual(matchFaq("I would like to talk about something personal"), []);
  assert.deepEqual(matchFaq("Can I bring my child to the sessions?"), []);
  assert.deepEqual(matchFaq("What happens in a session?"), [13]);
  // Stems only match at the start of a word.
  assert.deepEqual(matchFaq("Wonderful scarf"), []);
});

test("an enquiry that matches the FAQ is answered with those answers", () => {
  const reply = composeEnquiry({ lang: "en", fullName: "Sam", topic: 0, message: "Do I get a certificate?" }, site);
  assert.deepEqual(reply.faqIds, [14]);
  assert.equal(reply.needsBilal, false);
  assert.match(reply.text, /Certificate of Completion/u);
  assert.match(reply.text, /> Do I get a certificate\?/u);
});

test("an enquiry that does not match, or is about partnership, waits for a personal reply", () => {
  assert.equal(composeEnquiry({ lang: "en", fullName: "Sam", topic: 5, message: "Can I bring my child?" }, site).needsBilal, true);
  const partner = composeEnquiry({ lang: "en", fullName: "Sam", topic: 2, message: "How much would a partnership cost?" }, site);
  assert.equal(partner.needsBilal, true);
  assert.deepEqual(partner.faqIds, []);
  assert.match(partner.text, /reply to you personally/u);
});

test("FAQ links become absolute links and student text is escaped in HTML", () => {
  const reply = composeEnquiry({ lang: "en", fullName: "<script>x</script>", topic: 0, message: "How do I enrol? <img src=x>" }, site);
  assert.ok(reply.faqIds.includes(7));
  assert.match(reply.text, /enrolment form \(https:\/\/site\.example\/#\/apply\)/u);
  assert.match(reply.html, /<a href="https:\/\/site\.example\/#\/apply">enrolment form<\/a>/u);
  assert.doesNotMatch(reply.html, /<script>|<img/u);
});

test("registration confirmation covers payment route and sponsorship in the student's language", () => {
  const org = composeRegistration({ lang: "en", fullName: "Ali", programmeId: "management", funding: "organisation", organisationName: "Acme Trust" }, site);
  assert.match(org.subject, /Management/u);
  assert.match(org.text, /Acme Trust will pay your fee/u);
  assert.doesNotMatch(org.text, /Sponsorship:/u);
  const ar = composeRegistration({ lang: "ar", fullName: "علي", programmeId: "management", funding: "self", paymentMethod: "bank-transfer", sponsorship: true }, site);
  assert.match(ar.subject, /الإدارة/u);
  assert.match(ar.text, /الرعاية/u);
  assert.match(ar.html, /dir="rtl"/u);
  for (const lang of ["tr", "ru"]) {
    const reply = composeRegistration({ lang, fullName: "X", programmeId: "management", funding: "self", paymentMethod: "cash" }, site);
    assert.doesNotMatch(reply.text, /undefined/u);
  }
});

test("queued rows are read whatever the column names, and topics may be labels", () => {
  assert.equal(topicIndex("Fees, payment and sponsorship"), 1);
  assert.equal(topicIndex("الشراكة"), 2);
  assert.equal(topicIndex("3"), 3);
  assert.equal(topicIndex("something else"), 5);
  const enquiry = readPayload("enquiry", { full_name: "Sam", email: "SAM@x.example", topic: "Courses", message: "Hi", lang: "tr" });
  assert.deepEqual([enquiry.email, enquiry.topic, enquiry.lang], ["sam@x.example", 0, "tr"]);
  const registration = readPayload("registration", { full_name: "Ali", email: "a@x.example", funding_route: "self", payment_method: "cash", sponsorship_requested: true, lang: null });
  assert.deepEqual([registration.funding, registration.sponsorship, registration.lang], ["self", true, "en"]);
});

function fakeDeps({ live = false, rows, failSend = false, approval = false }) {
  const calls = [], mail = [];
  return {
    calls, mail,
    rpc: async (name, args) => {
      calls.push([name, args]);
      if (name === "reply_settings_for_sender") return { live, require_approval: approval, test_recipient: "office@example.test", alert_email: "office@example.test", reply_to: "office@example.test" };
      if (name === "claim_replies") return rows;
      return null;
    },
    sendMail: async message => {
      if (failSend) throw new Error("smtp down");
      mail.push(message);
    },
  };
}
const config = { supabaseUrl: "https://db.example", serviceRoleKey: "role", smtpReady: true, siteUrl: site };
const post = () => new Request("https://fn.example/send-replies", { method: "POST" });

test("test mode sends every reply to the test address, and unmatched enquiries alert the centre", async () => {
  const deps = fakeDeps({ rows: [
    { id: "r1", kind: "registration", payload: { full_name: "Ali", email: "ali@student.example", programme_id: "management", funding_route: "self", payment_method: "cash", lang: "en" } },
    { id: "e1", kind: "enquiry", payload: { full_name: "Sam", email: "sam@student.example", topic: "Other", message: "Can I bring my child?", lang: "en" } },
  ] });
  const response = await handleSendReplies(post(), config, deps);
  assert.deepEqual(await response.json(), { sent: 2, held: 0, failed: 0, needsReply: 1 });
  assert.deepEqual(deps.mail.map(m => m.to), ["office@example.test", "office@example.test", "office@example.test"]);
  assert.match(deps.mail[0].subject, /^\[TEST for ali@student\.example\]/u);
  assert.match(deps.mail[2].subject, /Enquiry needs your reply/u);
  assert.equal(deps.mail[2].replyTo, "sam@student.example");
  const finished = deps.calls.filter(([name]) => name === "finish_reply").map(([, args]) => args);
  assert.deepEqual(finished.map(args => [args.p_id, args.p_ok, args.p_needs_reply]), [["r1", true, false], ["e1", true, true]]);
});

test("live mode sends to the student", async () => {
  const deps = fakeDeps({ live: true, rows: [{ id: "e2", kind: "enquiry", payload: { full_name: "Lee", email: "lee@student.example", topic: "Courses", message: "Is it online?", lang: "en" } }] });
  await handleSendReplies(post(), config, deps);
  assert.deepEqual(deps.mail.map(m => m.to), ["lee@student.example"]);
  assert.doesNotMatch(deps.mail[0].subject, /TEST/u);
});

test("a failed send is recorded for retry and never throws", async () => {
  const deps = fakeDeps({ rows: [{ id: "r2", kind: "registration", payload: { full_name: "Ali", email: "ali@student.example", funding_route: "self", payment_method: "cash" } }], failSend: true });
  const response = await handleSendReplies(post(), config, deps);
  assert.deepEqual(await response.json(), { sent: 0, held: 0, failed: 1, needsReply: 0 });
  const [, args] = deps.calls.find(([name]) => name === "finish_reply");
  assert.equal(args.p_ok, false);
  assert.match(args.p_error, /smtp down/u);
});

test("the sender refuses to run without SMTP settings or with GET", async () => {
  assert.equal((await handleSendReplies(post(), { ...config, smtpReady: false }, fakeDeps({ rows: [] }))).status, 503);
  assert.equal((await handleSendReplies(new Request("https://fn.example/"), config, fakeDeps({ rows: [] }))).status, 405);
});

const booking = {
  id: "2b7c9e10-0000-4000-8000-000000000001", full_name: "Huda", email: "huda@student.example", phone: "+963 900 000 000",
  programme_id: "management-intro-am", reference_code: "AS-1042", created_at: "2026-12-21T09:00:00Z", lang: "en",
};

test("a seat booking acknowledges the request without starting the payment clock", () => {
  const en = composeBooking(readPayload("registration", booking), site);
  assert.match(en.subject, /AS-1042/u);
  assert.match(en.text, /Do not pay yet/u);
  assert.doesNotMatch(en.text, /until 24 December 2026/u);
  assert.match(en.text, /Saturday, 23 January 2027, morning group, 9:00 to 11:30 AM/u);
  const ar = composeBooking(readPayload("registration", { ...booking, lang: "ar" }), site);
  assert.match(ar.html, /dir="rtl"/u);
  assert.match(ar.text, /عدم الدفع الآن/u);
  for (const lang of ["tr", "ru"]) assert.match(composeBooking(readPayload("registration", { ...booking, lang }), site).text, /AS-1042/u);
});

test("an approved one-day booking starts its 72 hours after approval", () => {
  const approved = composeBooking(readPayload("registration", {
    ...booking, decision_status: "approved", intro_approved_at: "2026-12-22T09:00:00Z",
  }), site);
  assert.match(approved.text, /\$10/u);
  assert.match(approved.text, /within 72 hours of approval/u);
  assert.doesNotMatch(approved.text, /25 December 2026/u);
});

test("a waitlisted booking says so and asks for no payment", () => {
  const reply = composeBooking(readPayload("registration", { ...booking, waitlisted: true }), site);
  assert.match(reply.subject, /waiting list/u);
  assert.doesNotMatch(reply.text, /\$10/u);
});

test("a booking without a reference number still gets one from its id", () => {
  const reply = composeBooking(readPayload("registration", { ...booking, reference_code: null }), site);
  assert.match(reply.subject, /AS-2B7C9E10/u);
});

test("every seat booking sends the student a confirmation and the centre a booking alert", async () => {
  const deps = fakeDeps({ live: true, rows: [{ id: "b1", kind: "registration", payload: booking }] });
  const response = await handleSendReplies(post(), config, deps);
  assert.deepEqual(await response.json(), { sent: 1, held: 0, failed: 0, needsReply: 0 });
  assert.equal(deps.mail.length, 2);
  assert.equal(deps.mail[0].to, "huda@student.example");
  assert.match(deps.mail[1].subject, /^New seat booking AS-1042: Huda/u);
  assert.equal(deps.mail[1].replyTo, "huda@student.example");
  assert.match(deps.mail[1].text, /Phone: \+963/u);
  assert.match(deps.mail[1].text, /Group: morning group/u);
});

test("an ordinary registration still sends no alert", async () => {
  const deps = fakeDeps({ live: true, rows: [{ id: "r3", kind: "registration", payload: { ...booking, programme_id: "management", reference_code: null } }] });
  await handleSendReplies(post(), config, deps);
  assert.equal(deps.mail.length, 1);
});

test("a booking without a known group lists both groups", () => {
  const reply = composeBooking(readPayload("registration", { ...booking, programme_id: "management-intro" }), site);
  assert.match(reply.text, /morning group 9:00 to 11:30 AM or afternoon group 1:30 to 4:00 PM/u);
});

test("the afternoon group id names the afternoon group", () => {
  const reply = composeBooking(readPayload("registration", { ...booking, programme_id: "management-intro-pm", lang: "ar" }), site);
  assert.match(reply.text, /المجموعة المسائية/u);
});

test("with approval on, nothing goes to the student: the reply is held and the centre gets the draft", async () => {
  const deps = fakeDeps({ live: true, approval: true, rows: [
    { id: "b2", kind: "registration", payload: booking },
    { id: "e3", kind: "enquiry", payload: { full_name: "Lee", email: "lee@student.example", topic: "Courses", message: "Is it online?", lang: "en" } },
  ] });
  const response = await handleSendReplies(post(), config, deps);
  assert.deepEqual(await response.json(), { sent: 0, held: 2, failed: 0, needsReply: 0 });
  assert.deepEqual(deps.mail.map(m => m.to), ["office@example.test", "office@example.test"]);
  assert.match(deps.mail[0].subject, /^Approve reply: New seat booking AS-1042/u);
  assert.match(deps.mail[0].text, /Nothing has been sent to them yet/u);
  assert.match(deps.mail[0].text, /Your booking number: AS-1042/u);
  assert.doesNotMatch(deps.mail[0].text, /They were asked to pay/u);
  assert.match(deps.mail[1].subject, /^Approve reply to Lee:/u);
  const held = deps.calls.filter(([name]) => name === "hold_reply").map(([, args]) => args.p_id);
  assert.deepEqual(held, ["b2", "e3"]);
  assert.equal(deps.calls.some(([name]) => name === "finish_reply"), false);
});

test("an approved reply goes to the student without a second alert", async () => {
  const deps = fakeDeps({ live: true, approval: true, rows: [{ id: "b3", kind: "registration", approval: "approved", payload: booking }] });
  const response = await handleSendReplies(post(), config, deps);
  assert.deepEqual(await response.json(), { sent: 1, held: 0, failed: 0, needsReply: 0 });
  assert.deepEqual(deps.mail.map(m => m.to), ["huda@student.example"]);
});

test("if the settings do not say approval is off, replies are held", async () => {
  const deps = fakeDeps({ live: true, approval: null, rows: [{ id: "e4", kind: "enquiry", payload: { full_name: "Lee", email: "lee@student.example", topic: "Courses", message: "Is it online?", lang: "en" } }] });
  await handleSendReplies(post(), config, deps);
  assert.equal(deps.mail.some(m => m.to === "lee@student.example"), false);
});
