// Проверка backend/apps-script/Code.gs без Google: подменяем Utilities/CacheService/MailApp/GmailApp/ContentService,
// а также SpreadsheetApp/PropertiesService/LockService/Session (база результатов в таблице).
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const store = {}, sent = [], props = {}, books = {};
let mailFail = null; // текст ошибки, которую бросит GmailApp.sendEmail (null — письма уходят)
let pdfFail = null;  // текст ошибки конвертера HTML → PDF (null — PDF собирается)
let aliases = ['info@disc-test.org']; // адреса «Отправлять письма как» в Gmail
const logs = [];
const blob = (bytes, type, name) => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8'), getBytes: () => bytes, getContentType: () => type, getName: () => name,
  setName(n) { name = n; return this; },
  getAs: t => { if (pdfFail) throw new Error(pdfFail); const b = blob(bytes, t, name); b.source = Buffer.from(bytes).toString('utf8'); return b; } });
function makeSheet(ss, name) {
  const rows = [];
  const sh = {
    rows, getName: () => name, setName: n => { name = n; return sh; }, getParent: () => ss, setFrozenRows: () => sh,
    appendRow: r => { rows.push(r.slice()); return sh; }, getLastRow: () => rows.length,
    insertColumnAfter: n => { rows.forEach(r => r.splice(n, 0, '')); return sh; },
    getMaxColumns: () => 26, insertColumnsAfter: () => sh, getLastColumn: () => rows.reduce((n, r) => Math.max(n, r.length), 0),
    colFormats: {}, rowFormats: {},
    getRange: (row, col, nRows, nCols) => {
      if (typeof row === 'string') return { setNumberFormat: f => { sh.colFormats[row] = f; }, setFontWeight: () => {} };
      const range = {
        getValue: () => (rows[row - 1] || [])[col - 1] ?? '',
        getValues: () => Array.from({ length: nRows || 1 }, (_, i) => Array.from({ length: nCols || 1 }, (_, j) => (rows[row - 1 + i] || [])[col - 1 + j] ?? '')),
        setValue: v => { while (rows.length < row) rows.push([]); rows[row - 1][col - 1] = v; },
        setValues: vs => { vs.forEach((r, i) => r.forEach((v, j) => { rows[row - 1 + i][col - 1 + j] = v; })); return range; },
        setNumberFormats: fs => { sh.rowFormats[row] = fs[0].join(' | '); return range; },
        setNumberFormat: () => range, setFontWeight: () => range
      };
      return range;
    }
  };
  return sh;
}
function makeBook(title) {
  const id = 'book' + (Object.keys(books).length + 1), ss = { id, title, sheets: [] };
  Object.assign(ss, { getId: () => id, getSpreadsheetTimeZone: () => 'Asia/Yerevan', getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id + '/edit', getSheets: () => ss.sheets,
    getSheetByName: n => ss.sheets.find(s => s.getName() === n) || null, insertSheet: n => { const s = makeSheet(ss, n); ss.sheets.push(s); return s; } });
  ss.sheets.push(makeSheet(ss, 'Лист1')); books[id] = ss; return ss;
}
const ctx = {
  Utilities: {
    base64DecodeWebSafe: s => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')],
    base64Decode: s => { if (!/^[A-Za-z0-9+/=]*$/.test(s)) throw new Error('bad base64'); return [...Buffer.from(s, 'base64')]; },
    newBlob: blob, Charset: { UTF_8: 'utf8' },
    base64EncodeWebSafe: s => (typeof s === 'string' ? Buffer.from(s, 'utf8') : Buffer.from(s)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(v).digest()], getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, fmt) => {
      if (fmt !== 'yyyy-MM-dd-HH-mm-ss') return /H/.test(fmt) ? '2026-09-07 12:00' : '2026-09-07';
      const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(+d)).forEach(x => { p[x.type] = x.value; });
      return [p.year, p.month, p.day, p.hour, p.minute, p.second].join('-');
    }
  },
  CacheService: { getScriptCache: () => ({ get: k => store[k] || null, put: (k, v) => { store[k] = v; }, remove: k => { delete store[k]; } }) },
  MailApp: { getRemainingDailyQuota: () => 100 },
  GmailApp: { getAliases: () => aliases, sendEmail: (to, subject, body, o) => { if (mailFail) throw new Error(mailFail); sent.push(Object.assign({ to, subject, body }, o)); } },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => ({ text: s }) }) },
  SpreadsheetApp: { create: makeBook, openById: id => { if (!books[id]) throw new Error('not found'); return books[id]; } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  Session: { getScriptTimeZone: () => 'UTC', getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
  Logger: { log: x => logs.push(String(x)) },
  console: { log: console.log, error: () => {} }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'backend', 'apps-script', 'Code.gs'), 'utf8'), ctx);
const locOf = lg => require('../src/locales/' + lg + '.json');
const reportCatalog = require('../src/report-editions.json');
const b64e = s => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const BK = ['IDCS','CSDI','SCID','DSIC','ICSD','SDCI','CIDS','DCSI','ISDC','CDIS','SICD','DISC','ICDS','CSID','SDCI','DCSI','ISDC','CISD','SCDI','DSIC','IDCS','CSID','SIDC','DCIS'];
const m = [], l = []; BK.forEach((ks, i) => { m.push(ks.indexOf(i % 3 === 0 ? 'I' : 'D')); l.push(ks.indexOf(i % 2 ? 'S' : 'C')); });
const mk = (n, e, t) => 'DISC1.' + b64e(JSON.stringify({ n, e, p: '', t: t || '2026-09-07T10:00:00Z', m: m.join(''), l: l.join('') }));
const code = mk('Иван Петров', 'ivan@example.com');
const siteConfig = require('../site.config.json');
const TOKEN = siteConfig.sendToken || ''; // тот же токен, что попал в Code.gs при сборке
const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(Object.assign({ token: TOKEN }, body)) } }).text);
const rows = () => Object.values(books)[0].getSheetByName('Результаты').rows;
const sheet1 = () => Object.values(books)[0].getSheetByName('Результаты');
const serial = (y, mo, d) => Date.UTC(y, mo - 1, d) / 864e5 + 25569; // дата в таблице — число дней от 30.12.1899
const isDay = v => typeof v === 'number' && Number.isInteger(v) && v > 46000, isTime = v => typeof v === 'number' && v >= 0 && v < 1;
const isDate = v => Object.prototype.toString.call(v) === '[object Date]'; // Date из другого realm (vm)
let fails = 0; const check = (name, cond, got) => { console.log((cond ? "✓ " : "✗ ") + name + (cond || got === undefined ? "" : "\n    got: " + String(got).slice(0, 400))); if (!cond) fails++; };

// ---- письмо ----
const r1 = post({ to: 'ivan@example.com', lang: 'ru', code });
check('happy path ru', r1.ok === true && r1.saved === true);
check('one mail sent', sent.length === 1);
const mail = sent[0];
check('subject has profile', /Первопроходец/.test(mail.subject) && /DI/.test(mail.subject));
check('html has link with code', mail.htmlBody.includes('/ru/#r=' + code));
check('html has greeting with name', mail.htmlBody.includes('Иван Петров'));
check('html has scores 83%', mail.htmlBody.includes('83%') && mail.htmlBody.includes('25%'));
check('text body present', /Первопроходец/.test(mail.body) && mail.body.includes(code));
check('Selfmio sender in every language', mail.name === 'Selfmio' && Object.keys(ctx.DATA).every(lang => ctx.senderName(lang) === 'Selfmio'));
function onlyLogo(html) {
  const images = html.match(/<img [^>]+>/g) || [];
  return images.length === 1 && images[0] === ctx.mailLogo() &&
    images[0].includes('src="https://disc-test.org/img/selfmio-mail-v3.png" width="150" height="32"') && images[0].includes('alt="Selfmio"');
}
check('result has one static Selfmio logo', onlyLogo(mail.htmlBody));
check('sent from the domain address', mail.from === 'info@disc-test.org');
const pdf = (mail.attachments || [])[0];
check('pdf attached, named by profile', mail.attachments.length === 1 && pdf.getContentType() === 'application/pdf' && pdf.getName() === 'DISC-DI.pdf');
check('pdf: profile, name, scores', /Первопроходец/.test(pdf.source) && pdf.source.includes('Иван Петров') && pdf.source.includes('83%') && pdf.source.includes('2026-09-07'));
// Результат до перехода на короткий PDF. Сверяем и заголовки, и содержание с русской версией сайта.
{
  const { ui, styles, keys } = locOf('ru');
  for (const key of ['traits', 'strengths', 'growth', 'motivation', 'communication', 'stress', 'environment']) {
    const title = ui['report.' + key], items = [].concat(styles.D[key]);
    check('pdf: full report, ' + key, !!title && pdf.source.includes(ctx.esc(title)) &&
      items.length > 0 && items.every(t => t && pdf.source.includes(ctx.esc(t))), title);
  }
  check('pdf: secondary style I', pdf.source.includes(ctx.esc(ctx.fmt(ui['report.secondary'], { k: 'I', name: keys.I }))));
}
// в PDF нет исходного кода результата (в нём e-mail участника): PDF пересылают другим. В ссылке блока о расширенном отчёте — код без адреса
const pdfCodes = (pdf.source.match(/DISC1\.[A-Za-z0-9_-]+/g) || []).map(c => ctx.decodeResult(c));
check('pdf: site link, no result code with the e-mail, no e-mail anywhere', pdf.source.includes('https://disc-test.org/ru/') && !pdf.source.includes(code) && !pdf.source.includes('ivan@example.com') &&
  pdfCodes.every(r => r && r.email === '' && r.name === 'Иван Петров'));
check('mail mentions attachment', mail.htmlBody.includes('во вложении') && mail.body.includes('во вложении'));

// ---- база результатов ----
check('sheet created and remembered', Object.keys(books).length === 1 && props.sheetId === 'book1');
check('header row', rows()[0].length === 24 && rows()[0].slice(20).join('|') === 'Рассылка|Согласие получено|Текст согласия|Ссылка для отписки' && rows()[0].slice(0, 5).join('|') === 'Дата получения|Время получения|Дата теста|Время теста|Имя' && rows()[0][19] === 'Код результата');
const row = rows()[1];
check('one data row', rows().length === 2);
// таблица в поясе Asia/Yerevan (UTC+4): тест в 10:00 UTC — это 14:00 по времени таблицы
check('row: date and time in separate cells, table time zone', row.length === 20 && isDay(row[0]) && isTime(row[1]) && row[2] === serial(2026, 9, 7) && Math.abs(row[3] - 14 / 24) < 1e-9);
check('row: day-first date format, time format', sheet1().rowFormats[2] === 'dd.mm.yyyy | hh:mm:ss | dd.mm.yyyy | hh:mm:ss' && sheet1().colFormats['A:A'] === 'dd.mm.yyyy' && sheet1().colFormats['D:D'] === 'hh:mm:ss');
check('row: name, email, lang', row[4] === 'Иван Петров' && row[5] === 'ivan@example.com' && row[6] === 'ru');
check('row: profile, name in English whatever the language', row[7] === 'DI' && row[8] === 'Pioneer');
check('row: net scores', row[9] === 16 && row[10] === 8 && row[11] === -12 && row[12] === -12);
check('row: percents', row[13] === 83 && row[14] === 67 && row[15] === 25 && row[16] === 25);
check('row: mail status sent', /^отправлено 2026-09-07 12:00$/.test(row[17]));
check('row: link and code', row[18] === 'https://disc-test.org/ru/#r=' + code && row[19] === code);

check('ja works', post({ to: 'ivan@example.com', lang: 'ja', code }).ok === true && /開拓者/.test(sent[1].subject) && sent[1].name === 'Selfmio');
check('same code not duplicated', rows().length === 2);
check('ar rtl', post({ to: 'ivan@example.com', lang: 'ar', code }).ok === true && sent[2].htmlBody.includes('dir="rtl"') && sent[2].attachments[0].source.includes('<html lang="ar" dir="rtl">'));
const r4 = post({ to: 'ivan@example.com', lang: 'xx', code });
check('per-recipient limit (3/hour) still reports saved', r4.error === 'too many' && r4.saved === true);
check('row: mail status after limit', rows()[1][17] === 'не отправлено: too many');
check('email mismatch rejected, not saved', post({ to: 'other@example.com', lang: 'en', code }).error === 'email mismatch' && rows().length === 2);
check('bad email rejected', post({ to: 'not-an-email', lang: 'en', code }).error === 'bad email');
check('bad code rejected, not saved', post({ to: 'ivan@example.com', lang: 'en', code: 'DISC1.xxxx' }).error === 'bad code' && rows().length === 2);
check('wrong token rejected, not saved', !TOKEN || (JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ token: 'nope', to: 'ivan@example.com', lang: 'en', code }) } }).text).error === 'forbidden' && rows().length === 2));
check('bad json handled', JSON.parse(ctx.doPost({ postData: { contents: '{oops' } }).text).error === 'bad json');

mailFail = 'Service invoked too many times';
const c2 = mk('Anna Lee', 'anna@example.com', 'not-a-date');
const r5 = post({ to: 'anna@example.com', lang: 'en', code: c2 });
check('mail failure: saved, ok=false', r5.ok === false && r5.saved === true && /too many times/.test(r5.error));
check('mail failure row: status error, date fallback', rows().length === 3 && /^ошибка: /.test(rows()[2][17]) && isDay(rows()[2][2]) && isTime(rows()[2][3]) && rows()[2][8] === 'Pioneer');
mailFail = null;
check('retry after failure: same row, status sent', post({ to: 'anna@example.com', lang: 'en', code: c2 }).ok === true && rows().length === 3 && /^отправлено/.test(rows()[2][17]));

const c3 = mk('=1+1', 'a@b.co');
post({ to: 'a@b.co', lang: 'en', code: c3 });
check('no html injection in name', !sent[sent.length - 1].htmlBody.includes('<b>x</b>') && (() => { const c4 = mk('<b>x</b>', 'x@b.co'); post({ to: 'x@b.co', lang: 'en', code: c4 }); const h = sent[sent.length - 1].htmlBody; return !h.includes('<b>x</b>') && h.includes('&lt;b&gt;x&lt;/b&gt;'); })());
check('no formula injection in sheet', rows()[3][4] === ' =1+1');
check('code with surrounding text is trimmed', (() => { const c5 = mk('Пётр', 'p@b.co'); post({ to: 'p@b.co', lang: 'ru', code: 'см. ' + c5 + ' конец' }); return rows()[rows().length - 1][19] === c5; })());

// языки второй волны, в том числе код с дефисом (zh-hant): письмо на своём языке, ссылка ведёт в свою папку, язык попадает в таблицу
check('new languages: zh-hant, id, tr, pl', ['zh-hant', 'id', 'tr', 'pl'].every(lg => { const to = lg + '@b.co', cc = mk('Lin', to); const r = post({ to, lang: lg, code: cc }), m = sent[sent.length - 1], row = rows()[rows().length - 1];
  return r.ok === true && m.to === to && m.htmlBody.includes('<html lang="' + lg + '"') && m.htmlBody.includes('/' + lg + '/#r=' + cc) && row[6] === lg && /^[A-Za-z ]+$/.test(row[8]) && row[18] === 'https://disc-test.org/' + lg + '/#r=' + cc; }));

// PDF: сбой конвертера не мешает письму; имя участника экранируется; английская версия ссылается на корень сайта
pdfFail = 'conversion failed';
const cp = mk('Pat <i>', 'pat@b.co'), rp = post({ to: 'pat@b.co', lang: 'en', code: cp }), mp = sent[sent.length - 1];
check('pdf failure: mail still sent without attachment', rp.ok === true && rp.pdf === false && !mp.attachments && !/attached/.test(mp.htmlBody) && /\(без PDF: conversion failed\)$/.test(rows()[rows().length - 1][17]));
pdfFail = null;
const cq = mk('Pat <i>', 'pat2@b.co'); post({ to: 'pat2@b.co', lang: 'en', code: cq });
const pq = sent[sent.length - 1].attachments[0].source;
check('pdf: name escaped, en links to site root', pq.includes('Pat &lt;i&gt;') && !pq.includes('Pat <i>') && pq.includes('href="https://disc-test.org/"') && /attached/.test(sent[sent.length - 1].htmlBody));
check('pdf: every language builds', Object.keys(ctx.DATA).every(lg => { const h = ctx.reportHtml(ctx.decodeResult(code), lg); return h.length > 3000 && !/undefined|\{\w+\}/.test(h); }));
check('pdf: rights line with the year in every language', Object.keys(ctx.DATA).every(lg => ctx.reportHtml(ctx.decodeResult(code), lg).includes('© ' + new Date().getFullYear() + ' disc-test.org')));
ctx.ATTACH_PDF = false;
post({ to: 'pat3@b.co', lang: 'en', code: mk('Pat', 'pat3@b.co') });
check('ATTACH_PDF=false: no attachment', !sent[sent.length - 1].attachments && !/attached/.test(sent[sent.length - 1].body));
ctx.ATTACH_PDF = true;
ctx.SENDER_NAME = 'My Name';
post({ to: 'pat4@b.co', lang: 'ru', code: mk('Pat', 'pat4@b.co') });
check('SENDER_NAME overrides the default name', sent[sent.length - 1].name === 'My Name');
ctx.SENDER_NAME = '';

// адрес отправителя: если info@ не добавлен в Gmail как «Отправлять письма как», письмо уходит с основного адреса
aliases = []; delete store['alias:info@disc-test.org'];
post({ to: 'al@b.co', lang: 'en', code: mk('Al', 'al@b.co') });
check('no alias in Gmail: sent without from', sent[sent.length - 1].to === 'al@b.co' && !('from' in sent[sent.length - 1]));
logs.length = 0; ctx.setup();
check('setup warns about missing alias', logs.some(x => /ВНИМАНИЕ: info@disc-test\.org/.test(x)));
aliases = ['Info@disc-test.org']; logs.length = 0; ctx.setup();
check('setup confirms alias (case-insensitive)', logs.some(x => x === 'Письма уходят с адреса info@disc-test.org'));
const nSent = sent.length, nRows = rows().length; logs.length = 0; ctx.testMail();
check('testMail: 4 samples with pdf to the owner, nothing saved', sent.length === nSent + 4 && sent.slice(nSent).every(x => x.to === 'owner@example.com' && x.from === 'info@disc-test.org' && x.attachments.length === 1) && rows().length === nRows && logs.length === 4 && logs.every(x => /с PDF$/.test(x)));

ctx.SAVE_RESULTS = false;
const before = rows().length;
check('SAVE_RESULTS=false: mail only', post({ to: 'q@b.co', lang: 'en', code: mk('Q', 'q@b.co') }).saved === false && rows().length === before);
ctx.SAVE_RESULTS = true;

// ---- форма обратной связи ----
const CONTACT_TO = siteConfig.feedbackEmail || '';
const rowsBefore = rows().length, sentBefore = sent.length;
const longName = 'очень-длинное-имя-файла-со-скриншотом-ошибки-в-переводе-2026-09-07.pdf';
const cr = post({ action: 'contact', name: '  Мария   Иванова ', email: 'maria@example.com', lang: 'ru', page: 'https://disc-test.org/ru/contact/', message: 'Здравствуйте!\r\nВ переводе <b>опечатка</b>.',
  files: [{ name: longName, type: 'application/pdf', data: Buffer.from('%PDF-1.4 test').toString('base64') }, { name: 'note.txt', type: 'text/plain', data: Buffer.from('hi').toString('base64') }] });
check('contact: ok, one mail, nothing saved to sheet', !CONTACT_TO || (cr.ok === true && sent.length === sentBefore + 1 && rows().length === rowsBefore));
const cm = sent[sent.length - 1];
check('contact: to feedback address, replyTo sender', !CONTACT_TO || (cm.to === CONTACT_TO && cm.replyTo === 'maria@example.com' && cm.name === 'Selfmio' && cm.from === 'info@disc-test.org'));
check('contact: subject has site and normalized name', !CONTACT_TO || cm.subject === 'Сообщение с сайта disc-test.org: Мария Иванова');
check('contact: text body has message and meta', !CONTACT_TO || (cm.body.includes('В переводе <b>опечатка</b>.') && cm.body.includes('E-mail: maria@example.com') && cm.body.includes('Язык: ru') && cm.body.includes('Вложения: ' + longName + ', note.txt')));
check('contact: html body escaped with line breaks', !CONTACT_TO || cm.htmlBody.includes('Здравствуйте!<br>В переводе &lt;b&gt;опечатка&lt;/b&gt;.'));
check('contact: attachments decoded', !CONTACT_TO || (cm.attachments.length === 2 && cm.attachments[0].getName() === longName && cm.attachments[0].getContentType() === 'application/pdf' && Buffer.from(cm.attachments[0].getBytes()).toString() === '%PDF-1.4 test'));
check('contact: honeypot filled → fake ok, no mail', post({ action: 'contact', hp: 'http://spam', name: 'Bot', email: 'bot@example.com', message: 'buy' }).ok === true && sent.length === sentBefore + (CONTACT_TO ? 1 : 0));
check('contact: bad email', post({ action: 'contact', name: 'X', email: 'nope', message: 'm' }).error === (CONTACT_TO ? 'bad email' : 'contact disabled'));
check('contact: empty message', post({ action: 'contact', name: 'X', email: 'x@example.com', message: '   ' }).error === (CONTACT_TO ? 'bad message' : 'contact disabled'));
check('contact: missing name', post({ action: 'contact', name: '', email: 'x@example.com', message: 'm' }).error === (CONTACT_TO ? 'bad name' : 'contact disabled'));
const big = Buffer.alloc(ctx.MAX_CONTACT_BYTES + 1, 1).toString('base64'), half = Buffer.alloc(Math.floor(ctx.MAX_CONTACT_BYTES / 2) + 1, 1).toString('base64');
check('contact: one file over limit rejected', post({ action: 'contact', name: 'X', email: 'big@example.com', message: 'm', files: [{ name: 'big.bin', data: big }] }).error === (CONTACT_TO ? 'files too big' : 'contact disabled'));
check('contact: two files over limit in total rejected', post({ action: 'contact', name: 'X', email: 'big@example.com', message: 'm', files: [{ name: 'a.bin', data: half }, { name: 'b.bin', data: half }] }).error === (CONTACT_TO ? 'files too big' : 'contact disabled'));
check('contact: broken base64 rejected', post({ action: 'contact', name: 'X', email: 'big@example.com', message: 'm', files: [{ name: 'a.bin', data: '***' }] }).error === (CONTACT_TO ? 'bad file' : 'contact disabled'));
check('contact: nothing sent for rejected requests', sent.length === sentBefore + (CONTACT_TO ? 1 : 0));
check('contact: 3 per sender per hour', !CONTACT_TO || (post({ action: 'contact', name: 'M', email: 'maria@example.com', message: '2' }).ok && post({ action: 'contact', name: 'M', email: 'maria@example.com', message: '3' }).ok && post({ action: 'contact', name: 'M', email: 'maria@example.com', message: '4' }).error === 'too many'));
check('contact: wrong token rejected', !TOKEN || JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ token: 'nope', action: 'contact', name: 'X', email: 'x@example.com', message: 'm' }) } }).text).error === 'forbidden');
const savedTo = ctx.CONTACT_TO; ctx.CONTACT_TO = '';
check('contact: disabled without address', post({ action: 'contact', name: 'X', email: 'x@example.com', message: 'm' }).error === 'contact disabled');
ctx.CONTACT_TO = savedTo;

// таблица, заведённая до разделения дат (18 столбцов, дата и время в одной ячейке): делится при первом же обращении, один раз
const newRows = JSON.stringify(rows());
const toDate = (day, time) => typeof day === 'number' ? new Date(Math.round((day - 25569 + time) * 864e5) - 4 * 3600e3) : day; // обратно в момент времени (UTC+4)
rows().forEach((r, i) => { r.splice(0, 4, i ? toDate(r[0], r[1]) : 'Получено', i ? toDate(r[2], r[3]) : 'Дата теста'); });
rows()[0].length = 18; // и без четырёх столбцов согласия на рассылку
rows()[3][0] = 'вручную'; // не дата: остаётся как есть, время пустое
check('old layout prepared', rows().every(r => r.length === 18) && rows()[0][17] === 'Код результата' && isDate(rows()[1][1]));
ctx.setup();
const want = JSON.parse(newRows); want[3][0] = 'вручную'; want[3][1] = '';
check('old sheet: date columns split, subscription columns added, other cells intact', rows()[0].length === 24 && rows().slice(1).every(r => r.length === 20) && JSON.stringify(rows().map(r => r.map(v => typeof v === 'number' ? +v.toFixed(9) : v))) === JSON.stringify(want.map(r => r.map(v => typeof v === 'number' ? +v.toFixed(9) : v))));
const split = JSON.stringify(rows()); ctx.setup();
check('old sheet: second call changes nothing', JSON.stringify(rows()) === split);
rows()[0][1] = 'Gjkextyj'; ctx.setup();
check('new sheet with a retyped header is not split again', rows()[0].length === 24 && rows().slice(1).every(r => r.length === 20));
rows()[0][1] = 'Время получения';
const cOld = mk('Olga', 'olga@b.co'); post({ to: 'olga@b.co', lang: 'ru', code: cOld });
check('row after split: 20 cells, code in the last column, no duplicates on resend', (() => { const n = rows().length, last = rows()[n - 1]; post({ to: 'olga@b.co', lang: 'ru', code: cOld }); return last.length === 20 && last[19] === cOld && last[4] === 'Olga' && rows().length === n; })());

// строки, записанные до перехода на английские названия: englishProfileNames правит их по столбцу «Профиль», остальное не трогает
rows()[1][8] = 'Первопроходец'; const others = JSON.stringify(rows().map(r => r.filter((_, j) => j !== 8)));
check('englishProfileNames: old rows fixed, nothing else touched', ctx.englishProfileNames() === 1 && rows()[1][8] === 'Pioneer' && rows()[0][8] === 'Название профиля' && JSON.stringify(rows().map(r => r.filter((_, j) => j !== 8))) === others);
check('englishProfileNames: second run changes nothing', ctx.englishProfileNames() === 0);
check('setup returns sheet url', ctx.setup() === 'https://docs.google.com/spreadsheets/d/book1/edit' && Object.keys(books).length === 1);

// ---- рассылка: согласие и отписка ----
const subCell = r => r.slice(20, 24), lastRow = () => rows()[rows().length - 1];
check('no consent: subscription cells stay empty, mail has no unsubscribe link', rows().slice(1).every(r => r.length === 20) && sent.every(x => !/unsubscribe\//.test(x.htmlBody || '')) && r1.subscribed === false);
const cS = mk('Sub One', 'sub@b.co'), rS = post({ to: 'sub@b.co', lang: 'ru', code: cS, subscribe: true }), mS = sent[sent.length - 1], sS = subCell(lastRow());
const linkS = sS[3], tokS = String(linkS).split('#u=')[1];
check('subscribe with the result: ok, subscribed, one mail', rS.ok === true && rS.subscribed === true && mS.to === 'sub@b.co');
check('subscribe: row marked, consent text in the participant language, link to the ru page', sS[0] === 'да' && sS[1] === '2026-09-07 12:00' && sS[2] === ctx.DATA.ru.consent && /^Хочу получать/.test(sS[2]) && /^Присылайте мне/.test(ctx.DATA.ru.consentB || '') && /^https:\/\/disc-test\.org\/ru\/unsubscribe\/#u=[A-Za-z0-9_-]{22}$/.test(linkS));
check('subscribe: mail has the consent line and the unsubscribe link (html and text)', mS.htmlBody.includes('Вы согласились получать рассылку') && mS.htmlBody.includes('href="' + linkS + '"') && mS.body.includes('Отписаться от рассылки: ' + linkS));
check('subscribe: key kept in script properties, not in the link', typeof props.unsubKey === 'string' && props.unsubKey.length > 30 && !linkS.includes(props.unsubKey));
const nBefore = sent.length, cL = mk('Late', 'late@b.co'); post({ to: 'late@b.co', lang: 'en', code: cL });
check('result sent without consent: cells empty', lastRow().length === 20 && sent.length === nBefore + 1);
const rL = post({ action: 'subscribe', to: 'late@b.co', lang: 'en', code: cL });
check('consent given later: row marked, no second mail, en link at the site root', rL.ok === true && rL.subscribed === true && sent.length === nBefore + 1 && rows().filter(r => r[19] === cL).length === 1 && lastRow()[20] === 'да' && lastRow()[22] === ctx.DATA.en.consent && /^https:\/\/disc-test\.org\/unsubscribe\/#u=/.test(lastRow()[23]));
check('same address in another language: same code, own page', (() => { const c = mk('Sub One', 'SUB@b.co', '2026-09-08T10:00:00Z'); const r = post({ action: 'subscribe', to: 'SUB@b.co', lang: 'de', code: c }); return r.subscribed === true && lastRow()[23] === 'https://disc-test.org/de/unsubscribe/#u=' + tokS; })());
check('different addresses: different codes', String(rows().find(r => r[19] === cL)[23]).split('#u=')[1] !== tokS);
check('repeat consent keeps the first date', (() => { const i = rows().findIndex(r => r[19] === cS); rows()[i][21] = 'раньше'; post({ action: 'subscribe', to: 'sub@b.co', lang: 'ru', code: cS }); return rows()[i][20] === 'да' && rows()[i][21] === 'раньше'; })());
check('subscribe: address must match the code', post({ action: 'subscribe', to: 'other@b.co', lang: 'ru', code: cS }).error === 'email mismatch');
check('unsubscribe: bad code rejected', post({ action: 'unsubscribe', u: 'short' }).error === 'bad link' && post({ action: 'unsubscribe' }).error === 'bad link');
check('unsubscribe: unknown code is ok, nothing changes', (() => { const r = post({ action: 'unsubscribe', u: 'A'.repeat(22) }); return r.ok === true && r.rows === 0 && rows().filter(x => x[20] === 'да').length === 3; })());
const rU = post({ action: 'unsubscribe', u: tokS });
check('unsubscribe: every row of the address marked, others untouched, no mail', rU.ok === true && rU.rows === 2 && rows().filter(r => /^отписка 2026-09-07 12:00$/.test(r[20])).length === 2 && rows().find(r => r[19] === cL)[20] === 'да' && sent.length === nBefore + 1);
check('unsubscribe twice: nothing left to change', post({ action: 'unsubscribe', u: tokS }).rows === 0);
check('consent after unsubscribing subscribes again', post({ action: 'subscribe', to: 'sub@b.co', lang: 'ru', code: cS }).subscribed === true && rows().find(r => r[19] === cS)[20] === 'да' && rows().find(r => r[19] === cS)[21] === '2026-09-07 12:00');
check('unsubscribe: wrong token rejected', !TOKEN || JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ token: 'nope', action: 'unsubscribe', u: tokS }) } }).text).error === 'forbidden');
check('consent text and mail lines exist in every language', Object.keys(ctx.DATA).every(lg => ctx.DATA[lg].consent && ctx.DATA[lg].email.subscribed && ctx.DATA[lg].email.unsubscribe && ctx.composeMail(ctx.decodeResult(code), lg, code, true, 'https://x/#u=1').html.includes('https://x/#u=1')));
const own = makeSheet({}, 'x'); own.rows.push(ctx.HEADERS.slice(0, 20).concat(['Моя заметка']), new Array(20).fill('').concat(['важно']));
check('owner columns on the right are kept: subscription columns go after them, once', ctx.subscribeColumn(own) === 22 && ctx.subscribeColumn(own) === 22 && own.rows[0].length === 25 && own.rows[0][20] === 'Моя заметка' && own.rows[0].slice(21).join('|') === 'Рассылка|Согласие получено|Текст согласия|Ссылка для отписки' && own.rows[1][20] === 'важно');
ctx.SAVE_RESULTS = false;
const rN = post({ to: 'nosave@b.co', lang: 'en', code: mk('N', 'nosave@b.co'), subscribe: true });
check('SAVE_RESULTS=false: mail goes, subscription is not claimed', rN.ok === true && rN.subscribed === false && !/unsubscribe\//.test(sent[sent.length - 1].htmlBody) && post({ action: 'subscribe', to: 'nosave@b.co', lang: 'en', code: mk('N', 'nosave@b.co') }).error === 'not saved' && post({ action: 'unsubscribe', u: tokS }).ok === false);
ctx.SAVE_RESULTS = true;
check('doGet ok, reports newsletter support', JSON.parse(ctx.doGet().text).ok === true && JSON.parse(ctx.doGet().text).newsletter === true);
// ---- расширенный отчёт: PDF приходит с сервера сборки, письмо уходит покупателю ----
const raw = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text); // без токена сайта: у запроса свой секрет
const pdfB64 = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(3000, 32)]).toString('base64');
const cX = mk('Пётр Буянов', '', '2026-10-01T10:00:00Z'), fX = 'Первопроходец (DI) — расширенный отчёт DISC — Пётр Буянов.pdf';
const ext = o => raw(Object.assign({ action: 'extended', secret: 's3cret', to: 'buyer@b.co', lang: 'ru', code: cX, pdf: pdfB64, filename: fX }, o));
const extCol = () => sheet1().rows[0].indexOf('Расширенный отчёт'), rowX = () => rows().find(r => r[19] === cX);
let nX = sent.length;
check('extended: off until the secret is set in script properties', ext({}).error === 'forbidden' && JSON.parse(ctx.doGet().text).extended === false);
props.extendedSecret = 's3cret';
check('extended: wrong or missing secret rejected, nothing sent', ext({ secret: 'nope' }).error === 'forbidden' && ext({ secret: '' }).error === 'forbidden' && ext({ secret: TOKEN }).error === 'forbidden' && sent.length === nX);
check('extended: bad address, bad code, not a pdf, language without the report', ext({ to: 'nobody' }).error === 'bad email' && ext({ code: 'DISC1.zzz' }).error === 'bad code' &&
  ext({ pdf: Buffer.alloc(3000, 65).toString('base64') }).error === 'bad pdf' && ext({ pdf: '***' }).error === 'bad pdf' && ext({ pdf: '' }).error === 'bad pdf' && /^no extended report/.test(ext({ lang: 'xx' }).error) && sent.length === nX);
const rX = ext({ order: '1042' }), mX = sent[sent.length - 1];
check('extended: accepted without the site token, one mail to the buyer', rX.ok === true && rX.saved === true && rX.warned === false && sent.length === nX + 1 && mX.to === 'buyer@b.co');
check('extended mail: subject with profile, from the domain address, brand name', mX.subject === 'Ваш расширенный отчёт DISC: DI · Первопроходец' && mX.from === 'info@disc-test.org' && mX.name === 'Selfmio');
check('extended mail: pdf attached under the report name, bytes intact', mX.attachments.length === 1 && mX.attachments[0].getContentType() === 'application/pdf' && mX.attachments[0].getName() === fX && mX.attachments[0].getBytes().length === 3009);
check('extended mail: greeting and texts in html and text, no link to the short report on the site', [mX.htmlBody, mX.body].every(s => s.includes('Пётр Буянов') && s.includes('во вложении') && s.includes('Начните с раздела 1') && s.includes('ответьте на это письмо') && !s.includes('#r=')) && !/\{\w+\}|undefined/.test(mX.htmlBody + mX.body));
check('extended mail: invitation to share the test, the only link goes to the test with campaign tags', [mX.htmlBody, mX.body].every(s => s.includes('предложите им пройти тест')) && (mX.htmlBody.match(/href=/g) || []).length === 1 &&
  mX.htmlBody.includes('href="https://disc-test.org/ru/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && mX.htmlBody.includes('>disc-test.org/ru/</a>') && mX.body.includes('https://disc-test.org/ru/?utm_source=report&utm_medium=email&utm_campaign=full-di&utm_content=invite'));
check('extended: result saved once, column added on the right, cell says when, where and the order', rows().filter(r => r[19] === cX).length === 1 && extCol() >= 24 && rowX()[extCol()] === 'отправлен 2026-09-07 12:00 на buyer@b.co, заказ 1042');
const rX2 = ext({ to: 'other@b.co', notes: ['профиль сбалансированный', 'полупустые листы: 24  ← проверьте'] }), mN = sent[sent.length - 1];
check('extended with build notes: buyer still gets the report, owner gets the notes', rX2.ok === true && rX2.warned === true && sent.length === nX + 3 && sent[sent.length - 2].to === 'other@b.co' && sent[sent.length - 2].attachments.length === 1 &&
  mN.to === 'info@disc-test.org' && /с замечаниями: Пётр Буянов/.test(mN.subject) && mN.body.includes('профиль сбалансированный') && mN.body.includes('other@b.co') && !mN.attachments);
check('extended: second sending is appended to the cell, row and column not duplicated', rows().filter(r => r[19] === cX).length === 1 && sheet1().rows[0].filter(h => h === 'Расширенный отчёт').length === 1 &&
  rowX()[extCol()] === 'отправлен 2026-09-07 12:00 на buyer@b.co, заказ 1042; отправлен 2026-09-07 12:00 на other@b.co');
// оплата расширенного отчёта на своём сервере: цена и письмо-напоминание о неоконченной оплате (отправляет сервер, тексты и вёрстка — здесь)
const pR = ctx.composePayRemindMail(ctx.decodeResult(cX), 'ru', { order: '261011-7K3QXM', url: 'https://api.disc-test.org/pay/go?order=261011-7K3QXM&key=k', until: new Date('2026-10-14T09:00:00Z'), price: ctx.EXTENDED_OFFER_RUB });   // напоминание называет цену заказа: здесь — специальную
const saleOf = lg => !!locOf(lg).content.product?.pay;
check('pay: price from site settings, service name and reminder texts only where the report is sold', ctx.EXTENDED_PRICE_RUB === 790 && ctx.EXTENDED_OFFER_RUB === 490 && ctx.EXTENDED_PRICE_USD === 9.99 && ctx.EXTENDED_OFFER_USD === 6.99 && ctx.EXTENDED_PRICE_EUR === 9.99 && ctx.EXTENDED_OFFER_EUR === 6.99 && ctx.EXTENDED_OFFER_MIN === siteConfig.offerMinutes && ctx.DATA.ru.pay.name === 'Расширенная версия DISC' &&
  Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].pay).join() === Object.keys(ctx.DATA).filter(saleOf).join() && Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].pay).includes('ru'));
const inBoth = (mail, text) => typeof text === 'string' && text.trim() && mail.html.includes(ctx.esc(text)) && mail.text.includes(text);

// Письмо подписчикам ведёт к сравнению двух версий. Сверяем с каталогом сайта, независимо от собранного DATA.
function checkPromoEditions(lg, mail, home) {
  const e = reportCatalog[lg], prefix = 'promo (' + lg + '): ';
  const href = home + 'extended-report/?src=nl&v=2#r=' + cX;
  const { content, dateLocale } = locOf(lg), currency = content.services.currency;
  const regular = { RUB: siteConfig.servicePriceRub, EUR: siteConfig.servicePriceEur, USD: siteConfig.servicePriceUsd };
  const amount = (currency !== 'RUB' && siteConfig.langPrices?.[lg]?.[0]) || regular[currency];
  const currencyMark = { RUB: /₽/g, EUR: /€/g, USD: /US\$|USD|美元|米ドル|دولار أمريكي/g };
  const price = content.mailing.promo.price.replace('{price}', new Intl.NumberFormat(dateLocale,
    { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount));
  check(prefix + 'standard and premium contents, no legacy sample', !mail.html.includes('/extended/' + lg + '-mail.jpg') &&
    inBoth(mail, e.standardName + ' · ' + e.small) && inBoth(mail, e.premiumName + ' · ' + e.large) &&
    e.items.length === 6 && e.items.every(t => inBoth(mail, t)) &&
    e.items.slice(0, 3).every(t => mail.html.includes('<li>' + ctx.esc(t) + '</li>')));
  check(prefix + 'regular price for standard in ' + currency + ' in HTML and text',
    amount > 0 && !/<s\b/i.test(mail.html) && [price, mail.html, mail.text].every(s => s.match(currencyMark[currency])?.length === 1) &&
    mail.html.replace(/<[^>]+>/g, '').includes(ctx.esc(e.standardName + ' · ' + price)) &&
    mail.text.split('\n').includes(e.standardName + ' · ' + price), price);
  check(prefix + 'compare button with locale, campaign, version and result',
    mail.html.includes('href="' + ctx.esc(href) + '"') && mail.html.includes('>' + ctx.esc(e.compare) + '</a>') &&
    mail.text.includes(e.compare + ': ' + href));
}
{
  const mailingOf = lg => locOf(lg).content.mailing?.promo && saleOf(lg);
  check('promo: texts only where the report is sold and the letter is written', typeof ctx.composePromoMail === 'function' &&
    Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].promo).join() === Object.keys(ctx.DATA).filter(mailingOf).join() && !!ctx.DATA.ru.promo, Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].promo).join());
  const rP = ctx.decodeResult(cX), scP = ctx.score(rP), cP = ctx.classify(scP);
  const lowP = ['D', 'I', 'S', 'C'].slice().sort((x, y) => scP.net[y] - scP.net[x])[3];
  const unsubP = 'https://disc-test.org/ru/unsubscribe/#u=AbCdEfGhIjKlMnOpQrStUv';
  const mP = ctx.composePromoMail(rP, 'ru', { code: cX, consentAt: new Date('2026-10-01T10:05:00Z'), unsubUrl: unsubP });
  checkPromoEditions('ru', mP, 'https://disc-test.org/ru/');
  const dP = ctx.Utilities.formatDate(new Date('2026-10-01T10:05:00Z'), 'Europe/Moscow', 'dd.MM.yyyy');   // здесь Utilities подменён: дата условная; настоящий вид (01.10.2026) даёт ядро сервера
  check('promo (ru): subject with the name and profile, preheader with the lowest scale', mP.subject === 'Пётр Буянов, что ещё говорит ваш результат ' + cP.key &&
    mP.preheader.includes('самая низкая шкала — ' + lowP + ' (' + ctx.DATA.ru.promo.scales[lowP] + '), ' + ctx.pct(scP.net[lowP]) + ' %') && mP.html.includes(ctx.esc(mP.preheader)), mP.subject + ' | ' + mP.preheader);
  check('promo (ru): dates, site link, four scores, lowest scale and use case', [mP.html, mP.text].every(s => s.includes(dP + ' вы прошли тест DISC на')) &&
    mP.html.includes('<a href="https://disc-test.org/ru/" style="color:#1B2027">disc-test.org</a>') && ['D', 'I', 'S', 'C'].every(k => mP.html.includes('width:' + ctx.pct(scP.net[k]) + '%')) &&
    mP.html.includes('(' + ctx.DATA.ru.promo.scales[lowP] + '): ' + ctx.pct(scP.net[lowP])) &&
    inBoth(mP, 'Пригодится перед собеседованием'), mP.text.slice(0, 400));
  check('promo (ru): delivery, no refund guarantee', inBoth(mP, 'сразу после оплаты.') &&
    !/вернём|7 дней|PDF на e-mail/.test(mP.html + mP.text));
  check('promo (ru): linked Selfmio logo, footer with the consent date, site link and unsubscribe link',
    mP.html.includes('href="https://disc-test.org/ru/" style="color:#5B6470;text-decoration:none">' + ctx.mailLogo() + '</a>') && mP.html.includes('потому что ' + dP + ' согласились получать рассылку <a href="https://disc-test.org/ru/" style="color:#5B6470">disc-test.org</a>') &&
    mP.html.includes('<a href="' + unsubP + '" style="color:#5B6470">Отписаться от рассылки</a>') && mP.text.includes('Отписаться от рассылки: ' + unsubP) && !/ИНН|Отправитель/.test(mP.html), mP.html.slice(-700));
  check('promo (ru): nothing unfilled, no e-mail of the participant in the visible text', ![mP.subject, mP.preheader, mP.html, mP.text].some(s => /\{\w+\}|undefined|null/.test(s)) && !mP.text.includes('@b.co'));
  const mP0 = ctx.composePromoMail(Object.assign({}, rP, { name: '' }), 'ru', { code: cX, consentAt: new Date('2026-10-01T10:05:00Z'), unsubUrl: unsubP });
  check('promo (ru): without a name — neutral subject and greeting', mP0.subject === 'Что ещё говорит ваш результат DISC ' + cP.key && mP0.html.includes('>Здравствуйте!</p>'), mP0.subject);
}
// письмо подписчикам в остальных языках с покупкой (с 2026-10-25): цена в валюте языка, дата в записи языка, ссылка на страницу отчёта своего языка, ничего русского
{
  const rL = Object.assign({}, ctx.decodeResult(cX), { name: 'Alex' }), scL = ctx.score(rL), cL = ctx.classify(scL);
  const lowL = ['D', 'I', 'S', 'C'].slice().sort((x, y) => scL.net[y] - scL.net[x])[3], atL = new Date('2026-10-01T10:05:00Z');
  for (const lg of Object.keys(ctx.DATA).filter(l => l !== 'ru' && ctx.DATA[l].promo)) {
    const X = ctx.DATA[lg].promo, home = 'https://disc-test.org/' + (lg === 'en' ? '' : lg + '/');
    const unsubL = home + 'unsubscribe/#u=AbCdEfGhIjKlMnOpQrStUv', m = ctx.composePromoMail(rL, lg, { code: cX, consentAt: atL, unsubUrl: unsubL });
    const dL = new Intl.DateTimeFormat(X.dateLocale, { timeZone: 'Europe/Moscow', day: 'numeric', month: 'long', year: 'numeric' }).format(atL).replace(/ /g, '\u00a0');
    const all = [m.subject, m.preheader, m.html, m.text];
    checkPromoEditions(lg, m, home);
    check('promo (' + lg + '): no rubles or refund guarantee',
      !('guarantee' in X) && !all.some(s => /₽|PDF (by|per|por|par|na|lewat) e|e-postayla PDF|发送到邮箱|寄到信箱/.test(s)));
    check('promo (' + lg + '): dates in the language (' + dL + '), not 01.10.2026; lowest scale in subject line and preheader', all.every(s => !s.includes('01.10.2026')) &&
      m.text.includes(ctx.fmt(X.intro, { date: dL, site: 'disc-test.org' })) && m.text.includes(ctx.fmt(X.footer, { date: dL, site: 'disc-test.org' })) &&
      m.subject === ctx.fmt(X.subject, { name: 'Alex', key: cL.key }) && m.preheader === ctx.fmt(X.preheader, { k: lowL, scale: X.scales[lowL], pct: ctx.pct(scL.net[lowL]) }), m.preheader);
    check('promo (' + lg + '): localized home and unsubscribe links',
      m.html.includes('<a href="' + home + '" style="color:#5B6470">disc-test.org</a>') &&
      m.html.includes('<a href="' + unsubL + '" style="color:#5B6470">' + ctx.esc(ctx.DATA[lg].email.unsubscribe) + '</a>') &&
      m.text.includes(ctx.DATA[lg].email.unsubscribe + ': ' + unsubL));
    check('promo (' + lg + '): nothing Russian, nothing unfilled', !all.some(s => /[А-Яа-яЁё]/.test(s) || /\{\w+\}|undefined|null/.test(s)) && !m.text.includes('@b.co'),
      (all.join(' ').match(/.{0,30}([А-Яа-яЁё]|\{\w+\}|undefined|null).{0,30}/) || [''])[0]);
    const m0 = ctx.composePromoMail(Object.assign({}, rL, { name: '' }), lg, { code: cX, consentAt: atL, unsubUrl: unsubL });
    check('promo (' + lg + '): without a name — neutral subject and greeting', m0.subject === ctx.fmt(X.subjectNoName, { key: cL.key }) && m0.html.includes('>' + ctx.esc(X.greetingNoName) + '</p>'), m0.subject);
  }
}
// письмо распродажи для подписчиков и письмо её последнего дня (content.mailing.sale, с 2026-11-08; отправляет свой сервер, src/sale.js)
{
  const saleOfL = lg => { const C = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'locales', lg + '.json'), 'utf8')).content; return !!(C.mailing && C.mailing.sale && C.mailing.promo && C.product && C.product.pay); };
  check('sale mail: texts in every language where the subscriber mail is written', typeof ctx.composeSaleMail === 'function' &&
    Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].sale).join() === Object.keys(ctx.DATA).filter(saleOfL).join() && !!ctx.DATA.ru.sale, Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].sale).join());
  const rS = ctx.decodeResult(cX), cS = ctx.classify(ctx.score(rS)), at = new Date('2026-10-01T10:05:00Z');
  const hrefS = 'https://api.disc-test.org/pay/m?t=AbCdEfGhIjKlMnOpQrStUv&l=ru&k=sale', unsubS = 'https://disc-test.org/ru/unsubscribe/#u=AbCdEfGhIjKlMnOpQrStUv';
  // с 2026-11-12: повод из настроек ({occasion}), последний день распродажи — {day}, две темы (A — о профиле и поводе, B — о самой низкой шкале)
  const sale = { price: 490, regular: 790, end: new Date('2026-11-30T21:00:00Z'), day: '2026-11-30', occasion: 'bf' };
  const mS = ctx.composeSaleMail(rS, 'ru', { code: cX, consentAt: at, unsubUrl: unsubS, href: hrefS, sale, variant: 'A' });
  check('sale (ru): subject A with the name, occasion and profile, no price; preheader with the last day and prices', mS.subject === 'Пётр Буянов, Чёрная пятница: что ещё говорит ваш профиль ' + cS.key &&
    /^Чёрная пятница: до конца 30.ноября подробный разбор вашего профиля — 490 ₽ вместо 790 ₽$/.test(mS.preheader) && mS.html.includes(ctx.esc(mS.preheader)), mS.subject + ' | ' + mS.preheader);
  const mB = ctx.composeSaleMail(rS, 'ru', { code: cX, consentAt: at, unsubUrl: unsubS, href: hrefS, sale, variant: 'B' });
  check('sale (ru): subject B about the lowest scale, same body', /^Пётр Буянов, ваша самая низкая шкала — [DISC], \d+ %: что это значит$/.test(mB.subject) && mB.html === mS.html, mB.subject);
  check('sale (ru): struck regular price and sale price in the card, occasion label, deadline in Moscow time, tracked link with the result code', mS.html.includes('<s style="color:#5B6470">790 ₽</s>') &&
    mS.html.includes('<b style="font-size:24px;color:#C0392B">490 ₽</b>') && /до конца 30.ноября по московскому времени, потом — 790 ₽\./.test(mS.html) &&
    mS.html.includes('href="' + ctx.esc(hrefS + '#r=' + cX) + '"') && mS.text.includes(hrefS + '#r=' + cX) && mS.html.includes('>Чёрная пятница</p>') && mS.html.includes('Напомним, что показал ваш тест DISC:') &&
    ctx.DATA.ru.promo.list.every(t => mS.html.includes(ctx.esc(t))) && !/11\.11/.test(mS.html + mS.text), mS.text.slice(0, 600));
  check('sale (ru): unsubscribe link and consent footer, nothing unfilled', mS.html.includes('<a href="' + unsubS + '" style="color:#5B6470">Отписаться от рассылки</a>') &&
    mS.html.includes('согласились получать рассылку') && ![mS.subject, mS.preheader, mS.html, mS.text, mB.subject].some(s => /\{\w+\}|undefined|null|NaN/.test(s)));
  const mR = ctx.composeSaleMail(rS, 'ru', { code: cX, consentAt: at, unsubUrl: unsubS, href: hrefS.replace('k=sale', 'k=sale2'), sale, remind: true });
  check('sale last day (ru): own subject, short body without the list, same card, no hint that we saw a click', mR.subject === 'Пётр Буянов, Чёрная пятница заканчивается сегодня' &&
    mR.html.includes('Сегодня последний день') && !mR.html.includes(ctx.esc(ctx.DATA.ru.promo.list[0])) && mR.html.includes('<b style="font-size:24px;color:#C0392B">490 ₽</b>') &&
    !/открывали|смотрели/.test(mR.html) && ![mR.subject, mR.html, mR.text].some(s => /\{\w+\}|undefined|null|NaN/.test(s)), mR.subject);
  const mS0 = ctx.composeSaleMail(Object.assign({}, rS, { name: '' }), 'ru', { code: cX, consentAt: at, unsubUrl: unsubS, href: hrefS, sale, variant: 'A' });
  const mB0 = ctx.composeSaleMail(Object.assign({}, rS, { name: '' }), 'ru', { code: cX, consentAt: at, unsubUrl: unsubS, href: hrefS, sale, variant: 'B' });
  check('sale (ru): without a name — neutral subjects and greeting', mS0.subject === 'Чёрная пятница: что ещё говорит ваш профиль DISC ' + cS.key && /^Ваша самая низкая шкала DISC — [DISC], \d+ %/.test(mB0.subject) &&
    mS0.html.includes('>Здравствуйте!</p>'), mS0.subject + ' | ' + mB0.subject);
  const mG = ctx.composeSaleMail(rS, 'ru', { code: cX, consentAt: at, unsubUrl: unsubS, href: hrefS, sale: Object.assign({}, sale, { occasion: 'nosuch' }) });
  check('sale (ru): unknown occasion — the general name «Распродажа», subject A without a variant', mG.subject === 'Пётр Буянов, Распродажа: что ещё говорит ваш профиль ' + cS.key && mG.html.includes('>Распродажа</p>'), mG.subject);
  for (const lg of Object.keys(ctx.DATA).filter(l => l !== 'ru' && ctx.DATA[l].sale)) {
    const home = 'https://disc-test.org/' + (lg === 'en' ? '' : lg + '/'), un = home + 'unsubscribe/#u=AbCdEfGhIjKlMnOpQrStUv', hr = 'https://api.disc-test.org/pay/m?t=AbCdEfGhIjKlMnOpQrStUv&l=' + lg + '&k=sale';
    const sl = { price: 6.99, regular: 9.99, end: new Date('2026-12-01T08:00:00Z'), day: '2026-11-30', occasion: 'bf' }, plain = !!ctx.DATA[lg].sale.plain;
    for (const [remind, variant] of [[false, 'A'], [false, 'B'], [true, 'A']]) {
      const m = ctx.composeSaleMail(Object.assign({}, rS, { name: 'Alex' }), lg, { code: cX, consentAt: at, unsubUrl: un, href: hr, sale: sl, remind, variant }), all = [m.subject, m.preheader, m.html, m.text];
      check('sale' + (remind ? ' last day' : ' ' + variant) + ' (' + lg + '): ' + (plain ? 'only the sale price 6.99, nothing struck' : 'prices 6.99 and 9.99') + ' in the language, occasion, tracked link, nothing Russian, nothing unfilled',
        /6[.,]99/.test(m.html) && (plain ? !/9[.,]99/.test(m.html + m.text + m.preheader) && !m.html.includes('<s ') : /9[.,]99/.test(m.html)) && m.html.includes(ctx.esc(ctx.DATA[lg].sale.occasions.bf)) &&
        m.html.includes('href="' + ctx.esc(hr + '#r=' + cX) + '"') && m.html.includes('<a href="' + un + '"') && !/11\.11|双11|雙11/.test(all.join(' ')) &&
        !all.some(s => /[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, '')) || /\{\w+\}|undefined|null|NaN|₽|Moscow/.test(s)),
        (all.join(' ').match(/.{0,30}([А-Яа-яЁё]|\{\w+\}|undefined|null|NaN|₽|Moscow|9[.,]99).{0,30}/) || [m.subject])[0]);
    }
  }
}
// напоминание в языке с оплатой через Prodamus: цена в долларах, дата в записи языка (не 21.10.2026), ничего русского
if (ctx.DATA.en && ctx.DATA.en.pay) {
  const pE = ctx.composePayRemindMail(ctx.decodeResult(cX), 'en', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in English: dollars, the date written out, Prodamus named, nothing unfilled, nothing Russian', ctx.EXTENDED_OFFER_USD === 6.99 && [pE.html, pE.text].every(s => s.includes('US$6.99') && s.includes('October 21, 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Pioneer') && !/\{\w+\}|undefined|₽|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pE.subject === ctx.DATA.en.pay.remind.subject);
}
// напоминание на португальском: цена с запятой (US$ 6,99), дата словами, ничего русского и английского
if (ctx.DATA.pt && ctx.DATA.pt.pay) {
  const pP = ctx.composePayRemindMail(ctx.decodeResult(cX), 'pt', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Portuguese: US$ 6,99, the date written out, Prodamus named, nothing unfilled, nothing Russian', [pP.html, pP.text].every(s => s.includes('US$ 6,99') && s.includes('21 de outubro de 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Pioneiro') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pP.subject === ctx.DATA.pt.pay.remind.subject);
}
// напоминание на испанском: цена в записи языка (6,99 USD), дата словами, ничего русского
if (ctx.DATA.es && ctx.DATA.es.pay) {
  const pS = ctx.composePayRemindMail(ctx.decodeResult(cX), 'es', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Spanish: 6,99 USD, the date written out, Prodamus named, nothing unfilled, nothing Russian', [pS.html, pS.text].every(s => s.includes('6,99 USD') && s.includes('21 de octubre de 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Pionero') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pS.subject === ctx.DATA.es.pay.remind.subject);
}
check('pay: order currency by language — EUR in French and German, USD in the other languages with purchase, RUB in Russian', Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].pay).every(lg => ctx.DATA[lg].pay.currency === (lg === 'ru' ? 'RUB' : lg === 'fr' || lg === 'de' ? 'EUR' : 'USD')));
// напоминание на французском: цена в евро в записи языка (6,99 € с неразрывным пробелом; евро с 2026-10-22), дата словами, ничего русского
if (ctx.DATA.fr && ctx.DATA.fr.pay) {
  const pF = ctx.composePayRemindMail(ctx.decodeResult(cX), 'fr', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_EUR });
  check('pay reminder in French: 6,99 € (no-break space), the date written out, Prodamus named, nothing unfilled, nothing Russian, no dollars', [pF.html, pF.text].every(s => s.includes('6,99\u00a0€') && !/USD|dollar/i.test(s) && s.includes('21 octobre 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Pionnier') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pF.subject === ctx.DATA.fr.pay.remind.subject);
}
check('pay reminder: subject, greeting, profile, price, order, link valid until the date, nothing unfilled', pR.subject === 'Ваш расширенный отчёт DISC ждёт оплаты' && [pR.html, pR.text].every(s => s.includes('Пётр Буянов') && s.includes('Первопроходец') &&
  s.includes('490 ₽') && s.includes('№ 261011-7K3QXM') && s.includes('действует до 2026-09-07')   /* дату здесь подставляет заглушка formatDate */ && !/\{\w+\}|undefined/.test(s)) && pR.html.includes('href="https://api.disc-test.org/pay/go?order=261011-7K3QXM&amp;key=k"') && (pR.html.match(/href=/g) || []).length === 1 &&
  pR.text.includes('https://api.disc-test.org/pay/go?order=261011-7K3QXM&key=k'));
// блок о расширенном отчёте в PDF краткого отчёта: без данных reportAd отчёт без блока; с ними — блок с самой низкой шкалой участника и ссылкой с кодом результата без e-mail
const realAd = ctx.DATA.ru.reportAd, cM = mk('Мария Котова', 'maria@example.com', '2026-10-01T10:00:00Z');
delete ctx.DATA.ru.reportAd;
const hNoAd = ctx.reportHtml(ctx.decodeResult(cM), 'ru');
ctx.DATA.ru.reportAd = { eyebrow: 'Расширенный отчёт DISC', title: 'Заголовок блока', lead: 'Вопрос «какой у меня тип».', facts: [['28', 'листов A4'], ['13', 'разделов']], hook: 'Ваша самая низкая шкала — {k}, {name}: {pct} %.', list: ['один', 'два', 'три'], sample: 'Листы образца', captions: ['а', 'б'], price: '490 ₽ · PDF на e-mail', button: 'Получить', free: 'Бесплатно', where: 'Подробности:', images: ['data:image/jpeg;base64,AAAA', 'data:image/jpeg;base64,BBBB'] };
const hAd = ctx.reportHtml(ctx.decodeResult(cM), 'ru'), scM = ctx.score(ctx.decodeResult(cM)), lowM = ['D', 'I', 'S', 'C'].slice().sort((x, y) => scM.net[y] - scM.net[x])[3];
const linkM = (/href="https:\/\/disc-test\.org\/ru\/extended-report\/\?src=pdf&amp;v=2#r=(DISC1\.[A-Za-z0-9_-]+)"/.exec(hAd) || [])[1], rM = ctx.decodeResult(linkM), r0 = ctx.decodeResult(cM);
// тот же блок в теле письма с результатом: с данными reportAd — после ссылки на краткий отчёт, перед подписью; без них письмо прежнее
const mailAdOn = ctx.composeMail(r0, 'ru', cM, true, '');
delete ctx.DATA.ru.reportAd;
const mailAdOff = ctx.composeMail(r0, 'ru', cM, true, '');
if (realAd) ctx.DATA.ru.reportAd = realAd; else delete ctx.DATA.ru.reportAd;
check('short report: no extended-report block without the build data', !hNoAd.includes('extended-report'));
check('short report with the block: lowest scale of the participant, volume, sample sheets, price', hAd.length > hNoAd.length && hAd.includes('Ваша самая низкая шкала — ' + lowM + ', ' + ctx.DATA.ru.keys[lowM] + ': ' + ctx.pct(scM.net[lowM]) + ' %.') &&
  hAd.includes('>28<') && hAd.includes('листов A4') && (hAd.match(/<img /g) || []).length === 2 && hAd.includes('490 ₽ · PDF на e-mail') && hAd.includes('«какой&nbsp;у&nbsp;меня&nbsp;тип»') && hAd.includes('>disc-test.org/ru/extended-report/</a>') && !/\{\w+\}|undefined/.test(hAd));
check('short report with the block: link carries the result without the e-mail', !!rM && rM.email === '' && rM.name === r0.name && rM.t === r0.t && rM.m.join('') === r0.m.join('') && rM.l.join('') === r0.l.join('') && !hAd.includes(cM) && !hAd.includes('maria@example.com'));
check('result mail without the block data: no word about the extended report', !/extended-report/.test(mailAdOff.html + mailAdOff.text) && mailAdOff.subject === mailAdOn.subject);
check('result mail with the block: lowest scale, volume, three points, price, button link with source mark and the result code; no images except the logo', [mailAdOn.html, mailAdOn.text].every(x => x.includes('Ваша самая низкая шкала — ' + lowM + ', ' + ctx.DATA.ru.keys[lowM] + ': ' + ctx.pct(scM.net[lowM]) + ' %.') &&
  x.includes('листов A4') && x.includes('один') && x.includes('три') && x.includes('490 ₽ · PDF на e-mail') && x.includes('Получить') && !/\{\w+\}|undefined/.test(x)) &&
  mailAdOn.html.includes('href="https://disc-test.org/ru/extended-report/?src=mail&amp;v=2#r=' + cM + '"') && mailAdOn.text.includes('https://disc-test.org/ru/extended-report/?src=mail&v=2#r=' + cM) && onlyLogo(mailAdOn.html) &&
  mailAdOn.html.indexOf('extended-report') > mailAdOn.html.indexOf('/ru/#r=' + cM) && mailAdOn.html.indexOf('extended-report') < mailAdOn.html.indexOf(ctx.DATA.ru.email.footer.slice(0, 20)));
// Блок по языкам. Листы образца, покупка и письмо покупателю — только там, где расширенный отчёт написан (сейчас русский). В языках, где есть
// страница отчёта, но самого отчёта ещё нет, блок строится без листов: на их месте строка о заявке, цена в валюте языка, ссылка на страницу отчёта
// (английская версия живёт в корне сайта, не в /en/). Где страницы отчёта нет — в письме и PDF об отчёте ни слова.
const adLangs = Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].reportAd), sheetLangs = adLangs.filter(lg => ctx.DATA[lg].reportAd.images), soonLangs = adLangs.filter(lg => !ctx.DATA[lg].reportAd.images && !ctx.DATA[lg].pay),
  bareLangs = adLangs.filter(lg => !ctx.DATA[lg].reportAd.images && ctx.DATA[lg].pay);   // отчёт продаётся, листов образца ещё нет
const pageOf = lg => 'https://disc-test.org/' + (lg === 'en' ? '' : lg + '/') + 'extended-report/';
if (realAd) {
  check('report block: in all 13 languages, each with the terms of sale behind it', adLangs.length === 13 && adLangs.every(lg => { const C = locOf(lg).content; return C.offer && C.refund && C.policy.purchase && (lg === 'ru' || (/\{original\}/.test(C.offer.note) && /\{original\}/.test(C.refund.note))); }));
  check('report block: built exactly where the locale has the report page', adLangs.join() === Object.keys(ctx.DATA).filter(lg => locOf(lg).content.product).join());
  check('report block: sample sheets only where the report is written, a request line where it is not sold', sheetLangs.every(lg => ctx.DATA[lg].extended && ctx.DATA[lg].pay) &&
    bareLangs.every(lg => { const A = ctx.DATA[lg].reportAd; return !A.soon && !A.sample && !A.captions && ctx.DATA[lg].extended; }) &&
    soonLangs.every(lg => { const A = ctx.DATA[lg].reportAd; return typeof A.soon === 'string' && A.soon.trim() && !A.sample && !A.captions && !ctx.DATA[lg].pay && !ctx.DATA[lg].extended; }) &&
    sheetLangs.every(lg => !ctx.DATA[lg].reportAd.soon));
  check('report block without sheets: PDF and mail carry the request line, the price of the language, no sample images, nothing unfilled; link to the report page of the language', soonLangs.every(lg => {
    const A = ctx.withExtPrice(ctx.DATA[lg].reportAd), h = ctx.reportHtml(r0, lg), m = ctx.composeMail(r0, lg, cM, true, ''), link = (new RegExp('href="' + pageOf(lg).replace(/[.\/]/g, '\\$&') + '\\?src=pdf&amp;v=2#r=(DISC1\\.[A-Za-z0-9_-]+)"').exec(h) || [])[1], rL = link && ctx.decodeResult(link);
    return !/<img /.test(h) && onlyLogo(m.html) && [h, m.html].every(x => x.includes(ctx.esc(A.soon)) && x.includes(ctx.esc(A.price)) && x.includes(ctx.esc(A.button)) && !/\{\w+\}|undefined/.test(x)) && m.text.includes(A.soon) &&
      !!rL && rL.email === '' && rL.name === r0.name && !h.includes(cM) && !h.includes('maria@example.com') &&
      m.html.includes('href="' + pageOf(lg) + '?src=mail&amp;v=2#r=' + cM + '"') && m.text.includes(pageOf(lg) + '?src=mail&v=2#r=' + cM) && !/₽|[А-Яа-яЁё]/.test(JSON.stringify(A)) && !/\/en\/extended-report/.test(h + m.html + m.text);
  }));
}
if (realAd) check('report block on sale without sheets: no request line, no empty column, price and button of the language, link to the report page', bareLangs.every(lg => {
  const A = ctx.withExtPrice(ctx.DATA[lg].reportAd), h = ctx.reportHtml(r0, lg), m = ctx.composeMail(r0, lg, cM, true, '');
  return !/<img /.test(h) && !/border:1px dashed/.test(h) && h.includes('<td width="100%" valign="middle"') && [h, m.html].every(x => x.includes(ctx.esc(A.price)) && x.includes(ctx.esc(A.button)) && !/\{\w+\}|undefined/.test(x)) &&
    h.includes('href="' + pageOf(lg) + '?src=pdf&amp;v=2#r=') && m.html.includes('href="' + pageOf(lg) + '?src=mail&amp;v=2#r=' + cM + '"') && !/₽|[А-Яа-яЁё]/.test(JSON.stringify(A)) && !/\/en\/extended-report/.test(h + m.html + m.text);
}));
check('result mail in a language without the report page: no block', Object.keys(ctx.DATA).filter(lg => !ctx.DATA[lg].reportAd).every(lg => !/extended-report/.test(ctx.composeMail(r0, lg, cM, true, '').html + ctx.reportHtml(r0, lg))));
// заявка на расширенный отчёт с формы обратной связи: своя тема письма с языком страницы; обычное сообщение — с прежней темой
check('contact subject: request for the extended report names the language, an ordinary message does not', ctx.contactSubject('Ann Lee', 'en', 'extended') === 'Заявка на расширенный отчёт — English (en): Ann Lee' &&
  ctx.contactSubject('Ken', 'ja', 'extended') === 'Заявка на расширенный отчёт — ' + ctx.DATA.ja.name + ' (ja): Ken' && ctx.contactSubject('X', '', 'extended') === 'Заявка на расширенный отчёт — язык не указан: X' &&
  ctx.contactSubject('Ann Lee', 'en', '') === 'disc-test.org: Ann Lee' && ctx.contactSubject('Анна', 'ru', '') === 'Сообщение с сайта disc-test.org: Анна');
check('contact subject: the subject from the form goes before the name; a request for the extended report keeps its own subject',
  ctx.contactSubject('Ann Lee', 'en', '', 'Typo on the FAQ page') === 'disc-test.org: Typo on the FAQ page — Ann Lee' &&
  ctx.contactSubject('Ann Lee', 'en', 'extended', 'Extended DISC report') === 'Заявка на расширенный отчёт — English (en): Ann Lee');
check('contact: subject from the form in the mail subject and in the details, spaces collapsed, cut to 120 characters', !CONTACT_TO || (() => {
  post({ action: 'contact', lang: 'ru', name: 'Олег', email: 'oleg-subj@example.com', subject: '  Предложение:\r\n сравнение   результатов ', message: 'Текст' }); const a = sent[sent.length - 1];
  post({ action: 'contact', lang: 'ru', name: 'Олег', email: 'oleg-long@example.com', subject: 'я'.repeat(300), message: 'Текст' }); const b = sent[sent.length - 1];
  post({ action: 'contact', lang: 'ru', name: 'Олег', email: 'oleg-none@example.com', message: 'Текст' }); const c = sent[sent.length - 1];
  return a.subject === 'Сообщение с сайта disc-test.org: Предложение: сравнение результатов — Олег' && /(^|\n)Тема: Предложение: сравнение результатов\n/.test(a.body) &&
    b.subject === 'Сообщение с сайта disc-test.org: ' + 'я'.repeat(120) + ' — Олег' && c.subject === 'Сообщение с сайта disc-test.org: Олег' && !/Тема:/.test(c.body); })());
if (CONTACT_TO) check('contact: request for the extended report arrives with its own subject and a first line about the language; unknown topic is ignored', (() => {
  post({ action: 'contact', topic: 'extended', lang: 'de', name: 'Greta', email: 'greta-req@example.com', message: 'Ich möchte den Bericht.' }); const a = sent[sent.length - 1];
  post({ action: 'contact', topic: 'spam', lang: 'de', name: 'Greta', email: 'greta-msg@example.com', message: 'Hallo' }); const b = sent[sent.length - 1];
  return a.subject === 'Заявка на расширенный отчёт — ' + ctx.DATA.de.name + ' (de): Greta' && a.body.includes('Заявка на расширенный отчёт, язык: ' + ctx.DATA.de.name + ' (de)\nИмя: Greta') && a.replyTo === 'greta-req@example.com' &&
    b.subject === 'disc-test.org: Greta' && !/Заявка/.test(b.body); })());
// с 2026-11-06: сообщение не с русской версии — тема и сведения без русских слов (их цитирует ответ иностранцу); имя, уже стоящее в теме из формы, не повторяется
check('contact subject: not from the Russian version — no Russian words; the name already in the form subject is not repeated; no language — as before',
  ctx.contactSubject('SIMONIN', 'fr', '', "Demande de kit de l'animateur : SIMONIN") === "disc-test.org: Demande de kit de l'animateur : SIMONIN" &&
  ctx.contactSubject('Олег', 'ru', '', 'Заявка на набор ведущего: Олег') === 'Сообщение с сайта disc-test.org: Заявка на набор ведущего: Олег' &&
  ctx.contactSubject('Ann', '', '', 'Hi') === 'Сообщение с сайта disc-test.org: Hi — Ann' && ctx.contactSubject('Ann', 'zh-hant', '', 'Hi') === 'disc-test.org: Hi — Ann');
check('contact meta: not from the Russian version — in English; Russian version and the extended report request — in Russian', (() => {
  const o = { topic: '', lang: 'fr', subject: 'Demande', name: 'SIMONIN', email: 'c@example.com', page: 'https://disc-test.org/fr/kit/', when: '2026-11-06 11:55', files: ['a.pdf'] };
  const fr = ctx.contactMeta(o), ru = ctx.contactMeta(Object.assign({}, o, { lang: 'ru' })), ex = ctx.contactMeta(Object.assign({}, o, { topic: 'extended', lang: 'de' }));
  return fr === 'Subject: Demande\nName: SIMONIN\nE-mail: c@example.com\nLanguage: fr\nPage: https://disc-test.org/fr/kit/\nReceived: 2026-11-06 11:55\nAttachments: a.pdf' &&
    ru === 'Тема: Demande\nИмя: SIMONIN\nE-mail: c@example.com\nЯзык: ru\nСтраница: https://disc-test.org/fr/kit/\nПолучено: 2026-11-06 11:55\nВложения: a.pdf' &&
    ex.startsWith('Заявка на расширенный отчёт, язык: ' + ctx.DATA.de.name + ' (de)\nТема: Demande\nИмя: SIMONIN'); })());
if (CONTACT_TO) check('contact: a French kit request arrives without Russian words in the subject and the details', (() => {
  post({ action: 'contact', lang: 'fr', name: 'SIMONIN', email: 'kit-fr@example.com', page: 'https://disc-test.org/fr/kit/', subject: "Demande de kit de l'animateur : SIMONIN", message: 'Animation de mon équipe' }); const a = sent[sent.length - 1];
  return a.subject === "disc-test.org: Demande de kit de l'animateur : SIMONIN" && !/[А-Яа-яЁё]/.test(a.subject + a.body + a.htmlBody) && a.body.includes('\nName: SIMONIN\nE-mail: kit-fr@example.com\nLanguage: fr\n'); })());
if (realAd) check('short report, real block data: texts, two sample sheets as JPEG, nothing unfilled', realAd.images.length === 2 && realAd.images.every(x => /^data:image\/jpeg;base64,/.test(x)) && realAd.captions.length === 2 && realAd.list.length === 3 &&
  /^\{price\} ₽/.test(realAd.price) && /^\d+ ₽/.test(ctx.withExtPrice(realAd).price) && !/\{\w+\}|undefined/.test(ctx.reportHtml(ctx.decodeResult(cM), 'ru').replace(/data:image[^"]+/g, '')));
// цены из панели (с 2026-10-25): свой сервер кладёт их в переменные ядра (core.setPrices) — письма и PDF берут цену в момент сборки письма
{ const was = [ctx.EXTENDED_PRICE_RUB, ctx.EXTENDED_PRICE_EUR]; ctx.EXTENDED_PRICE_RUB = 990; ctx.EXTENDED_PRICE_EUR = 12.5;
  const pr = ctx.withExtPrice(ctx.DATA.ru.promo).price, pe = ctx.DATA.de.promo ? ctx.withExtPrice(ctx.DATA.de.promo).price : '12,50\u00a0€', ad = realAd ? ctx.withExtPrice(realAd).price : '990 ₽';
  check('prices from the admin panel: the mail and the PDF block take the current price (990 ₽, 12,50 €)', /^990\u00a0?₽/.test(pr.replace(' ', '\u00a0')) && /^12,50\u00a0€$/.test(pe) && /^990/.test(ad), [pr, pe, ad]);
  ctx.EXTENDED_PRICE_RUB = was[0]; ctx.EXTENDED_PRICE_EUR = was[1]; }
const nRowsX = rows().length;
check('extended for a result already in the table: same row marked', ext({ code, to: 'ivan@example.com' }).ok === true && rows().length === nRowsX && /^отправлен .* на ivan@example\.com$/.test(rows().find(r => r[19] === code)[extCol()]));
check('extended: file name without .pdf or with a path is replaced', (() => { ext({ to: 'n1@b.co', filename: '../../etc/passwd' }); const a = sent[sent.length - 1].attachments[0].getName(); ext({ to: 'n2@b.co', filename: 'a/b\\c.pdf' }); return a === 'DISC-extended.pdf' && sent[sent.length - 1].attachments[0].getName() === 'a b c.pdf'; })());
mailFail = 'Service invoked too many times';
const rXF = ext({ to: 'fail@b.co' });
mailFail = null;
check('extended: mail error is returned and written to the cell', rXF.ok === false && /too many times/.test(rXF.error) && /ошибка 2026-09-07 12:00: Service invoked/.test(rowX()[extCol()]));
check('extended: at most 5 reports per address per hour', (() => { let last; for (let i = 0; i < 6; i++) last = ext({ to: 'loop@b.co' }); return last.error === 'too many' && sent.filter(m => m.to === 'loop@b.co').length === 5; })());
check('extended: reports do not use up the daily counter of result mails', (() => { const k = Object.keys(store).find(x => x.startsWith('day:')), was = store[k]; ext({ to: 'quota@b.co' }); return store[k] === was; })());
// Старые заказы используют исходные строки. Для новых заказов у каждой версии есть письмо и напоминание.
{
  const langs = Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].extended);
  check('extended: mail languages match sales and the report catalog', langs.join() === Object.keys(ctx.DATA).filter(saleOf).join() &&
    langs.slice().sort().join() === Object.keys(reportCatalog).sort().join());
  const r = ctx.decodeResult(cX);
  for (const lg of langs) {
    const { editions, ...legacy } = ctx.DATA[lg].extended, e = reportCatalog[lg];
    check('extended (' + lg + '): complete original mail texts', Object.keys(locOf(lg).content.extendedMail).every(k =>
      typeof legacy[k] === 'string' && legacy[k].trim()));
    for (const edition of ['standard', 'premium']) {
      const name = e[edition + 'Name'], size = edition === 'standard' ? e.small : e.large;
      const x = editions?.[edition], prefix = 'extended (' + lg + ', ' + edition + '): ';
      const paid = ctx.composeExtendedMail(r, lg, { edition });
      check(prefix + 'delivery matches purchased report and section count',
        paid.subject === name + ' · DI · ' + ctx.DATA[lg].profiles.DI.name &&
        x?.attached?.includes(name) && x.footer?.includes(name) && (edition === 'standard' ? /\b8\b/ : /\b13\b/).test(x.how) &&
        [x.intro, x.attached, x.how, x.footer].every(t => inBoth(paid, t)), paid.subject);
      const reminder = ctx.composePayRemindMail(r, lg, { edition, order: '261011-7K3QXM', price: 99,
        until: new Date('2026-10-14T09:00:00Z'), url: 'https://example.invalid/pay' });
      check(prefix + 'payment reminder matches order', x?.remind?.subject?.startsWith(name + ' · ') &&
        reminder.subject === x.remind.subject && inBoth(reminder, name + ' · ' + size) &&
        inBoth(reminder, x.remind.intro?.replace('{site}', 'disc-test.org')), reminder.subject);
    }
  }
}
// просьба об отзыве (с 2026-10-26): в каждом письме с расширенным отчётом, в разметке и в простом тексте, перед приглашением пройти тест
check('extended mail: review request in every sale language, html and text, before the invite', Object.keys(ctx.DATA).filter(lg => ctx.DATA[lg].extended).every(lg => {
  const X = ctx.DATA[lg].extended, mm = ctx.composeExtendedMail(ctx.decodeResult(cX), lg);
  return X.reviewTitle && X.review && X.reviewConsent && [X.reviewTitle, X.review, X.reviewConsent].every(s => mm.html.includes(ctx.esc(s)) && mm.text.includes(s)) &&
    mm.html.indexOf(ctx.esc(X.reviewTitle)) < mm.html.indexOf(ctx.esc(X.inviteTitle)) && mm.text.indexOf(X.reviewTitle) < mm.text.indexOf(X.inviteTitle); }));
// отчёт по коду доступа (с 2026-10-22): платил не получатель — вступление и строка внизу свои, без «Спасибо за покупку» и «вы оплатили»
if (ctx.DATA.ru.extended && ctx.DATA.ru.extended.codeIntro) {
  const mC = ctx.composeExtendedMail(ctx.decodeResult(cX), 'ru', { code: true }), mR = ctx.composeExtendedMail(ctx.decodeResult(cX), 'ru');
  check('extended mail by access code: own intro and footer, no thanks for the purchase; the paid mail is unchanged', mC.subject === mR.subject &&
    mC.html.includes(ctx.esc(ctx.DATA.ru.extended.codeIntro)) && mC.text.includes(ctx.DATA.ru.extended.codeFooter) && !/Спасибо за покупку|вы оплатили/.test(mC.html + mC.text) &&
    /Спасибо за покупку/.test(mR.text) && !/\{\w+\}|undefined/.test(mC.html + mC.text));
}
// письмо покупателю на английском: ссылка-приглашение ведёт в корень сайта (адрес /en/ перенаправляет туда без меток кампании)
if (ctx.DATA.en && ctx.DATA.en.extended) {
  const mE = ctx.composeExtendedMail(ctx.decodeResult(cX), 'en');
  check('extended mail in English: subject, texts, invite link at the site root with campaign tags, nothing unfilled', /^Your in-depth DISC report: DI · Pioneer$/.test(mE.subject) &&
    mE.html.includes('href="https://disc-test.org/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/disc-test\.org\/en\//.test(mE.html + mE.text) && !/\{\w+\}|undefined/.test(mE.html + mE.text));
}
// письмо покупателю на португальском: приглашение ведёт на /pt/ с метками кампании
if (ctx.DATA.pt && ctx.DATA.pt.extended) {
  const mP = ctx.composeExtendedMail(ctx.decodeResult(cX), 'pt');
  check('extended mail in Portuguese: subject, invite link to /pt/ with campaign tags, nothing unfilled', /^Seu relatório DISC ampliado: DI · Pioneiro$/.test(mP.subject) &&
    mP.html.includes('href="https://disc-test.org/pt/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mP.html + mP.text));
}
// письмо покупателю на испанском: приглашение ведёт на /es/ с метками кампании
if (ctx.DATA.es && ctx.DATA.es.extended) {
  const mS = ctx.composeExtendedMail(ctx.decodeResult(cX), 'es');
  check('extended mail in Spanish: subject, invite link to /es/ with campaign tags, nothing unfilled', /^Su informe DISC ampliado: DI · Pionero$/.test(mS.subject) &&
    mS.html.includes('href="https://disc-test.org/es/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mS.html + mS.text));
}
// письмо покупателю на французском: приглашение ведёт на /fr/ с метками кампании
if (ctx.DATA.fr && ctx.DATA.fr.extended) {
  const mF = ctx.composeExtendedMail(ctx.decodeResult(cX), 'fr');
  check('extended mail in French: subject, invite link to /fr/ with campaign tags, nothing unfilled', /^Votre rapport DISC détaillé\s:\sDI · Pionnier$/.test(mF.subject) &&
    mF.html.includes('href="https://disc-test.org/fr/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mF.html + mF.text));
}
// напоминание на немецком: цена в евро в записи языка (6,99 € с неразрывным пробелом; евро с 2026-10-22), дата словами, ничего русского
if (ctx.DATA.de && ctx.DATA.de.pay) {
  const pG = ctx.composePayRemindMail(ctx.decodeResult(cX), 'de', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_EUR });
  check('pay reminder in German: 6,99 € (no-break space), the date written out, Prodamus named, nothing unfilled, nothing Russian, no dollars', [pG.html, pG.text].every(s => s.includes('6,99\u00a0€') && !/USD|Dollar/i.test(s) && s.includes('21. Oktober 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Pionier') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pG.subject === ctx.DATA.de.pay.remind.subject);
}
// письмо покупателю на немецком: приглашение ведёт на /de/ с метками кампании
if (ctx.DATA.de && ctx.DATA.de.extended) {
  const mG = ctx.composeExtendedMail(ctx.decodeResult(cX), 'de');
  check('extended mail in German: subject, invite link to /de/ with campaign tags, nothing unfilled', /^Ihr ausführlicher DISG-Bericht:\sDI · Pionier$/.test(mG.subject) &&
    mG.html.includes('href="https://disc-test.org/de/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mG.html + mG.text));
}
// напоминание на индонезийском: цена в записи языка (US$6,99), дата словами, ничего русского
if (ctx.DATA.id && ctx.DATA.id.pay) {
  const pN = ctx.composePayRemindMail(ctx.decodeResult(cX), 'id', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Indonesian: US$6,99, the date written out, Prodamus named, nothing unfilled, nothing Russian', [pN.html, pN.text].every(s => s.includes('US$6,99') && s.includes('21 Oktober 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Perintis') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pN.subject === ctx.DATA.id.pay.remind.subject);
}
// письмо покупателю на индонезийском: приглашение ведёт на /id/ с метками кампании
if (ctx.DATA.id && ctx.DATA.id.extended) {
  const mN = ctx.composeExtendedMail(ctx.decodeResult(cX), 'id');
  check('extended mail in Indonesian: subject, invite link to /id/ with campaign tags, nothing unfilled', /^Laporan DISC mendalam Anda:\sDI · Perintis$/.test(mN.subject) &&
    mN.html.includes('href="https://disc-test.org/id/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mN.html + mN.text));
}
// напоминание на польском: цена в записи языка (6,99 USD), дата словами, ничего русского
if (ctx.DATA.pl && ctx.DATA.pl.pay) {
  const pP = ctx.composePayRemindMail(ctx.decodeResult(cX), 'pl', { order: '261021-PL12CD', url: 'https://api.disc-test.org/pay/go?order=261021-PL12CD&key=k', until: new Date('2026-10-23T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Polish: 6,99 USD, the date written out, Prodamus named, nothing unfilled, nothing Russian', [pP.html, pP.text].every(s => s.includes('6,99 USD') && s.includes('23 października 2026') && s.includes('Prodamus') &&
    s.includes('261021-PL12CD') && s.includes('Pionier') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pP.subject === ctx.DATA.pl.pay.remind.subject);
}
// письмо покупателю на польском: приглашение ведёт на /pl/ с метками кампании
if (ctx.DATA.pl && ctx.DATA.pl.extended) {
  const mP = ctx.composeExtendedMail(ctx.decodeResult(cX), 'pl');
  check('extended mail in Polish: subject, invite link to /pl/ with campaign tags, nothing unfilled', /^Twój rozszerzony raport DISC:\sDI · Pionier$/.test(mP.subject) &&
    mP.html.includes('href="https://disc-test.org/pl/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mP.html + mP.text));
}
// напоминание на турецком: цена в записи языка (6,99 USD), дата словами, ничего русского
if (ctx.DATA.tr && ctx.DATA.tr.pay) {
  const pT = ctx.composePayRemindMail(ctx.decodeResult(cX), 'tr', { order: '261019-AB12CD', url: 'https://api.disc-test.org/pay/go?order=261019-AB12CD&key=k', until: new Date('2026-10-21T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Turkish: 6,99 USD, the date written out, Prodamus named, nothing unfilled, nothing Russian', [pT.html, pT.text].every(s => s.includes('6,99 USD') && s.includes('21 Ekim 2026') && s.includes('Prodamus') &&
    s.includes('261019-AB12CD') && s.includes('Öncü') && !/\{\w+\}|undefined|₽|6\.99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pT.subject === ctx.DATA.tr.pay.remind.subject);
}
// письмо покупателю на турецком: приглашение ведёт на /tr/ с метками кампании
if (ctx.DATA.tr && ctx.DATA.tr.extended) {
  const mT = ctx.composeExtendedMail(ctx.decodeResult(cX), 'tr');
  check('extended mail in Turkish: subject, invite link to /tr/ with campaign tags, nothing unfilled', /^Genişletilmiş DISC raporunuz:\sDI · Öncü$/.test(mT.subject) &&
    mT.html.includes('href="https://disc-test.org/tr/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mT.html + mT.text));
}
// напоминание на китайском: цена в записи языка (6.99 美元), дата по-китайски, ничего русского
if (ctx.DATA.zh && ctx.DATA.zh.pay) {
  const pZ = ctx.composePayRemindMail(ctx.decodeResult(cX), 'zh', { order: '261025-ZH12CD', url: 'https://api.disc-test.org/pay/go?order=261025-ZH12CD&key=k', until: new Date('2026-10-27T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Chinese: 6.99 美元, the date in Chinese, Prodamus named, nothing unfilled, nothing Russian', [pZ.html, pZ.text].every(s => s.includes('6.99 美元') && s.includes('2026年10月27日') && s.includes('Prodamus') &&
    s.includes('261025-ZH12CD') && s.includes('开拓者') && !/\{\w+\}|undefined|₽|6,99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pZ.subject === ctx.DATA.zh.pay.remind.subject);
}
// письмо покупателю на китайском: приглашение ведёт на /zh/ с метками кампании
if (ctx.DATA.zh && ctx.DATA.zh.extended) {
  const mZ = ctx.composeExtendedMail(ctx.decodeResult(cX), 'zh');
  check('extended mail in Chinese: subject, invite link to /zh/ with campaign tags, nothing unfilled', /^你的 DISC 详细版报告：\s?DI · 开拓者$/.test(mZ.subject) &&
    mZ.html.includes('href="https://disc-test.org/zh/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mZ.html + mZ.text));
}
// напоминание на традиционном китайском (Тайвань): цена в записи языка (6.99 美元), дата по-китайски, ничего русского и ничего упрощённого
if (ctx.DATA['zh-hant'] && ctx.DATA['zh-hant'].pay) {
  const pH = ctx.composePayRemindMail(ctx.decodeResult(cX), 'zh-hant', { order: '261025-TW12CD', url: 'https://api.disc-test.org/pay/go?order=261025-TW12CD&key=k', until: new Date('2026-10-27T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Traditional Chinese: 6.99 美元, the date in Chinese, Prodamus named, nothing unfilled, nothing Russian or Simplified', [pH.html, pH.text].every(s => s.includes('6.99 美元') && s.includes('2026年10月27日') && s.includes('Prodamus') &&
    s.includes('261025-TW12CD') && s.includes('開拓者') && s.includes('進階版報告') && !/详细版|报告|开拓者|\{\w+\}|undefined|₽|6,99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pH.subject === ctx.DATA['zh-hant'].pay.remind.subject);
}
// письмо покупателю на традиционном китайском: приглашение ведёт на /zh-hant/ с метками кампании
if (ctx.DATA['zh-hant'] && ctx.DATA['zh-hant'].extended) {
  const mH = ctx.composeExtendedMail(ctx.decodeResult(cX), 'zh-hant');
  check('extended mail in Traditional Chinese: subject, invite link to /zh-hant/ with campaign tags, nothing unfilled', /^你的 DISC 進階版報告：\s?DI · 開拓者$/.test(mH.subject) &&
    mH.html.includes('href="https://disc-test.org/zh-hant/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mH.html + mH.text));
}
// напоминание на японском: доллары («米ドル»), дата по-японски, Prodamus назван, ничего китайского и русского
if (ctx.DATA.ja && ctx.DATA.ja.pay) {
  const pJ = ctx.composePayRemindMail(ctx.decodeResult(cX), 'ja', { order: '261031-JA12CD', url: 'https://api.disc-test.org/pay/go?order=261031-JA12CD&key=k', until: new Date('2026-11-02T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Japanese: 米ドル, the date in Japanese, Prodamus named, nothing unfilled, nothing Chinese or Russian', [pJ.html, pJ.text].every(s => s.includes('6.99米ドル') && s.includes('2026年11月2日') && s.includes('Prodamus') &&
    s.includes('261031-JA12CD') && s.includes('開拓者') && s.includes('詳細レポート') && !/详细版|报告|开拓者|\{\w+\}|undefined|₽|6,99|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pJ.subject === ctx.DATA.ja.pay.remind.subject,
    (pJ.text.match(/.{0,40}(6\.99|2026年).{0,40}/g) || []).join(' | '));
}
// письмо покупателю на японском: тема, приглашение ведёт на /ja/ с метками кампании
if (ctx.DATA.ja && ctx.DATA.ja.extended) {
  const mJ = ctx.composeExtendedMail(ctx.decodeResult(cX), 'ja');
  check('extended mail in Japanese: subject, invite link to /ja/ with campaign tags, nothing unfilled', /^DISC詳細レポート：\s?DI · 開拓者$/.test(mJ.subject) &&
    mJ.html.includes('href="https://disc-test.org/ja/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && !/\{\w+\}|undefined/.test(mJ.html + mJ.text), mJ.subject);
}
// напоминание на арабском: доллары («دولار أمريكي»), дата по-арабски с западными цифрами, Prodamus назван, ничего русского; письмо справа налево
if (ctx.DATA.ar && ctx.DATA.ar.pay) {
  const pA = ctx.composePayRemindMail(ctx.decodeResult(cX), 'ar', { order: '261031-AR12CD', url: 'https://api.disc-test.org/pay/go?order=261031-AR12CD&key=k', until: new Date('2026-11-02T09:00:00Z'), price: ctx.EXTENDED_OFFER_USD });
  check('pay reminder in Arabic: دولار أمريكي, the date in Arabic with Western digits, Prodamus named, right to left, nothing unfilled, nothing Russian', [pA.html, pA.text].every(s => /6[.,]99[ \u00a0]دولار أمريكي/.test(s) && /2\u00a0?نوفمبر\u00a0?2026|2 نوفمبر 2026/.test(s) && s.includes('Prodamus') &&
    s.includes('261031-AR12CD') && s.includes('الرائد') && !/\{\w+\}|undefined|₽|[А-Яа-яЁё]/.test(s.replace(/Пётр Буянов/g, ''))) && pA.html.includes('dir="rtl"') && pA.subject === ctx.DATA.ar.pay.remind.subject,
    (pA.text.match(/.{0,40}(6[.,]99|2026).{0,40}/g) || []).join(' | '));
}
// письмо покупателю на арабском: тема, приглашение ведёт на /ar/ с метками кампании, справа налево
if (ctx.DATA.ar && ctx.DATA.ar.extended) {
  const mA = ctx.composeExtendedMail(ctx.decodeResult(cX), 'ar');
  check('extended mail in Arabic: subject, invite link to /ar/ with campaign tags, right to left, nothing unfilled', /^تقرير DISC الموسّع:\s?DI · الرائد$/.test(mA.subject) &&
    mA.html.includes('href="https://disc-test.org/ar/?utm_source=report&amp;utm_medium=email&amp;utm_campaign=full-di&amp;utm_content=invite"') && mA.html.includes('dir="rtl"') && !/\{\w+\}|undefined/.test(mA.html + mA.text), mA.subject);
}
// A/B-тест «короткий результат» (с 2026-11-20): у группы без описания на экране и PDF без шести разделов; правило — как у сайта (descHidden)
if (ctx.DESC_AB > 0 && ctx.DESC_AB_FROM) {
  const at = ms => new Date(Date.parse(ctx.DESC_AB_FROM) + 60000 + ms).toISOString(), hS = t => ctx.reportHtml(ctx.decodeResult(mk('Тест', '', t)), 'ru'), head = ctx.DATA.ru.report.strengths;
  const lowMs = 0, highMs = 999;
  check('short result A/B: group B (low ms after the start) gets the PDF without the six sections, in every language', ctx.descShort(ctx.decodeResult(mk('Т', '', at(lowMs)))) === true &&
    Object.keys(ctx.DATA).every(lg => { const r = ctx.decodeResult(mk('Т', '', at(lowMs))), h = ctx.reportHtml(r, lg), R = ctx.DATA[lg].report; return ![R.strengths, R.growth, R.motivation, R.communication, R.stress, R.environment].some(x => h.includes(ctx.esc(x))) && h.includes(ctx.esc(R.traits)); }));
  check('short result: upper boundary follows configured share, older PDF remains full', hS(at(highMs)).includes(ctx.esc(head)) === (highMs >= ctx.DESC_AB * 1000) && hS(new Date(Date.parse(ctx.DESC_AB_FROM) - 1000).toISOString()).includes(ctx.esc(head)) &&
    ctx.descShort(ctx.decodeResult(mk('Т', '', at(highMs)))) === (highMs < ctx.DESC_AB * 1000) && ctx.descShort(ctx.decodeResult(mk('Т', '', '2026-09-07T10:00:00.000Z'))) === false);
}
check('doGet reports that extended delivery is on', JSON.parse(ctx.doGet().text).extended === true);
fs.writeFileSync(path.join(process.env.OUT || '/tmp', 'disc-extended-mail-preview.html'), mX.htmlBody);
fs.writeFileSync(path.join(process.env.OUT || '/tmp', 'disc-mail-preview.html'), mail.htmlBody);
fs.writeFileSync(path.join(process.env.OUT || '/tmp', 'disc-pdf-preview.html'), pdf.source);
fs.writeFileSync(path.join(process.env.OUT || '/tmp', 'disc-pdf-preview-ar.html'), sent[2].attachments[0].source);
console.log(fails ? `FAILED: ${fails}` : 'ALL OK'); process.exit(fails ? 1 : 0);
