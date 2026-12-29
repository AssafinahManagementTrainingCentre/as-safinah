import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import { handleDelivery } from "../functions/deliver-applications/handler.js";

const config = {
  workerSecret: "worker-test-secret".repeat(3), sheetsSecret: "sheets-test-secret".repeat(3),
  supabaseUrl: "https://database.example", serviceRoleKey: "test-role",
  telegramToken: "test-token", telegramChatId: "42",
  sheetsUrl: "https://script.google.com/macros/s/test/exec",
};
const application = {
  application_id: "e772d82b-022b-49fd-9569-e85294c91d48",
  reference_code: "AS-0001",
  created_at: "2026-12-14T10:00:00Z", full_name: "=Example", email: "student@example.test",
  programme_id: "it-digital",
};
const invoke = secret => new Request("https://worker.example", {
  method: "POST", headers: { "x-delivery-secret": secret },
});

test("the worker rejects calls without its secret", async () => {
  const result = await handleDelivery(invoke("wrong"), config, () => assert.fail("No outbound requests expected"));
  assert.equal(result.status, 401);
});

test("Sheets success and Telegram throttling are recorded independently", async () => {
  const updates = {};
  const response = await handleDelivery(invoke(config.workerSecret), config, async (url, init) => {
    switch (new URL(url).pathname) {
      case "/rest/v1/rpc/claim_application_deliveries_with_payment_buttons":
        return Response.json(["telegram", "sheets"].map(channel => ({
          ...application, channel, lease_token: channel, payment_available: true,
        })));
      case "/rest/v1/rpc/finish_application_delivery": {
        const update = JSON.parse(init.body);
        updates[update.p_lease_token] = update;
        return Response.json(true);
      }
      case "/bottest-token/sendMessage": {
        const sent = JSON.parse(init.body);
        assert.equal(sent.chat_id, "42");
        assert.match(sent.text, /AS-0001/);
        assert.doesNotMatch(sent.text, new RegExp(application.application_id));
        assert.match(sent.text, /student@example\.test[\s\S]*IT & Digital Transformation/);
        assert.equal(sent.reply_markup.inline_keyboard[0][0].callback_data, "payment:AS-0001");
        assert.equal(sent.reply_markup.inline_keyboard[1][0].callback_data, "access:menu:AS-0001");
        return Response.json({ ok: false, parameters: { retry_after: 95 } }, { status: 429 });
      }
      case "/macros/s/test/exec":
        assert.equal(JSON.parse(init.body).id, application.application_id);
        assert.equal(JSON.parse(init.body).reference, "AS-0001");
        return Response.redirect("https://script.googleusercontent.com/result", 302);
      case "/result":
        assert.equal(init.body, undefined);
        return Response.json({ ok: true, reference: "AS-0001" });
      default:
        assert.fail("Unexpected request");
    }
  });
  assert.deepEqual(await response.json(), { claimed: 2, delivered: 1, retrying: 1, unconfirmed: 0 });
  assert.deepEqual(updates, {
    telegram: { p_lease_token: "telegram", p_delivered: false, p_retry_after: 95 },
    sheets: { p_lease_token: "sheets", p_delivered: true, p_retry_after: 0 },
  });
});

test("Telegram omits the payment button for an unpriced application or a group chat", async () => {
  for (const [payable, chatId] of [[false, "42"], [true, "-10042"]]) {
    const response = await handleDelivery(invoke(config.workerSecret), { ...config, telegramChatId: chatId },
      async (url, init) => {
        switch (new URL(url).pathname) {
          case "/rest/v1/rpc/claim_application_deliveries_with_payment_buttons":
            return Response.json([{ ...application, channel: "telegram", lease_token: "notice", payment_available: payable }]);
          case "/bottest-token/sendMessage":
            const keyboard = JSON.parse(init.body).reply_markup?.inline_keyboard;
            if (chatId === "42") assert.deepEqual(keyboard?.flat().map(button => button.callback_data), ["access:menu:AS-0001"]);
            else assert.equal(keyboard, undefined);
            return Response.json({ ok: true });
          case "/rest/v1/rpc/finish_application_delivery":
            return Response.json(true);
          default:
            assert.fail("Unexpected request");
        }
      });
    assert.equal((await response.json()).delivered, 1);
  }
});

test("new self-funded booking requests ask staff to approve a place before payment", async () => {
  const response = await handleDelivery(invoke(config.workerSecret), config, async (url, init) => {
    switch (new URL(url).pathname) {
      case "/rest/v1/rpc/claim_application_deliveries_with_payment_buttons":
        return Response.json([{ ...application, programme_id: "management-intro-am", channel: "telegram",
          lease_token: "booking", booking_required: true, place_approval_required: true,
          payment_available: false, session_starts_at: "2027-01-23T06:00:00Z",
          phone: "+963123456789", location: "Aqrabat", payment_method: "sham-cash",
          lang: "en", consent_at: "2026-12-22T09:29:00Z", waitlisted: false }]);
      case "/bottest-token/sendMessage": {
        const sent = JSON.parse(init.body);
        for (const field of ["New one-day booking request", "AS-0001", "23 January 2027",
          "Aqrabat", "Sham Cash", "+963123456789", "Awaiting staff place approval",
          "Language: en", "Consent recorded at:"]) assert.ok(sent.text.includes(field), field);
        assert.deepEqual(sent.reply_markup.inline_keyboard.flat().map(button => button.callback_data).filter(Boolean),
          ["booking:approve:AS-0001", "access:menu:AS-0001"]);
        return Response.json({ ok: true });
      }
      case "/rest/v1/rpc/finish_application_delivery": return Response.json(true);
      default: assert.fail("Unexpected request");
    }
  });
  assert.equal((await response.json()).delivered, 1);
});

test("one-day booking delivery passes the complete form to Sheets", async () => {
  const response = await handleDelivery(invoke(config.workerSecret), config, async (url, init) => {
    switch (new URL(url).pathname) {
      case "/rest/v1/rpc/claim_application_deliveries_with_payment_buttons":
        return Response.json([{ ...application, programme_id: "management-intro-am", channel: "sheets",
          lease_token: "intro", phone: "+963123456789", telegram_contact: "@student",
          message: "Call after noon", location: "Aqrabat", payment_method: "sham-cash",
          lang: "en", consent_at: "2026-12-22T09:29:00Z", waitlisted: false,
          session_starts_at: "2027-01-23T06:00:00Z" }]);
      case "/macros/s/test/exec": {
        const body = JSON.parse(init.body);
        assert.equal(body.bookingType, "one_day");
        assert.equal(body.reference, "AS-0001");
        assert.equal(body.whatsapp, "+963123456789");
        assert.equal(body.telegram, "@student");
        assert.equal(body.message, "Call after noon");
        assert.equal(body.location, "Aqrabat");
        assert.equal(body.paymentMethod, "sham-cash");
        assert.equal(body.language, "en");
        assert.equal(body.consentAt, "2026-12-22T09:29:00Z");
        assert.equal(body.waitlisted, false);
        assert.equal(body.sessionDate, "2027-01-23T06:00:00Z");
        return Response.json({ ok: true, reference: "AS-0001" });
      }
      case "/rest/v1/rpc/finish_application_delivery": return Response.json(true);
      default: assert.fail("Unexpected request");
    }
  });
  assert.equal((await response.json()).delivered, 1);
});

test("Sheets rejects unauthorized writes and keeps staff edits when the same application is delivered again", async () => {
  const rows = [];
  const headers = ["Application ID", "Submitted at", "Full name", "Email", "Course", "Assignee", "Status", "Reference", "Payment status"];
  const sheet = {
    getLastRow: () => rows.length + 1,
    getRange(row, column) {
      if (row === 1) return { getValues: () => [headers] };
      if (column === 8 || column === 9) {
        return { getValue: () => rows[row - 2][column - 1], setValue: value => { rows[row - 2][column - 1] = value; } };
      }
      return { createTextFinder: id => ({ matchEntireCell: () => ({ findNext: () => {
        const index = rows.findIndex(item => item[0] === id);
        return index < 0 ? null : { getRow: () => index + 2 };
      } }) }) };
    },
    appendRow: row => rows.push(row),
  };
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: key =>
      key === "APPLICATIONS_SHEETS_SECRET" ? config.sheetsSecret : "test-spreadsheet" }) },
    ContentService: { createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }), MimeType: { JSON: "json" } },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }), flush() {} },
  });
  vm.runInContext(await readFile(new URL("../integrations/google-sheets/Code.gs", import.meta.url), "utf8"), context);
  const send = (secret, reference, paymentStatus) => context.doPost({ postData: { contents: JSON.stringify({
    secret, id: application.application_id, createdAt: application.created_at, fullName: application.full_name,
    email: application.email, course: "IT & Digital Transformation", reference, paymentStatus,
  }) } });
  assert.equal(send("wrong", "AS-0001").ok, false);
  assert.equal(rows.length, 0);
  assert.equal(send(config.sheetsSecret).ok, true);
  assert.equal(rows[0][2], "'=Example");
  assert.equal(rows[0][6], "New");
  rows[0][5] = "Coordinator";
  rows[0][6] = "Contacted";
  assert.equal(send("wrong", "AS-0001", "Paid").ok, false);
  assert.equal(send(config.sheetsSecret, "AS-0001", "Reversed").ok, false);
  assert.equal(send(config.sheetsSecret, "AS-0001", "Paid").paymentStatus, "Paid");
  assert.equal(send(config.sheetsSecret, "AS-0001", "Paid").paymentStatus, "Paid");
  assert.equal(send(config.sheetsSecret, "AS-0001").reference, "AS-0001");
  assert.equal(rows.length, 1);
  assert.equal(rows[0][5], "Coordinator");
  assert.equal(rows[0][6], "Contacted");
  assert.equal(rows[0][7], "AS-0001");
  assert.equal(rows[0][8], "Paid");
  assert.equal(send(config.sheetsSecret, "AS-0002", "Paid").ok, false);

  rows.length = 0;
  assert.equal(send(config.sheetsSecret, "AS-0001", "Paid").ok, true);
  assert.equal(rows[0][8], "Paid");
  assert.equal(send(config.sheetsSecret, "AS-0001").ok, true);
  assert.equal(rows.length, 1);
  assert.equal(rows[0][8], "Paid");
});

test("a payment delivery retries unless the script acknowledges writing Paid", async () => {
  for (const acknowledge of [false, true]) {
    const response = await handleDelivery(invoke(config.workerSecret), config, async (url, init) => {
      switch (new URL(url).pathname) {
        case "/rest/v1/rpc/claim_application_deliveries_with_payment_buttons":
          return Response.json([{ ...application, channel: "sheets_payment", lease_token: "payment" }]);
        case "/macros/s/test/exec":
          assert.equal(JSON.parse(init.body).paymentStatus, "Paid");
          return Response.json({ ok: true, reference: "AS-0001", ...(acknowledge && { paymentStatus: "Paid" }) });
        case "/rest/v1/rpc/finish_application_delivery":
          assert.deepEqual(JSON.parse(init.body), {
            p_lease_token: "payment", p_delivered: acknowledge, p_retry_after: 0,
          });
          return Response.json(true);
        default:
          assert.fail("Unexpected request");
      }
    });
    assert.deepEqual(await response.json(), {
      claimed: 1, delivered: Number(acknowledge), retrying: Number(!acknowledge), unconfirmed: 0,
    });
  }
});

test("sheet setup adds the remaining columns and keeps existing filter criteria", async () => {
  const headers = ["Application ID", "Submitted at", "Full name", "Email", "Course", "Assignee", "Status", "Reference", ""];
  const courseCriterion = { visibleValues: ["Management"] };
  let filter = {
    getRange: () => ({ getColumn: () => 1, getNumColumns: () => 8, getLastColumn: () => 8 }),
    getColumnFilterCriteria: column => column === 5 ? courseCriterion : null,
    remove() { filter = null; },
  };
  const restored = new Map();
  const sheet = {
    getLastRow: () => 2,
    getMaxRows: () => 100,
    getFilter: () => filter,
    setFrozenRows: count => assert.equal(count, 1),
    getRange(row, column, height, width) {
      if (row === 1 && column === 1 && height === 100) return {
        createFilter: () => ({ setColumnFilterCriteria: (key, value) => restored.set(key, value) }),
      };
      if (row === "G2:G") return { setDataValidation() {} };
      if (row === "F2:F") return { clearDataValidations() {} };
      if (row === 1 && column === 1) return { getValues: () => [headers.slice()] };
      assert.equal(column, 9);
      assert.equal(height, 1);
      assert.equal(width, 13);
      if (row === 2) return { isBlank: () => true };
      return { setValues: values => { headers.splice(8, 13, ...values[0]); return { setFontWeight() {} }; } };
    },
  };
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: () => sheet }),
      newDataValidation: () => ({
        requireValueInList() { return this; },
        setAllowInvalid() { return this; },
        build() {},
      }),
    },
  });
  vm.runInContext(await readFile(new URL("../integrations/google-sheets/Code.gs", import.meta.url), "utf8"), context);
  context.setupApplicationsSheet();
  assert.equal(headers[7], "Reference");
  assert.equal(headers[8], "Payment status");
  assert.deepEqual(headers.slice(9), ["WhatsApp", "Telegram", "Message", "Booking email",
    "Session date", "City and country", "Payment method", "Language", "Consent at", "Initial booking state", "Gender", "Age"]);
  assert.deepEqual(restored, new Map([[5, courseCriterion]]));
});

test("one-day booking email includes every submitted field", async () => {
  const source = await readFile(new URL("../integrations/google-sheets/Code.gs", import.meta.url), "utf8");
  const context = vm.createContext({ Utilities: { formatDate: () => "Sat, 23 Jan 2027 09:00" } });
  vm.runInContext(source, context);
  const notice = context.bookingEmail({
    bookingType: "one_day", reference: "AS-0042", createdAt: "2026-12-22T09:30:00Z",
    waitlisted: false, course: "Introduction to Management (morning 9:00-11:30)",
    fullName: "Test Student", email: "student@example.test", whatsapp: "+963123456789",
    telegram: "@student", location: "Aqrabat, Syria", paymentMethod: "sham-cash",
    gender: "female", age: 18, sessionDate: "2027-01-23T06:00:00Z",
    language: "en", consentAt: "2026-12-22T09:29:00Z", message: "Please call after noon",
  }, { getProperty: key => key === "APPLICATIONS_NOTIFICATION_EMAIL" ? "bookings@example.test" : "TestBookingBot" });
  assert.match(notice.htmlBody, /href="https:\/\/t\.me\/TestBookingBot\?start=booking_AS-0042"/);
  assert.match(notice.body, /start=booking_AS-0042/);
  assert.equal(notice.recipient, "bookings@example.test");
  assert.match(notice.subject, /AS-0042.*Test Student/);
  for (const detail of ["AS-0042", "2026-12-22T09:30:00Z", "72-hour booking period starts after approval",
    "morning 9:00-11:30", "Test Student", "student@example.test", "+963123456789",
    "@student", "Aqrabat, Syria", "sham-cash", "Language: en", "2026-12-22T09:29:00Z",
    "Sat, 23 Jan 2027 09:00 (Damascus)",
    "Please call after noon"]) assert.ok(notice.body.includes(detail), detail);
});

test("an existing booking row sends its email once and records Sent", async () => {
  const source = await readFile(new URL("../integrations/google-sheets/Code.gs", import.meta.url), "utf8");
  const columns = ["Application ID", "Submitted at", "Full name", "Email", "Course", "Assignee", "Status", "Reference", "Payment status", "WhatsApp", "Telegram", "Message", "Booking email", "Session date", "City and country", "Payment method", "Language", "Consent at", "Initial booking state", "Gender", "Age"];
  const row = [application.application_id, new Date(application.created_at), "Student", "student@example.test",
    "Introduction to Management", "", "New", "AS-0001", "", "", "", "", "", "", "", "", "", "", ""];
  const sent = [];
  const sheet = {
    getLastRow: () => 2,
    getRange(index, column) {
      if (index === 1) return { getValues: () => [columns] };
      if (index === 2 && column === 1) return { createTextFinder: () => ({
        matchEntireCell: () => ({ findNext: () => ({ getRow: () => 2 }) }),
      }) };
      return {
        getValue: () => row[column - 1],
        setValue(value) { row[column - 1] = value; },
        isBlank: () => !row[column - 1],
      };
    },
  };
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => ({
      APPLICATIONS_SHEETS_SECRET: config.sheetsSecret,
      APPLICATIONS_SPREADSHEET_ID: "test-spreadsheet",
      APPLICATIONS_NOTIFICATION_EMAIL: "bookings@example.test",
    })[key] }) },
    ContentService: { createTextOutput: output => ({ setMimeType: () => JSON.parse(output) }), MimeType: { JSON: "json" } },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }), flush() {} },
    MailApp: { sendEmail: (...args) => sent.push(args) },
    Utilities: { formatDate: () => "Sat, 23 Jan 2027 09:00" },
  });
  vm.runInContext(source, context);
  const payload = { secret: config.sheetsSecret, id: application.application_id, reference: "AS-0001",
    createdAt: application.created_at, fullName: "Student", email: "student@example.test",
    course: "Introduction to Management", bookingType: "one_day", whatsapp: "+963123456789",
    telegram: "@student", message: "Call after noon", location: "Aqrabat", paymentMethod: "sham-cash",
    language: "en", consentAt: "2026-12-22T09:29:00Z", waitlisted: false,
    gender: "female", age: 18, sessionDate: "2027-01-23T06:00:00Z" };
  assert.equal(context.doPost({ postData: { contents: JSON.stringify(payload) } }).ok, true);
  assert.equal(row[12], "Sent");
  assert.equal(row[13], "Sat, 23 Jan 2027 09:00 (Damascus)");
  assert.equal(row[14], "Aqrabat");
  assert.equal(row[19], "female");
  assert.equal(row[20], 18);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], "bookings@example.test");
  assert.match(sent[0][2], /Full name: Student/);
  assert.equal(context.doPost({ postData: { contents: JSON.stringify(payload) } }).ok, true);
  assert.equal(sent.length, 1);
});
