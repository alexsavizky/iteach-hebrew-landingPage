/**
 * iTeach Hebrew – teacher logins (Google Apps Script, bound to the private Google Sheet).
 *
 * Does two things:
 *  1. Login lookup for the landing page: a teacher sends email + last name, gets back
 *     only their own logins. The sheet stays private; passwords never sit in the page.
 *  2. Welcome emails: sends the welcome email (with their logins) to the people ticked in
 *     the "Send in next batch" column, now or at a scheduled Israel time, from the
 *     "iTeach" menu that appears in the sheet.
 *
 * The sheet's first tab must have these headers in row 1 (any order):
 *   First name | Last name | Teacher email (teacher portal username) |
 *   Student portal username | Password (both portals) | Email sent
 * plus "Send in next batch" (checkboxes) for sending; the menu can add it for you.
 *
 * Setup steps are in tools/apps-script/SETUP.md. No passwords live in this file.
 */

const CONFIG = {
  teacherPortal: 'https://teacher.iteach.co.il/',
  studentPortal: 'https://app.iteach.co.il/',
  landingPage:   'https://hebrew-help.iteach.co.il/',
  whatsappGroup: 'https://chat.whatsapp.com/F5FZLGxpFirBGIkmxbw8tY',
  logoUrl:       'https://hebrew-help.iteach.co.il/iteach-logo.png',
  senderName:    'The iTeach Team',
  subject:       'Welcome to the JEDAI Online Training – your iTeach logins',
  // People copied (BCC) on every welcome email, comma-separated. Kept empty in the public repo;
  // fill it in the copy you paste into the sheet's Apps Script.
  bcc:           '',
  timeZone:      'Asia/Jerusalem',  // scheduling is always in Israel time
  maxFailedTries: 8,                // per email address…
  lockMinutes:    15                // …within this many minutes
};

const COL = {
  first:   'First name',
  last:    'Last name',
  email:   'Teacher email (teacher portal username)',
  student: 'Student portal username',
  pass:    'Password (both portals)',
  sent:    'Email sent'
};
const SEND_COL = 'Send in next batch';

/* ---------------------------------------------------------------- sheet helpers */

function readTeachers_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  const values = sh.getDataRange().getValues();
  const shown = sh.getDataRange().getDisplayValues();
  const head = shown[0].map(h => String(h).trim());
  const idx = {};
  for (const k in COL) {
    idx[k] = head.indexOf(COL[k]);
    if (idx[k] < 0) throw new Error('Missing column in sheet: "' + COL[k] + '"');
  }
  const sendIdx = head.indexOf(SEND_COL);
  const rows = shown.slice(1).map((r, i) => ({
    row:     i + 2,
    first:   String(r[idx.first]).trim(),
    last:    String(r[idx.last]).trim(),
    email:   String(r[idx.email]).trim(),
    student: String(r[idx.student]).trim(),
    pass:    String(r[idx.pass]).trim(),
    sent:    String(r[idx.sent]).trim(),
    send:    sendIdx >= 0 && values[i + 1][sendIdx] === true
  })).filter(t => t.first || t.email);
  return { sheet: sh, sentCol: idx.sent + 1, hasSendCol: sendIdx >= 0, rows: rows };
}

// the people the next send goes to: ticked, not sent yet, and with full details
function batch_(data) {
  const go = [], incomplete = [];
  data.rows.forEach(t => {
    if (!t.send || t.sent) return;
    if (!t.email || !t.pass || !t.student) incomplete.push(t.first + ' ' + t.last);
    else go.push(t);
  });
  return { go: go, incomplete: incomplete };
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

/* ---------------------------------------------------------------- 2. the welcome email */

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// logo: "cid:logo" when it is attached inline, otherwise the public URL
function emailHtml_(t, logoSrc) {
  const BLUE = '#1B6FA8', INK = '#16202A', MUTED = '#4D5866', LINE = '#D9E0E7', SOFT = '#F5F8FB';
  const font = "font-family:Heebo,'Segoe UI',Arial,Helvetica,sans-serif;";
  const p = (html) => '<p style="margin:0 0 16px;' + font + 'font-size:16px;line-height:1.6;color:' + INK + '">' + html + '</p>';
  const button = (href, label, bg) =>
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
    '<td bgcolor="' + (bg || BLUE) + '" style="border-radius:8px;background-color:' + (bg || BLUE) + '">' +
    '<a href="' + href + '" target="_blank" style="display:inline-block;padding:11px 22px;' + font +
    'font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;background-color:' + (bg || BLUE) +
    ';border:1px solid ' + (bg || BLUE) + '"><span style="color:#ffffff">' + label + '</span></a>' +
    '</td></tr></table>';
  const field = (label, value) =>
    '<tr><td style="padding:4px 0;' + font + 'font-size:13px;color:' + MUTED + ';width:96px;vertical-align:top">' + label + '</td>' +
    '<td style="padding:4px 0;' + font + 'font-size:16px;font-weight:700;color:' + INK + ';word-break:break-all">' + value + '</td></tr>';
  const card = (icon, title, link, user, label) =>
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ' + LINE +
    ';border-radius:12px;background-color:#ffffff;margin:0 0 14px" bgcolor="#ffffff"><tr><td style="padding:18px 20px">' +
    '<div style="' + font + 'font-size:18px;font-weight:800;color:' + INK + ';margin:0 0 10px">' + icon + '&nbsp; ' + title + '</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px">' +
    field('Link', '<a href="' + link + '" target="_blank" style="color:' + BLUE + ';font-weight:700;text-decoration:none">' + esc_(link.replace(/^https:\/\//, '').replace(/\/$/, '')) + '</a>') +
    field('Username', esc_(user)) +
    field('Password', '<span style="font-family:Consolas,Menlo,monospace;letter-spacing:.5px">' + esc_(t.pass) + '</span>') +
    '</table>' + button(link, label) + '</td></tr></table>';

  return '' +
  '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
  '<body style="margin:0;padding:0;background-color:' + SOFT + '">' +
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + SOFT + '" style="background-color:' + SOFT + '"><tr><td align="center" style="padding:28px 12px">' +
  '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ' + LINE + '">' +

  // header: logo + coloured band
  '<tr><td align="center" style="padding:28px 24px 18px"><img src="' + logoSrc + '" width="190" alt="iTeach" style="display:block;width:190px;max-width:60%;height:auto;border:0"></td></tr>' +
  '<tr><td bgcolor="' + BLUE + '" style="height:4px;line-height:4px;font-size:0;background-color:' + BLUE + '">&nbsp;</td></tr>' +

  // greeting
  '<tr><td style="padding:30px 32px 6px">' +
  '<div dir="rtl" lang="he" style="' + font + 'font-size:30px;font-weight:800;color:' + BLUE + ';text-align:center;line-height:1.2">ברוכים הבאים!</div>' +
  '<div style="' + font + 'font-size:22px;font-weight:800;color:' + INK + ';text-align:center;line-height:1.3;margin:8px 0 24px">Welcome to the JEDAI Online Training Sessions</div>' +
  p('Dear ' + esc_(t.first) + ',') +
  p('We at iTeach are so glad to have you begin the online training with us. As per the invites you received, we will begin training this week on <b>December 2</b>.') +
  '</td></tr>' +

  // teacher hub / WhatsApp call-out
  '<tr><td style="padding:0 32px 8px">' +
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E4F0F9" style="background-color:#E4F0F9;border-radius:12px;border:1px solid #BCD7EC"><tr><td bgcolor="#E4F0F9" style="padding:18px 20px;background-color:#E4F0F9;border-radius:12px">' +
  '<div style="' + font + 'font-size:16px;line-height:1.55;color:' + INK + ';margin:0 0 12px"><b>First step:</b> open the <a href="' + CONFIG.landingPage + '" target="_blank" style="color:' + BLUE + ';font-weight:700">iTeach Hebrew Teacher Hub</a> and click to join the <b>WhatsApp Support Group</b> for the online training.</div>' +
  button(CONFIG.landingPage, 'Open the Teacher Hub') +
  '</td></tr></table></td></tr>' +

  // story
  '<tr><td style="padding:22px 32px 4px">' +
  p('Our training group is made up of Hebrew educators from many different communities and schools around the world, all connected through the JEDAI Project and by a shared love of the Hebrew language and its people. A language lives only when it\'s spoken, taught and passed on, and the work you do every day is how Hebrew keeps living. So thank you for being part of this.') +
  p('Over the nine training modules you\'ll get to know iTeach and the JEDAI tool from both sides of the classroom: as a teacher building and guiding lessons, and as a student meeting Hebrew through an AI learning companion.') +
  p('Below are your log-in details, so you can view the platform from both the educator and the student perspective.') +
  '</td></tr>' +

  // the two logins
  '<tr><td style="padding:4px 32px 6px">' +
  card('🧑‍🏫', 'Your Teacher Portal', CONFIG.teacherPortal, t.email, 'Open the Teacher Portal') +
  card('🎒', 'Your Student App', CONFIG.studentPortal, t.student, 'Open the Student App') +
  '</td></tr>' +

  // closing
  '<tr><td style="padding:14px 32px 30px">' +
  p('We recommend logging in to both before the online training so you\'re ready from the first minute. If anything doesn\'t work, just reply to this email and we\'ll sort it out.') +
  p('We can\'t wait to start this journey with you.<br><bdi lang="he">בהצלחה</bdi>, and see you soon!') +
  '<p style="margin:22px 0 0;' + font + 'font-size:16px;line-height:1.5;color:' + INK + '">Warm regards,<br><b>The iTeach Team</b></p>' +
  '</td></tr>' +

  // footer
  '<tr><td bgcolor="' + SOFT + '" style="padding:16px 32px;background-color:' + SOFT + ';border-top:1px solid ' + LINE + ';' + font + 'font-size:12px;line-height:1.5;color:' + MUTED + ';text-align:center">' +
  'Your personal login details are in this email, so please keep it and don\'t forward it.<br>' +
  'All links and help in one place: <a href="' + CONFIG.landingPage + '" style="color:' + BLUE + '">hebrew-help.iteach.co.il</a>' +
  '</td></tr>' +

  '</table></td></tr></table></body></html>';
}

function emailText_(t) {
  return 'Dear ' + t.first + ',\n\n' +
    'Welcome – ברוכים הבאים – to the JEDAI Online Training Sessions!\n\n' +
    'We at iTeach are so glad to have you begin the online training with us. As per the invites you received, ' +
    'we will begin training this week on December 2.\n\n' +
    'Please open the iTeach Hebrew Teacher Hub and click to join the WhatsApp Support Group for the online training:\n' +
    CONFIG.landingPage + '\n\n' +
    'Our training group is made up of Hebrew educators from many different communities and schools around the world, ' +
    'all connected through the JEDAI Project and by a shared love of the Hebrew language and its people. A language lives ' +
    'only when it\'s spoken, taught and passed on, and the work you do every day is how Hebrew keeps living. ' +
    'So thank you for being part of this.\n\n' +
    'Over the nine training modules you\'ll get to know iTeach and the JEDAI tool from both sides of the classroom: ' +
    'as a teacher building and guiding lessons, and as a student meeting Hebrew through an AI learning companion.\n\n' +
    'Below are your log-in details, so you can view the platform from both the educator and the student perspective.\n\n' +
    'YOUR TEACHER PORTAL\nLink: ' + CONFIG.teacherPortal + '\nUsername: ' + t.email + '\nPassword: ' + t.pass + '\n\n' +
    'YOUR STUDENT APP\nLink: ' + CONFIG.studentPortal + '\nUsername: ' + t.student + '\nPassword: ' + t.pass + '\n\n' +
    'We recommend logging in to both before the online training so you\'re ready from the first minute. ' +
    'If anything doesn\'t work, just reply to this email and we\'ll sort it out.\n\n' +
    'We can\'t wait to start this journey with you.\nבהצלחה, and see you soon!\n\nWarm regards,\nThe iTeach Team';
}

function logoBlob_() {
  try { return UrlFetchApp.fetch(CONFIG.logoUrl).getBlob().setName('iteach-logo.png'); }
  catch (e) { return null; }
}

function sendOne_(to, t, logo, withBcc) {
  const msg = {
    to: to,
    subject: CONFIG.subject,
    name: CONFIG.senderName,
    body: emailText_(t),
    htmlBody: emailHtml_(t, logo ? 'cid:logo' : CONFIG.logoUrl)
  };
  if (logo) msg.inlineImages = { logo: logo };
  if (withBcc && CONFIG.bcc) msg.bcc = CONFIG.bcc;
  MailApp.sendEmail(msg);
}

/* ---------------------------------------------------------------- 3. menu: test, schedule, send */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('iTeach')
    .addItem('Add the "Send in next batch" checkboxes', 'addSendColumn')
    .addSeparator()
    .addItem('1. Send a test email to me', 'sendTestEmailToMe')
    .addItem('2. Schedule welcome emails (Israel time)…', 'scheduleWelcomeEmails')
    .addItem('Show / cancel scheduled send', 'showSchedule')
    .addSeparator()
    .addItem('Send welcome emails now', 'sendWelcomeEmailsNow')
    .addToUi();
}

function addSendColumn() {
  const ui = SpreadsheetApp.getUi();
  const data = readTeachers_();
  if (data.hasSendCol) { ui.alert('The "' + SEND_COL + '" column is already there. Tick the people who should get the next email.'); return; }
  const sh = data.sheet, col = sh.getLastColumn() + 1, last = sh.getLastRow();
  sh.getRange(1, col).setValue(SEND_COL).setFontWeight('bold');
  sh.getRange(2, col, last - 1, 1).insertCheckboxes();
  sh.setColumnWidth(col, 150);
  ui.alert('Added the "' + SEND_COL + '" column at the end of the sheet.\n\nTick the people who should get the next welcome email.');
}

// Sends a sample of the email to YOU only, with placeholders instead of anyone's real login. No BCC.
function sendTestEmailToMe() {
  const me = Session.getActiveUser().getEmail();
  const sample = { first: '[Teacher name]', last: '', email: '[teacher username]',
                   student: '[student username]', pass: '[password]' };
  sendOne_(me, sample, logoBlob_(), false);
  SpreadsheetApp.getUi().alert('Test email sent to ' + me + ', with placeholders instead of real logins. Nobody else got it.');
}

// Sends to the ticked people who haven't had it yet. Used by the schedule and by "send now".
function sendWelcomeEmails() {
  const data = readTeachers_();
  if (!data.hasSendCol) throw new Error('No "' + SEND_COL + '" column: nothing sent.');
  const b = batch_(data), logo = logoBlob_();
  b.go.forEach(t => {
    sendOne_(t.email, t, logo, true);
    data.sheet.getRange(t.row, data.sentCol).setValue(new Date());
  });
  clearTriggers_();
  return { sent: b.go.length, skipped: b.incomplete };
}

function namesList_(b) {
  return b.go.map(t => '• ' + t.first + ' ' + t.last + ' – ' + t.email).join('\n') +
    (b.incomplete.length ? '\n\nTicked but missing an email or login, so NOT included:\n' + b.incomplete.join(', ') : '');
}

function sendWelcomeEmailsNow() {
  const ui = SpreadsheetApp.getUi();
  const data = readTeachers_();
  if (!data.hasSendCol) { ui.alert('First use iTeach → Add the "' + SEND_COL + '" checkboxes, and tick who should get it.'); return; }
  const b = batch_(data);
  if (!b.go.length) { ui.alert('Nobody is ticked (or everyone ticked already got it).'); return; }
  if (ui.alert('Send the welcome email NOW to these ' + b.go.length + ' people?\n\n' + namesList_(b) +
      (CONFIG.bcc ? '\n\nBCC on each: ' + CONFIG.bcc : ''), ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const r = sendWelcomeEmails();
  ui.alert('Sent: ' + r.sent);
}

function scheduleWelcomeEmails() {
  const ui = SpreadsheetApp.getUi();
  const tz = CONFIG.timeZone;
  const data = readTeachers_();
  if (!data.hasSendCol) { ui.alert('First use iTeach → Add the "' + SEND_COL + '" checkboxes, and tick who should get it.'); return; }
  const b = batch_(data);
  if (!b.go.length) { ui.alert('Nobody is ticked (or everyone ticked already got it).'); return; }

  const res = ui.prompt('Schedule welcome emails',
    'When should the emails go out? ISRAEL time.\nWrite it like: 2026-12-02 13:00',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const m = res.getResponseText().trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})$/);
  if (!m) { ui.alert('Please write the date like 2026-12-02 13:00'); return; }
  const at = Utilities.parseDate(m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') + ' ' +
    m[4].padStart(2, '0') + ':' + m[5], tz, 'yyyy-MM-dd HH:mm');
  if (at.getTime() < Date.now() + 60 * 1000) { ui.alert('That time is in the past. Pick a later time.'); return; }
  const when = Utilities.formatDate(at, tz, 'EEEE d MMMM yyyy, HH:mm') + ' Israel time';

  if (ui.alert('Schedule the welcome email for ' + when + ' to these ' + b.go.length + ' people?\n\n' + namesList_(b) +
      (CONFIG.bcc ? '\n\nBCC on each: ' + CONFIG.bcc : '') +
      '\n\nThe list is checked again at send time: whoever is ticked then gets it.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  clearTriggers_();
  ScriptApp.newTrigger('sendWelcomeEmails').timeBased().at(at).create();
  PropertiesService.getScriptProperties().setProperty('scheduledFor', when);
  ui.alert('Scheduled for ' + when + '.\nGoogle may send them up to ~15 minutes after that time.');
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
