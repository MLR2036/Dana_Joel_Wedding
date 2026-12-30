/**
 * @OnlyCurrentDoc
 * (Tells Google this script only needs the spreadsheet it's attached to, not your whole Drive.)
 *
 * Dana & Joel — RSVP receiver.
 *
 * Lives in Google Apps Script, attached to the RSVP Google Sheet (Extensions → Apps Script).
 * Saves a row for each person in a reply and emails the sender one confirmation from this Google account.
 * This copy is in the website repo for reference only; GitHub never runs it.
 * Setup: see README.md.
 *
 * Security notes:
 * - The web app URL is public (guests' browsers must reach it), so every reply is re-checked here.
 * - Guest text is never treated as a formula in the sheet, and is escaped in the HTML email.
 * - Emails never repeat free text the guest typed (only the sender's cleaned
 *   first name; other people are counted, not named), so nobody can use this script to send their own message from your Gmail.
 * - Rate limits stop floods: a few replies per email address, and a cap per hour overall.
 */

// ---- Edit these ----
const COUPLE = 'Dana & Joel';
const WEDDING_DATE = 'Saturday 12 June 2027';
const CEREMONY_TIME = '2:00 pm';
const VENUE = 'Hartwell House, Oxford Road, Aylesbury HP17 8NR';
const SITE_URL = 'https://mlr2036.github.io/Dana_Joel_Wedding/'; // GitHub Pages address (or your custom domain later)
const SHEET_NAME = 'RSVPs';

// Rate limits (a window restarts an hour after the most recent reply that counts toward it).
const MAX_PER_EMAIL_PER_HOUR = 4;  // one reply covers a whole family; this leaves room for corrections
const MAX_TOTAL_PER_HOUR = 40;     // the whole site; real guests won't come close
const KEEP_EMAILS_IN_RESERVE = 5;  // stop sending confirmations when Gmail's daily quota gets this low
const MAX_PEOPLE_PER_REPLY = 10;   // keep the same as MAX_PEOPLE in js/rsvp.js
// --------------------

const MAX_REPLY_LENGTH = 20000; // ten people with full-length answers fit comfortably

// Add new columns at the end only: existing rows in the sheet don't move when this list changes.
const HEADERS = ['Received', 'Name', 'Email', 'Attending', 'Allergies / dietary', 'Possible duplicate', 'Email sent', "Child's meal", 'Reply sent by'];
const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** Run once from the editor (select "setup" → Run) to create the sheet and approve permissions. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, HEADERS.length);
  MailApp.getRemainingDailyQuota(); // triggers the "send email" permission prompt now, not on the first guest
}

function doPost(e) {
  try {
    return reply(handleReply((e && e.postData && e.postData.contents) || ''));
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'server' });
  }
}

function handleReply(raw) {
  const data = parseReply(raw);
  if (!data) return { ok: false, error: 'invalid' };

  // Honeypot filled: a bot. Say ok, save nothing.
  if (data.website) return { ok: true };

  const email = clean(data.email, 200).toLowerCase();
  const people = readPeople(data);
  if (!EMAIL_RE.test(email) || !arePeopleValid(people)) return { ok: false, error: 'invalid' };

  return withLock(function () { return saveAndConfirm(email, people); });
}

/** The reply as an object, or undefined if it is oversized or not a JSON object. */
function parseReply(raw) {
  if (raw.length > MAX_REPLY_LENGTH) return undefined;
  try {
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : undefined;
  } catch (parseErr) {
    return undefined;
  }
}

/** Everyone in the reply, sender first. A page loaded before the form took several people sends just one. */
function readPeople(data) {
  const people = Array.isArray(data.guests) ? data.guests : [data];
  return people.slice(0, MAX_PEOPLE_PER_REPLY + 1).map(readPerson);
}

function readPerson(person) {
  const p = person || {};
  const isAttending = p.attending === 'yes';
  return {
    name: clean(p.name, 120),
    attending: isAttending ? 'Yes' : p.attending === 'no' ? 'No' : '',
    needsChildMeal: isAttending && p.child === true,
    dietary: isAttending ? clean(p.allergy, 500) : '',
  };
}

function arePeopleValid(people) {
  return people.length >= 1 && people.length <= MAX_PEOPLE_PER_REPLY &&
    people.every(function (p) { return p.name.length >= 2 && p.attending; });
}

/** Handles one reply at a time, so two arriving together can't mix up their rows. */
function withLock(action) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return action();
  } finally {
    lock.releaseLock();
  }
}

function saveAndConfirm(email, people) {
  // Checked only for well-formed replies so junk can't lock real guests out.
  if (overLimit('total', MAX_TOTAL_PER_HOUR) || overLimit('email:' + email, MAX_PER_EMAIL_PER_HOUR)) {
    return { ok: false, error: 'busy' };
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Run setup() first');

  const firstRow = sheet.getLastRow() + 1;
  appendPeople(sheet, email, people);
  sheet.getRange(firstRow, HEADERS.indexOf('Email sent') + 1, people.length, 1).setValue(confirmByEmail(email, people));
  return { ok: true };
}

function appendPeople(sheet, email, people) {
  const received = new Date();
  const alreadyReplied = findEarlierReplies(sheet);
  people.forEach(function (p) {
    const isDuplicate = alreadyReplied.has(personKey(p.name, email));
    sheet.appendRow([
      received, p.name, email, p.attending, p.dietary,
      isDuplicate ? 'Yes: check earlier reply' : '', '',
      p.needsChildMeal ? 'Yes' : '', people[0].name,
    ]);
  });
}

function findEarlierReplies(sheet) {
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 2, last - 1, 2).getValues() : [];
  return new Set(rows.map(function (r) { return personKey(r[0], r[1]); }));
}

/** Same name and email means the same person replying again. A family sharing one email is fine. */
function personKey(name, email) {
  return (name + '|' + email).toLowerCase();
}

/** Sends the confirmation and returns what to show under "Email sent". A failure never loses the reply. */
function confirmByEmail(email, people) {
  if (MailApp.getRemainingDailyQuota() <= KEEP_EMAILS_IN_RESERVE) return 'Not sent: daily email limit reached';
  try {
    sendConfirmation(email, people);
    return 'Yes';
  } catch (mailErr) {
    return 'Failed: ' + String(mailErr).slice(0, 200);
  }
}

/**
 * The confirmation never includes free text guests typed: only the sender's cleaned first name and
 * counts. Listing everyone's names would let a stranger spell out a message to send from this Gmail.
 */
function sendConfirmation(email, people) {
  const coming = people.filter(function (p) { return p.attending === 'Yes'; });
  const greeting = ['Dear ' + safeFirstName(people[0].name) + ',', ''];
  const lines = greeting.concat(coming.length ? acceptedLines(coming, people.length - coming.length) : declinedLines());
  const subject = coming.length ? 'See you on ' + WEDDING_DATE + '!' : 'Thank you for letting us know';

  const body = lines.concat(['', 'With love,', COUPLE]).join('\n');
  MailApp.sendEmail({ to: email, subject: subject, body: body, htmlBody: toHtml(lines), name: COUPLE });
}

function acceptedLines(coming, declinedCount) {
  const childMeals = coming.filter(function (p) { return p.needsChildMeal; }).length;
  const hasDietary = coming.some(function (p) { return p.dietary; });
  return [
    "Thank you for your reply. We're so happy you can join us!",
    '',
    'When: ' + WEDDING_DATE + ', ceremony at ' + CEREMONY_TIME,
    'Where: ' + VENUE,
    'Coming: ' + count(coming.length, 'person', 'people') +
      (childMeals ? ', including ' + count(childMeals, "child's meal", "children's meals") : ''),
  ].concat(declinedCount ? ["We're sorry that " + count(declinedCount, 'person', 'people') + " can't make it."] : [], [
    'Food: the day will be fully vegetarian/vegan',
    'Extra dietary requirements: ' + (hasDietary ? "noted, and we'll pass them on to our caterers" : 'none'),
    '',
    'Travel and places to stay: ' + SITE_URL + '#travel',
    '',
    'If anything changes, just reply to this email.',
  ]);
}

function declinedLines() {
  return [
    "Thank you for letting us know. We're sorry you can't make it, and we'll be thinking of you on the day.",
    '',
    'If your plans change, just reply to this email.',
  ];
}

function count(n, singular, plural) {
  return n + ' ' + (n === 1 ? singular : plural);
}

function toHtml(lines) {
  return '<div style="font-family:Georgia,serif;color:#2e2a26;max-width:520px;margin:0 auto;padding:24px;background:#faf7f2;line-height:1.6">' +
    '<p style="font-size:28px;margin:0 0 16px">' + esc(COUPLE).replace('&amp;', '<i style="color:#a8814f">&amp;</i>') + '</p>' +
    lines.map(function (l) { return l ? '<p style="margin:0 0 4px">' + esc(l) + '</p>' : '<br>'; }).join('') +
    '<p style="margin:16px 0 0">With love,<br>' + esc(COUPLE) + '</p></div>';
}

/** First word of the name, letters plus ' and - only, at most 30 characters. Falls back to "friend". */
function safeFirstName(name) {
  const first = String(name).split(' ')[0].replace(/[^\p{L}'\-]/gu, '').slice(0, 30);
  return first.length >= 1 && /\p{L}/u.test(first) ? first : 'friend';
}

/** Counts one use of `key`; true if it is already at `max` within the last hour. Call inside the lock. */
function overLimit(key, max) {
  const cache = CacheService.getScriptCache();
  const k = 'rl:' + Utilities.base64EncodeWebSafe(key).slice(0, 200);
  const n = Number(cache.get(k) || 0);
  if (n >= max) return true;
  cache.put(k, String(n + 1), 3600);
  return false;
}

/**
 * Trim, cap length, remove control and invisible characters (zero-width spaces, right-to-left
 * overrides and similar, which can disguise text), and stop text being read as a spreadsheet formula.
 */
function clean(v, max) {
  let s = String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/[­؜᠎​-‏‪-‮⁠-⁩﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
