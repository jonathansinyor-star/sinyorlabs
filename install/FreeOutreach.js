/**
 * Early Shift — Free Outreach Engine (Google Apps Script, $0)
 *
 * Runs inside the Google account you send from (a free Gmail is fine), bound to a Google Sheet.
 * Nothing here costs money: Gmail sends, Apps Script runs the timers, the sheet is the CRM.
 *
 * Every hour it:
 *   - warms the inbox up: sends a few normal emails to your own other addresses and answers theirs
 *   - pulls new researched leads (prepared by Claude) from the private GitHub file, once a day
 *   - sends due emails inside a slow, rising daily limit, only on weekdays in the prospect's working hours
 *   - follows up in the same thread (step 2 after 3 days, step 3 after 5 more), and stops the moment anyone replies
 *   - reads replies: opt-outs and "no thanks" are blocked forever, hostile senders get their whole domain blocked,
 *     out-of-office is ignored, everything else is starred, labelled "Outreach/Hot", and gets a ready-to-send draft
 *   - watches bounces and pauses itself if they climb
 *   - at 7pm emails you a short summary
 *
 * Needs the Gmail advanced service (Services > + > Gmail API) — included in appsscript.json.
 */

var SH = { CONFIG: 'Config', LEADS: 'Leads', TEMPLATES: 'Templates', BLOCK: 'Blocklist', LOG: 'Log' };
var LEAD_COLS = ['email', 'first_name', 'last_name', 'title', 'company', 'website', 'country', 'timezone', 'segment',
  'opener', 'use_case', 'buyer_angle', 'status', 'step', 'thread_id', 'first_message_id', 'last_sent', 'next_due', 'reply_type', 'added', 'notes'];
var LABELS = { SENT: 'Outreach/Sent', HOT: 'Outreach/Hot', NO: 'Outreach/No', WARM: 'Warmup' };

var DEFAULTS = [
  ['FROM_NAME', 'Jonathan Sinyor', 'Name people see'],
  ['FROM_ADDRESS', 'jonathan@earlyshiftai.com', 'Address people see. Must be added in Gmail Settings > Accounts > Send mail as. Leave blank to send as this Gmail.'],
  ['ALERT_EMAIL', '', 'Your everyday inbox, for hot-lead alerts and the daily summary (optional)'],
  ['BOOKING_URL', 'https://calendar.app.google/sQ2DETwR15DVciLL6', '30-minute call booking page'],
  ['WEBSITE_URL', 'https://earlyshiftai.com', ''],
  ['START_DATE', '', 'Set automatically on first run. Days 1-7 are warm-up only; cold email starts on day 8 at 5 a day and rises by 5 a week.'],
  ['MAX_PER_DAY', '30', 'Ceiling for cold emails a day (first emails + follow-ups). Keep at or under 40 on a free Gmail.'],
  ['WARMUP_PARTNERS', '', 'Your own other addresses, separated by ; — they receive and answer warm-up emails'],
  ['LEADS_CSV_API_URL', 'https://api.github.com/repos/jonathansinyor-star/sinyorlabs-leads/contents/leads.csv', 'Where Claude drops new researched leads'],
  ['PAUSED', 'FALSE', 'TRUE stops cold sending (warm-up continues). Set automatically if bounces climb.'],
  ['MAX_BOUNCE_RATE', '0.05', ''],
  ['SEND_DAYS', '1;2;3;4', 'Weekdays to send cold email (1 = Monday). Mon-Thu by default.'],
  ['SEND_HOURS', '9-16', 'Local hours in the prospect\'s time zone']
];

var DEFAULT_TEMPLATES = [
  ['default', 1, 'quick idea for {{company}}',
    'Hi {{first_name}},\n\n{{opener}}\n\nI\'m Jonathan. I build small AI systems that take that kind of work off people\'s plates. For example, I could build {{use_case}}, running on the tools you already use.\n\nIt\'s one person, a fixed price, about eight weeks start to finish, and a fraction of what an agency charges.\n\nWould a free 30-minute call be useful to see if anything\'s worth automating?\n\n{{signature}}\n\nP.S. If this isn\'t relevant, just reply "no" and I won\'t email again.'],
  ['default', 2, '',
    'Hi {{first_name}}, one concrete example of what I mean.\n\nThe system that runs my own outreach finds the right people, writes a personal first line for each, sends at a safe pace and sorts the replies, so only interested people ever reach me. Most businesses have one job like that which someone rebuilds by hand every week.\n\nIf it\'s easier, here\'s my calendar for a free 30-minute call: {{booking_url}}\n\nJonathan'],
  ['uk_care_groups', 2, '',
    'Hi {{first_name}}, one concrete example of what I mean.\n\nFor a 10-home UK care group I built a system that reads their care-records software overnight and has a short "what needs attention" briefing for each home ready for the 8am handover. Managers stopped digging through the system to find problems.\n\nSomething similar for {{company}} would be shaped around how you work. Here\'s my calendar for a free 30-minute call: {{booking_url}}\n\nJonathan'],
  ['investors_family_offices', 2, '',
    'Hi {{first_name}}, one concrete example of what I mean.\n\nI built a deal-pipeline CRM for a venture investor and a business-development dashboard for an investment firm, so every company, contact and next step lives in one place and mostly updates itself.\n\nHappy to show you on a free 30-minute call: {{booking_url}}\n\nJonathan'],
  ['professional_services', 2, '',
    'Hi {{first_name}}, one concrete example of what I mean.\n\nMost firms I talk to have one task (client onboarding, a weekly report, chasing documents) that someone rebuilds by hand every week. That\'s usually the first thing worth automating, and it\'s typically live within a few weeks.\n\nHere\'s my calendar for a free 30-minute call: {{booking_url}}\n\nJonathan'],
  ['default', 3, '',
    'Hi {{first_name}}, last note from me.\n\nIf a full build isn\'t a priority right now, I also do a 90-minute one-to-one session for owners who aren\'t technical: we use ChatGPT or Claude on your real emails, documents and spreadsheets, and you leave knowing what\'s worth handing to AI. It\'s $500, taken off a build if you go ahead within a month.\n\nEither way, the free call stands: {{booking_url}}\n\nJonathan'],
  ['care_homes_uk', 1, '{{company}}: two quick things',
    'Hi {{first_name}},\n\n{{opener}}\n\nI\'m Jonathan from Early Shift. I build simple AI systems for care groups that don\'t have an IT team. For example, I could build {{use_case}}. For a 10-home care group in the UK, I built one that reads their care records overnight and has a short briefing ready for each home by the 8am handover.\n\nSeparately, and only if it\'s ever crossed your mind: I know a buyer who is very eager to acquire independent care homes in the UK, and {{company}} is exactly the kind of business he\'s looking for{{buyer_angle}}. He moves quickly and pays well for the right one. If you\'d ever consider an offer, now or down the line, I\'d be glad to make a quiet, no-obligation introduction.\n\nWould a quick chat about either be useful?\n\n{{signature}}\n\nP.S. If neither is relevant, just reply "no" and I won\'t email again.'],
  ['care_homes_uk', 2, '',
    'Hi {{first_name}}, just following up on my note.\n\nIf it\'s easier, here\'s my calendar for a free 30-minute call: {{booking_url}}\n\nHappy to talk about the AI side, the introduction to the buyer, or both. Anything about a possible sale stays strictly between us.\n\nJonathan'],
  ['care_homes_uk', 3, '',
    'Hi {{first_name}}, last note from me.\n\nIf a full build isn\'t a priority right now, I also do a 90-minute one-to-one session for owners and managers who aren\'t technical: we use ChatGPT or Claude on your real emails, rotas and spreadsheets, and you leave knowing what\'s worth handing to AI. It\'s $500, taken off a build if you go ahead within a month.\n\nAnd the buyer I mentioned is still very keen on homes like {{company}}, so the offer of a quiet introduction stands whenever the timing is right.\n\n{{booking_url}}\n\nJonathan'],
  ['care_homes_us', 1, '{{company}}: two quick things',
    'Hi {{first_name}},\n\n{{opener}}\n\nI\'m Jonathan from Early Shift. I build simple AI systems for senior living operators that don\'t have an IT team. For example, I could build {{use_case}}. For a 10-home care group in the UK, I built one that reads their care records overnight and has a short briefing ready for each home by the 8am handover.\n\nSeparately, and only if it\'s ever crossed your mind: I know a buyer who is very eager to acquire independent senior living and care communities in the US, and {{company}} is exactly the kind of business he\'s looking for{{buyer_angle}}. He moves quickly and pays well for the right one. If you\'d ever consider an offer, now or down the line, I\'d be glad to make a quiet, no-obligation introduction.\n\nWould a quick chat about either be useful?\n\n{{signature}}\n\nP.S. If neither is relevant, just reply "no" and I won\'t email again.'],
  ['care_homes_us', 2, '',
    'Hi {{first_name}}, just following up on my note.\n\nIf it\'s easier, here\'s my calendar for a free 30-minute call: {{booking_url}}\n\nHappy to talk about the AI side, the introduction to the buyer, or both. Anything about a possible sale stays strictly between us.\n\nJonathan'],
  ['care_homes_us', 3, '',
    'Hi {{first_name}}, last note from me.\n\nIf a full build isn\'t a priority right now, I also do a 90-minute one-to-one session for owners and managers who aren\'t technical: we use ChatGPT or Claude on your real emails, rotas and spreadsheets, and you leave knowing what\'s worth handing to AI. It\'s $500, taken off a build if you go ahead within a month.\n\nAnd the buyer I mentioned is still very keen on homes like {{company}}, so the offer of a quiet introduction stands whenever the timing is right.\n\n{{booking_url}}\n\nJonathan'],
  ['care_homes_au', 1, '{{company}}: two quick things',
    'Hi {{first_name}},\n\n{{opener}}\n\nI\'m Jonathan from Early Shift. I build simple AI systems for aged care providers that don\'t have an IT team. For example, I could build {{use_case}}. For a 10-home care group in the UK, I built one that reads their care records overnight and has a short briefing ready for each home by the 8am handover.\n\nSeparately, and only if it\'s ever crossed your mind: I know a buyer who is very eager to acquire independent aged care homes in Australia, and {{company}} is exactly the kind of business he\'s looking for{{buyer_angle}}. He moves quickly and pays well for the right one. If you\'d ever consider an offer, now or down the line, I\'d be glad to make a quiet, no-obligation introduction.\n\nWould a quick chat about either be useful?\n\n{{signature}}\n\nP.S. If neither is relevant, just reply "no" and I won\'t email again.'],
  ['care_homes_au', 2, '',
    'Hi {{first_name}}, just following up on my note.\n\nIf it\'s easier, here\'s my calendar for a free 30-minute call: {{booking_url}}\n\nHappy to talk about the AI side, the introduction to the buyer, or both. Anything about a possible sale stays strictly between us.\n\nJonathan'],
  ['care_homes_au', 3, '',
    'Hi {{first_name}}, last note from me.\n\nIf a full build isn\'t a priority right now, I also do a 90-minute one-to-one session for owners and managers who aren\'t technical: we use ChatGPT or Claude on your real emails, rotas and spreadsheets, and you leave knowing what\'s worth handing to AI. It\'s $500, taken off a build if you go ahead within a month.\n\nAnd the buyer I mentioned is still very keen on homes like {{company}}, so the offer of a quiet introduction stands whenever the timing is right.\n\n{{booking_url}}\n\nJonathan']
];

var WARM_SUBJECTS = ['quick one', 'notes from today', 'catching up', 'that article', 'next week', 'idea for the weekend',
  'following up', 'thoughts?', 'reminder', 'plan for Thursday', 'small favour', 're: the doc'];
var WARM_BODIES = [
  'Hey, did you get a chance to look at the notes from earlier? No rush, whenever you have a minute.',
  'Just a reminder about next week. Let me know if the timing still works for you.',
  'Saw something today that made me think of our conversation. Remind me to tell you about it.',
  'Can you send me that link again when you get a moment? I lost it somewhere in my tabs.',
  'Thanks again for yesterday, it was really helpful. Speak soon.',
  'Quick question: are we still on for Thursday, or should we move it?',
  'I put a first draft together. Have a look when you can and tell me what you think.',
  'Hope the week is going well. Anything I can help with on your side?'
];
var WARM_REPLIES = ['Thanks, got it!', 'Sounds good to me.', 'Yes, still on. Speak then.', 'Will do, thanks for the reminder.',
  'Perfect, thank you.', 'Great, I\'ll have a look tonight.', 'Haha, tell me more later.', 'All good here, thanks!'];

// ---------- menu & setup ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Outreach')
    .addItem('1. Set up', 'setup')
    .addItem('2. Save GitHub token', 'saveToken')
    .addItem('3. Start (hourly timer)', 'start')
    .addSeparator()
    .addItem('Run one cycle now', 'runHourly')
    .addItem('Send me a test email (to ALERT_EMAIL)', 'sendTest')
    .addItem('Stop timer', 'stop')
    .addToUi();
}

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensure_(ss, SH.CONFIG, ['key', 'value', 'notes'], DEFAULTS);
  ensure_(ss, SH.LEADS, LEAD_COLS, []);
  ensure_(ss, SH.TEMPLATES, ['segment', 'step', 'subject', 'body'], DEFAULT_TEMPLATES);
  ensure_(ss, SH.BLOCK, ['value', 'reason', 'added'], []);
  ensure_(ss, SH.LOG, ['time', 'what', 'detail'], []);
  Object.keys(LABELS).forEach(function (k) { label_(LABELS[k]); });
  if (!cfg_().START_DATE) setCfg_('START_DATE', ymd_(new Date()));
  log_('setup', 'ready, sending from ' + me_());
}

function saveToken() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('GitHub token', 'Paste the read-only token for the sinyorlabs-leads repository:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() === ui.Button.OK && r.getResponseText().trim()) {
    PropertiesService.getScriptProperties().setProperty('GITHUB_TOKEN', r.getResponseText().trim());
    ui.alert('Saved.');
  }
}

function start() { stop(); ScriptApp.newTrigger('runHourly').timeBased().everyHours(1).create(); log_('timer', 'hourly timer on'); }
function stop() { ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); }); }

function sendTest() {
  var c = cfg_();
  if (!c.ALERT_EMAIL) throw new Error('Fill ALERT_EMAIL in Config first');
  var lead = { email: c.ALERT_EMAIL, first_name: 'Jonathan', company: 'Test Co', segment: 'uk_care_groups',
    opener: 'Running six homes usually means audits and rota changes eat the managers\' week.', use_case: 'a nightly audit summary for each home' };
  var t = template_(lead.segment, 1);
  sendRaw_(c, lead.email, fill_(t.subject, lead, c), fill_(t.body, lead, c), null, null);
  log_('test', 'test email sent to ' + c.ALERT_EMAIL);
}

// ---------- the hourly cycle ----------
function runHourly() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var c = cfg_();
    if (!c.START_DATE) { setCfg_('START_DATE', ymd_(new Date())); c = cfg_(); }
    safe_('replies', function () { checkReplies_(c); });
    safe_('bounces', function () { checkBounces_(c); });
    safe_('warmup', function () { warmup_(c); });
    var hour = Number(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'H'));
    if (hour === 6) safe_('import', function () { importLeads_(c); });
    safe_('send', function () { sendDue_(cfg_()); });
    if (hour === 19) safe_('summary', function () { summary_(cfg_()); });
  } finally { lock.releaseLock(); }
}

/** How many cold emails today, by days since START_DATE. */
function dailyCap_(c, now) {
  var d = daysSince_(c.START_DATE, now || new Date());
  var max = num_(c.MAX_PER_DAY, 30);
  if (d < 7) return 0;
  if (d < 14) return Math.min(5, max);
  if (d < 21) return Math.min(10, max);
  if (d < 28) return Math.min(15, max);
  if (d < 35) return Math.min(20, max);
  if (d < 42) return Math.min(25, max);
  return max;
}

function sendDue_(c) {
  if (truthy_(c.PAUSED)) return 0;
  var props = PropertiesService.getScriptProperties();
  var today = ymd_(new Date());
  var sentToday = props.getProperty('SENT_DAY') === today ? Number(props.getProperty('SENT_COUNT') || 0) : 0;
  var cap = dailyCap_(c);
  var room = cap - sentToday;
  if (room <= 0) return 0;
  var perRun = Math.min(room, Math.max(1, Math.ceil(cap / 6))); // spread across the day
  var t = table_(SH.LEADS);
  var block = blockSet_();
  var now = new Date(), sent = 0;
  // follow-ups first (they keep threads alive), then new leads
  var due = t.rows.filter(function (r) {
    if (['NEW', 'IN_SEQUENCE'].indexOf(r.status) < 0) return false;
    if (r.status === 'IN_SEQUENCE' && (!r.next_due || new Date(r.next_due) > now)) return false;
    return inWindow_(c, r.timezone || 'Europe/London', now);
  }).sort(function (a, b) { return (b.status === 'IN_SEQUENCE') - (a.status === 'IN_SEQUENCE'); });

  for (var i = 0; i < due.length && sent < perRun; i++) {
    var r = due[i];
    var dom = String(r.email).split('@')[1];
    if (block[r.email.toLowerCase()] || block[dom]) { t.set(r, 'status', 'BLOCKED'); continue; }
    var step = r.status === 'NEW' ? 1 : Number(r.step) + 1;
    var tpl = template_(r.segment, step);
    if (!tpl) { t.set(r, 'status', 'DONE'); continue; }
    var subject = step === 1 ? fill_(tpl.subject, r, c) : 'Re: ' + firstSubject_(r);
    var res = sendRaw_(c, r.email, subject, fill_(tpl.body, r, c), r.thread_id || null, r.first_message_id || null);
    if (step === 1) { t.set(r, 'thread_id', res.threadId); t.set(r, 'first_message_id', res.messageId); t.set(r, 'notes', 'subject: ' + subject); }
    t.set(r, 'step', step);
    t.set(r, 'last_sent', now.toISOString());
    var gap = step === 1 ? 3 : 5;
    var hasNext = !!template_(r.segment, step + 1);
    t.set(r, 'status', hasNext ? 'IN_SEQUENCE' : 'DONE');
    t.set(r, 'next_due', hasNext ? new Date(now.getTime() + gap * 86400000).toISOString() : '');
    try { GmailApp.getThreadById(res.threadId).addLabel(label_(LABELS.SENT)); } catch (e) { }
    sent++;
    if (sent < perRun) Utilities.sleep(20000 + Math.floor(Math.random() * 40000)); // human-ish spacing
  }
  t.save();
  props.setProperty('SENT_DAY', today);
  props.setProperty('SENT_COUNT', String(sentToday + sent));
  if (sent) log_('send', sent + ' sent (' + (sentToday + sent) + '/' + cap + ' today)');
  return sent;
}

function firstSubject_(r) {
  var m = String(r.notes || '').match(/subject: (.*)$/);
  return m ? m[1].replace(/^re:\s*/i, '') : 'quick idea for ' + r.company;
}

// ---------- replies ----------
function classify_(subject, text, fromHeader) {
  var s = String(subject || ''), t = String(text || '');
  var both = s + '\n' + t;
  if (/out of (the )?office|automatic reply|auto-?reply|autoreply|on (annual |parental |maternity )?leave|away from (the office|my desk)|limited access to (my )?email/i.test(both)) return 'OOO';
  if (/\b(zionis\w*|genocid\w*|apartheid|baby[- ]?killers?|free palestine|filthy jew|dirty jew)\b/i.test(both)) return 'HOSTILE';
  if (/\b(unsubscribe|remove me|take me off|stop (emailing|contacting|sending)|do not (email|contact)|don'?t (email|contact)|opt[ -]?out)\b/i.test(both)) return 'UNSUBSCRIBE';
  var firstLine = t.trim().split(/\n/)[0].trim();
  if (/^(no|nope|no thanks?|no thank you)[.!]?$/i.test(firstLine) || /\b(not interested|no thanks|no thank you|not for us|we'?re (all )?set|we are (all )?set|pass on this|not a fit|not looking)\b/i.test(t)) return 'NO';
  return 'HOT';
}

function checkReplies_(c) {
  var t = table_(SH.LEADS);
  var mine = me_().toLowerCase();
  var mine2 = String(c.FROM_ADDRESS || mine).toLowerCase();
  var n = 0;
  t.rows.forEach(function (r) {
    if (!r.thread_id || ['IN_SEQUENCE', 'DONE'].indexOf(r.status) < 0) return;
    var th;
    try { th = GmailApp.getThreadById(r.thread_id); } catch (e) { return; }
    if (!th) return;
    var msgs = th.getMessages();
    var theirs = msgs.filter(function (m) { var f = String(m.getFrom()).toLowerCase(); return f.indexOf(mine) < 0 && f.indexOf(mine2) < 0 && !/mailer-daemon|postmaster/i.test(f); });
    if (!theirs.length) return;
    var last = theirs[theirs.length - 1];
    var body = stripQuoted_(last.getPlainBody());
    var type = classify_(last.getSubject(), body, last.getFrom());
    if (type === 'OOO') return; // keep the sequence going
    t.set(r, 'reply_type', type);
    t.set(r, 'next_due', '');
    n++;
    if (type === 'UNSUBSCRIBE' || type === 'NO') {
      t.set(r, 'status', 'STOPPED');
      block_(r.email, type);
      th.addLabel(label_(LABELS.NO));
    } else if (type === 'HOSTILE') {
      t.set(r, 'status', 'STOPPED');
      block_(String(r.email).split('@')[1], 'hostile reply');
      th.addLabel(label_(LABELS.NO));
      th.moveToArchive();
    } else {
      t.set(r, 'status', 'REPLIED');
      th.addLabel(label_(LABELS.HOT));
      last.star();
      th.markImportant();
      var draft = 'Hi ' + (r.first_name || 'there') + ',\n\nThanks for getting back to me. Happy to talk it through.\n\n' +
        'Here\'s my calendar for a 30-minute call: ' + c.BOOKING_URL + '\nOr send me two times that suit you and I\'ll send an invite.\n\nJonathan';
      try { last.createDraftReply(draft); } catch (e) { }
      if (c.ALERT_EMAIL) {
        MailApp.sendEmail(c.ALERT_EMAIL, '[Outreach] Reply from ' + (r.first_name || r.email) + ' @ ' + (r.company || ''),
          'They wrote:\n\n' + body.slice(0, 2000) + '\n\nA draft reply with your booking link is waiting in the outreach inbox (label Outreach/Hot).\n' +
          (r.website ? 'Website: ' + r.website + '\n' : ''));
      }
    }
  });
  t.save();
  if (n) log_('replies', n + ' replies handled');
  return n;
}

function checkBounces_(c) {
  var threads = GmailApp.search('from:(mailer-daemon OR postmaster) newer_than:2d -label:' + LABELS.NO.replace('/', '-'));
  if (!threads.length) return 0;
  var t = table_(SH.LEADS);
  var byEmail = {};
  t.rows.forEach(function (r) { byEmail[String(r.email).toLowerCase()] = r; });
  var n = 0;
  threads.forEach(function (th) {
    var text = th.getMessages().map(function (m) { return m.getPlainBody(); }).join('\n').toLowerCase();
    Object.keys(byEmail).forEach(function (em) {
      var r = byEmail[em];
      if (r.status !== 'BOUNCED' && text.indexOf(em) >= 0) { t.set(r, 'status', 'BOUNCED'); t.set(r, 'next_due', ''); block_(em, 'bounced'); n++; }
    });
    th.addLabel(label_(LABELS.NO));
  });
  t.save();
  var week = Date.now() - 7 * 86400000;
  var sent = t.rows.filter(function (r) { return r.last_sent && new Date(r.last_sent).getTime() > week; }).length;
  var bounced = t.rows.filter(function (r) { return r.status === 'BOUNCED' && r.last_sent && new Date(r.last_sent).getTime() > week; }).length;
  if (sent >= 20 && bounced / sent > num_(c.MAX_BOUNCE_RATE, 0.05)) {
    setCfg_('PAUSED', 'TRUE');
    log_('safety', 'Paused: ' + bounced + ' bounces out of ' + sent + ' sends this week');
    if (c.ALERT_EMAIL) MailApp.sendEmail(c.ALERT_EMAIL, '[Outreach] Paused: too many bounces', bounced + ' of ' + sent + ' emails this week bounced. Cold sending is paused (warm-up continues). Tell Claude, then set PAUSED to FALSE.');
  }
  if (n) log_('bounces', n + ' bounced');
  return n;
}

// ---------- warm-up ----------
function warmup_(c) {
  var partners = list_(c.WARMUP_PARTNERS);
  if (!partners.length) return 0;
  // answer partners' emails (and rescue any from spam)
  var q = '(' + partners.map(function (p) { return 'from:' + p; }).join(' OR ') + ') newer_than:3d -label:wu-done';
  GmailApp.search(q + ' in:anywhere').forEach(function (th) {
    if (th.isInSpam && th.isInSpam()) th.moveToInbox();
    th.markImportant();
    th.markRead();
    var last = th.getMessages().slice(-1)[0];
    if (String(last.getFrom()).toLowerCase().indexOf(me_().toLowerCase()) < 0 && th.getMessageCount() < 4 && Math.random() < 0.6) {
      last.reply(pick_(WARM_REPLIES));
    }
    th.addLabel(label_('wu-done'));
    th.addLabel(label_(LABELS.WARM));
  });
  // send new warm-up emails, a few a day, spread out
  var d = daysSince_(c.START_DATE, new Date());
  var perDay = d < 7 ? 4 : 5;
  var props = PropertiesService.getScriptProperties();
  var today = ymd_(new Date());
  var done = props.getProperty('WU_DAY') === today ? Number(props.getProperty('WU_COUNT') || 0) : 0;
  var hour = Number(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'H'));
  if (done >= perDay || hour < 9 || hour > 20 || Math.random() > 0.5) return 0;
  var to = pick_(partners);
  GmailApp.sendEmail(to, pick_(WARM_SUBJECTS), pick_(WARM_BODIES) + '\n\nJonathan', { name: c.FROM_NAME, from: fromAddr_(c) });
  props.setProperty('WU_DAY', today);
  props.setProperty('WU_COUNT', String(done + 1));
  return 1;
}

// ---------- lead import (Claude researches leads and commits them to a private GitHub file) ----------
function importLeads_(c) {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token || !c.LEADS_CSV_API_URL) return 0;
  var resp = UrlFetchApp.fetch(c.LEADS_CSV_API_URL, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw' }, muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) { log_('import', 'GitHub said ' + resp.getResponseCode()); return 0; }
  var rows = Utilities.parseCsv(resp.getContentText());
  var head = rows.shift().map(function (h) { return String(h).trim(); });
  var t = table_(SH.LEADS);
  var have = {};
  t.rows.forEach(function (r) { have[String(r.email).toLowerCase()] = 1; });
  var block = blockSet_();
  var added = 0;
  rows.forEach(function (v) {
    var o = {}; head.forEach(function (h, i) { o[h] = v[i] === undefined ? '' : String(v[i]).trim(); });
    var em = String(o.email || '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) || have[em] || block[em] || block[em.split('@')[1]]) return;
    if (/\.il$/.test(em)) return;
    o.email = em; o.status = 'NEW'; o.step = 0; o.added = new Date().toISOString();
    t.append(o); have[em] = 1; added++;
  });
  t.save();
  log_('import', added + ' new leads');
  return added;
}

// ---------- summary ----------
function summary_(c) {
  var rows = table_(SH.LEADS).rows;
  var cnt = function (f) { return rows.filter(f).length; };
  var today = ymd_(new Date());
  var props = PropertiesService.getScriptProperties();
  var lines = [
    'Cold emails sent today: ' + (props.getProperty('SENT_DAY') === today ? props.getProperty('SENT_COUNT') : 0) + ' (limit ' + dailyCap_(c) + ')',
    'Warm-up emails today: ' + (props.getProperty('WU_DAY') === today ? props.getProperty('WU_COUNT') : 0),
    'Waiting to start: ' + cnt(function (r) { return r.status === 'NEW'; }),
    'In sequence: ' + cnt(function (r) { return r.status === 'IN_SEQUENCE'; }),
    'Replied (hot): ' + cnt(function (r) { return r.status === 'REPLIED'; }),
    'Said no / unsubscribed: ' + cnt(function (r) { return r.status === 'STOPPED'; }),
    'Bounced: ' + cnt(function (r) { return r.status === 'BOUNCED'; }),
    'Paused: ' + c.PAUSED,
    'Day ' + (daysSince_(c.START_DATE, new Date()) + 1) + ' since start (cold sending begins on day 8)'
  ];
  if (c.ALERT_EMAIL) MailApp.sendEmail(c.ALERT_EMAIL, '[Outreach] Daily summary ' + today, lines.join('\n') + '\n\n' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  log_('summary', lines.join(' | '));
}

// ---------- sending ----------
function sendRaw_(c, to, subject, text, threadId, inReplyTo) {
  var me = fromAddr_(c);
  var headers = [
    'From: ' + mimeWord_(c.FROM_NAME) + ' <' + me + '>',
    'To: ' + to,
    'Subject: ' + mimeWord_(subject),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'List-Unsubscribe: <mailto:' + me + '?subject=unsubscribe>'
  ];
  if (inReplyTo) headers.push('In-Reply-To: ' + inReplyTo, 'References: ' + inReplyTo);
  var b64 = Utilities.base64Encode(text, Utilities.Charset.UTF_8).replace(/(.{76})/g, '$1\r\n');
  var raw = headers.join('\r\n') + '\r\n\r\n' + b64;
  var body = { raw: Utilities.base64EncodeWebSafe(raw) };
  if (threadId) body.threadId = threadId;
  var res = Gmail.Users.Messages.send(body, 'me');
  var mid = '';
  try {
    var meta = Gmail.Users.Messages.get('me', res.id, { format: 'metadata', metadataHeaders: ['Message-ID', 'Message-Id'] });
    (meta.payload.headers || []).forEach(function (h) { if (/^message-id$/i.test(h.name)) mid = h.value; });
  } catch (e) { }
  return { id: res.id, threadId: res.threadId, messageId: mid };
}

function template_(segment, step) {
  var rows = table_(SH.TEMPLATES).rows;
  var hit = rows.filter(function (r) { return r.segment === segment && Number(r.step) === step; })[0] ||
    rows.filter(function (r) { return r.segment === 'default' && Number(r.step) === step; })[0];
  return hit ? { subject: String(hit.subject || ''), body: String(hit.body || '') } : null;
}

function fill_(s, r, c) {
  var map = {
    first_name: r.first_name || 'there', company: r.company || 'your team', opener: r.opener || '',
    use_case: r.use_case || 'something that takes a repetitive job off your team', booking_url: c.BOOKING_URL,
    buyer_angle: r.buyer_angle ? ', ' + String(r.buyer_angle).replace(/^[,\s]+/, '').replace(/[.\s]+$/, '') : '',
    website: c.WEBSITE_URL, signature: 'Jonathan Sinyor\nEarly Shift · ' + c.WEBSITE_URL
  };
  return String(s).replace(/\{\{(\w+)\}\}/g, function (_, k) { return map[k] !== undefined ? map[k] : ''; }).replace(/\n{3,}/g, '\n\n');
}

function inWindow_(c, tz, now) {
  var days = list_(c.SEND_DAYS).map(Number);
  var hrs = String(c.SEND_HOURS || '9-16').split('-').map(Number);
  var dow, hour;
  try { dow = Number(Utilities.formatDate(now, tz, 'u')); hour = Number(Utilities.formatDate(now, tz, 'H')); }
  catch (e) { return false; }
  return days.indexOf(dow) >= 0 && hour >= hrs[0] && hour <= hrs[1];
}

// ---------- sheet helpers ----------
function ensure_(ss, name, header, rows) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    sh.setFrozenRows(1);
    if (rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows);
  }
}

function table_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var values = sh.getDataRange().getValues();
  var header = values[0].map(String);
  var rows = values.slice(1).map(function (v) { var o = {}; header.forEach(function (h, j) { o[h] = v[j]; }); return o; });
  var adds = [], dirty = false;
  return {
    rows: rows,
    set: function (r, k, v) { r[k] = v; dirty = true; },
    append: function (o) { adds.push(header.map(function (h) { return o[h] === undefined ? '' : o[h]; })); },
    save: function () {
      if (dirty && rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows.map(function (r) { return header.map(function (h) { return r[h] === undefined ? '' : r[h]; }); }));
      if (adds.length) {
        sh.getRange(sh.getLastRow() + 1, 1, adds.length, header.length).setValues(adds);
        adds.forEach(function (a) { var o = {}; header.forEach(function (h, j) { o[h] = a[j]; }); rows.push(o); });
      }
      dirty = false; adds = [];
    }
  };
}

function cfg_() {
  var o = {};
  DEFAULTS.forEach(function (r) { o[r[0]] = r[1]; });
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.CONFIG);
  if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) {
    if (r[0]) o[String(r[0])] = r[1] instanceof Date ? ymd_(r[1]) : String(r[1]);
  });
  return o;
}

function setCfg_(k, v) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.CONFIG);
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) if (vals[i][0] === k) { sh.getRange(i + 1, 2).setValue(v); return; }
  sh.appendRow([k, v, '']);
}

function blockSet_() { var s = {}; table_(SH.BLOCK).rows.forEach(function (r) { if (r.value) s[String(r.value).toLowerCase()] = 1; }); return s; }
function block_(v, why) {
  v = String(v || '').toLowerCase(); if (!v) return;
  var t = table_(SH.BLOCK);
  if (t.rows.some(function (r) { return String(r.value).toLowerCase() === v; })) return;
  t.append({ value: v, reason: why, added: new Date().toISOString() }); t.save();
}

function label_(name) { return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name); }
function me_() { return Session.getEffectiveUser().getEmail(); }
function fromAddr_(c) {
  var want = String((c && c.FROM_ADDRESS) || '').trim().toLowerCase();
  if (!want) return me_();
  try { if (GmailApp.getAliases().map(function (a) { return a.toLowerCase(); }).indexOf(want) >= 0) return want; } catch (e) { }
  log_('send', 'FROM_ADDRESS ' + want + ' is not set up as a Send-mail-as alias yet; sending as ' + me_());
  return me_();
}
function log_(what, detail) {
  try { SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.LOG).appendRow([new Date().toISOString(), what, String(detail).slice(0, 1000)]); } catch (e) { }
}
function safe_(what, fn) {
  try { fn(); } catch (e) {
    log_(what, 'ERROR ' + e.message);
    var c = cfg_(), props = PropertiesService.getScriptProperties(), k = 'ERR_' + what;
    if (c.ALERT_EMAIL && Date.now() - Number(props.getProperty(k) || 0) > 6 * 3600000) {
      props.setProperty(k, String(Date.now()));
      MailApp.sendEmail(c.ALERT_EMAIL, '[Outreach] Error in ' + what, e.message);
    }
  }
}
function stripQuoted_(t) {
  var out = [];
  String(t || '').split(/\r?\n/).some(function (l) {
    if (/^On .+wrote:\s*$/.test(l) || /^-{2,}\s*Original Message/i.test(l) || /^From: /.test(l)) return true;
    if (!/^>/.test(l)) out.push(l);
    return false;
  });
  return out.join('\n').trim();
}
function mimeWord_(s) { return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Utilities.base64Encode(s, Utilities.Charset.UTF_8) + '?='; }
function daysSince_(ymd, now) { if (!ymd) return 0; return Math.floor((now.getTime() - new Date(ymd + 'T00:00:00').getTime()) / 86400000); }
function ymd_(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function list_(s) { return String(s || '').split(';').map(function (x) { return x.trim(); }).filter(String); }
function pick_(a) { return a[Math.floor(Math.random() * a.length)]; }
function num_(v, d) { var n = Number(v); return v === '' || isNaN(n) ? d : n; }
function truthy_(v) { return v === true || /^(true|yes|1)$/i.test(String(v).trim()); }
