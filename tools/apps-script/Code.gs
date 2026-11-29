/**
 * iTeach Hebrew – teacher logins (Google Apps Script, bound to the private Google Sheet).
 *
 * Does two things:
 *  1. Login lookup for the landing page: a teacher sends email + last name, gets back
 *     only their own logins. The sheet stays private; passwords never sit in the page.
 *  2. Welcome emails: sends every teacher their logins, now or at a scheduled time,
 *     from the "iTeach" menu that appears in the sheet.
 *
 * The sheet's first tab must have these headers in row 1 (any order):
 *   First name | Last name | Teacher email (teacher portal username) |
 *   Student portal username | Password (both portals) | Email sent
 *
 * Setup steps are in tools/apps-script/SETUP.md. No passwords live in this file.
 */

const CONFIG = {
  teacherPortal: 'https://teacher.iteach.co.il/',
  studentPortal: 'https://app.iteach.co.il/',
  landingPage:   'https://iteach.co.il/hebrew-help/',
  whatsappGroup: 'https://chat.whatsapp.com/F5FZLGxpFirBGIkmxbw8tY',
  senderName:    'iTeach Hebrew Team',
  subject:       'Your iTeach Hebrew logins',
  maxFailedTries: 8,        // per email address…
  lockMinutes:    15        // …within this many minutes
};

const COL = {
  first:   'First name',
  last:    'Last name',
  email:   'Teacher email (teacher portal username)',
  student: 'Student portal username',
  pass:    'Password (both portals)',
  sent:    'Email sent'
};

/* ---------------------------------------------------------------- sheet helpers */

function readTeachers_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  const values = sh.getDataRange().getDisplayValues();
  const head = values[0].map(h => String(h).trim());
  const idx = {};
  for (const k in COL) {
    idx[k] = head.indexOf(COL[k]);
    if (idx[k] < 0) throw new Error('Missing column in sheet: "' + COL[k] + '"');
  }
  const rows = values.slice(1).map((r, i) => ({
    row:     i + 2,
    first:   String(r[idx.first]).trim(),
    last:    String(r[idx.last]).trim(),
    email:   String(r[idx.email]).trim(),
    student: String(r[idx.student]).trim(),
    pass:    String(r[idx.pass]).trim(),
    sent:    String(r[idx.sent]).trim()
  })).filter(t => t.first || t.email);
  return { sheet: sh, sentCol: idx.sent + 1, rows: rows };
}

// lower-case, drop accents (á → a), keep letters and digits only
function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9֐-׿]/g, '');
}

// "Greenstin Septon" matches "Greenstin Septon", "greenstinsepton", "Greenstin" or "Septon"
function lastNameMatches_(typed, real) {
  const t = norm_(typed);
  if (!t) return false;
  if (t === norm_(real)) return true;
  return String(real).split(/[\s\-]+/).some(part => part && norm_(part) === t);
}

/* ---------------------------------------------------------------- 1. lookup endpoint */

function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) {}
  return json_(lookup_(body.email, body.last));
}

function doGet() {
  return json_({ ok: false, error: 'use_post' });
}

function lookup_(emailIn, lastIn) {
  const email = String(emailIn || '').trim().toLowerCase();
  if (!email || !lastIn) return { ok: false, error: 'missing' };

  const cache = CacheService.getScriptCache();
  const key = 'fail:' + email;
  const fails = Number(cache.get(key) || 0);
  if (fails >= CONFIG.maxFailedTries) return { ok: false, error: 'locked' };

  const t = readTeachers_().rows.find(r => r.email.toLowerCase() === email);
  if (!t || !lastNameMatches_(lastIn, t.last)) {
    cache.put(key, String(fails + 1), CONFIG.lockMinutes * 60);
    return { ok: false, error: 'no_match' };
  }
  cache.remove(key);
  return {
    ok: true,
    first: t.first,
    teacherUsername: t.email,
    studentUsername: t.student,
    password: t.pass
  };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------------------------------------------------------------- 2. welcome emails */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('iTeach')
    .addItem('1. Send a test email to me', 'sendTestEmailToMe')
    .addItem('2. Schedule welcome emails…', 'scheduleWelcomeEmails')
    .addItem('Send welcome emails now', 'sendWelcomeEmailsNow')
    .addItem('Show / cancel scheduled send', 'showSchedule')
    .addToUi();
}

function emailHtml_(t) {
  const btn = (href, label) =>
    '<a href="' + href + '" style="display:inline-block;background:#1B6FA8;color:#fff;text-decoration:none;' +
    'font-weight:700;padding:10px 18px;border-radius:8px">' + label + '</a>';
  const box = (title, user, link, label) =>
    '<div style="border:1px solid #D9E0E7;border-radius:12px;padding:16px 18px;margin:0 0 14px">' +
    '<div style="font-size:17px;font-weight:700;margin-bottom:8px">' + title + '</div>' +
    '<div style="margin:2px 0">Username: <b style="font-size:16px">' + user + '</b></div>' +
    '<div style="margin:2px 0 12px">Password: <b style="font-size:16px">' + t.pass + '</b></div>' +
    btn(link, label) + '</div>';
  return '' +
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#16202A;max-width:560px">' +
    '<div dir="rtl" style="font-size:26px;font-weight:800;color:#1B6FA8">שלום ' + t.first + '!</div>' +
    '<p>Welcome to <b>iTeach Hebrew</b>. Here are your personal logins. ' +
    'Both use the <b>same password</b>.</p>' +
    box('Teacher portal – your classes and students', t.email, CONFIG.teacherPortal, 'Open the teacher portal') +
    box('Student app – see what your students see', t.student, CONFIG.studentPortal, 'Open the student app') +
    '<p style="margin-top:18px">Tip: copy the username and password from this email and paste them in. ' +
    'Keep this email – you will need these details again.</p>' +
    '<p>All links and help in one place: <a href="' + CONFIG.landingPage + '">' + CONFIG.landingPage + '</a><br>' +
    'Questions? Our team is in the <a href="' + CONFIG.whatsappGroup + '">WhatsApp support group</a>.</p>' +
    '<p>See you soon,<br>' + CONFIG.senderName + '</p></div>';
}

function emailText_(t) {
  return 'Shalom ' + t.first + ',\n\nWelcome to iTeach Hebrew. Your logins (same password for both):\n\n' +
    'Teacher portal: ' + CONFIG.teacherPortal + '\n  Username: ' + t.email + '\n  Password: ' + t.pass + '\n\n' +
    'Student app: ' + CONFIG.studentPortal + '\n  Username: ' + t.student + '\n  Password: ' + t.pass + '\n\n' +
    'All links and help: ' + CONFIG.landingPage + '\nWhatsApp support group: ' + CONFIG.whatsappGroup +
    '\n\n' + CONFIG.senderName;
}

function sendOne_(to, t) {
  MailApp.sendEmail({
    to: to,
    subject: CONFIG.subject,
    name: CONFIG.senderName,
    body: emailText_(t),
    htmlBody: emailHtml_(t)
  });
}

// Sends the first teacher's email to YOU, so you can see exactly what teachers get.
function sendTestEmailToMe() {
  const me = Session.getActiveUser().getEmail();
  const t = readTeachers_().rows.find(r => r.email);
  sendOne_(me, t);
  SpreadsheetApp.getUi().alert('Test email sent to ' + me + ' (using ' + t.first + "'s details).");
}

// Sends to every teacher who has an email and an empty "Email sent" cell. Safe to run again.
function sendWelcomeEmails() {
  const data = readTeachers_();
  let sent = 0, skipped = [];
  data.rows.forEach(t => {
    if (t.sent) return;
    if (!t.email || !t.pass || !t.student) { skipped.push(t.first + ' ' + t.last); return; }
    sendOne_(t.email, t);
    data.sheet.getRange(t.row, data.sentCol).setValue(new Date());
    sent++;
  });
  clearTriggers_();
  return { sent: sent, skipped: skipped };
}

function sendWelcomeEmailsNow() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Send the welcome email to all teachers now?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const r = sendWelcomeEmails();
  ui.alert('Sent: ' + r.sent + (r.skipped.length ? '\nSkipped (missing email or login): ' + r.skipped.join(', ') : ''));
}

function scheduleWelcomeEmails() {
  const ui = SpreadsheetApp.getUi();
  const tz = Session.getScriptTimeZone();
  const res = ui.prompt('Schedule welcome emails',
    'When should the emails go out?\nWrite it like: 2026-12-01 09:00   (time zone: ' + tz + ')',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const m = res.getResponseText().trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})$/);
  if (!m) { ui.alert('Please write the date like 2026-12-01 09:00'); return; }
  const at = Utilities.parseDate(m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') + ' ' +
    m[4].padStart(2, '0') + ':' + m[5], tz, 'yyyy-MM-dd HH:mm');
  if (at.getTime() < Date.now() + 60 * 1000) { ui.alert('That time is in the past. Pick a later time.'); return; }
  clearTriggers_();
  ScriptApp.newTrigger('sendWelcomeEmails').timeBased().at(at).create();
  PropertiesService.getScriptProperties().setProperty('scheduledFor',
    Utilities.formatDate(at, tz, 'EEE d MMM yyyy, HH:mm') + ' (' + tz + ')');
  ui.alert('Scheduled. Emails will go out on ' +
    PropertiesService.getScriptProperties().getProperty('scheduledFor') +
    '.\nGoogle may send them up to ~15 minutes after that time.');
}

function showSchedule() {
  const ui = SpreadsheetApp.getUi();
  const has = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'sendWelcomeEmails');
  if (!has) { ui.alert('Nothing is scheduled.'); return; }
  const when = PropertiesService.getScriptProperties().getProperty('scheduledFor');
  if (ui.alert('Emails are scheduled for ' + when + '.\n\nCancel this scheduled send?', ui.ButtonSet.YES_NO) === ui.Button.YES) {
    clearTriggers_();
    ui.alert('Cancelled. Nothing will be sent.');
  }
}

function clearTriggers_() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendWelcomeEmails')
    .forEach(t => ScriptApp.deleteTrigger(t));
  PropertiesService.getScriptProperties().deleteProperty('scheduledFor');
}
