/**
 * The outreach leads spreadsheet's web app: a Google Apps Script bound to it.
 * The first tab holds the leads (row 1 = headers). The website's admin reads it on Sync and keeps
 * each business's outreach state in Firestore (outreach_prospects). It writes back only Lead ID,
 * Status and Preview link, so the team can follow progress in the sheet.
 *
 * Setup (once, by the spreadsheet owner):
 *   1. In the spreadsheet: Extensions > Apps Script, replace Code.gs with this file, save.
 *   2. Project Settings > Script properties: add SECRET = the website's SHEET_SECRET, and
 *      SHEET_ID = the spreadsheet's id (the long part of its URL between /d/ and /edit).
 *   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *      Copy the URL ending in /exec into the website's SHEET_URL.
 *   After editing this file: Deploy > Manage deployments > edit > Version: New version.
 *
 * POST {secret, action: "read"}  ->  {headers: [...], rows: [[...], ...]}   (cell text as shown)
 * POST {secret, action: "update", updates: [{id | row, expect, set}, ...]}  ->  {results: [true | false, ...]}
 *   id: the row's Lead ID; row: the sheet row number instead (2 = first lead).
 *   expect: {column: text} that must all still match, or that update is skipped (false).
 *   set: {column: text} written as plain text; a missing column is added at the end.
 *   Column names match loosely: "Preview link" is preview_link.
 */
function doPost(e) {
  var out;
  try {
    out = handle(JSON.parse(e.postData.contents));
  } catch (err) {
    out = { error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(req) {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty("SECRET");
  if (!secret || digest(req.secret) !== digest(secret)) return { error: "Wrong secret" };
  // Google's docs say getActive() isn't available to a bound script run as a web app; openById is.
  var id = props.getProperty("SHEET_ID");
  var sheet = (id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive()).getSheets()[0];
  if (req.action === "read") {
    var grid = sheet.getDataRange().getDisplayValues();
    return { headers: grid[0], rows: grid.slice(1) };
  }
  if (req.action === "update") {
    var lock = LockService.getScriptLock();
    lock.waitLock(20000); // one writer at a time, so expect -> set can't interleave
    try {
      return { results: applyUpdates(sheet, req.updates || []) };
    } finally {
      SpreadsheetApp.flush(); // writes land before the next writer reads (LockService docs)
      lock.releaseLock();
    }
  }
  return { error: "Unknown action" };
}

function applyUpdates(sheet, updates) {
  var grid = sheet.getDataRange().getDisplayValues();
  var cols = grid[0].map(norm);
  function column(name) {
    var i = cols.indexOf(norm(name));
    if (i < 0) {
      i = cols.push(norm(name)) - 1;
      sheet.getRange(1, i + 1).setValue(name);
    }
    return i;
  }
  return updates.map(function (u) {
    var idCol = cols.indexOf("lead_id");
    var r = -1;
    if (u.id) {
      for (var n = 1; n < grid.length && r < 0; n++) if (idCol >= 0 && String(grid[n][idCol]).trim() === u.id) r = n;
    } else r = Number(u.row) - 1;
    if (!(r >= 1 && r < grid.length)) return false;
    var row = grid[r];
    var expect = u.expect || {};
    for (var k in expect) {
      var i = cols.indexOf(norm(k));
      if ((i < 0 ? "" : row[i] || "") !== String(expect[k])) return false;
    }
    var set = u.set || {};
    for (var key in set) {
      var c = column(key);
      var value = String(set[key]);
      // Plain text, so Sheets never turns a date or a "+44" phone into a number.
      // setValue still reads a leading "=" as a formula; the "'" prefix keeps it text (and isn't shown).
      sheet.getRange(r + 1, c + 1).setNumberFormat("@").setValue(value.charAt(0) === "=" ? "'" + value : value);
      row[c] = value;
    }
    return true;
  });
}

function norm(name) {
  return String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

// Compares hashes, not the secrets themselves, so the time taken says nothing about the secret.
function digest(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));
}
