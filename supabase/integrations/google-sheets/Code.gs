const headers = ["Application ID", "Submitted at", "Full name", "Email", "Course", "Assignee", "Status", "Reference", "Payment status", "WhatsApp", "Telegram", "Message"];
const referenceColumn = headers.indexOf("Reference") + 1;
const paymentColumn = headers.indexOf("Payment status") + 1;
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
    sheet.getRange("A:L").createFilter();
  } else if (filter.getRange().getColumn() === 1 && filter.getRange().getLastColumn() < headers.length) {
    const columns = filter.getRange().getNumColumns();
    const criteria = Array.from({ length: columns }, (_, index) => filter.getColumnFilterCriteria(index + 1));
    filter.remove();
    const expanded = sheet.getRange("A:L").createFilter();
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
  const submitted = new Date(typeof input.createdAt === "string" ? input.createdAt : "");
  if (Number.isNaN(submitted.getTime())) return reply(false);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply(false);
  try {
    const book = SpreadsheetApp.openById(properties.getProperty("APPLICATIONS_SPREADSHEET_ID"));
    const sheet = book.getSheetByName(sheetName);
    if (!sheet || !hasHeaders(sheet)) return reply(false);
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
    } else {
      sheet.appendRow([input.id, submitted, textCell(input.fullName), textCell(input.email),
        textCell(input.course), "", statuses[0], input.reference || "", input.paymentStatus || "",
        ...contacts.map(textCell)]);
    }
    SpreadsheetApp.flush();
    return reply(true, input.reference, input.paymentStatus);
  } catch (_) {
    return reply(false);
  } finally {
    lock.releaseLock();
  }
}
