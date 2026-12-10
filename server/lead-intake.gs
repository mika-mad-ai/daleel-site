/**
 * Daleel: receives the start form of daleel.io and, when Stripe is set up, opens the card form.
 *   Step 1: the WhatsApp number                        -> a new row, status "Number only".
 *   Step 2: company, number of users, terms            -> the same row is completed, status "New".
 *           If the site asks for it and Stripe is set up, a Stripe checkout session is created and its
 *           client secret is sent back, so the card form opens inside the page.
 *   Step 3: the site says the card form was completed  -> this script asks Stripe, and marks the row "Paid".
 * A number is therefore kept even when the next step is left unfinished.
 *
 * It is its own Apps Script project and writes to its own tab, "Free month requests", in an existing Google Sheet.
 *
 * Stripe (optional). In Project settings > Script properties, add:
 *   STRIPE_SECRET   the Stripe secret key (sk_test_… while testing, sk_live_… in production)
 *   STRIPE_PRICE    the id of the monthly price per user (price_…)
 * The secret key must only ever be typed there: never in this code, in the site, in an email or in a chat.
 *
 * After any change to this file: Deploy > Manage deployments > edit > New version (the address stays the same).
 */
const SHEET_ID = ''; // id of the Google Sheet that receives the requests
const NOTIFY = ''; // e.g. 'sales@daleel.io'
const SHEET = 'Free month requests'; // its own tab: created on the first request, existing tabs are left alone
const HEAD = ['Received (Dubai time)', 'WhatsApp', 'Status', 'Page', 'Referrer', 'Source', 'Medium', 'Campaign', 'Language', 'Device',
  'Company', 'Payment method', 'Terms', 'Completed (Dubai time)', 'Users', 'Payment', 'Stripe customer', 'Stripe subscription', 'Checkout session', 'Amount paid', 'Currency', 'Email', 'Terms version'];
const COL = { number: 2, status: 3, company: 11, payment: 12, terms: 13, completed: 14, users: 15, paid: 16, customer: 17, subscription: 18, session: 19, amount: 20, email: 22 };
const PAYMENTS = { card: 'Card', bank_transfer: 'Bank transfer' };
const STRIPE_VERSION = '2026-11-18.endive';

function doPost(e) {
  try {
    const d = JSON.parse((e.postData && e.postData.contents) || '{}');
    const number = String(d.whatsapp || '').replace(/[^\d+]/g, '');
    if (!/^\+?\d{9,15}$/.test(number)) return reply({ ok: false, error: 'number' });
    const step = Number(d.step) || 1;
    if (step === 3) return reply(confirmPayment(number, String(d.session || '')));

    const complete = step === 2;
    const company = String(d.company || '').trim().slice(0, 120);
    const payment = PAYMENTS[d.payment] || '';
    const users = Math.min(500, Math.max(1, Math.round(Number(d.users)) || 1));
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email || '').trim()) ? String(d.email).trim().slice(0, 160) : '';
    if (complete && (company.length < 2 || !payment || d.terms !== 'accepted')) return reply({ ok: false, error: 'details' });

    // the apostrophe keeps every value as plain text: a number is not turned into a formula or rounded
    const text = (v) => "'" + String(v || '').slice(0, 300);
    const when = now();
    let row = 0;
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = tab();
      // step 2 completes the latest unfinished row of the same number; otherwise a new row
      if (complete) row = findRow(sheet, COL.number, number, (r) => String(r[COL.status - 1]) !== 'Paid' && String(r[COL.status - 1]) !== 'Done');
      if (!row) {
        sheet.appendRow([when, text(number), complete ? 'New' : 'Number only', text(d.page), text(d.referrer), text(d.source), text(d.medium), text(d.campaign), text(d.language), text(d.device)]);
        row = sheet.getLastRow();
      }
      if (complete) {
        sheet.getRange(row, COL.status).setValue('New');
        sheet.getRange(row, COL.company, 1, 5).setValues([[text(company), payment, 'Accepted', when, users]]);
        sheet.getRange(row, COL.email, 1, 2).setValues([[text(email), text(d.terms_version)]]);
      }
    } finally {
      lock.releaseLock();
    }
    if (!complete) return reply({ ok: true });

    // the card form, when the site asks for it and Stripe is set up
    const out = { ok: true };
    if (d.checkout === 'embedded') {
      const session = createCheckout(number, company, users);
      if (session.id) {
        out.client_secret = session.client_secret;
        out.session = session.id;
        tab().getRange(row, COL.paid, 1, 4).setValues([['Card form opened', '', '', session.id]]);
      } else {
        tab().getRange(row, COL.paid).setValue('Card form not opened: ' + session.error);
      }
    }
    if (NOTIFY) {
      MailApp.sendEmail(NOTIFY, 'Daleel: new request, ' + company,
        'Company: ' + company + '\nEmail: ' + email + '\nUsers: ' + users + '\nWhatsApp number: ' + number + '\nTerms read: version ' + String(d.terms_version || '').slice(0, 10) + '\nPage: ' + String(d.page || '').slice(0, 300)
        + (out.session ? '\n\nThe card form was opened. A second email follows if the card is saved.' : '\n\nNo card was taken on the site: prepare the Order and send it by email.'));
    }
    return reply(out);
  } catch (err) {
    return reply({ ok: false, error: 'server' });
  }
}

/** Creates the Stripe checkout session shown inside the page: a monthly subscription, one unit per user. */
function createCheckout(number, company, users) {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('STRIPE_SECRET');
  const price = props.getProperty('STRIPE_PRICE');
  if (!secret || !price) return { error: 'Stripe is not set up' };
  const res = UrlFetchApp.fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'post',
    muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + secret, 'Stripe-Version': STRIPE_VERSION },
    payload: {
      mode: 'subscription',
      ui_mode: 'embedded_page',
      redirect_on_completion: 'never',
      'line_items[0][price]': price,
      'line_items[0][quantity]': String(users),
      'metadata[whatsapp]': number,
      'metadata[company]': company,
      'subscription_data[metadata][whatsapp]': number,
      'subscription_data[metadata][company]': company,
    },
  });
  const body = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() !== 200 || !body.client_secret) return { error: String((body.error && body.error.message) || res.getResponseCode()).slice(0, 200) };
  return { id: body.id, client_secret: body.client_secret };
}

/** Step 3: asks Stripe whether the session is complete, and marks the row. Nothing is trusted from the page. */
function confirmPayment(number, sessionId) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return { ok: false, error: 'session' };
  const secret = PropertiesService.getScriptProperties().getProperty('STRIPE_SECRET');
  if (!secret) return { ok: false, error: 'server' };
  const res = UrlFetchApp.fetch('https://api.stripe.com/v1/checkout/sessions/' + sessionId, {
    muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + secret, 'Stripe-Version': STRIPE_VERSION },
  });
  const body = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() !== 200) return { ok: false, error: 'server' };
  const paid = body.status === 'complete';
  // what Stripe charged, in the currency's main unit (Stripe counts AED in fils)
  const amount = paid && typeof body.amount_total === 'number' ? body.amount_total / 100 : null;
  const currency = String(body.currency || '').toUpperCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let row = 0;
  try {
    const sheet = tab();
    row = findRow(sheet, COL.session, sessionId, () => true);
    if (row) {
      sheet.getRange(row, COL.paid, 1, 3).setValues([[paid ? 'Card saved, ' + String(body.payment_status || '') : 'Not completed', String(body.customer || ''), String(body.subscription || '')]]);
      if (paid) {
        sheet.getRange(row, COL.status).setValue('Paid');
        if (amount !== null) sheet.getRange(row, COL.amount, 1, 2).setValues([[amount, currency]]);
      }
    }
  } finally {
    lock.releaseLock();
  }
  if (paid && row && NOTIFY) {
    MailApp.sendEmail(NOTIFY, 'Daleel: card saved, subscription started (' + number + ')',
      'WhatsApp number: ' + number + (amount !== null ? '\nAmount paid: ' + amount + ' ' + currency : '') + '\nStripe customer: ' + String(body.customer || '') + '\nStripe subscription: ' + String(body.subscription || '')
      + '\n\nCreate the access, then set the row to "Done" in the sheet.');
  }
  return { ok: true, paid: paid, amount: amount, currency: currency };
}

function tab() {
  const book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET);
  if (!sheet) { sheet = book.insertSheet(SHEET); sheet.setFrozenRows(1); }
  sheet.getRange(1, 1, 1, HEAD.length).setValues([HEAD]); // also adds the newer columns to an existing tab
  return sheet;
}

/** Latest row (among the last 300) whose column `col` equals `value` and that passes `keep`. 0 when none. */
function findRow(sheet, col, value, keep) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const from = Math.max(2, last - 300);
  const rows = sheet.getRange(from, 1, last - from + 1, HEAD.length).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][col - 1]) === value && keep(rows[i])) return from + i;
  }
  return 0;
}

function now() { return Utilities.formatDate(new Date(), 'Asia/Dubai', 'yyyy-MM-dd HH:mm'); }

function doGet() {
  const props = PropertiesService.getScriptProperties();
  return reply({ ok: true, service: 'daleel-lead-intake', version: 4, stripe: !!(props.getProperty('STRIPE_SECRET') && props.getProperty('STRIPE_PRICE')) });
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
