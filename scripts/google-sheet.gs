// Google Apps Script for the RSVP sheet. Paste into the sheet's Extensions → Apps Script,
// set TOKEN to the same value as SHEET_WEBHOOK_TOKEN in Vercel, then Deploy → New deployment →
// Web app (Execute as: Me, Who has access: Anyone) and put the web app URL in SHEET_WEBHOOK_URL.
//
// The site sends {token, events: [...]}. Every event is appended to "Log"; "Replies" keeps one
// up-to-date row per reply (deleted replies are removed there, but stay in the log).

const TOKEN = "PASTE-TOKEN-HERE";

const HEADERS = [
  "When", "Action", "Status", "Name", "Attending", "Party size", "Plus-one name", "Dinner", "Phone",
  "Street", "City", "State", "ZIP", "Song", "Note", "Invited as", "Side", "Reply ID",
];
const KEYS = [
  null, "action", "status", "name", "attending", "party_size", "plus_one_name", "meal", "phone",
  "street", "city", "state", "zip", "song", "note", "invited_as", "side", "reply_id",
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== TOKEN) return out({ ok: false, error: "Wrong token" });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const log = tab(ss, "Log");
    const replies = tab(ss, "Replies");
    const now = new Date();
    let written = 0;
    (body.events || []).forEach(function (ev) {
      const row = KEYS.map(function (k, i) { return i === 0 ? now : asText(ev[k]); });
      log.appendRow(row);
      upsert(replies, ev, row);
      written++;
    });
    return out({ ok: true, written: written });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** One row per reply in "Replies": update it in place, add it if new, remove it when deleted. */
function upsert(sheet, ev, row) {
  const id = ev.reply_id;
  // A reply the site couldn't save has no id yet; keep it visible so it can be re-entered.
  if (!id) {
    if (ev.status !== "Saved") sheet.appendRow(row);
    return;
  }
  const idCol = KEYS.length;
  const last = sheet.getLastRow();
  const ids = last > 1 ? sheet.getRange(2, idCol, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  const i = ids.indexOf(id);
  if (ev.status === "Deleted") {
    if (i >= 0) sheet.deleteRow(i + 2);
    return;
  }
  if (i >= 0) sheet.getRange(i + 2, 1, 1, row.length).setValues([row]);
  else sheet.appendRow(row);
}

function tab(ss, name) {
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sheet;
}

/** Keeps guest text as text: no formulas, and ZIP codes keep their leading zeros. */
function asText(v) {
  const s = v == null ? "" : String(v);
  return /^[=+\-@0-9]/.test(s) ? "'" + s : s;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
