const headers = ["Application ID", "Submitted at", "Full name", "Email", "Course", "Assignee", "Status", "Reference", "Payment status", "WhatsApp", "Telegram", "Message", "Booking email", "Session date", "City and country", "Payment method", "Language", "Consent at", "Initial booking state", "Gender", "Age"];
const referenceColumn = headers.indexOf("Reference") + 1;
const paymentColumn = headers.indexOf("Payment status") + 1;
const bookingEmailColumn = headers.indexOf("Booking email") + 1;
const sessionDateColumn = headers.indexOf("Session date") + 1;
const statuses = ["New", "In progress", "Contacted", "Closed"];
const sheetName = "Applications";

function setupApplicationsSheet() {
  const properties = PropertiesService.getScriptProperties();
  const book = SpreadsheetApp.openById(properties.getProperty("APPLICATIONS_SPREADSHEET_ID"));
  const sheet = book.getSheetByName(sheetName) || book.insertSheet(sheetName);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
  } else if (!hasHeaders(sheet)) {
    const existing = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    const firstBlank = existing.findIndex(value => value === "");
    const configured = firstBlank >= 0 && existing.slice(0, firstBlank).every((value, index) => value === headers[index]) &&
      existing.slice(firstBlank).every(value => value === "");
    if (!configured) throw new Error("The Applications sheet already contains different columns");
    const missingHeaders = headers.slice(firstBlank);
    const rows = sheet.getLastRow() - 1;
    if (rows > 0 && !sheet.getRange(2, firstBlank + 1, rows, missingHeaders.length).isBlank()) {
      throw new Error("The Applications sheet already contains different columns");
    }
    sheet.getRange(1, firstBlank + 1, 1, missingHeaders.length).setValues([missingHeaders]).setFontWeight("bold");
  }

  sheet.setFrozenRows(1);
  const filter = sheet.getFilter();
  if (!filter) {
    sheet.getRange(1, 1, sheet.getMaxRows(), headers.length).createFilter();
  } else if (filter.getRange().getColumn() === 1 && filter.getRange().getLastColumn() < headers.length) {
    const columns = filter.getRange().getNumColumns();
    const criteria = Array.from({ length: columns }, (_, index) => filter.getColumnFilterCriteria(index + 1));
    filter.remove();
    const expanded = sheet.getRange(1, 1, sheet.getMaxRows(), headers.length).createFilter();
    criteria.forEach((criterion, index) => {
      if (criterion) expanded.setColumnFilterCriteria(index + 1, criterion);
    });
  }
  sheet.getRange("G2:G").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(statuses, true).setAllowInvalid(false).build(),
  );
  const names = (properties.getProperty("APPLICATIONS_ASSIGNEES") || "")
    .split("|").map(name => name.trim()).filter(Boolean);
  if (names.length) {
    sheet.getRange("F2:F").setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(names, true).setAllowInvalid(false).build(),
    );
  } else {
    sheet.getRange("F2:F").clearDataValidations();
  }
}

function hasHeaders(sheet) {
  return sheet.getRange(1, 1, 1, headers.length).getValues()[0]
    .every((value, index) => value === headers[index]);
}

function validSecret(expected, received) {
  if (!expected || expected.length < 32 || typeof received !== "string" ||
      expected.length !== received.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  }
  return difference === 0;
}

function textCell(value) {
  return /^\s*[=+\-@]/.test(value) ? "'" + value : value;
}

function bookingSessionDate(input) {
  return input.sessionDate ? Utilities.formatDate(new Date(input.sessionDate), "Asia/Damascus",
    "EEE, d MMM yyyy HH:mm") + " (Damascus)" : "";
}

function bookingEmail(input, properties) {
  if (input.bookingType !== "one_day") return null;
  const recipient = (properties.getProperty("APPLICATIONS_NOTIFICATION_EMAIL") || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) throw new Error("Booking notification email is not configured");
  const line = value => String(value || "").replace(/[\r\n\t]+/g, " ").trim();
  const bot = (properties.getProperty("APPLICATIONS_TELEGRAM_BOT_USERNAME") || "").trim().replace(/^@/, "");
  const link = /^[A-Za-z0-9_]{5,32}$/.test(bot) && /^AS-\d{4,19}$/.test(input.reference)
    ? `https://t.me/${bot}?start=booking_${input.reference}` : "";
  const details = [
    "New one-day booking request",
    `Booking ID: ${line(input.reference)}`,
    `Submitted at: ${line(input.createdAt)}`,
    `Status: ${input.waitlisted ? "Waiting list" : "Awaiting staff place approval; 72-hour booking period starts after approval"}`,
    `Course and group: ${line(input.course)}`,
    `Session date: ${bookingSessionDate(input) || "Not set"}`,
    `Gender: ${line(input.gender) || "Not provided"}`,
    `Age: ${line(input.age) || "Not provided"}`,
    `Full name: ${line(input.fullName)}`,
    `Email: ${line(input.email)}`,
    `WhatsApp: ${line(input.whatsapp) || "Not provided"}`,
    `Telegram: ${line(input.telegram) || "Not provided"}`,
    `City and country: ${line(input.location) || "Not provided"}`,
    `Preferred payment method: ${line(input.paymentMethod)}`,
    `Language: ${line(input.language)}`,
    `Consent recorded at: ${line(input.consentAt)}`,
    `Question or note: ${line(input.message) || "None"}`,
  ];
  const body = details.join("\n");
  const escaped = body.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const button = link ? `<a href="${link}" style="display:inline-block;padding:12px 18px;background:#17182f;color:#fff;text-decoration:none;border-radius:6px">Open booking in Telegram</a>` : "";
  return { recipient, subject: `One-day booking ${line(input.reference)} — ${line(input.fullName)}`,
    body: link ? `Open booking in Telegram: ${link}\n\n${body}` : body,
    htmlBody: `${button}<p>${escaped.replace(/\n/g, "<br>")}</p>` };
}

function checkBookingEmailSetup() {
  const properties = PropertiesService.getScriptProperties();
  const recipient = (properties.getProperty("APPLICATIONS_NOTIFICATION_EMAIL") || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error("Booking notification email is not configured");
  }
  console.log("Booking notification email is configured. Remaining mail quota: " + MailApp.getRemainingDailyQuota());
}

function doPost(event) {
  const reply = (ok, reference, paymentStatus) => ContentService.createTextOutput(JSON.stringify({ ok, reference, paymentStatus }))
    .setMimeType(ContentService.MimeType.JSON);
  let input;
  try {
    const body = event?.postData?.contents;
    if (typeof body !== "string" || body.length > 4096) return reply(false);
    input = JSON.parse(body);
  } catch (_) {
    return reply(false);
  }

  const properties = PropertiesService.getScriptProperties();
  if (!input || !validSecret(properties.getProperty("APPLICATIONS_SHEETS_SECRET"), input.secret)) return reply(false);
  if (typeof input.id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.id)) return reply(false);
  if (input.reference !== undefined &&
      (typeof input.reference !== "string" || !/^AS-\d{4,19}$/.test(input.reference))) return reply(false);
  if (input.paymentStatus !== undefined && (input.paymentStatus !== "Paid" || input.reference === undefined)) return reply(false);
  const fields = [[input.fullName, 240], [input.email, 254], [input.course, 120]];
  if (fields.some(([value, max]) => typeof value !== "string" || !value.trim() || value.length > max)) return reply(false);
  const contacts = [input.whatsapp, input.telegram, input.message].map((value, index) => {
    const max = [40, 120, 1000][index];
    return value === undefined || value === null ? "" :
      typeof value === "string" && value.length <= max && !value.includes("\0") ? value.trim() : null;
  });
  if (contacts.includes(null)) return reply(false);
  if (input.bookingType !== undefined && input.bookingType !== "one_day") return reply(false);
  if (input.bookingType === "one_day" &&
      (input.reference === undefined || typeof input.location !== "string" && input.location != null ||
       typeof input.paymentMethod !== "string" || typeof input.language !== "string" ||
       typeof input.consentAt !== "string" || typeof input.waitlisted !== "boolean" ||
       input.sessionDate != null && (typeof input.sessionDate !== "string" ||
         Number.isNaN(new Date(input.sessionDate).getTime())))) {
    console.error("One-day booking payload is incomplete");
    return reply(false);
  }
  if (input.gender != null || input.age != null) {
    if (!["male", "female"].includes(input.gender) || !Number.isSafeInteger(input.age) || input.age < 18) return reply(false);
  }
  const submitted = new Date(typeof input.createdAt === "string" ? input.createdAt : "");
  if (Number.isNaN(submitted.getTime())) return reply(false);
  const bookingValues = input.bookingType === "one_day" ? [
    bookingSessionDate(input), input.location || "", input.paymentMethod,
    input.language, input.consentAt, input.waitlisted ? "Waiting list" : "Awaiting place approval",
  ].map(value => textCell(String(value))) : ["", "", "", "", "", ""];

  bookingValues.push(input.gender || "", input.age ?? "");
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply(false);
  let stage = "sheet";
  try {
    const book = SpreadsheetApp.openById(properties.getProperty("APPLICATIONS_SPREADSHEET_ID"));
    const sheet = book.getSheetByName(sheetName);
    if (!sheet || !hasHeaders(sheet)) {
      console.error("Applications sheet headers do not match the deployed code");
      return reply(false);
    }
    const rows = sheet.getLastRow() - 1;
    const existing = rows > 0 && sheet.getRange(2, 1, rows, 1).createTextFinder(input.id).matchEntireCell(true).findNext();
    if (existing) {
      if (input.reference !== undefined) {
        const cell = sheet.getRange(existing.getRow(), referenceColumn);
        const stored = cell.getValue();
        if (stored !== "" && stored !== input.reference) return reply(false);
        if (stored === "") cell.setValue(input.reference);
      }
      if (input.paymentStatus) sheet.getRange(existing.getRow(), paymentColumn).setValue(input.paymentStatus);
      contacts.forEach((value, index) => {
        if (!value) return;
        const cell = sheet.getRange(existing.getRow(), paymentColumn + index + 1);
        if (cell.isBlank()) cell.setValue(textCell(value));
      });
      bookingValues.forEach((value, index) => {
        if (!value) return;
        const cell = sheet.getRange(existing.getRow(), sessionDateColumn + index);
        if (cell.isBlank()) cell.setValue(value);
      });
    } else {
      sheet.appendRow([input.id, submitted, textCell(input.fullName), textCell(input.email),
        textCell(input.course), "", statuses[0], input.reference || "", input.paymentStatus || "",
        ...contacts.map(textCell), "", ...bookingValues]);
    }
    SpreadsheetApp.flush();
    stage = "booking email";
    const notice = bookingEmail(input, properties);
    if (notice) {
      const row = existing ? existing.getRow() : sheet.getLastRow();
      const cell = sheet.getRange(row, bookingEmailColumn);
      if (cell.getValue() !== "Sent") {
        MailApp.sendEmail(notice.recipient, notice.subject, notice.body, { htmlBody: notice.htmlBody });
        cell.setValue("Sent");
        SpreadsheetApp.flush();
      }
    }
    return reply(true, input.reference, input.paymentStatus);
  } catch (error) {
    console.error("Applications delivery failed at " + stage + ": " +
      (error && error.message ? error.message : String(error)));
    return reply(false);
  } finally {
    lock.releaseLock();
  }
}
