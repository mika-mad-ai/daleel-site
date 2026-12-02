/**
 * Daleel: saves the WhatsApp numbers typed in "Try Daleel free" on daleel.io.
 *
 * Each number becomes one row in the Google Sheet this script is attached to, and an email is sent
 * so the team can create the access.
 *
 * It is its own Apps Script project (script.new) and writes to its own tab, "Free month requests", in an existing Google Sheet,
 * so it never touches the other scripts attached to that sheet.
 *
 * Set-up (once):
 *  1. Go to script.new, paste this file, and set SHEET_ID to the id of the Google Sheet
 *     (the long code between /d/ and /edit in its address).
 *  2. Set NOTIFY below to the address that should receive each new number (or leave '' for no email).
 *  3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *  4. Copy the web app address (it ends with /exec) into LEAD_URL in src/main.js.
 * After any change to this file: Deploy > Manage deployments > edit > New version.
 */
const SHEET_ID = ''; // id of the Google Sheet that receives the numbers
const NOTIFY = ''; // e.g. 'sales@daleel.io'
const SHEET = 'Free month requests'; // its own tab: created on the first request, existing tabs are left alone
const HEAD = ['Received (Dubai time)', 'WhatsApp', 'Status', 'Page', 'Referrer', 'Source', 'Medium', 'Campaign', 'Language', 'Device'];

function doPost(e) {
  try {
    const d = JSON.parse((e.postData && e.postData.contents) || '{}');
    const number = String(d.whatsapp || '').replace(/[^\d+]/g, '');
    if (!/^\+?\d{9,15}$/.test(number)) return reply({ ok: false, error: 'number' });

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
      let sheet = book.getSheetByName(SHEET);
      if (!sheet) { sheet = book.insertSheet(SHEET); sheet.appendRow(HEAD); sheet.setFrozenRows(1); }
      const when = Utilities.formatDate(new Date(), 'Asia/Dubai', 'yyyy-MM-dd HH:mm');
      // the apostrophe keeps every value as plain text: a number is not turned into a formula or rounded
      const text = (v) => "'" + String(v || '').slice(0, 300);
      sheet.appendRow([when, text(number), 'New', text(d.page), text(d.referrer), text(d.source), text(d.medium), text(d.campaign), text(d.language), text(d.device)]);
    } finally {
      lock.releaseLock();
    }

    if (NOTIFY) {
      MailApp.sendEmail(NOTIFY, 'Daleel: new free-month request ' + number,
        'WhatsApp number: ' + number + '\nPage: ' + String(d.page || '').slice(0, 300) + '\n\nCreate the access, then set the row to "Done" in the sheet.');
    }
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: 'server' });
  }
}

function doGet() { return reply({ ok: true, service: 'daleel-lead-intake' }); }

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
