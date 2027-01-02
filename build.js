#!/usr/bin/env node
/* Сборка сайта: src/template.html + src/locales/*.json → docs/<lang>/index.html
   Запуск: node build.js */
// The public build includes existing 360° assessments even during a sales pause.
process.env.F360_SITE ??= '1';
process.env.F360_VISIBLE ??= '1';
process.env.F360_STATS ??= '1';
process.env.LOYALTY_SITE ??= '1';
process.env.LOYALTY_VISIBLE ??= '1';
const vm = require('vm');
let qrLib = null;   // src/qr.js для QR-кода на странице /group/ (загружается при сборке один раз)
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const ROOT = __dirname, SRC = path.join(ROOT, 'src'), OUT = path.join(ROOT, 'docs');
const discPreview = require('./src/disc-preview');
const reportExcerpts = require('./src/report-excerpts.json');
const excerptCss = fs.readFileSync(path.join(SRC, 'report-excerpt.css'), 'utf8');
const discResultJs = fs.readFileSync(path.join(SRC, 'disc-result.js'), 'utf8');
function discResultFor(L) {
  const copy = reportExcerpts[L.lang];
  const hasText = s => typeof s === 'string' && s.trim();
  if (!hasText(copy?.heading)) throw new Error(L.lang + ': нет заголовка фрагмента отчёта');
  for (const key of PROFILE_KEYS) {
    if (!hasText(copy.profiles?.[key])) throw new Error(L.lang + ': нет фрагмента отчёта ' + key);
  }
  return 'var REPORT_EXCERPTS = ' + JSON.stringify(copy).replace(/</g, '\\u003c') + ';\n' + discResultJs;
}
const editions = require('./src/report-editions.json');
function reportChoices(L){
  const e = editions[L.lang], p = L.content.product;
  const sections = p.inside.map(line => line.split('</b>')[0].replace(/<[^>]*>/g, '').replace(/[.。]$/, ''));
  if (!e || e.currency !== L.content.services.currency || !(e.price > langPair(L)[0]) || sections.length !== 13) throw Error('DISC editions: ' + L.lang);
  return Object.assign({}, e, { sections, priceText: p.price.replace('{price}', fmtPrice(L, e.price)),
    path: (L.lang === cfg.defaultLang ? '' : '../') + 'extended/' + L.lang + '-i-',
    sampleCaption: p.block.sample, sample: L.lang === 'ru' ? 'Посмотреть образец' : p.sampleTitle, close: L.ui['share.close'], prev: L.ui['test.prev'], next: L.ui['test.next'] });
}
const bfCatalog = require('./src/bf-editions.json');
function bfChoices(L, sub = 'big-five/'){
  const disc = reportChoices(L), e = bfCatalog[L.lang];
  if (!e || e.sections.length !== 13 || e.items.length !== 6) throw Error('Big Five editions: '+L.lang);
  const {standardName,premiumName,items,sections,sampleName,num} = e;
  const [small,large] = e.sectionCounts || [disc.small,disc.large];
  return {...disc, small,large,standardName,premiumName,items,compact:items,sections,sampleName,num,
    sampleLength:disc.sampleLength.map((x,i)=>x.replace(/\d+/,i?'27':'17')),
    path:relRoot(L,sub)+'bigfive/'+L.lang+'-v2-'};
}
// Одинаковые карточки и фрагменты на главной и под результатом Big Five.
function bfReportChoice(L, sub){
  const {buy, close, payment, delivery, priceNote, periodUnits, display} = L.content.situations;
  const {preview, visible, zoom, fit, excerpt, excerptShort, overview, includes} = display;
  const ed = bfChoices(L, sub);
  return {buy, close, payment, delivery, priceNote, periodUnits,
    captions:[ed.sampleName, ed.sections[1], ed.sections[2], ed.sections[11]], editions:ed,
    display:{preview, visible, zoom, fit, excerpt, excerptShort, includes, delivery:display.delivery, compact:ed.items,
      overview:L.lang==='es'?'Su perfil en detalle':overview}};
}
const discProfileJs = fs.readFileSync(path.join(SRC,'disc-profile.js'),'utf8');
const discProfileCss = fs.readFileSync(path.join(SRC,'disc-profile.css'),'utf8');
const situationsJs = discProfileJs + '\n' + fs.readFileSync(path.join(SRC,'editions.js'),'utf8') + '\n' + fs.readFileSync(path.join(SRC, 'situations.js'), 'utf8');
const situationsCss = fs.readFileSync(path.join(SRC, 'situations.css'), 'utf8').replace('/* DISC_PROFILE */\n', () => discProfileCss) + '\n' + fs.readFileSync(path.join(SRC,'editions.css'),'utf8');
const resultPriceJs = fs.readFileSync(path.join(SRC, 'result-price.js'), 'utf8');
const resultPriceCss = fs.readFileSync(path.join(SRC, 'result-price.css'), 'utf8');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
// Цены и срок специальной цены меняются в панели (с 2026-10-25, по просьбе заказчика; private/server/src/prices.js). Перед сборкой — текущие значения
// с сервера (GET <payEndpoint>/offer): страницы, ядро писем и бот собираются с ними, а site.config.json обновляется, если они другие (в git видно,
// с какими ценами опубликован сайт). Без сети, с NO_LIVE_PRICES=1 или с PAY_ENDPOINT (локальная заглушка) — значения из site.config.json.
(function livePrices() {
  const ep = String(cfg.payEndpoint || '').trim().replace(/\/+$/, '');
  if (!ep || process.env.PAY_ENDPOINT || process.env.NO_LIVE_PRICES === '1') return;
  const r = require('child_process').spawnSync(process.execPath, ['-e', `fetch(${JSON.stringify(ep + '/offer')}, { signal: AbortSignal.timeout(8000) }).then(r => r.json()).then(j => process.stdout.write(JSON.stringify(j))).catch(e => { process.stderr.write(String(e)); process.exit(1); })`], { encoding: 'utf8', timeout: 12000 });
  let j = null; try { j = JSON.parse(r.stdout); } catch (e) {}
  const P = j && j.ok && j.prices;
  if (!P || !(P.RUB && P.RUB.regular > 0 && P.USD && P.USD.regular > 0 && P.EUR && P.EUR.regular > 0 && j.minutes > 0)) { console.warn('Цены из панели не получены — сборка с ценами site.config.json' + (r.stderr ? ' (' + String(r.stderr).trim().slice(0, 120) + ')' : '')); return; }
  const want = { servicePriceRub: P.RUB.regular, offerPriceRub: P.RUB.offer, offerMinutes: j.minutes, servicePriceUsd: P.USD.regular, offerPriceUsd: P.USD.offer, servicePriceEur: P.EUR.regular, offerPriceEur: P.EUR.offer };
  const diff = Object.keys(want).filter(k => +want[k] > 0 && +cfg[k] !== +want[k]);
  // цены по языкам (с 2026-10-31): {язык: {regular, offer}} → langPrices {язык: [обычная, специальная]}; старый сервер их не отдаёт — тогда не трогаем
  const lp = j.langs && typeof j.langs === 'object' ? Object.fromEntries(Object.keys(j.langs).sort().filter(l => +j.langs[l].regular > 0).map(l => [l, [+j.langs[l].regular, +j.langs[l].offer || 0]])) : null;
  const lpOld = JSON.stringify(Object.fromEntries(Object.keys(cfg.langPrices || {}).sort().map(l => [l, cfg.langPrices[l].map(Number)])));
  const lpDiff = !!lp && JSON.stringify(lp) !== lpOld;
  if (!diff.length && !lpDiff) return;
  let text = fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8');
  for (const k of diff) { text = text.replace(new RegExp('("' + k + '":\\s*)[0-9.]+'), '$1' + want[k]); cfg[k] = want[k]; }
  if (lpDiff) { text = text.replace(/("langPrices":\s*)\{[^}]*\}/, '$1' + JSON.stringify(lp).replace(/,(?=")/g, ', ').replace(/":/g, '": ').replace(/,(?=\d)/g, ', ')); cfg.langPrices = lp; diff.push('langPrices'); want.langPrices = JSON.stringify(lp); }
  fs.writeFileSync(path.join(ROOT, 'site.config.json'), text);
  console.log('Цены из панели: ' + diff.map(k => k + ' = ' + want[k]).join(', ') + ' — site.config.json обновлён');
})();
const typo = require('./src/typo.js');
// Служебные теги в <head> (site.config.json): подтверждение сайта в Google Search Console и Яндекс Вебмастере
// (googleSiteVerification, yandexVerification) и аналитика (yandexMetrikaId — номер счётчика Яндекс.Метрики,
// analyticsMode — "optin": счётчик загружается после кнопки «Принять» в уведомлении о cookie, "always": сразу).
// Пустое значение — тег не выводится. Сам код счётчика живёт в src/common.js.
// analyticsAlwaysLangs — языки, где счётчик загружается сразу, даже когда analyticsMode — "optin" (решение заказчика от 2026-10-10:
// в русской версии сразу, в остальных — после согласия). Текст уведомления в режиме optin — ui["pd.cookieAsk"], в режиме always — ui["consent.text"].
const analyticsMode = L => cfg.analyticsMode === "always" || (cfg.analyticsAlwaysLangs || []).includes(L.lang) ? "always" : "optin";
const deliveryUI = ['api-failover.js','buy-clicks.js','delivery-ui.js'].map(file => fs.readFileSync(path.join(SRC,file),'utf8')).join('');
// Общие формы и подписи используются также в других тестах. Уточнения для DISC применяем только на его страницах.
const discOverrides = require('./src/disc-overrides.json');
const discPayText = L => ({...L.content.product.pay, ...discOverrides[L.lang]?.pay});
const discSituations = L => {
  const T = L.content.situations;
  return {...T, display: {...T.display, ...discOverrides[L.lang]?.display}};
};
const headExtraFor = (L,disc=false) => [["google-site-verification", cfg.googleSiteVerification], ["yandex-verification", cfg.yandexVerification]]
  .filter(([, v]) => v).map(([n, v]) => `<meta name="${n}" content="${String(v).replace(/["<>&]/g, "")}">`)
  .concat(cfg.yandexMetrikaId ? [`<script>window.DISC_ANALYTICS=${JSON.stringify({ ym: String(cfg.yandexMetrikaId).replace(/\D/g, ""), mode: analyticsMode(L) })};</script>`] : [])
  // цены и срок из панели (src/common.js, discPriceApply): где спросить, валюта и запись чисел языка; packs — цены пакетов кодов для пересчёта скидок
  .concat(payEndpoint && hasServices(L) ? [`<script>window.DISC_PRICE=${JSON.stringify(Object.assign({ url: payEndpoint + '/offer', cur: L.content.services.currency, lang: L.lang, loc: L.dateLocale },
    hasBusiness(L) ? { packs: packPrices(L) } : {})).replace(/</g, "\\u003c")};</script>`] : [])
  .concat(payEndpoint ? ['<script src="/delivery-' + (disc && discOverrides[L.lang]?.delivery ? 'disc-' : '') + L.lang + '.js"></script>'] : [])
  .concat(visitStats ? [`<script>window.DISC_VISIT=${JSON.stringify({ url: String(cfg.sendEndpoint), token: String(cfg.sendToken || ''), host: new URL(cfg.siteUrl).hostname, admin: String(cfg.adminUrl || 'https://admin.disc-test.org/') }).replace(/</g, "\\u003c")};</script>`] : [])
  .join("\n");
// Персональные данные (план боевого режима, этап Д). pdConsent в site.config.json включает схему «свой сервер в России»:
// отдельная галочка согласия на обработку данных в форме отправки результата и в форме обратной связи (без неё форма не отправляется,
// запрос несёт consent: true и consentV — дату редакции), страница согласия /consent/, новая редакция страницы «Конфиденциальность»
// (content.policy; в русской версии — с полным текстом политики) и подробности уведомления о cookie без названий прежних сервисов.
// Включать вместе с переводом sendEndpoint на свой сервер: тексты описывают хранение в России, а прежний скрипт согласие не записывает.
// pdVersion — дата редакции согласия, её сохраняет сервер рядом с отметкой.
// policyVersion — дата публикации политики. Новая редакция политики не меняет текст уже данного согласия.
// Локальная проверка без правки site.config.json: PD_CONSENT=1 SEND_ENDPOINT=https://api.disc-test.org/ node build.js (после проверки пересобрать без них).
if (process.env.SEND_ENDPOINT) cfg.sendEndpoint = process.env.SEND_ENDPOINT;
const pdOn = process.env.PD_CONSENT ? process.env.PD_CONSENT === '1' : !!cfg.pdConsent;
const pdVersion = /^\d{4}-\d\d-\d\d$/.test(String(cfg.pdVersion || '')) ? cfg.pdVersion : '2026-10-11';
// Publish the form copy and its consent version together.
const consentVersion = (L,base=pdVersion) => L.content.temperament?.paper.revision > base ? L.content.temperament.paper.revision : base;
// Тексты уведомления о cookie, которые видит страница: по режиму аналитики языка и по схеме обработки данных
const noticeUi = L => ({ 'consent.text': cfg.yandexMetrikaId && analyticsMode(L) === 'optin' ? L.ui['pd.cookieAsk'] : L.ui['consent.text'], 'consent.details': pdOn ? L.ui['pd.cookieDetails'] : L.ui['consent.details'] });
const siteUrl = cfg.siteUrl.replace(/\/+$/, '');
const basePath = new URL(siteUrl + '/').pathname; // например "/disc-test/" или "/"
const navigation = require('./src/navigation/build');
const navLabels = require('./src/locales/navigation/header.json');
const socialLinks = require('./src/navigation/social-links');
const navCss = fs.readFileSync(path.join(SRC, 'navigation/style.css'), 'utf8');
const selfmio = require('./src/selfmio');
const tpl = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8').replace('__SELFMIO__', selfmio).replace('__NAV_CSS__', () => navCss);
const BLOCK_KEYS = (tpl.match(/var BLOCK_KEYS = (\[[^\]]+\]);/) || [])[1];
if (!BLOCK_KEYS) throw new Error('BLOCK_KEYS not found in template');
const introJs = fs.readFileSync(path.join(SRC, 'intro.js'), 'utf8');
const introHTML = require(path.join(SRC, 'intro.js')), cvPromoHTML = introHTML.cvPromoHTML, sampleCardHTML = introHTML.sampleCardHTML;
const helpCenter = require('./src/help/build');
const contextHelp = (L, sub) => {
  if(!/^(?:$|(?:big-five(?:\/[\w-]+)?|business|gift|pair|kit|services|extended-report|career-test|attachment|iq-pilot|personality-types|socionics|anxiety|enneagram|emotional-intelligence)\/$)/.test(sub))return '';
  const h=helpCenter.copy(L.lang);
  const labels={payment:h.topics.payment[0],activate:h.answers.activate[0],missing:h.answers.missing[0]};
  return '\n;('+require('./src/help/context').toString()+')("/'+pathOf(L.lang)+'help/",'+JSON.stringify(labels)+');\n';
};
const languageMenu = fs.readFileSync(path.join(SRC, 'navigation/language-menu.js'), 'utf8').trimEnd();
const testHeaderJs = 'window.testHeader = ' + require('./src/navigation/test-header') + ';\n';
const testHeaderCss = fs.readFileSync(path.join(SRC, 'navigation/test-header.css'), 'utf8');
const commonJs = fs.readFileSync(path.join(SRC, 'common.js'), 'utf8')
  .replace('  /*__LANGUAGE_MENU__*/', () => languageMenu).replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
// Форма обратной связи: письма уходят на feedbackEmail через Apps Script; пустой адрес — страницы /contact/ и ссылки на неё нет
const contactJs = fs.readFileSync(path.join(SRC, 'contact.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
// Заявка со страницы «Для организаций» (/business/): разметку businessHTML() кладёт сборка, логику initBusiness() — сама страница
const businessHTML = require(path.join(SRC, 'business.js'));
const businessJs = fs.readFileSync(path.join(SRC, 'business.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
const kitBuyJs = fs.readFileSync(path.join(SRC, 'kit-buy.js'), 'utf8');
const workshopPage = require('./src/workshop');
const teamGuides = require('./src/team-guides');
const bfPractice = require('./src/bigfive-practice');
const bizBuyJs = fs.readFileSync(path.join(SRC, 'biz-buy.js'), 'utf8');
const giftJs = fs.readFileSync(path.join(SRC, 'gift.js'), 'utf8'), giftCss = fs.readFileSync(path.join(SRC, 'gift.css'), 'utf8');
const pairJs = fs.readFileSync(path.join(SRC, 'pair.js'), 'utf8'), pairCss = fs.readFileSync(path.join(SRC, 'pair.css'), 'utf8');
const bfResultJs = fs.readFileSync(path.join(SRC,'bf-result.js'),'utf8');
const bigfiveJs = fs.readFileSync(path.join(SRC, 'bigfive.js'), 'utf8'), bigfiveCss = fs.readFileSync(path.join(SRC, 'bigfive.css'), 'utf8');   // тест «Большая пятёрка» (/big-five/)
const bigfiveSituationsCss = fs.readFileSync(path.join(SRC, 'bigfive-situations.css'), 'utf8');
const mailClickJs = fs.readFileSync(path.join(SRC, 'mail-click.js'), 'utf8');
const bigfiveMailJs = fs.readFileSync(path.join(SRC, 'bigfive-mail.js'), 'utf8');
// Лендинг «CV под каждую вакансию» (/ru/cv/): разметку формы cvFormHTML() кладёт сборка, логику initCvForm() — сама страница; стили страницы — src/cv.css
const cvFormHTML = require(path.join(SRC, 'cv.js'));
const cvJs = fs.readFileSync(path.join(SRC, 'cv.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
// комментарии в cv.js — по-русски и упоминают русскую страницу: в лендинги на других языках код идёт без них (с 2026-10-24)
const cvJsBare = cvJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*\n/gm, '').replace(/[ \t]+\/\/ .*$/gm, '').replace(/\n{2,}/g, '\n');
const cvCss = fs.readFileSync(path.join(SRC, 'cv.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '\n').trim();
// неактивные кнопки скачивания (файлы примера на языке ещё не готовы, с 2026-10-24 — английская версия): стили только для таких страниц, cv.css не меняется
const cvOffCss = fs.readFileSync(path.join(SRC, 'cv-off.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '\n').trim();
// фото автора без обрезки головы (src/cv-photo.css): во всех языках лендинга, кроме русского — русская страница не меняется без решения заказчика
const cvPhotoCss = fs.readFileSync(path.join(SRC, 'cv-photo.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '\n').trim();
// китайский и японский лендинг (src/cv-cjk.css, с 2026-10-24): цитата автора без курсива — у иероглифов его нет; только эти языки
const cvCjkCss = fs.readFileSync(path.join(SRC, 'cv-cjk.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '\n').trim(), CV_CJK = ['zh', 'zh-hant', 'ja'];
const contactHTML = require(path.join(SRC, 'contact.js'));
const feedbackEmail = String(cfg.feedbackEmail || '').trim().replace(/['\\<>"]/g, '');
// Адрес, с которого Apps Script шлёт письма (в Gmail он должен быть добавлен как «Отправлять письма как»); по умолчанию — feedbackEmail
const senderEmail = String(cfg.senderEmail == null ? feedbackEmail : cfg.senderEmail).trim().replace(/['\\<>"]/g, '');
// Реквизиты владельца (требование платёжной системы: в подвале или на странице контактов): с 2026-10-20 по слову заказчика — только в подвале страницы
// «Обратная связь» (contact/); в оферте (раздел о продавце) они есть отдельно. Имя и подпись к ИНН — в локали (ui.legal), номер — в legalInn; пустой номер — строки нет
const legalInn = String(cfg.legalInn || '').replace(/\D/g, '');
const legalHtml = L => legalInn ? `<div class="legal">${esc(L.ui.legal.replace('{inn}', legalInn))}</div>` : '';
// Строка о правах на тексты (подвал каждой страницы, печатная версия результата, PDF-отчёт из письма): ui.rights, {year} — год сборки
const rightsHtml = L => `<div class="rights">${esc(L.ui.rights.replace('{year}', new Date().getFullYear()))}</div>`;
// Способы оплаты (с 2026-11-08, по просьбе заказчика): строка в подвале каждой страницы и под кнопкой «Купить» (отчёт, набор ведущего).
// ui["foot.pay"] — подпись, ui["foot.payMethods"] — названия через запятую: ru (Т-Банк) — МИР, СБП, VISA, Mastercard; остальные (Prodamus) — VISA, Mastercard.
// Знакомое название получает свой цвет (класс pm-…), Mastercard — только два круга; любое другое — простой значок с текстом
const PM_KIND = { 'мир': 'mir', 'сбп': 'sbp', 'visa': 'visa', 'mastercard': 'mc' };
const PM_MC = '<svg viewBox="0 0 24 15" aria-hidden="true"><circle cx="7.5" cy="7.5" r="7.5" fill="#EB001B"/><circle cx="16.5" cy="7.5" r="7.5" fill="#F79E1B"/>' +
  '<path d="M12 1.5A7.5 7.5 0 0 1 12 13.5A7.5 7.5 0 0 1 12 1.5Z" fill="#FF5F00"/></svg>';
const payMethodsHtml = L => { const lbl = L.ui['foot.pay'], list = String(L.ui['foot.payMethods'] || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!lbl || !list.length) return '';
  return `<div class="paym"><span class="pml">${esc(lbl)}</span>` + list.map(s => { const k = PM_KIND[s.toLowerCase()] || 'x';
    // Mastercard — только знак из двух кругов (с 2026-11-13, по просьбе заказчика); название — для экранного чтеца
    return k === 'mc' ? `<span class="pm pm-mc">${PM_MC}<span class="vh">${esc(s)}</span></span>` : `<span class="pm pm-${k}">${esc(s)}</span>`; }).join('') + '</div>'; };
// Платная услуга. Страница /services/ есть во всех языках; цена берётся по валюте локали (content.services.currency):
// servicePriceRub, servicePriceUsd или servicePriceEur (французская и немецкая версии, с 2026-10-22) в site.config.json, пустое значение или 0 убирает страницу и пункт меню в языках с этой валютой.
// Оферта и условия возврата (/offer/, /refund/) — только в языках, где есть content.offer и content.refund (сейчас — русский)
const servicePrices = { RUB: Number(cfg.servicePriceRub) || 0, USD: Number(cfg.servicePriceUsd) || 0, EUR: Number(cfg.servicePriceEur) || 0 };
const offerPrices = { RUB: Number(cfg.offerPriceRub) || 0, USD: Number(cfg.offerPriceUsd) || 0, EUR: Number(cfg.offerPriceEur) || 0 };
// Цены по языкам (с 2026-10-31, по решению заказчика): langPrices {язык: [обычная, специальная]} в валюте языка (доллары или евро) — поверх общей цены
// валюты; язык без записи берёт общую. Русская версия (рубли) — только общая цена. Меняются в панели вместе с остальными ценами (private/server/src/prices.js).
const langPrices = cfg.langPrices && typeof cfg.langPrices === 'object' ? cfg.langPrices : {};
const langPair = L => { const cur = L.content.services && L.content.services.currency, x = cur && cur !== 'RUB' && langPrices[L.lang];
  return Array.isArray(x) && +x[0] > 0 ? [+x[0], +x[1] || 0] : [servicePrices[cur] || 0, offerPrices[cur] || 0]; };
const fmtPrice = (L, v) => v ? new Intl.NumberFormat(L.dateLocale, Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) : '';
const servicePrice = L => fmtPrice(L, L.content.services ? langPair(L)[0] : 0);
const hasServices = L => !!(servicePrice(L) && L.ui['nav.services']);
// анонсы сервиса «Резюме под каждую вакансию» (content.cvPromo, с 2026-10-24): только там, где есть сам лендинг /<язык>/cv/ (content.cv и форма заявки)
// cvService: false в site.config.json (с 2026-11-04, решение заказчика) — сервис резюме снят с сайта: нет ни анонсов, ни лендинга /<язык>/cv/;
// прежние адреса /cv/ ведут на главную языка. Тексты content.cv и content.cvPromo в локалях оставлены — вернуть сервис можно этим ключом.
const cvOn = cfg.cvService !== false;
const hasCvPromo = L => !!(cvOn && L.content.cvPromo && L.content.cv && feedbackEmail);
const hasOffer = L => !!(hasServices(L) && L.content.offer && L.content.refund && L.ui['nav.offer']);
// Расширенный отчёт: страница /extended-report/ и блок на экране результата — в языках, где есть content.product и оферта.
// Листы образца — картинки src/assets/extended/<язык>-i-<n>.webp (с уменьшенной копией -s) и подписи к ним в локали (sampleAlt, sampleCaption,
// sampleTitle, sampleNote, block.sample): они есть только там, где расширенный отчёт на этом языке написан (сейчас — русский). В остальных
// языках страница, блок на экране результата, блок в PDF и в письме строятся без листов; чтобы листы появились, достаточно положить
// картинки и добавить эти ключи в локаль. Сам отчёт в репозиторий не попадает.
const sampleCount = L => { let n = 0; while (fs.existsSync(path.join(SRC, 'assets', 'extended', `${L.lang}-i-${n + 1}.webp`)) && fs.existsSync(path.join(SRC, 'assets', 'extended', `${L.lang}-i-${n + 1}-s.webp`))) n++; return n; };
const hasProduct = L => !!(hasOffer(L) && L.content.product);
const hasSamples = L => { const P = L.content.product; return !!(hasProduct(L) && P.sampleTitle && P.sampleNote && P.block.sample && Array.isArray(P.sampleAlt) && Array.isArray(P.sampleCaption) && P.sampleAlt.length && sampleCount(L) >= P.sampleAlt.length); };
// Специальная цена (offerPriceRub, offerPriceUsd, offerPriceEur, offerMinutes в site.config.json; решение заказчика от 2026-10-22, во всех языках с покупкой): в течение
// offerMinutes после прохождения теста отчёт стоит offerPrice<валюта> вместо servicePrice<валюта>. Включается в языке с этой валютой, где отчёт продаётся
// (content.product.pay) и есть тексты content.product.pay.offer; в текстах цена подставляется вместо {offerPrice}. Срок проверяет сервер оплаты
// по времени прохождения в коде результата (private/server/src/pay.js), страница показывает зачёркнутую обычную цену и обратный отсчёт (src/pay.js).
const offerMinutes = Number(cfg.offerMinutes) || 60;
// offerTermsPrice — цена для оферты (п. 3.1 во всех языках, где она есть, даже без покупки); offerPrice — для форм покупки (нужны тексты pay.offer)
const offerTermsPrice = L => { if (!L.content.services) return ''; const [b, v] = langPair(L); return v && v < b ? fmtPrice(L, v) : ''; };
const offerPrice = L => { const C = L.content; return C.product && C.product.pay && C.product.pay.offer ? offerTermsPrice(L) : ''; };
// Цены и срок меняются в панели (с 2026-10-25, по просьбе заказчика; сервер — private/server/src/prices.js): сборка ставит в тексты значения на момент
// сборки, обёрнутые невидимыми метками — U+2063 у обычной цены, U+2062 у специальной, U+2061 у срока (U+2064 — скидка пакета на «Для организаций»:
// <метка><цена пакета>|<скидка><метка>; U+2060 не годится — это соединитель слов в текстах лендинга резюме). Страница при открытии спрашивает у сервера текущие значения (GET <payEndpoint>/offer, window.DISC_PRICE) и меняет текст
// между метками (discPriceApply в src/common.js). В <title>, <meta> и разметку для поисковиков метки не попадают (finishMarks), в письма — тоже: там цену
// подставляет ядро (extPriceText в src/apps-script.template.js).
const MK_R = '\u2063', MK_O = '\u2062', MK_D = '\u2061', MK_P = '\u2064';
const markR = L => { const v = servicePrice(L); return v ? MK_R + v + MK_R : ''; };
const markO = L => { const v = offerPrice(L); return v ? MK_O + v + MK_O : ''; };
// срок словами в языке страницы: кратный часу — в часах («1 час», «2 hours»), иначе в минутах («45 минут»); то же — discDuration в src/common.js
const fmtDuration = (L, min) => { try { const h = min % 60 === 0; return new Intl.NumberFormat(L.dateLocale, { style: 'unit', unit: h ? 'hour' : 'minute', unitDisplay: 'long' }).format(h ? min / 60 : min); } catch (e) { return min + ' min'; } };
const markD = L => MK_D + fmtDuration(L, offerMinutes) + MK_D;
// скидка пакета кодов к обычной цене (для организаций): метка с ценой пакета, страница пересчитывает её от текущей цены; 'max' — наибольшая из пакетов
const markPct = (key, v) => MK_P + key + '|' + v + MK_P;
// метки в разметке страницы: в заголовке, описаниях и JSON-LD — только значение; в тексте скидки пакетов — <span data-dpct> для пересчёта
const unmark = str => String(str).replace(/\u2064[^|\u2064]*\|([^\u2064]*)\u2064/g, '$1').replace(/[\u2061-\u2063]/g, '');
const finishMarks = html => html
  .replace(/<title>[\s\S]*?<\/title>|<meta [^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/g, unmark)
  .replace(/\u2064([^|\u2064<>"]*)\|([^\u2064<>"]*)\u2064/g, '<span data-dpct="$1">$2</span>');
const withPrice = (L, obj) => { const s = JSON.stringify(obj).replace(/\{price\}/g, markR(L));
  if (/\{offerPrice\}/.test(s) && !offerPrice(L)) throw new Error(`${L.lang}: в тексте есть {offerPrice}, а специальная цена не задана (offerPriceRub в site.config.json)`);
  return JSON.parse(s.replace(/\{offerPrice\}/g, markO(L)).replace(/\{duration\}/g, markD(L))); };
// Специальная цена для скрипта покупки (src/pay.js, T.offer): числа — для сервера, строки — для показа; null — специальной цены в языке нет
const payOffer = L => { if (!offerPrice(L)) return null; const P = L.content.product, O = withPrice(L, P.pay.offer), lp = langPair(L);
  return { price: lp[1], regular: lp[0], ms: offerMinutes * 60000, priceText: withPrice(L, P.price).replace(markR(L), markO(L)),
    regularText: withPrice(L, P.price), regularLabel: O.regular, cta: O.cta, note: O.note, left: O.left, expired: O.expired,
    button: P.promo ? withPrice(L, P.promo.button).replace(markR(L), markO(L)) : '' }; };
// Распродажа для подписчиков (с 2026-11-08; private/server/src/sale.js): тексты плашки формы покупки, открытой по ссылке из письма распродажи (src/pay.js, T.sale).
// Цены, последний день и повод распродажи сайт берёт из ответа сервера; {salePrice}, {day} и {occasion} подставляет страница, {price} — обычная цена языка
// (метка сборки); regularTpl — запись цены языка («{price} ₽», «US${price}») с U+0001 на месте числа; occasions — названия поводов (content.mailing.sale.occasions);
// plain — без зачёркнутой обычной цены (языки ЕС, с 2026-11-12).
const paySale = L => { const P = L.content.product, S = P && P.pay && P.pay.sale; if (!S) return null; const W = withPrice(L, S), MS = (L.content.mailing && L.content.mailing.sale) || {};
  return { cta: W.cta, note: W.note, expired: W.expired, regularLabel: P.pay.offer ? P.pay.offer.regular : '', regularTpl: P.price.replace('{price}', '\u0001'),
    occasions: MS.occasions || {}, plain: !!MS.plain }; };
// Коды доступа (с 2026-10-22, по просьбе заказчика; сначала русская версия): организации покупают расширенные отчёты пакетом и раздают людям коды.
// accessCodes в site.config.json включает в формах покупки ссылку «У меня есть код организации» с полем кода (тексты content.product.pay.code):
// код уходит на <payEndpoint>/code, сервер проверяет его и ставит задание на отчёт (private/server/src/codes.js). Включать после выкладки сервера с кодами.
const accessCodes = () => !!(cfg.accessCodes && payEndpoint);   // функция: payEndpoint объявлен ниже
const payCodeT = (L, fill) => { const P = L.content.product && L.content.product.pay, X = P && P.code; if (!accessCodes() || !X) return null;
  return Object.assign(Object.fromEntries(['link', 'label', 'placeholder', 'button', 'back', 'wait', 'badEmail', 'empty', 'done', 'bad', 'expired'].map(k => [k, X[k]])),
    { noteHtml: fill(escFull(X.note)), usedHtml: fill(escFull(X.used)), errorHtml: fill(escFull(X.error)) },
    // вопрос о согласии для кода из партии с отчётом о команде (с 2026-11-16, src/pay.js — payCodeInit): только там, где есть его тексты (пока русская версия)
    X.team && cfg.bizBuy === true && L.content.business && L.content.business.buy ? { team: Object.assign(Object.fromEntries(['kicker', 'title', 'titleNoOrg', 'text', 'list', 'not', 'share', 'skip', 'doneShared'].map(k => [k, X.team[k]])),
      { noteHtml: fill(escFull(X.team.note)), doneSkipHtml: fill(escFull(X.team.doneSkip)) }) } : {}); };
// Страница «Для организаций» (/business/, пункт в подвале): пакеты кодов — businessPacks в site.config.json ([{from, priceRub, priceUsd, priceEur, lang}]:
// от скольких кодов и цена одного в рублях, долларах и евро; lang — {язык: цена} для языков со своей ценой отчёта, langPrices; с 2026-11-12 — все 13 языков),
// срок кода — businessCodeMonths; заявка — форма на странице (src/business.js), уходит через форму обратной связи сервера.
// Есть там, где в локали content.business и ui['nav.business'], отчёт продаётся, для валюты языка у каждого пакета есть цена и включены коды доступа.
const businessPacks = (Array.isArray(cfg.businessPacks) ? cfg.businessPacks : []).filter(x => x && x.from > 0 && x.priceRub > 0).sort((a, b) => a.from - b.from);
// цена кода пакета в языке: рубли — priceRub; доллары и евро — своя цена языка (lang) или общая цена валюты
const packPrice = (L, p) => { const cur = L.content.services && L.content.services.currency;
  return cur === 'RUB' ? +p.priceRub : +((p.lang && p.lang[L.lang]) || (cur === 'EUR' ? p.priceEur : cur === 'USD' ? p.priceUsd : 0)) || 0; };
const packPrices = L => businessPacks.map(p => packPrice(L, p));
const packRetail = L => langPair(L)[0];   // скидка пакета — от обычной цены языка (в рублях — servicePriceRub)
const businessMonths = Number(cfg.businessCodeMonths) || 12;
// Пункты оферты и абзац политики о кодах доступа (offer.codeTerms: [{section, text}] — пункт в конец раздела; policy.purchaseCode — абзац в конец
// раздела о покупке): решение заказчика от 2026-10-22 — коды только в русской версии, поэтому эти тексты в отдельных ключах, а не в общих списках,
// и появляются только там, где коды включены. Когда коды придут в другой язык, его перевод получает те же ключи.
const duo = require('./src/bf-duo');
const duoCopy = L => hasBfBuy(L) && L.content.bigfive?.duo;
const duoCard = (L,prefix) => duoCopy(L) ? duo.card(L,cfg,prefix,escFull) : '';
const pack = require('./src/bf-pack');
const packCopy = L => payEndpoint && hasBfBuy(L) && L.content.bigfive?.reportPack;
const packCard = (L,prefix) => packCopy(L) ? pack.card(L,cfg,prefix,escFull) : '';
const facilitator = require('./src/bf-facilitator');
const hrKits = require('./src/hr-kits');
const hrProducts = L => hrKits.list(L,cfg,payEndpoint);
const facCopy = L => payEndpoint && L.content.bigfive?.facilitatorKit;
const facCard = (L, prefix) => facCopy(L) ? facilitator.card(L, facilitator.rate(L, cfg), prefix, escFull) : '';
const careerKit = require('./src/bf-career');
const careerCopy = L => payEndpoint && L.content.bigfive?.careerKit && careerKit.rate(L, cfg).price > 0 && L.content.bigfive.careerKit;
const careerCard = (L, prefix) => careerCopy(L) ? careerKit.card(L, careerKit.rate(L, cfg), prefix, escFull) : '';
const offerSections = L => { const of = L.content.offer; let secs = offerSectionsCode(L);
  // раздел перед реквизитами: номер раздела и его пунктов — по месту (реквизиты сдвигаются на один)
  const before = (sec, secs) => { const last = secs[secs.length - 1], n = +(/^(\d+)\./.exec(last.h) || [])[1], num = t => String(t).replace(/^\d+\./, n + '.');
    return secs.slice(0, -1).concat([Object.assign({}, sec, { h: num(sec.h) }, sec.p ? { p: sec.p.map(num) } : {}), Object.assign({}, last, { h: last.h.replace(/^(\d+)\./, (m, k) => (+k + 1) + '.') })]); };
  if (of.pairSection && hasPair(L)) secs = before(of.pairSection, secs);
  // расширенный отчёт «Большая пятёрка» (с 2026-11-16; offer.bfSection — только там, где он продаётся, hasBfBuy)
  if (of.bfSection && hasBfBuy(L)) {
    const b = bfCatalog[L.lang];
    secs = before({...of.bfSection,h:'13. '+b.standardName+' / '+b.premiumName,
      p:['13.1. '+b.terms,...of.bfSection.p.slice(1)]},secs);
  }
  if (careerCopy(L)) secs = before(careerCopy(L).offer, secs);
  if (facCopy(L)) secs = before(facCopy(L).offer, secs);
  if (packCopy(L)) secs = before(packCopy(L).offer, secs);
  if (payEndpoint && of.careerReport) secs = before(of.careerReport, secs);
  if (payEndpoint && L.content.attachment) {
    const {h,ui,order} = attachmentDocument(L);
    secs = before({id:'attachment',h:'1. '+h,p:['1.1. '+ui.terms,'1.2. '+order,'1.3. '+ui.policy]}, secs);
  }
  if (duoCopy(L)) secs = before(duoCopy(L).offer, secs);
  for(const {copy} of hrProducts(L)){
    const terms=facCopy(L).offer;
    secs=before({h:'15. '+copy.name,p:['15.1. '+copy.terms,...terms.p.slice(1)]},secs);
  }
  return secs; };
const refundSections = L => { const rf = L.content.refund, add = [].concat(rf.pairSection && hasPair(L) ? [rf.pairSection] : [], rf.bfSection && hasBfBuy(L) ? [{...rf.bfSection,h:bfCatalog[L.lang].standardName+' / '+bfCatalog[L.lang].premiumName}] : []);
  if (careerCopy(L)) add.push(careerCopy(L).refund);
  if (facCopy(L)) add.push(facCopy(L).refund);
  if (packCopy(L)) add.push(packCopy(L).refund);
  if (payEndpoint && rf.careerReport) add.push(rf.careerReport);
  // Both personal PDFs follow the same refund terms.
  if (payEndpoint && L.content.attachment) add.push({id:'attachment',h:attachmentDocument(L).h,p:rf.careerReport.p});
  if (duoCopy(L)) add.push(duoCopy(L).refund);
  for (const {copy} of hrProducts(L)) add.push({...facCopy(L).refund,h:copy.name});
  return add.length ? rf.sections.slice(0, -1).concat(add, rf.sections.slice(-1)) : rf.sections; };
// Расширенный отчёт «Большая пятёрка» (с 2026-11-16, решение заказчика; русская версия — Т-Банк, с вечера 2026-11-16 английская — Prodamus в долларах):
// "bfBuy": true в site.config.json и тексты в локали —
// блок покупки под результатом теста (src/bigfive.js, форма — payForms из src/pay.js: цены и скидки те же, что у отчёта DISC), листы образца src/assets/bigfive/,
// раздел оферты (offer.bfSection), условий возврата (refund.bfSection), абзац политики (policy.purchaseBf) и «Как готовятся отчёты» (howMade.bigfive);
// тот же ключ включает приём заказов на сервере (DATA.<язык>.bigfive.sale). Ключи меняются только вместе — валидатор локалей. Язык получает покупку, когда в локали
// есть все эти тексты и сам отчёт на языке (private/extended-report/bigfive/blocks-<язык>.json на сервере).
const hasBfBuy = L => { const B = L.content.bigfive, R = B && B.report;
  return !!(cfg.bfBuy === true && payEndpoint && R && R.block && R.thanks && R.fail && L.content.product && L.content.product.pay && L.content.offer.bfSection); };
// offer.bizTerms — пункты 4.7, 4.8, 5.9 о покупке пакета кодов на сайте и отчёте о команде (с 2026-11-16): только там, где покупка пакета включена (hasBizBuy)
const offerSectionsCode = L => { const of = L.content.offer; if (!of.codeTerms || !payCodeT(L, x => x)) return of.sections;
  const terms = of.codeTerms.concat(of.bizTerms && hasBizBuy(L) ? of.bizTerms : []);
  return of.sections.map((sec, i) => { const add = terms.filter(x => x.section === i).map(x => x.text), k = sec.ul ? 'ul' : sec.ol ? 'ol' : 'p';
    return add.length ? Object.assign({}, sec, { [k]: sec[k].concat(add) }) : sec; }); };
// policy.purchaseGift — абзац о подарочных сертификатах (с 2026-11-14): только там, где они продаются (hasGift); ключ и текст меняются вместе
const policyPurchase = L => { const po = L.content.policy, add = [].concat(po.purchaseCode && payCodeT(L, x => x) ? [po.purchaseCode] : [], po.purchaseBiz && hasBizBuy(L) ? [po.purchaseBiz] : [], po.purchaseGift && hasGift(L) ? [po.purchaseGift] : [], po.purchasePair && hasPair(L) ? [po.purchasePair] : [],
    po.purchaseBf && hasBfBuy(L) ? [po.purchaseBf] : []);
  if (careerCopy(L)) add.push(careerCopy(L).privacyNote);
  if (facCopy(L)) add.push(facCopy(L).privacyNote);
  if (packCopy(L)) add.push(packCopy(L).privacyNote);
  if (payEndpoint && po.purchaseCareer) add.push(po.purchaseCareer);
  if (duoCopy(L)) add.push(duoCopy(L).privacyNote);
  const hr=hrProducts(L);
  if(hr.length) {
    const terms=hr.some(p=>p.id==='tempo') && require('./src/temperament/copy').wording(L).common?.termsNote;
    add.push(hr.map(p=>p.copy.name).join(' / ')+' · '+(terms||L.content.hrKits.common.termsNote));
  }
  return add.length ? Object.assign({}, po.purchase, { p: po.purchase.p.concat(add) }) : po.purchase; };
// Набор ведущего (/kit/, с 2026-10-25; пока только русская версия): сценарий занятия, слайды, таблица группы, карта команды и карточки —
// платные файлы в private/kit (вне репозитория), на странице — описание, картинки-образцы src/assets/kit/<язык>-*.jpg и заявка через форму
// обратной связи (src/business.js, цель kit-request). Цена — kitPriceRub / kitPriceUsd / kitPriceEur в site.config.json, по валюте языка
// (content.services.currency); в текстах {price} — только число, знак валюты пишет сам язык («{price} ₽», «US${price}», «{price} €»).
// Есть там, где в локали content.kit и для валюты языка задана цена.
const kitPrices = { RUB: Number(cfg.kitPriceRub) || 0, USD: Number(cfg.kitPriceUsd) || 0, EUR: Number(cfg.kitPriceEur) || 0 };
const kitPrice = L => kitPrices[(L.content.services && L.content.services.currency) || 'USD'] || 0;
const hasKit = L => !!(L.content.kit && kitPrice(L) && feedbackEmail && cfg.sendEndpoint);
// Покупка набора на сайте (с 2026-11-06, по решению заказчика): "kitBuy": true в site.config.json и payEndpoint — на странице набора поле e-mail и «Купить»
// (src/kit-buy.js), после оплаты сервер сам шлёт письмо со ссылками на файлы (private/server/src/pay.js — kitOrder, kitDeliver). Тексты — content.kit.buy и
// content.kit.mail (обязательны при content.kit). Тот же ключ кладёт в ядро сервера DATA[язык].kit: без него сервер заказы набора с сайта не принимает и
// файлы сам не шлёт. Ключ, выкладка сервера и публикация сайта меняются вместе: сначала сервер, потом сайт.
const hasKitBuy = L => !!(hasKit(L) && cfg.kitBuy === true && payEndpoint && L.content.kit.buy && L.content.kit.mail);
// форма «Купить» набора (src/kit-buy.js): поле e-mail, цена крупно (строка из kit.facts с {price} — в ней знак валюты языка) и кнопка, под ней — условие оферты
const kitPriceLine = (KT, kv) => kv(KT.facts.find(x => x.includes('{price}')) || '{price}');
const kitNoteHtml = (L, KB) => escFull(KB.note).replace('{offer}', `<a href="../offer/">${escFull(L.content.offer.linkText)}</a>`);
const kitBuyT = (L, KB) => ({ submit: KB.submit, wait: KB.wait, badEmail: KB.badEmail, status: KB.status,
  errorHtml: escFull(KB.error).replace('{email}', `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`) });
const kitBuyHTML = (L, KB, kv) => `<section class="service xbuy kitbuy"><form class="xpay" id="kitBuy" novalidate>` +
  `<div class="field"><label for="kitEmail">${escFull(KB.emailLabel)}</label><input type="email" id="kitEmail" class="ym-disable-keys" autocomplete="email" inputmode="email" maxlength="64" required></div>` +
  `<div class="xbuyact"><span class="xbig">${escFull(kitPriceLine(L.content.kit, kv))}</span><button class="btn" type="submit">${escFull(KB.submit)}</button></div>` +
  `<p class="small sendstatus err" aria-live="polite" hidden></p><p class="xnote">${kitNoteHtml(L, KB)}</p>${payMethodsHtml(L)}</form></section>`;
// ссылка «Для организаций: пакеты отчётов» на «DISC для команды»: двоеточие и строчная буква — по языку (в немецком существительные с заглавной,
// во французском перед двоеточием неразрывный пробел, в китайском и японском — полноширинное двоеточие без пробела)
const bizSep = L => L.lang === 'fr' ? '\u00a0: ' : /^(zh|ja)/.test(L.lang) ? '：' : ': ';
const bizLower = (L, x) => L.lang === 'de' ? x : x.toLocaleLowerCase(L.dateLocale);
const hasBusiness = L => !!(L.content.business && L.ui['nav.business'] && hasProduct(L) && L.content.product.pay && packRetail(L) > 0 &&
  payCodeT(L, x => x) && feedbackEmail && cfg.sendEndpoint && businessPacks.length && packPrices(L).every(v => v > 0));
// Покупка пакета кодов на сайте и отчёт о команде (с 2026-11-16, по просьбе заказчика: «автоматизируй, чтоб я не был задействован в заказе и оплате»):
// "bizBuy": true в site.config.json и payEndpoint — на странице «Для организаций» форма покупки (src/biz-buy.js; русская версия — Т-Банк в рублях,
// остальные — Prodamus в валюте языка, content.services.currency), страница команды /<язык>/business/team/ для покупателя, вопрос о согласии при вводе
// кода (content.product.pay.code.team). Тексты — content.business.buy, teamPage, mail, teamMail (русская версия с 2026-11-16, польская — с того же дня):
// язык без них — как раньше, заявка и ссылка из панели. Тот же ключ кладёт в ядро сервера DATA[язык].codes.buy и codes.team: без них сервер заказы
// пакета не принимает и вопроса о согласии не задаёт (private/server/src/team.js). Сначала выкладка сервера, потом сайт.
const hasBizBuy = L => { const B = L.content.business; return !!(cfg.bizBuy === true && payEndpoint && B && B.buy && B.teamPage && B.mail && B.teamMail && hasBusiness(L) && ['RUB', 'USD', 'EUR'].includes(L.content.services && L.content.services.currency)); };
const hasWorkshop = L => !!L.content.workshop && hasBizBuy(L) && hasKitBuy(L);
const bizNoteHtml = (L, X) => escFull(X).replace('{offer}', `<a href="../offer/">${escFull(L.content.offer.linkText)}</a>`);
const bizBuyT = L => { const BT = L.content.business.buy;
  return Object.assign({}, BT, { errorHtml: escFull(BT.error).replace('{email}', `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`) }); };
const bizBuyHTML = L => { const BT = L.content.business.buy, min = businessPacks[0].from;
  return `<section class="service xbuy bizbuy"><form id="bizBuy" class="bizform" novalidate>` +
    `<div class="field"><label for="bizQty">${escFull(BT.qtyLabel)}</label><div class="go-qty"><button type="button" class="go-pm" data-d="-1" aria-label="−1">−</button>` +
    `<input type="number" id="bizQty" min="${min}" max="1000" step="1" value="${min}" inputmode="numeric"><button type="button" class="go-pm" data-d="1" aria-label="+1">+</button>` +
    `<span class="go-chips">${[min, 10, 25, 50, 100].filter((x, i, a) => a.indexOf(x) === i).map(x => `<button type="button" class="go-chip" data-n="${x}" aria-pressed="false">${x}</button>`).join('')}</span></div>` +
    `<p class="hint">${escFull(BT.qtyHint.replace('{min}', min))}</p><p class="go-price" id="bizPrice" aria-live="polite"></p></div>` +
    `<label class="check bizteam"><input type="checkbox" id="bizTeam" checked><span><b>${escFull(BT.teamLabel)}</b><br><span class="hint">${escFull(BT.teamHint)}</span></span></label>` +
    `<div class="field" id="bizOrgRow"><label for="bizOrg">${escFull(BT.orgLabel)}</label><input type="text" id="bizOrg" class="ym-disable-keys" maxlength="80" autocomplete="organization"><p class="hint">${escFull(BT.orgHint)}</p></div>` +
    `<div class="field"><label for="bizEmail">${escFull(BT.emailLabel)}</label><input type="email" id="bizEmail" class="ym-disable-keys" autocomplete="email" inputmode="email" maxlength="64" required><p class="hint">${escFull(BT.emailHint)}</p></div>` +
    `<div class="biztotal"><span class="muted">${escFull(BT.total)}</span><span class="xbig" id="bizTotal"></span></div>` +
    `<p class="small sendstatus err" id="bizErr" aria-live="polite" hidden></p>` +
    `<div class="actions"><button class="btn" type="submit" id="bizPay">${escFull(BT.submit.replace('{total}', ''))}</button></div>` +
    `<p class="xnote">${bizNoteHtml(L, BT.note)}</p>${payMethodsHtml(L)}` +
    `<p class="small">${escFull(BT.invoice).replace('{request}', `<a href="#request">${escFull(BT.invoiceLink)}</a>`)}</p></form></section>`; };
const bizCss = `.bizbuy div{flex:none}.bizform{display:flex;flex-direction:column;gap:14px;flex:1 1 100%;min-width:0}.bizform .field{margin:0}.bizform .hint{margin:6px 0 0;font-size:13px;color:var(--muted)}` +
  `.go-qty{display:flex;flex-wrap:wrap;align-items:center;gap:8px}` +
  `.go-pm{width:42px;height:42px;border:1px solid var(--line-strong);border-radius:10px;background:var(--surface);color:var(--ink);font-size:20px;cursor:pointer}` +
  `#bizQty{width:80px;height:42px;font:inherit;font-size:18px;text-align:center;border:1px solid var(--line-strong);border-radius:10px;background:var(--surface);color:var(--ink);-moz-appearance:textfield}` +
  `#bizQty::-webkit-inner-spin-button,#bizQty::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}` +
  `.go-chips{display:flex;gap:6px;margin-inline-start:8px}.go-chip{font:inherit;font-size:14px;border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:999px;padding:6px 12px;cursor:pointer}` +
  `.go-chip[aria-pressed=true]{background:var(--ink);color:var(--surface);border-color:var(--ink)}.go-price{margin:10px 0 0;font-size:16px}.go-price .ok{color:var(--s);font-weight:600}.go-bad{border-color:var(--d)!important}` +
  `.bizteam{display:flex;gap:10px;align-items:flex-start;border:1.5px solid var(--line);border-radius:12px;padding:12px 14px}.bizteam:has(input:checked){border-color:var(--ink)}` +
  `.bizteam input{flex:none;width:18px;height:18px;margin:3px 0 0;accent-color:var(--ink)}.biztotal{display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-top:1px solid var(--line);padding-top:12px}.biztotal .xbig{font-family:var(--font-head);font-weight:500;font-size:28px;line-height:1.1;color:var(--ink)}` +
  `.bizform .actions .btn{width:100%}.bizform .paym{display:flex;flex-wrap:wrap;gap:6px;align-items:center}` +
  `@media (max-width:480px){.go-chips{margin-inline-start:0;flex-basis:100%}}`;
// инструкция «Как участнику ввести код» на «Для организаций» (с 2026-11-16, по просьбе заказчика): шаги со снимками экрана сайта
// src/assets/business/<язык>-<снимок>.webp (кладутся в docs/business/); снимки сняты с самого сайта в ширине телефона, кнопка шага выделена рамкой
// G — тексты раздела (business.guide — участнику, business.guideTeam — покупателю о отчёте о команде), id — якорь раздела
const bizGuideHTML = (L, bv, G, id) => { const rel = relRoot(L, 'business/') + 'business/';
  return `<h2 id="${id}">${escFull(G.title)}</h2><p>${escFull(G.lead).replace('{link}', `<a href="#${id}">${escFull(urlOf(L.lang).replace(/^https?:\/\//, ''))}business/#${id}</a>`)}</p><ol class="bizguide">` +
    G.steps.map((x, i) => { const img = x.img && fs.existsSync(path.join(ASSETS, 'business', `${L.lang}-${x.img}.webp`));
      return `<li><div class="bg-t"><h3>${escFull(x.t)}</h3><p>${escFull(x.p)}</p></div>` +
        (img ? `<figure><img src="${rel}${L.lang}-${x.img}.webp" alt="${escFull(x.alt)}" loading="lazy" decoding="async"></figure>` : '') + `</li>`; }).join('') +
    `</ol>` + (G.note ? `<p class="small muted">${escFull(G.note).replace('{report}', bv.report)}</p>` : ''); };
const guideCss = `.bizguide{list-style:none;counter-reset:bg;padding:0;margin:16px 0}.bizguide li{counter-increment:bg;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px 24px;align-items:start;padding:18px 0;border-top:1px solid var(--line)}` +
  `.bizguide li:first-child{border-top:0}.bizguide h3{margin:0 0 6px;font-family:var(--font-body);font-size:18px;font-weight:600;text-transform:none;letter-spacing:0;color:var(--ink)}.bizguide h3::before{content:counter(bg) ". "}.bizguide p{margin:0}` +
  `.bizguide figure{margin:0}.bizguide img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:12px;background:var(--surface)}.bizguide figcaption{font-size:12px;color:var(--muted);margin-top:4px;text-align:center}` +
  `.bizguide li:not(:has(figure)){grid-template-columns:minmax(0,1fr)}@media (max-width:640px){.bizguide li{grid-template-columns:minmax(0,1fr)}.bizguide figure{max-width:320px}}`;
const teamCss = `.teamstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 14px}.teamstats div{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--surface)}` +
  `.teamstats dt{font-size:13px;color:var(--muted)}.teamstats dd{margin:4px 0 0;font-size:22px;font-family:var(--font-head)}#teamBox .btn{min-width:260px}`;
// Подарочные сертификаты на расширенный отчёт (/gift/, с 2026-11-14, по просьбе заказчика): "giftBuy": true в site.config.json, payEndpoint, коды доступа
// и content.gift. С 2026-11-14 — все языки с покупкой (сначала русская, тем же днём остальные — решения заказчика): русская версия платит Т-Банку, остальные —
// Prodamus (сервер — private/server/src/gift.js). Цена одного сертификата — обычная цена отчёта языка (меняется в панели); от giftOffFrom штук — скидка
// giftOffPct %; за раз — не больше giftMax; срок кода — giftMonths месяцев.
// Тот же ключ кладёт тексты сертификата и писем в ядро сервера (DATA.ru.gift): без него сервер заказы сертификатов не принимает.
const GIFT = { offFrom: +cfg.giftOffFrom || 5, offPct: +cfg.giftOffPct || 0, max: +cfg.giftMax || 50, months: +cfg.giftMonths || 12 };
const hasGift = L => !!(cfg.giftBuy === true && payEndpoint && L.content.gift && L.ui['nav.gift'] && hasProduct(L) && L.content.product.pay && payCodeT(L, x => x) && langPair(L)[0] > 0);
const giftCur = L => (L.content.services && L.content.services.currency) || 'RUB';
// «DISC на двоих» (с 2026-11-14, по просьбе заказчика: сначала русская версия, тем же днём — все языки с покупкой): страница /<язык>/pair/ (приглашение,
// сравнение двух профилей, заказ), блок «Пригласить» на экране своего результата, карточка на «Услугах», пункт подвала, раздел оферты и условий возврата,
// абзацы политики и «Как готовятся отчёты». Цена (статичная, не из панели) — в валюте языка: рубли — pairPriceRub, доллары и евро — pairPriceUsd / pairPriceEur
// или своя цена языка pairLangPrices {язык: [цена, для купивших]} (решение заказчика: та же доля от цены личного отчёта языка); тем, у кого на этот e-mail
// оплачен личный отчёт, — pairPriceOwner… (сервер сверяет сам). Русская версия платит Т-Банку, остальные — Prodamus. Тот же ключ кладёт цену, название
// и письма в ядро сервера (DATA.<язык>.pair): без него сервер заказы отчёта на двоих не принимает. Отчёт пишется под заказ — private/extended-report/pair/WRITE-PAIR.md
const pairLangPrices = cfg.pairLangPrices && typeof cfg.pairLangPrices === 'object' ? cfg.pairLangPrices : {};
const pairCur = L => (L.content.services && L.content.services.currency) || 'RUB';
const PAIR_BASE = { RUB: [+cfg.pairPriceRub || 0, +cfg.pairPriceOwnerRub || +cfg.pairPriceRub || 0], USD: [+cfg.pairPriceUsd || 0, +cfg.pairPriceOwnerUsd || +cfg.pairPriceUsd || 0],
  EUR: [+cfg.pairPriceEur || 0, +cfg.pairPriceOwnerEur || +cfg.pairPriceEur || 0] };
const pairPrice = L => { const cur = pairCur(L), x = cur !== 'RUB' && pairLangPrices[L.lang], b = PAIR_BASE[cur] || [0, 0];
  return Array.isArray(x) && +x[0] > 0 ? { price: +x[0], owner: +x[1] || +x[0], cur } : { price: b[0], owner: b[1], cur }; };
// цена прописью языка: число по правилам языка в записи content.services.price («{price} ₽», «US${price}», «{price} €»)
const pairMoney = (L, v) => String(L.content.services.price || '{price}').replace('{price}', fmtPrice(L, v)).replace(/ /g, '\u00a0');   // крупная цена не переносится
const hasPair = L => !!(cfg.pairBuy === true && payEndpoint && L.content.pair && L.ui['nav.pair'] && hasOffer(L) && hasProduct(L) && L.content.product.pay && pairPrice(L).price > 0);
// Оператор и дата редакции в политике и согласии: в языке с полным текстом политики (policy.legal — русская версия) — исполнитель из оферты
// (ИП с ИНН), в остальных — строка реквизитов из подвала. От наличия оферты не зависит: иначе её появление в языке меняло бы текст согласия,
// на который люди уже согласились (после правки текста согласия нужна новая pdVersion)
const pdOwner = L => (hasOffer(L) && L.content.policy && L.content.policy.legal ? L.content.offer.seller : L.ui.legal).replace('{inn}', legalInn);
const pdDate = (L, version = consentVersion(L)) => new Intl.DateTimeFormat(L.dateLocale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(version + 'T00:00:00Z')).replace(/\s*г\.$/, ' года');   // «11 октября 2026 года»: после даты в тексте стоит точка
// Галочка согласия на обработку данных: подпись со ссылками на страницу согласия и на «Конфиденциальность» (base — путь к корню языка)
const pdLabelHtml = (L, base) => escFull(L.ui['pd.consent']).replace('{consent}', `<a href="${base}consent/" target="_blank" rel="noopener">${escFull(L.ui['pd.consentLink'])}</a>`)
  .replace('{privacy}', `<a href="${base}privacy/" target="_blank" rel="noopener">${escFull(L.ui['nav.privacy'])}</a>`);
// Текст согласия без разметки — его сервер сохраняет рядом с отметкой о согласии: подпись у галочки и сам документ
const pdConsentText = L => { const cd = L.content.consentDoc, plain = str => String(str).replace(/\{email\}/g, feedbackEmail).replace(/\{contact\}/g, L.ui['nav.contact']).replace(/\{owner\}/g, pdOwner(L))
    .replace(/\{date\}/g, pdDate(L)).replace(/\{consent\}/g, L.ui['pd.consentLink']).replace(/\{privacy\}/g, L.ui['nav.privacy']);
  return [plain(L.ui['pd.consent']), '', cd.h1, plain(cd.lead)].concat(cd.sections.flatMap(sec => ['', sec.h].concat(sec.p.map(plain))), ['', plain(cd.edition)]).join('\n'); };
// Рассылка: newsletter в site.config.json включает галочку согласия в форме отправки результата. Включать после того, как в Apps Script
// развёрнута версия скрипта со столбцами согласия (GET на sendEndpoint отвечает newsletter:true): прежняя версия галочку молча игнорирует.
// Страница отписки /unsubscribe/ строится всегда, когда задан sendEndpoint: ссылки из уже разосланных писем должны работать.
const newsletter = !!(cfg.newsletter && cfg.sendEndpoint);
// Подписка на рассылку на стартовом экране (с 2026-10-22): "homeSubscribe": true — форма e-mail + «Подписаться» и страница подтверждения /subscribe/ (#c=…).
// Сервер пишет подписчика в базу результатов строкой без результата и шлёт письмо со ссылкой подтверждения (тексты content.subscribeMail).
const homeSub = !!(cfg.homeSubscribe && newsletter);
// Кнопка «Отправить на e-mail» с формой краткого отчёта в карточке «Сохраните результат» (с 2026-10-22): "resultEmail": false её убирает
// (так было с 2026-10-21 по 2026-10-22 по решению заказчика; код отправки остаётся). Без ключа кнопка есть.
const resultEmail = cfg.resultEmail !== false;
// Экран «Куда прислать результат?» между последним вопросом и результатом (с 2026-11-01, по просьбе заказчика): emailStep — доля прошедших тест
// (от 0 до 1), которым он показывается; 0 или нет ключа — экрана нет. Остальные видят результат сразу — так сравнивается, как экран влияет на покупки
const emailStep = Math.max(0, Math.min(1, +cfg.emailStep || 0));
// Сравнение двух текстов галочки согласия на рассылку в формах отправки результата (с 2026-11-07, по просьбе заказчика): subscribeAB — доля
// открытий страницы, где показывается вариант Б (ui["share.subscribeB"]), остальным — А (ui["share.subscribe"]); 0 или нет ключа — только А.
const subscribeAB = Math.max(0, Math.min(1, +cfg.subscribeAB || 0));
// A/B-тест карточки «Сильные стороны» … «Комфортная среда» на экране своего результата (с 2026-11-14, по просьбе заказчика, итоги — через 10 дней):
// descAB — доля результатов, у которых карточки нет; descABFrom — с какого времени прохождения (UTC, ISO) результат входит в тест: прежние
// результаты видят карточку как раньше. 0 или нет ключа — карточку видят все
const descAB = Math.max(0, Math.min(1, +cfg.descAB || 0)), descABFrom = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(cfg.descABFrom || '') ? cfg.descABFrom : '';
// Обезличенный счёт прохождений: profileStats в site.config.json — в момент, когда тест пройден, страница шлёт на sendEndpoint профиль и язык версии
// (action: 'stat'), без имени, адреса, ответов и кода результата; сервер пишет их в таблицу счёта, панель показывает на странице «Профили».
// По кнопке «Начать тест» уходит вторая запись — только язык версии (action: 'start'): панель показывает на странице «Прохождения», сколько раз тест начали.
// Тексты о данных (content.policy, pd.cookieDetails) об этой записи говорят: ключ и тексты меняются только вместе.
const profileStats = !!(cfg.profileStats && cfg.sendEndpoint);
// Скачивание краткого отчёта: pdfDownload в site.config.json — кнопка «Сохранить в PDF» на экране результата шлёт на <sendEndpoint>pdf ответы и дату
// без имени и e-mail и сохраняет файл, который собрал сервер (тот же PDF, что в письме); без ключа или при сбое — окно печати браузера.
// Тексты о данных (content.policy, pd.cookieDetails, пункт 2.8 русской политики) об этом запросе говорят: ключ и тексты меняются только вместе.
const pdfDownload = !!(cfg.pdfDownload && cfg.sendEndpoint);
// Свой счёт посетителей: visitStats в site.config.json — раз в сутки по Москве каждая страница сайта шлёт на sendEndpoint отметку о посещении
// (action: 'visit') — только язык версии; дату последней отметки браузер хранит в localStorage disc.visit (код — в src/common.js, window.DISC_VISIT).
// Сервер пишет язык и время получения — «Сводка» панели сравнивает посетителей «к этому часу» без задержки системы веб-аналитики.
// Тексты о данных (content.policy, pd.cookieDetails, пункт 2.7 русской политики) об этой отметке говорят: ключ и тексты меняются только вместе.
const visitStats = !!(cfg.visitStats && cfg.sendEndpoint);
// Оплата расширенного отчёта: payEndpoint — адрес сервера оплаты (README → «Оплата расширенного отчёта»). Пока он пустой, на странице
// отчёта остаётся заявка через форму обратной связи, страниц «Спасибо» и «Оплата не прошла» нет. Для локальной проверки адрес можно
// задать переменной PAY_ENDPOINT, не трогая site.config.json: PAY_ENDPOINT=http://localhost:8765/mock-pay LANGS=ru node build.js
const payEndpoint = String(process.env.PAY_ENDPOINT || cfg.payEndpoint || '').trim().replace(/\/+$/, '');
const fullPortrait = require('./src/full-portrait/build');
const allPay = fs.readFileSync(path.join(SRC, 'pay.js'), 'utf8');
const payTemplate = allPay.replace(/^ *\/\*DISC_EDITION\*\/.*\n/gm, '').replace('g.busy = on;\n    g.forms', 'g.busy = on; g.forms');
// Код дополнительного предложения нужен только на «Спасибо» с соответствующей локализацией.
const editionFormsCss = fs.readFileSync(path.join(SRC,'edition-forms.css'),'utf8');
const editionPayJs = allPay.replace('/*__ON_PAY_STATUS__*/','');
const discPayJs = editionPayJs + '\n' + fs.readFileSync(path.join(SRC,'edition-forms.js'),'utf8');
const payJs = payTemplate.replace('/*__ON_PAY_STATUS__*/', '');
// Результат из адреса страницы отчёта: ссылка из PDF краткого отчёта и из письма несёт код результата (…/extended-report/?src=pdf#r=DISC1.…).
// Так страница знает результат и на устройстве, где тест не проходили (PDF открыт на телефоне, тест пройден на компьютере); без кода — результат,
// сохранённый на устройстве (disc.last). Разбор тот же, что у decodeResult в src/template.html.
const resultFromUrlJs = `function resultFromUrl(){
  var m = /[#&]r=DISC1\\.([A-Za-z0-9_-]+)/.exec(dataHash());
  if(!m) return null;
  try{
    var b = m[1].replace(/-/g,'+').replace(/_/g,'/'); while(b.length%4) b += '=';
    var o = JSON.parse(decodeURIComponent(escape(atob(b))));
    if(typeof o.n!=='string' || !/^[0-3]{24}$/.test(o.m) || !/^[0-3]{24}$/.test(o.l)) return null;
    var mm = o.m.split('').map(Number), ll = o.l.split('').map(Number);
    for(var i=0;i<24;i++) if(mm[i]===ll[i]) return null;
    return {name:o.n.slice(0,80), email:String(o.e||'').slice(0,120), pos:String(o.p||'').slice(0,80), t:String(o.t||''), m:mm, l:ll};
  }catch(e){ return null; }
}
`;
const MAX_CONTACT_BYTES = 10 * 1024 * 1024; // общий размер вложений одного сообщения (проверяется и в браузере, и в Apps Script)
const jsStr = s => JSON.stringify(String(s == null ? '' : s)).replace(/</g, '\\u003c');
const graphJs = fs.readFileSync(path.join(SRC, 'graph.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
const graphSVG = require(path.join(SRC, 'graph.js'));
// Типичный итоговый профиль (net, от −24 до +24, сумма 0) для примера результата на странице профиля и для его og-картинки
const SAMPLE_NET = require(path.join(SRC, 'samples.js'));
const sampleScore = net => { const most = {}, least = {}; const pos = Object.values(net).filter(v => v > 0).reduce((a, b) => a + b, 0), base = (24 - pos) / 4;
  for (const k of Object.keys(net)) { most[k] = Math.max(0, net[k]) + base; least[k] = Math.max(0, -net[k]) + base; } return { most, least, net }; };
const pct = net => Math.round((net + 24) / 48 * 100);
const pageTpl = fs.readFileSync(path.join(SRC, 'page.html'), 'utf8');
const styleBlock = (tpl.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
// Общие ссылки меню и подвала. В меню бланк идёт после четырёх стилей, в подвале — перед вопросами.
const DISC_BASICS = [['nav.disc', 'disc/'], ['nav.styles', 'styles/']];
const DISC_TOPICS = [['nav.profiles', 'profiles/'], ['nav.results', 'results/'], ['nav.compat', 'compatibility/'],
  ['nav.colors', 'colors/'], ['nav.teams', 'teams/'], ['nav.mbti', 'disc-vs-mbti/']];
const DISC_PDF = ['nav.pdf', 'pdf/'], DISC_FAQ = ['nav.faq', 'faq/'];
const MATERIALS = [...DISC_BASICS, ...DISC_TOPICS, DISC_PDF, DISC_FAQ];
// «Как готовятся отчёты» (/how-reports-are-made/): страница и пункт в шапке есть в языках, где в локали есть content.howMade и ui['nav.howMade'] (с 2026-10-14 — во всех 14: валидатор требует оба ключа)
const HOWMADE_SUB = 'how-reports-are-made/', hasHowMade = L => !!(L.content.howMade && L.ui['nav.howMade']);
// «Все тесты» (/tests/, с 2026-11-15, по просьбе заказчика; русская версия, тем же днём — все 13 языков): страница со всеми тестами сайта и пункт в шапке сразу после «Тест» —
// там, где в локали есть content.tests и ui['nav.tests'] (валидатор требует их вместе). Прежние пункты шапки не убираются (private/TESTS-PLAN.md, раздел 2.2).
const careerTest = require('./src/career-test/build');
const careerGuide = require('./src/career-test/guide');
const attachment = require('./src/attachment/site');
const iqGuide = require('./src/iq-pilot/guide');
const eqGuide = require('./src/eq');
const types = require('./src/types');
const anxiety=require('./src/anxiety');
const ennea=require('./src/enneagram');
const soc=require('./src/socionics');
const pathsFor=()=>testPaths;
const testPaths = {socionics:soc.prefix,anxiety:anxiety.prefix,enneagram:ennea.prefix,types:types.prefix,eq:eqGuide.prefix,iq:iqGuide.prefix,attachment:'attachment/',career:'career-test/', disc:'', bigfive:'big-five/', temperament:'temperament/'};
function attachmentDocument(L) {
  const {ui,names} = attachment.data(L.lang);
  const name = names[1], h = name+' · '+ui.book;
  return {...L.content.attachment,ui,name,h};
}
function attachmentLinks({ui,name}) {
  const link = (sub,label) => `<a href="../${testPaths.attachment}${sub}">${escFull(label)}</a>`;
  return `<p class="seealso attachment-guide">${link('',name)} · ${link('results/',ui.method)} · ${link('report/',ui.book+' · PDF')}</p>`;
}
function testCatalog(C,L) {
  const tests = C.temperament ? temperament.catalog(C) : C.tests;
  if (!C.careerTest) return tests;
  const { name, catalog } = C.careerTest;
  return { ...tests, items: [...tests.items, {test:'career',name,...catalog},attachment.catalog(L)], choose: [attachment.data(L.lang).ui.catalog,catalog.choose,...tests.choose] };
}
const testGuide = require('./src/test-guide');
const testFinder = require('./src/test-finder/build');
const temperament = require('./src/temperament/build');
const hasTests = L => !!(L.content.tests && L.ui['nav.tests']);
const hasBfNav = L => !!(L.content.bigfive && L.content.bigfive.nav && L.ui['nav.bigfive']);
const bfNavKey = (L, slug) => hasBfNav(L) ? 'bf:' + slug : 'nav.tests';
const cabinet = process.env.CABINET_SITE !== '0' ? require('./src/cabinet/build') : null;
const navigationGroups = L => {
  const guide = L.content.bigfive;
  // Общая подпись первого пункта. Старт DISC остаётся на главной выбранного языка.
  const testLabel = guide?.nav?.find(x => x.slug === '')?.label || L.ui['intro.start'];
  const menu = [['nav.test', '', testLabel], ...DISC_BASICS, DISC_PDF, ...DISC_TOPICS, DISC_FAQ];
  if (hasHowMade(L)) menu.push(['nav.howMade', HOWMADE_SUB]);
  const bfMenu = hasBfNav(L) ? guide.nav.concat((guide.articles || [])
    .filter(x => ['mbti', 'personality-change'].includes(x.slug) && !guide.nav.some(n => n.slug === x.slug))
    .map(x => ({ slug: x.slug, label: x.h1 }))).map(x => ['bf:' + x.slug, 'big-five/' + (x.slug ? x.slug + '/' : ''), x.label]) : [];
  return [
    ['disc', L.ui['nav.aboutDisc'], menu],
    bfMenu.length && ['big', L.ui['nav.bigfive'], bfMenu],
    L.content.careerTest && ['job', L.content.careerTest.nav, careerGuide(L).menu(testLabel), ' ct-menu'],
    hasTests(L) && ['heart', attachment.data(L.lang).names[0], attachment.nav(L,testLabel), ' at-menu'],
    L.content.temperament && ['wave', L.content.temperament.nav, temperament.menu(L,testLabel), ' tp-menu'],
    hasTests(L) && ['iq', L.content.tests.iq.name, iqGuide.nav(L,testLabel), ' iq-menu'],
    hasTests(L) && types.nav(L,testLabel),
    hasTests(L) && anxiety.nav(L,testLabel),
    hasTests(L) && ennea.nav(L,testLabel),
    hasTests(L) && soc.nav(L,testLabel),
    hasTests(L) && ['eq', eqGuide.read(L).name, eqGuide.nav(L,testLabel), ' eq-menu'],
    process.env.F360_SITE==='1' && process.env.F360_VISIBLE==='1' && require('./src/feedback360/search').menu(L.lang),
    ...(process.env.LOYALTY_SITE==='1' && process.env.LOYALTY_VISIBLE==='1' ? require('./src/navigation/loyalty')(L.lang) : [])
  ].filter(Boolean);
};
const navHtmlFor = (L, rootRel, cur, page) => {
  const groups = navigationGroups(L);
  const extra = [['nav.about','about/',navLabels[L.lang].about],
    feedbackEmail && ['nav.help','help/']].filter(Boolean);
  return navigation({ L, base:rootRel + pathOf(L.lang), cur, page, groups, services:hasServices(L), company:cabinet ? cabinet.nav(L) : [], extra, esc });
};
// раздел «Тесты» в подвале (с 2026-11-15, по просьбе заказчика; где hasTests): строка над «Материалами о DISC» — тест DISC, «Большая пятёрка» (где есть content.bigfive), «Все тесты»
const testsFootHtml = (L, base, cur) => { if (!hasTests(L) || !L.content.tests.foot) return ''; const F = L.content.tests.foot;
  const items = [['', F.disc]].concat(L.content.temperament ? [['temperament/', L.content.temperament.name]] : [], L.content.bigfive && F.bigfive ? [['big-five/', F.bigfive]] : [], L.content.careerTest ? [['career-test/', L.content.careerTest.name]] : [], [['attachment/',attachment.data(L.lang).names[1]],[testPaths.iq,L.content.tests.iq.name],[testPaths.eq,eqGuide.read(L).name],[types.prefix,types.read(L.lang).ui[0]],[ennea.prefix,ennea.read(L.lang).u[9]],[soc.prefix,soc.short(L.lang)],['tests/', L.ui['nav.tests']]]);
  return `<nav class="materials" aria-label="${esc(F.title)}"><span class="mlabel">${esc(F.title)}</span>` + items.map(([sub, name]) => sub === cur ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${base + sub}">${esc(name)}</a>`).join('') + `</nav>`; };
const materialsHtml = (L, base, cur) => testsFootHtml(L, base, cur) + `<nav class="materials" aria-label="${esc(L.ui['nav.materials'])}"><span class="mlabel">${esc(L.ui['nav.materials'])}</span>` + MATERIALS.map(([k, sub]) => sub === cur ? `<span aria-current="page">${esc(L.ui[k])}</span>` : `<a href="${base + sub}">${esc(L.ui[k])}</a>`).join('') + `</nav>`;
const relRoot = (L, sub) => { const depth = (pathOf(L.lang) + sub).split('/').length - 1; return depth ? '../'.repeat(depth) : './'; };
const PAIRS = ['DD', 'DI', 'DS', 'DC', 'II', 'IS', 'IC', 'SS', 'SC', 'CC'], pairSlug = k => (k[0] + '-' + k[1]).toLowerCase();
const ltr = str => `<span dir="ltr">${str}</span>`; // латиница внутри арабского текста: без изоляции «D · I» читается как «I · D»
const FOOT_ITEMS = [['nav.about', 'about/']].concat(feedbackEmail ? [['nav.help', 'help/'], ['nav.contact', 'contact/']] : []).concat([['nav.privacy', 'privacy/']]);
// Короткий подвал экрана результата (с 2026-10-21, решение заказчика): оферта, конфиденциальность, помощь и обратная связь + строка ©
const footShort = (L, base) => (hasOffer(L) ? [['nav.offer', 'offer/']] : []).concat([['nav.privacy', 'privacy/']], feedbackEmail ? [['nav.help', 'help/'], ['nav.contact', 'contact/']] : []).map(([k, sub]) => `<a href="${base + sub}">${esc(L.ui[k])}</a>`).join(' · ');
const footLinks = (L, base) => FOOT_ITEMS.slice(0, 1).concat(hasServices(L) ? [['nav.services', 'services/']] : [], hasBusiness(L) ? [['nav.business', 'business/']] : [], hasGift(L) ? [['nav.gift', 'gift/']] : [], hasPair(L) ? [['nav.pair', 'pair/']] : [], L.content.group && L.ui['nav.group'] ? [['nav.group', 'group/']] : [], hasOffer(L) ? [['nav.offer', 'offer/']] : [], FOOT_ITEMS.slice(1)).map(([k, sub]) => `<a href="${base + sub}">${esc(L.ui[k])}</a>`).join(' · ');
const PROFILE_KEYS = ['D', 'DI', 'DC', 'DS', 'I', 'ID', 'IS', 'IC', 'S', 'SI', 'SC', 'SD', 'C', 'CD', 'CS', 'CI'];
// Источники к странице «Что такое DISC». Библиографические описания одинаковы во всех языках
// (названия работ приводятся на языке оригинала), поэтому живут здесь, а не в локалях;
// переводятся только заголовок раздела, вводка и подпись вида «Исследование» (ключи sources.kind.*).
// Каждая запись сверена с карточкой издателя или научной базы; kind — ключ подписи.
// Список выводится с dir="ltr": описания на латинице, и в арабской версии иначе съезжают знаки препинания.
const SOURCES = [
  { kind: 'primary', text: 'Marston W. M. Emotions of Normal People. — London: Kegan Paul, Trench, Trubner & Co., 1928.', url: 'https://archive.org/details/emotionsofnormal032195mbp' },
  { kind: 'history', text: 'Clarke W. V. The Construction of an Industrial Selection Personality Test // The Journal of Psychology. — 1956. — Vol. 41, № 2. — P. 379–394.', url: 'https://doi.org/10.1080/00223980.1956.9713011' },
  { kind: 'manual', text: 'Scullard M., Baum D. Everything DiSC Manual. — Hoboken: Wiley, 2015. — ISBN 978-1-119-08067-1.', url: 'https://www.wiley.com/en-us/Everything+DiSC+Manual-p-9781119080671' },
  { kind: 'research', text: 'Meade A. W. Psychometric problems and issues involved with creating and using ipsative measures for selection // Journal of Occupational and Organizational Psychology. — 2004. — Vol. 77, № 4. — P. 531–552.', url: 'https://doi.org/10.1348/0963179042596504' },
  { kind: 'research', text: 'Salgado J. F., Anderson N., Táuriz G. The validity of ipsative and quasi-ipsative forced-choice personality inventories for different occupational groups: A comprehensive meta-analysis // Journal of Occupational and Organizational Psychology. — 2015. — Vol. 88, № 4.', url: 'https://doi.org/10.1111/joop.12098' },
  { kind: 'research', text: 'Jones C. S., Hartley N. T. Comparing Correlations Between Four-Quadrant and Five-Factor Personality Assessments // American Journal of Business Education. — 2013. — Vol. 6, № 4. — P. 459–470.', url: 'https://files.eric.ed.gov/fulltext/EJ1054970.pdf' },
  { kind: 'research', text: 'McCrae R. R., John O. P. An Introduction to the Five-Factor Model and Its Applications // Journal of Personality. — 1992. — Vol. 60, № 2. — P. 175–215.', url: 'https://doi.org/10.1111/j.1467-6494.1992.tb00970.x' },
  { kind: 'research', text: 'Barrick M. R., Mount M. K. The Big Five Personality Dimensions and Job Performance: A Meta-Analysis // Personnel Psychology. — 1991. — Vol. 44, № 1. — P. 1–26.', url: 'https://doi.org/10.1111/j.1744-6570.1991.tb00688.x' },
  { kind: 'review', text: 'Pittenger D. J. Cautionary Comments Regarding the Myers-Briggs Type Indicator // Consulting Psychology Journal: Practice and Research. — 2005. — Vol. 57, № 3. — P. 210–221.', url: 'https://doi.org/10.1037/1065-9293.57.3.210' },
  { kind: 'research', text: 'Roberts B. W., Walton K. E., Viechtbauer W. Patterns of Mean-Level Change in Personality Traits Across the Life Course: A Meta-Analysis of Longitudinal Studies // Psychological Bulletin. — 2006. — Vol. 132, № 1. — P. 1–25.', url: 'https://doi.org/10.1037/0033-2909.132.1.1' }
];
const sourcesHtml = (L, t) => `<h2 id="sources">${escFull(L.content.disc.sourcesTitle)}</h2><p>${escFull(L.content.disc.sourcesLead)}</p><ol class="sources" dir="ltr">` +
  SOURCES.map(sc => `<li><span class="kind">${esc(t('sources.kind.' + sc.kind))}</span><a href="${sc.url}" rel="noopener nofollow" hreflang="en">${escFull(sc.text)}</a></li>`).join('') + `</ol>`;
const pages = []; // для sitemap: {lang, sub, files}
const writtenSubs = {}; // все записанные контентные страницы по языкам (и noindex): для переадресации снятых языков
const goneSubs = {};    // снятые страницы языка, на месте которых переадресация на главную (сейчас cv/): снятый язык ведёт туда же, сразу на главную
const extraUrls = []; // для sitemap: файлы PDF {lang, loc, date}
const ASSETS = path.join(SRC, 'assets');
const nfTpl = fs.readFileSync(path.join(SRC, '404.html'), 'utf8').replace('__SELFMIO__', selfmio);

// Шрифты размещены на самом сайте (src/assets/fonts, скачиваются scripts/fetch-fonts.js): нет запросов к Google,
// что важно для GDPR (Германия) и для надёжности там, где Google Fonts блокируется или тормозит.
// Для китайского и японского используются системные шрифты: файлы CJK слишком велики.
const FONT_CSS = fs.existsSync(path.join(ASSETS, 'fonts', 'fonts.css')) ? fs.readFileSync(path.join(ASSETS, 'fonts', 'fonts.css'), 'utf8') : '';
if (!FONT_CSS) console.warn('WARNING: src/assets/fonts/fonts.css not found (run node scripts/fetch-fonts.js)');
const LATIN_STACK = "'Golos Text',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
const LATIN_EXT = ['pl']; // языки на основном наборе шрифтов, где буквы с диакритикой (ł, ą, ę, ż…) лежат в подмножестве latin-ext: его тоже грузим заранее
const FONTS = {
  default: { families: ['Unbounded', 'Golos Text', 'IBM Plex Mono'], head: "'Unbounded',sans-serif", body: LATIN_STACK,
    preload: (sub, ext) => [`golos-text-400-${sub}.woff2`, `unbounded-500-${sub}.woff2`].concat(ext ? ['golos-text-400-latin-ext.woff2', 'unbounded-500-latin-ext.woff2'] : []) },
  // Турецкий: у Golos Text в поставке Google Fonts буквы ğ и Ğ собраны без бревиса (рисуются как g и G),
  // поэтому основной текст набирается системным шрифтом; у Unbounded и IBM Plex Mono эти буквы в порядке.
  tr: { families: ['Unbounded', 'IBM Plex Mono'], head: "'Unbounded',sans-serif", body: "system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif",
    preload: () => ['unbounded-500-latin.woff2', 'unbounded-500-latin-ext.woff2'] },
  ar: { families: ['Unbounded', 'Golos Text', 'IBM Plex Mono', 'Noto Kufi Arabic', 'IBM Plex Sans Arabic'],
    head: "'Unbounded','Noto Kufi Arabic',sans-serif", body: "'IBM Plex Sans Arabic','Golos Text',system-ui,'Segoe UI',Tahoma,sans-serif",
    preload: () => ['ibm-plex-sans-arabic-400-arabic.woff2', 'noto-kufi-arabic-500-arabic.woff2'] },
  zh: { families: [],
    head: "'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans CJK SC','Source Han Sans SC',system-ui,sans-serif",
    body: "'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans CJK SC','Source Han Sans SC',system-ui,sans-serif" },
  'zh-hant': { families: [],
    head: "'PingFang TC','PingFang HK','Microsoft JhengHei','Heiti TC','Noto Sans CJK TC','Source Han Sans TC',system-ui,sans-serif",
    body: "'PingFang TC','PingFang HK','Microsoft JhengHei','Heiti TC','Noto Sans CJK TC','Source Han Sans TC',system-ui,sans-serif" },
  ja: { families: [],
    head: "'Hiragino Sans','Hiragino Kaku Gothic ProN','Yu Gothic',Meiryo,'Noto Sans CJK JP',system-ui,sans-serif",
    body: "'Hiragino Sans','Hiragino Kaku Gothic ProN','Yu Gothic',Meiryo,'Noto Sans CJK JP',system-ui,sans-serif" }
};
// @font-face только для семейств языка + preload двух основных файлов; пусто для языков на системных шрифтах
const fontsHead = (f, L) => {
  if (!f.families || !f.families.length || !FONT_CSS) return '';
  const sub = L.lang === 'ru' ? 'cyrillic' : 'latin', ext = LATIN_EXT.includes(L.lang);
  // шрифт заголовков — один вес (500): файлы 600 Unbounded и Noto Kufi Arabic не подключаются — минус ~80 КБ на страницу, в арабской ~170 КБ (аудит 3, п. 11)
  const faces = FONT_CSS.split('\n').filter(l => l.startsWith('@font-face') && f.families.some(fam => l.includes(`font-family:'${fam}'`)) && !/font-family:'(Unbounded|Noto Kufi Arabic)';[^}]*font-weight:600/.test(l)).join('\n').replace(/__FONTS__/g, basePath + 'fonts/');
  const pre = (f.preload ? f.preload(sub, ext) : []).filter(n => fs.existsSync(path.join(ASSETS, 'fonts', n))).map(n => `<link rel="preload" href="${basePath}fonts/${n}" as="font" type="font/woff2" crossorigin>`).join('\n');
  return pre + '\n<style>' + faces + '</style>';
};
const OG_LOCALE = { en: 'en_US', ru: 'ru_RU', es: 'es_ES', zh: 'zh_CN', ar: 'ar_AR', pt: 'pt_BR', fr: 'fr_FR', de: 'de_DE', ja: 'ja_JP', 'zh-hant': 'zh_TW', id: 'id_ID', tr: 'tr_TR', pl: 'pl_PL' };

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const {flag,flagSprite,hls,hl,escFull} = require('./src/navigation/languages');
const missing = cfg.languages.filter(code => !fs.existsSync(path.join(SRC, 'locales', code + '.json')));
if (missing.length) console.warn('WARNING: locales not found, skipped: ' + missing.join(', '));
const ONLY = process.env.LANGS ? process.env.LANGS.split(',') : null; // локальная проверка одной локали: LANGS=ru node build.js
const locales = cfg.languages.filter(code => !missing.includes(code) && (!ONLY || ONLY.includes(code))).map(code => {
  const L = JSON.parse(fs.readFileSync(path.join(SRC, 'locales', code + '.json'), 'utf8'));
  L.ui['nav.help'] = helpCenter.copy(code).nav;
  temperament.prepare(L);
  if (L.lang !== code) throw new Error(code + '.json: lang mismatch');
  // форма запроса бланка по почте: её абзац в согласии лежит отдельным ключом consentDoc.paperForm —
  // число абзацев согласия у всех языков одно (валидатор); здесь он становится последним абзацем первого раздела (страница согласия и текст для сервера)
  const CD = L.content && L.content.consentDoc;
  if (CD && CD.paperForm) { CD.sections[0].p = CD.sections[0].p.concat([CD.paperForm]); delete CD.paperForm; }
  // Build the web document and the consent record saved by the API from identical sections.
  if (CD && L.content.attachment && payEndpoint) {
    const {h,ui,retention} = attachmentDocument(L);
    CD.sections.splice(1,0,{id:'attachment',h,p:[ui.consent,retention]});
  }
  return typo(require("./src/report-offers")(require("./src/bigfive-guide")(L)));   // src/typo.js: неразрывные пробелы во французском, знаки чисел в арабском
});
const LANG_ROWS = Math.ceil(locales.length / 2); // меню языков в две колонки: число строк для CSS (--lrows)
const arrow = L => L.dir === 'rtl' ? '←' : '→';   // стрелка «дальше» у ссылок; в арабском указывает влево
const def = locales.find(L => L.lang === cfg.defaultLang) || locales[0];
const pathOf = code => code === def.lang ? '' : code + '/';   // язык по умолчанию живёт в корне сайта
function pageLanguageMenu(L, rootRel, subOf) {
  return `<div class="langsel" id="langSel">` +
    `<button type="button" class="langbtn" id="langBtn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(L.ui.langLabel)}: ${esc(L.name)}">${flag(L.lang)}<span class="langcode" dir="ltr">${L.lang === 'zh-hant' ? '繁中' : L.lang.toUpperCase()}</span><span class="langname">${esc(L.name)}</span><svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` +
    `<ul class="langmenu" id="langMenu" role="listbox" aria-label="${esc(L.ui.langLabel)}" style="--lrows:${LANG_ROWS}" hidden>` +
    locales.map(x => `<li role="none"><a role="option" href="${rootRel + pathOf(x.lang) + subOf(x)}" hreflang="${hl(x.lang)}" lang="${hl(x.lang)}" data-lang="${x.lang}" aria-selected="${x.lang === L.lang}" tabindex="-1">${flag(x.lang)}<span>${esc(x.name)}</span></a></li>`).join('') + `</ul></div>`;
}
const urlOf = code => siteUrl + '/' + pathOf(code);
const hreflangTags = locales.flatMap(L => hls(L.lang).map(h => `<link rel="alternate" hreflang="${h}" href="${urlOf(L.lang)}">`))
  .concat([`<link rel="alternate" hreflang="x-default" href="${siteUrl}/">`]).join('\n');
const tFor = L => (key, vars) => { let v = L.ui[key]; if (v == null) v = key; if (vars) v = v.replace(/\{(\w+)\}/g, (_, n) => vars[n] != null ? vars[n] : '{' + n + '}'); return v; };
const KEYS = ['D', 'I', 'S', 'C'];
const LANG_PATH = Object.fromEntries(locales.map(L => [L.lang, pathOf(L.lang)]));
const LANG_META = Object.fromEntries(locales.map(L => [L.lang, { name: L.name, cont: L.ui['root.continue'] || L.name, dir: L.dir }]));
const today = (d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10))(new Date()); // местная дата, как у дат коммитов (git %cs)
const fmtDate = (iso, L) => { try { return new Intl.DateTimeFormat(L.dateLocale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00Z')); } catch (e) { return iso; } };
// Файлы с незакоммиченными правками считаем изменёнными сегодня: иначе в sitemap попала бы дата прошлого коммита
const dirty = (() => { try { return new Set(execSync('git status --porcelain -z', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\0').filter(Boolean).map(l => l.slice(3))); } catch (e) { return new Set(); } })();
const lastmod = files => { if (files.some(f => dirty.has(f))) return today;
  try { return execSync('git log -1 --format=%cs -- ' + files.map(f => JSON.stringify(f)).join(' '), { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || null; } catch (e) { return null; } };
// Дата изменения страницы — по её собственному содержимому, а не по дате правки локали целиком: иначе любая правка
// одной строки обновляла бы lastmod всех 40 страниц языка, и поисковики перестают доверять этой дате.
// src/lastmod.json хранит отпечаток содержимого и дату для каждой страницы ("ru:colors/"); коммитится вместе с docs/.
// Новый адрес получает дату последнего коммита своих файлов, изменённый — сегодняшнюю, неизменный сохраняет прежнюю.
const LASTMOD_FILE = path.join(SRC, 'lastmod.json');
const lmOld = fs.existsSync(LASTMOD_FILE) ? JSON.parse(fs.readFileSync(LASTMOD_FILE, 'utf8')) : {}, lmNew = {};
// p — дата первой публикации (datePublished в разметке Article): у страниц, опубликованных до появления поля, — по журналу
// работ (PROJECT.md): сайт и первые разделы — 7 сентября 2026, расшифровка, цвета, совместимость, команда, MBTI и PDF — 8 сентября,
// четыре языка второй волны — 20 сентября; у новых страниц — дата первой сборки. История git для этого не годится: клоны бывают неполными.
const WAVE2 = ['id', 'tr', 'pl', 'zh-hant'];
const firstPublished = key => { const [lang, sub] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  return WAVE2.includes(lang) ? '2026-09-20' : /^(results|colors|compatibility|teams|disc-vs-mbti|pdf)/.test(sub) ? '2026-09-08' : '2026-09-07'; };
const contentDate = (key, text, files) => { const h = crypto.createHash('sha1').update(text).digest('hex').slice(0, 16), old = lmOld[key];
  const d = old ? (old.h === h ? old.d : today) : (lastmod(files) || today); lmNew[key] = { h, d, p: old ? (old.p || firstPublished(key)) : today }; return d; };
// Локаль для скрипта главной — только то, что нужно тесту, отчёту и блоку под тестом: у профилей название и краткое описание,
// из статей — content.home (ссылка «Ваш цвет DISC» в отчёте и названия цветов для неё убраны 2026-10-21). Тексты статей и страниц профилей
// (profiles.*.deep, careers, team, with, content.*) раньше попадали в скрипт целиком — ~150 КБ лишнего на главной (аудит 3, п. 4).
const homeLocale = ({ homeShare, ...L }) => Object.assign({}, L, {
  // ui: тексты уведомления о cookie — по режиму языка; ключи pd.* нужны главной только при включённой галочке согласия (pd.cookie* — никогда: они уже подставлены)
  ui: Object.assign(Object.fromEntries(Object.entries(L.ui).filter(([k]) => !k.startsWith('pd.') || (pdOn && !k.startsWith('pd.cookie')))), noticeUi(L)),
  balancedTip: require('./src/result-copy')(L.lang).balanced,
  profiles: Object.fromEntries(Object.entries(L.profiles).map(([k, p]) => [k, { name: p.name, summary: p.summary, tip: p.deep.develop[0] }])),
  // product — тексты блока «Расширенный отчёт» на экране результата (цена уже подставлена); страница отчёта в скрипт не идёт
  content: Object.assign({ home: L.content.home }, hasCvPromo(L) ? { cvPromo: L.content.cvPromo } : {},
    // «Другие тесты» на главной, без утверждений теста
    {testNav:L.content.testNav},
    L.content.eqHome ? {anxietyHome:L.content.anxietyHome,enneaHome:L.content.enneaHome,eqHome:L.content.eqHome,typesHome:L.content.typesHome,socHome:L.content.socHome} : {},
    L.content.iqHome ? {iqHome:L.content.iqHome} : {},
    L.content.attachmentHome ? {attachmentHome:L.content.attachmentHome} : {},
    L.content.careerTest ? {careerTest:{home:L.content.careerTest.home}} : {},
    L.content.temperament ? {temperament:{home:L.content.temperament.home}} : {},
    L.content.bigfive && L.content.bigfive.home ? { bigfive: { home: L.content.bigfive.home } } : {},
    // Сохранённый результат Big Five на главной. Пути к образцам считаем от страницы языка.
    hasBfBuy(L) ? { bfHome: (() => { const B = L.content.bigfive, R = B.report, HP = homePay(L, false), copy = bfCatalog[L.lang];
      const {name, open, above, below, button} = R.home;
      const label = L.content.product.promo?.homeLabel || R.home.label;
      return { choice: bfReportChoice(L, ''), redeem: packCopy(L)?.redeem?.open, T: {...HP, code: null, guarantee: '', payPage: '', nameHint: R.block.nameHint || HP.nameHint},
        home: {label, name, open, above, below, button, hook:copy.hook, hookNone:copy.intro},
        price: withPrice(L, L.content.product.price), traits: Object.fromEntries(Object.keys(B.traits).map(k => [k, B.traits[k].name])) }; })() } : {},
    // подсказка пришедшему по QR-коду с бумажного бланка (?ref=pdf) и экран ввода чисел с бланка (#paper), с 2026-10-25: только они, без остального content.paper
    L.content.paper && L.content.paper.fromPdf ? { paper: { fromPdf: L.content.paper.fromPdf, score: L.content.paper.score } } : {},
    // строка на экране своего результата о странице «Провести тест в группе» (с 2026-10-26, content.group.resultLine)
    L.content.group ? { group: { resultLine: L.content.group.resultLine } } : {},
    // «DISC на двоих» (с 2026-11-14): блок «Пригласить» и «Сравнить с …» на экране своего результата
    hasPair(L) ? { pair: { result: L.content.pair.result, invite: { consent: L.content.pair.invite.consent, consentNoName: L.content.pair.invite.consentNoName, needConsent: L.content.pair.invite.needConsent }, inviteMsg: L.content.pair.inviteMsg,
      inviteBtn: L.content.pair.inviteBtn, yourName: L.content.pair.yourName, yourNameHint: L.content.pair.yourNameHint, needYourName: L.content.pair.needYourName,   // имя для результата без имени — с 2026-11-15
      copy: L.content.pair.compare.copy, copied: L.content.pair.compare.copied, share: L.content.pair.compare.share } } : {},
    homePay(L) ? { situations: Object.assign(withPrice(L, discSituations(L)), { editions: { ...reportChoices(L), personal:true }, captions: L.content.product.sampleCaption }) } : {},
    hasProduct(L) ? { product: Object.assign(withPrice(L, L.content.product.block), hasSamples(L) ? {} : { sample: '' },
      L.content.product.promo ? { promo: withPrice(L, L.content.product.promo) } : {}, homePay(L) ? { pay: homePay(L) } : {}) } : {})
});
// Покупка прямо на экране результата (src/pay.js, payForms): тексты формы — те же, что на странице отчёта; ссылки в условии оферты и в ошибке —
// готовая разметка, адрес оферты начинается с {base} (скрипт главной подставляет путь языковой версии). Без payEndpoint кнопки ведут на страницу отчёта
function homePay(L, disc = true) {
  const C = L.content, pay = payEndpoint && C.product && C.product.pay ? withPrice(L, disc ? discPayText(L) : C.product.pay) : null; if (!pay) return null;
  const vars = { offer: `<a href="{base}offer/">${escFull(C.offer.linkText)}</a>`, email: feedbackEmail ? `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>` : '—' };
  const fill = h => h.replace(/\{(offer|email)\}/g, (m, k) => vars[k]);
  return Object.assign({ checkout: pay.remind.button, noteHtml: fill(escFull(pay.note)), errorHtml: fill(escFull(pay.error)), methodsHtml: payMethodsHtml(L), more: C.product.more, offer: payOffer(L), sale: paySale(L), code: payCodeT(L, fill) },
    Object.fromEntries(['text', 'emailLabel', 'emailPlaceholder', 'button', 'badEmail', 'wait', 'guarantee', 'payPage', 'nameLabel', 'nameHint', 'nameRequired'].map(k => [k, pay[k]])));
}
// Организация-издатель: одна карточка на весь сайт, с адресом для связи
const orgLd = () => ({ '@context': 'https://schema.org', '@type': 'Organization', name: 'DISC Test', url: siteUrl + '/', logo: `${siteUrl}/icon-512.png`, email: feedbackEmail || undefined });
const jsonLd = L => JSON.stringify([
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'DISC Test', alternateName: [...new Set([L.brand, 'disc-test.org'])].filter(x => x !== 'DISC Test'), url: siteUrl + '/', inLanguage: hl(L.lang) },
  orgLd(),
  { '@context': 'https://schema.org', '@type': 'WebApplication', name: L.brand, url: urlOf(L.lang), description: L.description,
    applicationCategory: 'BusinessApplication', applicationSubCategory: 'Personality test', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', inLanguage: hl(L.lang),
    isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, image: `${siteUrl}/og/${L.lang}.png`,
    publisher: { '@type': 'Organization', name: 'DISC Test', url: siteUrl + '/', logo: `${siteUrl}/icon-512.png` } }
]).replace(/</g, '\\u003c');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const mobileSource = navigation.mobile();
const mobileFile = 'mobile-menu-' + crypto.createHash('sha256').update(mobileSource).digest('hex').slice(0,12) + '.js';
fs.writeFileSync(path.join(OUT, mobileFile), mobileSource);
const mobileTag = '<script defer src="' + basePath + mobileFile + '"></script>';

for (const L of locales) {
  if (payEndpoint) {
    const deliveryStrings = L.content.delivery;
    if (!deliveryStrings || !deliveryStrings.warning || !deliveryStrings.download || !deliveryStrings.check || !deliveryStrings.unavailable)
      throw Error('Missing delivery text for '+L.lang);
    fs.writeFileSync(path.join(OUT,'delivery-'+L.lang+'.js'),deliveryUI
      .replace('__ENDPOINT__',JSON.stringify(payEndpoint)).replace('__STRINGS__',JSON.stringify(deliveryStrings)));
    const custom = discOverrides[L.lang]?.delivery;
    if(custom) fs.writeFileSync(path.join(OUT,'delivery-disc-'+L.lang+'.js'),deliveryUI
      .replace('__ENDPOINT__',JSON.stringify(payEndpoint)).replace('__STRINGS__',JSON.stringify({...deliveryStrings,...custom})));
  }
  const f = FONTS[L.lang] || FONTS.default;
  const isRoot = L.lang === def.lang, rootRel = isRoot ? './' : '../';
  const href = x => rootRel + pathOf(x.lang);
  L.content.testNav = navigation.homeTests(L.lang,href(L));
  if (L.content.temperament) L.content.temperament.home.href = href(L) + 'temperament/';
  if (hasTests(L)) {
    const {ui, names} = attachment.data(L.lang);
    const iq = L.content.tests.iq;
    L.content.socHome={...soc.card(L), facts:soc.card(L).facts.slice(0,2).join(' · '),href:href(L)+soc.prefix};
    const ax=anxiety.card(L);
    L.content.anxietyHome={...ax,facts:ax.facts[0],href:href(L)+anxiety.prefix};
    const enCard=ennea.card(L);
    L.content.enneaHome={...enCard,facts:enCard.facts[0],href:href(L)+ennea.prefix};
    const typeCard = types.card(L);
    L.content.typesHome={...typeCard, facts:typeCard.facts.slice(0,2).join(' · '),href:href(L)+types.prefix};
    const eq = eqGuide.card(L);
    L.content.eqHome = {name:eq.name, text:eq.text, facts:eq.facts.slice(0,2).join(' · '), button:eq.button, href:href(L)+testPaths.eq};
    L.content.iqHome = {name:iq.name, text:iq.text, facts:iq.facts[0] + ' · ' + iq.facts[2], button:iq.button, href:href(L)+testPaths.iq};
    L.content.attachmentHome = {name:names[1], text:ui.lead, facts:ui.facts, button:ui.start, href:href(L)+testPaths.attachment};
  }
  if (L.content.careerTest) L.content.careerTest.home.href = href(L) + 'career-test/';
  const navHtml = navHtmlFor(L, rootRel, 'nav.home');
  const footHtml = footLinks(L, rootRel + pathOf(L.lang)), footShortHtml = footShort(L, rootRel + pathOf(L.lang));
  const introBuilt = introHTML({ L, t: tFor(L), esc: escFull, KEYS, colorVar: k => 'var(--' + k.toLowerCase() + ')', progDone: 0, lastDate: '', graphSVG,
    links: { teams: rootRel + pathOf(L.lang) + 'teams/', styles: rootRel + pathOf(L.lang) + 'styles/', profiles: rootRel + pathOf(L.lang) + 'profiles/', pdf: rootRel + pathOf(L.lang) + 'pdf/', results: rootRel + pathOf(L.lang) + 'results/', faq: rootRel + pathOf(L.lang) + 'faq/', profile: k => rootRel + pathOf(L.lang) + 'profiles/' + k.toLowerCase() + '/',
      cv: hasCvPromo(L) ? rootRel + pathOf(L.lang) + 'cv/' : '', bigfive: L.content.bigfive ? rootRel + pathOf(L.lang) + 'big-five/' : '' } });
  pages.push({ lang: L.lang, sub: '', date: contentDate(L.lang + ':', [L.title, L.description, introBuilt.split(rootRel + pathOf(L.lang)).join('~/')].join('\n'), [`src/locales/${L.lang}.json`, 'src/template.html', 'src/intro.js']) });
  const chevron = `<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const switcher = `<div class="langsel" id="langSel">` +
    `<button type="button" class="langbtn" id="langBtn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(L.ui.langLabel)}: ${esc(L.name)}">${flag(L.lang)}<span class="langcode" dir="ltr">${L.lang === 'zh-hant' ? '繁中' : L.lang.toUpperCase()}</span><span class="langname">${esc(L.name)}</span>${chevron}</button>` +
    `<ul class="langmenu" id="langMenu" role="listbox" aria-label="${esc(L.ui.langLabel)}" style="--lrows:${LANG_ROWS}" hidden>` +
    locales.map(x => `<li role="none"><a role="option" href="${href(x)}" hreflang="${hl(x.lang)}" lang="${hl(x.lang)}" data-lang="${x.lang}" aria-selected="${x.lang === L.lang}" tabindex="-1">${flag(x.lang)}<span>${esc(x.name)}</span></a></li>`).join('') +
    `</ul></div>`;
  const links = locales.map(x => `<a href="${href(x)}" hreflang="${hl(x.lang)}" lang="${hl(x.lang)}" data-lang="${x.lang}"${x.lang === L.lang ? ' aria-current="page"' : ''}>${flag(x.lang)}<span>${esc(x.name)}</span></a>`).join('');
  const socials = socialLinks(L.lang);
  const filmFile = path.join(SRC,'locales','test-video',L.lang+'.json');
  const film = fs.existsSync(filmFile) ? JSON.parse(fs.readFileSync(filmFile,'utf8')) : null;
  const filmAsset = file => film ? fs.readFileSync(path.join(SRC,'test-video',file),'utf8') : '';
  const html = tpl
    .replace('__DISC_FILM_CODE__', () => filmAsset('player.js'))
    .replace('__DISC_FILM_BIND__', () => film ? '\n  bindDiscVideo('+JSON.stringify(film).replace(/</g,'\\u003c')+');' : '')
    .replace(/__LANG__/g, hl(L.lang)).replace(/__DIR__/g, L.dir)
    .replace(/__TITLE__/g, esc(L.title)).replace(/__DESC__/g, esc(L.description))
    .replace(/__SHARE_TITLE__/g, () => esc(L.homeShare.title))
    .replace(/__SHARE_DESC__/g, () => esc(L.homeShare.description))
    .replace(/__CANONICAL__/g, urlOf(L.lang)).replace(/__OG_LOCALE__/g, OG_LOCALE[L.lang] || L.lang)
    .replace(/__OG_ALTERNATES__/g, () => locales.filter(x => x !== L).map(x => `<meta property="og:locale:alternate" content="${OG_LOCALE[x.lang] || x.lang}">`).join('\n'))
    .replace(/__OG_IMAGE__/g, `${siteUrl}/img/selfmio-card-v1.png`)
    .replace(/__ROOT_REL__/g, rootRel).replace(/__IS_ROOT__/g, isRoot ? '1' : '0')
    .replace('__LANG_PATH_JSON__', () => JSON.stringify(LANG_PATH)).replace('__LANG_META_JSON__', () => JSON.stringify(LANG_META).replace(/</g, '\\u003c'))
    .replace('__JSON_LD__', () => jsonLd(L))
    .replace('__INTRO_JS__', () => introJs.replace(/\nif \(typeof module[^\n]*\n?$/, '\n'))
    .replace('__COMMON_JS__', () => commonJs + contextHelp(L,'')).replace('__GRAPH_JS__', () => graphJs)
    .replace('__NAV__</nav>', () => navHtml + '</nav>' + mobileTag).replace('__FOOT_LINKS__', () => footHtml).replace('__FOOT_SHORT__', () => footShortHtml).replace('__MATERIALS__', () => materialsHtml(L, rootRel + pathOf(L.lang), null))
    .replace('__INTRO_HTML__', () => introBuilt)
    .replace(/__HREFLANG__/g, hreflangTags).replace(/__HEAD_EXTRA__/g, () => headExtraFor(L,true) + (film ? '<style>'+filmAsset('style.css')+'</style>' : ''))
    .replace(/__FONTS_HEAD__/g, () => fontsHead(f, L)).replace(/__FONT_HEAD__/g, f.head).replace(/__FONT_BODY__/g, f.body)
    .replace(/__LANG_LABEL__/g, esc(L.ui.langLabel))
    .replace('__LANG_SWITCHER__', () => switcher).replace('__LANG_LINKS__', () => links).replace('__FLAG_SPRITE__', () => flagSprite(locales.map(x => x.lang)))
    .replace('__SOCIALS__', () => socials.html)
    .replace('__SOCIAL_CONTAINER__', socials.container).replace('__SOCIAL_ANCHOR__', socials.anchor)
    .replace(/__FOOTER__/g, esc(L.ui.footer)).replace(/__ADMIN_LINK__/g, esc(L.ui.adminLink)).replace('__LEGAL__', () => payMethodsHtml(L) + rightsHtml(L))
    .replace(/__EMAIL__/g, String(cfg.contactEmail || '').replace(/['\\]/g, ''))
    .replace(/__SEND_ENDPOINT__/g, String(cfg.sendEndpoint || '').replace(/['\\]/g, '')).replace(/__PAY_ENDPOINT__/g, homePay(L) ? payEndpoint.replace(/['\\]/g, '') : '')
    .replace('__BF_SCORING_JS__', () => hasBfBuy(L) ? require('./src/bigfive').toString() : '')
    .replace('__PAY_JS__', () => homePay(L) ? (L.lang==='ru'?fullPortrait.forDisc(editionPayJs):editionPayJs) : '')
    .replace('__DISC_RESULT_JS__', () => discResultFor(L))
    .replace('__REPORT_EXCERPT_CSS__', () => excerptCss)
    .replace('__SITUATIONS_CSS__', () => homePay(L) ? situationsCss + '\n' + discPreview.css + '\n' + resultPriceCss : '')
    .replace('__SITUATIONS_JS__', () => homePay(L) ? discPreview.client(L,OUT,rootRel) + '\n' + resultPriceJs + '\n' + situationsJs : '')
    .replace(/__SEND_TOKEN__/g, String(cfg.sendToken || '').replace(/['\\]/g, '')).replace(/__NEWSLETTER__/g, newsletter ? '1' : '0').replace(/__STATS__/g, profileStats ? '1' : '0').replace(/__PDF_DL__/g, pdfDownload ? '1' : '0').replace(/__RESULT_EMAIL__/g, resultEmail ? '1' : '0').replace(/__EMAIL_STEP__/g, String(emailStep)).replace(/__SUBSCRIBE_AB__/g, String(subscribeAB)).replace(/__DESC_AB__/g, String(descAB)).replace(/__DESC_AB_FROM__/g, descABFrom).replace(/__HOME_SUB__/g, homeSub ? '1' : '0')
    .replace(/__PD__/g, pdOn && cfg.sendEndpoint ? '1' : '0').replace(/__PD_VERSION__/g, consentVersion(L))
    .replace('__LOCALE_JSON__', () => JSON.stringify(homeLocale(L)).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ''));
  fs.mkdirSync(path.join(OUT, pathOf(L.lang)), { recursive: true });
  if (film) fs.copyFileSync(path.join(SRC,'test-video',film.poster), path.join(OUT,pathOf(L.lang),film.poster));
  fs.writeFileSync(path.join(OUT, pathOf(L.lang), 'index.html'), finishMarks(html));
}
// ---------- Контентные страницы: четыре стиля, каталог и 16 профилей ----------
const colorVar = k => 'var(--' + k.toLowerCase() + ')';
const badge = (key, cls) => `<span class="${cls || 'badge'}" style="--kp:${colorVar(key[0])};--ks:${key[1] ? colorVar(key[1]) : 'inherit'}"><span class="p">${key[0]}</span>${key[1] ? `<span class="s">${key[1]}</span>` : ''}</span>`;
const ul = arr => '<ul>' + arr.map(x => `<li>${escFull(x)}</li>`).join('') + '</ul>';
// Match the author and year of an existing citation. Never infer a DOI from its position.
const bfReferences = [
  [/^DeYoung.*2007/, 'https://pubmed.ncbi.nlm.nih.gov/17983306/'],
  [/^Weisberg.*2011/, 'https://doi.org/10.3389/fpsyg.2011.00178'],
  [/IPIP|ipip\.ori\.org/i, 'https://ipip.ori.org/BFASKeys.htm'],
  [/^Roberts.*2006/, 'https://pubmed.ncbi.nlm.nih.gov/16435954/'],
  [/^Barrick.*1991/, 'https://doi.org/10.1111/j.1744-6570.1991.tb00688.x'],
  [/^Malouff.*2010/, 'https://doi.org/10.1016/j.jrp.2009.09.004'],
  [/^McCrae.*1989/, 'https://pubmed.ncbi.nlm.nih.gov/2709300/'],
  [/^Myers & Briggs Foundation/, 'https://www.myersbriggs.org/my-mbti-personality-type/my-mbti-results/'],
  [/^Stieger.*2021/, 'https://pubmed.ncbi.nlm.nih.gov/33558417/']
];
// Секция текстовой страницы: {h, p:[абзацы], ul|ol:[пункты], after:[абзацы после списка]}
const listHtml = (tag, arr) => `<${tag}>` + arr.map(x => `<li>${escFull(x)}</li>`).join('') + `</${tag}>`;
const sectionsHtml = secs => secs.map(sec => `<h2${sec.id ? ` id="${escFull(sec.id)}"` : ''}>${escFull(sec.h)}</h2>` + (sec.p || []).map(par => `<p>${escFull(par)}</p>`).join('') + (sec.ul ? listHtml('ul', sec.ul) : '') + (sec.ol ? listHtml('ol', sec.ol) : '') + (sec.after || []).map(par => `<p>${escFull(par)}</p>`).join('')).join('');
const truncate = (str, n) => str.length <= n ? str : str.slice(0, n).replace(/\s+\S*$/, '') + '…';
// предел description для шаблонных описаний (профили, пары): в японском и китайском выдача показывает около 95 знаков, и пробелов для обрезки там нет
const descMax = L => /^(ja|zh)/.test(L.lang) ? 90 : 155;
// Обрезка description: по концу последнего влезающего предложения, если остаётся не меньше 60 % предела, — без многоточия,
// так что призыв в конце шаблона либо помещается целиком, либо отбрасывается; иначе по слову с «…» без знака препинания
// перед ним (раньше обрыв «…на сайте…» и «.…» были у 43 пар и почти всех профилей — аудит 3, п. 2)
const truncDesc = (L, str, max) => { const n = max || descMax(L); if (str.length <= n) return str;
  const cjk = /^(ja|zh)/.test(L.lang); let end = -1;
  for (let i = 0; i < n; i++) if ((cjk ? /[。！？]/ : /[.!?।؟]/).test(str[i]) && (cjk || i + 1 === str.length || /\s/.test(str[i + 1]))) end = i + 1;
  if (end >= n * 0.6) return str.slice(0, end);
  const cut = str.slice(0, n);
  return (cjk ? cut : cut.replace(/\s+\S*$/, '')).replace(/[\s.,;:!?।؟،、，。：—–-]+$/, '') + '…'; };
const styleSections = (L, k, t, full) => {
  const st = L.styles[k];
  return `<div class="sections">` +
    `<div class="sec"><h3>${t('report.strengths')}</h3>${ul(st.strengths)}</div>` +
    `<div class="sec"><h3>${t('report.growth')}</h3>${ul(st.growth)}</div>` +
    (full ? `<div class="sec"><h3>${t('report.motivation')}</h3>${ul(st.motivation)}</div>` +
      `<div class="sec"><h3>${t('report.communication')}</h3>${ul(st.communication)}</div>` +
      `<div class="sec"><h3>${t('report.stress')}</h3><p>${escFull(st.stress)}</p></div>` +
      `<div class="sec"><h3>${t('report.environment')}</h3><p>${escFull(st.environment)}</p></div>` : '') +
    `</div>`;
};
const ctaBlock = (L, t, homeHref) => `<aside class="cta"><div><h2>${t('cta.title')}</h2><p>${escFull(t('cta.text'))}</p></div><a class="btn" href="${homeHref}" data-goal="cta-bottom">${t('cta.button')}</a></aside>`;
// Призыв сразу после вводного абзаца: с поиска приходят на профили, расшифровку, PDF, а кнопка теста была только в конце
// страницы (на телефоне — через 4–10 экранов). data-goal — цели Метрики cta-top / cta-bottom / cta-float (аудит 3, п. 1)
const ctaTop = (t, homeHref, key, btn) => `<aside class="cta cta-top no-print"><p>${escFull(t(key || 'cta.inline'))}</p><a class="btn" href="${homeHref}" data-goal="cta-top">${escFull(btn || t('cta.button'))}</a></aside>`;
// Первый блок теста прямо в статье вместо верхнего призыва (с 2026-10-26, по просьбе заказчика; п. 5 разбора воронки «зашёл → начал тест»):
// «Что такое DISC», «Расшифровка результатов», «DISC по цветам» и 16 профилей. Те же утверждения и та же разметка, что у блока 1 теста
// (порядок — BLOCK_KEYS[0] из template.html: от него зависят номера ответов). Скрипт страницы (src/page.html) кладёт ответ в disc.progress
// и ведёт на главную с меткой #test — тест открывается сразу на блоке 2. Без скрипта кнопка — обычная ссылка на тест.
const FIRST_BLOCK = (tpl.match(/var BLOCK_KEYS = \['([DISC]{4})'/) || [])[1];
if (!FIRST_BLOCK) throw new Error('BLOCK_KEYS не найден в src/template.html');
const EMBED_UI = /^(embed\.|test\.(ask1|ask2|askDone|mostTag|leastTag)$|intro\.resume$)/;
const embedTest = (L, t, homeHref, key) => {
  const ico = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5l4 4 8-9"/></svg>';
  const arr = '<svg class="arr" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 10H4M9 5l-5 5 5 5"/></svg>';
  const rows = FIRST_BLOCK.split('').map((k, j) => { const s = escFull(L.blocks[0][k]);
    return `<div class="row" data-j="${j}"><button type="button" class="pick most" data-pick="m" data-j="${j}" aria-pressed="false" aria-label="${esc(t('test.mostAria', { t: s }))}">${ico}</button>` +
      `<div class="txt">${s}</div><button type="button" class="pick least" data-pick="l" data-j="${j}" aria-pressed="false" aria-label="${esc(t('test.leastAria', { t: s }))}">${ico}</button></div>`; }).join('');
  return `<section class="card testcard embedtest no-print" id="embedTest" data-home="${homeHref}">` +
    `<div class="eyebrow">${escFull(t('embed.eyebrow'))}</div><h2 class="et-title">${escFull(t(key || 'cta.inline'))}</h2><p class="muted et-lead">${escFull(t('embed.lead'))}</p>` +
    `<div class="et-test"><div class="et-step">${escFull(t('test.step', { n: 1 }))}</div><div class="qgrid need-m"><div class="qhead"><span class="h m">${t('test.mostHead')}</span><div class="asks">` +
    `<div class="ask on">${arr}<span>${t('test.ask1')}</span></div><div class="ask to-l" aria-hidden="true">${arr}<span>${t('test.ask2')}</span></div>` +
    `<div class="ask to-l done" aria-hidden="true"><span>${t('test.askDone', { next: escFull(t('embed.next')) })}</span></div></div><span class="h l">${t('test.leastHead')}</span></div>` +
    `<div class="qrows">${rows}</div></div></div>` +
    `<div class="testnav"><span class="et-meta">${escFull(t('embed.meta'))}</span><a class="btn small off" id="etNext" href="${homeHref}#test" aria-disabled="true">${escFull(t('embed.next'))} ${arrow(L)}</a></div></section>`;
};
// Карточка профиля или пары (та же картинка, что og:image) картинкой в тексте страницы: её индексируют Google Картинки,
// встроенный SVG и метатеги — нет (аудит 3, п. 10). Ставится после верхнего призыва, первый экран не удлиняет.
const ogFigure = (src, alt) => `<figure class="ogfig"><img src="${src}" width="1200" height="630" alt="${escFull(alt)}" loading="lazy" decoding="async"></figure>`;
// Таблица всех 16 профилей: строки — ведущий стиль, столбцы — без вторичного и вторичный D, I, S, C (аудит 3, п. 9)
const profilesTable = (L, t, base) => `<h2>${escFull(t('pages.profiles.tableTitle'))}</h2><div class="tablewrap"><table class="cmp ptable"><thead><tr><th>${escFull(t('pages.profiles.colLead'))}</th><th>${escFull(t('pages.profiles.colPure'))}</th>` +
  KEYS.map(k => `<th>${ltr('+ ' + k)}</th>`).join('') + `</tr></thead><tbody>` +
  KEYS.map(p => `<tr><th scope="row"><span class="k" style="color:${colorVar(p)}">${p}</span> ${escFull(L.keys[p])}</th>` +
    [''].concat(KEYS).map(s2 => s2 === p ? `<td class="na">—</td>` : `<td><a href="${base}profiles/${(p + s2).toLowerCase()}/">${escFull(L.profiles[p + s2].name)}</a> <small>${ltr(p + s2)}</small></td>`).join('') + `</tr>`).join('') +
  `</tbody></table></div>`;
// description страницы профиля: profiles.<код>.metaDesc и призыв pages.profile.descCta, если он помещается целиком
const profileDesc = (L, key, t) => { const pr = L.profiles[key], cta = t('pages.profile.descCta'), sep = /^(ja|zh)/.test(L.lang) ? '' : ' ';
  if (!pr.metaDesc) return truncDesc(L, t('pages.profile.description', { name: pr.name, key, summary: pr.summary }), descMax(L) - cta.length - sep.length) + sep + cta;
  if (pr.metaDesc.length + sep.length + cta.length <= descMax(L)) return pr.metaDesc + sep + cta;
  console.warn(`WARNING: ${L.lang} profiles.${key}.metaDesc длиннее ${descMax(L) - cta.length - sep.length} знаков — призыв не добавлен`);
  return truncDesc(L, pr.metaDesc); };
// похожие профили: обратный порядок букв (DI ↔ ID), чистый ведущий стиль и смешанные профили с тем же ведущим стилем; не больше четырёх
const related = key => [...new Set([key.length === 2 ? key[1] + key[0] : null, key.length === 2 ? key[0] : null].concat(PROFILE_KEYS.filter(k => k[0] === key[0] && k.length === 2)))].filter(k => k && k !== key).slice(0, 4);
const profileCard = (L, key, base) => { const pr = L.profiles[key]; const names = key.split('').map(k => L.keys[k]).join(' + ');
  return `<a class="pcard" href="${base}profiles/${key.toLowerCase()}/">${badge(key)}<span><strong>${escFull(pr.name)}</strong><small>${key} · ${escFull(names)}</small><p>${escFull(truncate(pr.summary, 110))}</p></span></a>`; };

// These links belong to the page content, independently of the global menu and footer.
// All paths are relative to the language root, including the unprefixed English version.
function testReferences(L, sub) {
  const C = L.content, career = C.careerTest;
  if (!career || !hasTests(L)) return '';
  const directory = sub === 'big-five/mbti/', papers = sub === 'consent/' || sub === 'privacy/' ||
    Object.values(testPaths).some(path => sub === path + 'pdf/');
  const work = ['big-five/work/', 'temperament/work/', 'big-five/job-choice/'].includes(sub);
  if (!directory && !papers && !work) return '';
  const base = '../'.repeat(sub.split('/').length - 1);
  const link = (path, label) => `<a href="${base}${path}">${escFull(label)}</a>`;
  const paths = testCatalog(C,L).items.map(it => ({name:it.name, path:pathsFor(L)[it.test]}));
  const section = (kind, title, rows) =>
    `<section class="test-links ${kind}"><h2>${title}</h2><ul>${rows.map(row => `<li>${row}</li>`).join('')}</ul></section>`;
  if (directory) {
    return section('available-tests', link('tests/', L.ui['nav.tests']), paths.map(it => link(it.path, it.name)));
  }
  if (papers) {
    const sheets = paths.filter(it => sub !== it.path + 'pdf/').map(it => link(it.path + 'pdf/', it.name));
    return section('test-sheets', escFull(C.tests.paperTitle), sheets);
  }
  if (work) {
    const text = sub === 'big-five/job-choice/' ? C.tests.careerJobs : C.tests.careerWork;
    return `<aside class="card career-interest"><h2>${escFull(career.name)}</h2><p>${escFull(text)}</p>` +
      `<p class="muted">${escFull(career.catalog.facts[0])} · ${escFull(career.catalog.facts[2])}</p>` +
      `<a class="more" href="${base}${testPaths.career}" data-goal="career-article-start">${escFull(career.home.button)} ${arrow(L)}</a></aside>`;
  }
  return '';
}

function writeContentPage(L, sub, opts) {
  if(process.env.LOYALTY_SITE==='1' && ['offer/','privacy/','refund/'].includes(sub))
    opts=require('./src/loyalty/sale').amend(L,sub,opts);
  opts = testGuide.enhance(L, sub, opts);
  if (L.lang === 'ru') {
    const back = testFinder.articleLink(sub, esc);
    if (back) opts = {...opts, content:opts.content + back};
  }
  // The embedded DISC question and the printable questionnaires also serve as test entry pages.
  if (hasTests(L) && (opts.content.includes('id="embedTest"') ||
      Object.values(testPaths).some(p => p !== testPaths.attachment && sub === p + 'pdf/'))) {
    const base = '../'.repeat(sub.split('/').length - 1);
    opts = {...opts, content:opts.content + attachment.recommendation(L, escFull, base, 'attachment-article-start')};
  }
  if (opts.content.includes('class="attachment-card ')) {
    opts = {...opts, css:(opts.css || '') + `
.attachment-card{margin-block:28px 20px;break-inside:avoid}
#app .attachment-card>a{display:grid;align-items:start;justify-content:stretch;font-weight:400;gap:8px;padding:clamp(16px,3vw,24px);background:var(--surface);border:1px solid var(--line-strong);border-radius:16px;text-decoration:none;color:var(--ink);overflow-wrap:anywhere;line-height:1.5;font-size:16px}
#app .attachment-card>a:hover{border-color:var(--ink);text-decoration:none}
#app .attachment-card>a:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.attachment-card strong{display:flex;align-items:center;gap:12px;font-size:1.15em;line-height:1.3}
.attachment-card strong::before{content:"";flex:0 0 42px;height:26px;background:radial-gradient(circle at 30px 13px,#f3ab72d9 12px,transparent 12.5px),radial-gradient(circle at 13px 13px,#70c8ac 12px,transparent 12.5px)}
.attachment-card small{text-wrap:balance;font-size:.9em;color:var(--muted)}
.content .attachment-card .more{justify-self:start;color:inherit;white-space:normal;font-weight:600;margin:0}
@media print{.attachment-card{display:none}}`};
  }
  const references = testReferences(L, sub);
  if (references || ['faq/', 'services/', 'how-reports-are-made/'].includes(sub)) {
    const css = `
.test-links,.career-interest,.free-tests{margin-block:28px;overflow-wrap:anywhere}
.content :is(.test-links,.career-guide,.free-tests) a{color:var(--ink);text-underline-offset:.2em;text-decoration-color:var(--muted)}
.content :is(.test-links,.career-guide,.free-tests) a:hover{text-decoration-color:currentColor}
.content .free-tests li p{margin-block:4px 16px}
.content .free-tests li a{font-weight:600}
.test-links{border-block-start:1px solid var(--line);padding-block-start:6px}
.test-links h2,.career-interest h2{font-size:1.2rem;margin-block:12px}
.test-links ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr));gap:4px 20px}
.test-links li{margin:0;min-width:0}.test-links a,.career-interest .more{display:inline-block;padding-block:6px}
.career-interest .more{white-space:normal}
@media print{.test-links,.career-interest{display:none}}`;
    opts = {...opts, content:opts.content + references, css:(opts.css || '') + css};
  }
  const parentGuide = /^big-five\/([a-z-]+)\/$/.exec(sub)?.[1];
  if (L.content.bigfivePractice && bfPractice.related[parentGuide]) {
    opts = { ...opts, content: opts.content + bfPractice.links(L.content.bigfivePractice, escFull, parentGuide) };
  }
  if (teamGuides.sources.has(sub)) {
    opts = { ...opts, content: opts.content + teamGuides.links(L.content.workshopGuides, '../teams/', escFull, arrow(L)),
      css: (opts.css || '') + teamGuides.linksCss, files: [...(opts.files || []), 'src/team-guides.js'] };
  }
  const t = tFor(L), f = FONTS[L.lang] || FONTS.default;
  const depth = (pathOf(L.lang) + sub).split('/').length - 1, rootRel = depth ? '../'.repeat(depth) : './';
  const base = rootRel + pathOf(L.lang), homeHref = base || './';
  // opts.langs — локали, в которых есть эта страница (по умолчанию все): в остальных языках переключатель ведёт на главную, hreflang на них не ставится
  const own = opts.langs || locales, subOf = x => own.includes(x) ? sub : '';
  const switcher = pageLanguageMenu(L, rootRel, subOf);
  if (Object.values(pathsFor(L)).includes(sub)) {
    opts = {...opts, css:(opts.css || '') + '\n' + testHeaderCss, pageJs:testHeaderJs +
      'window.testHeader.step = ' + JSON.stringify(L.content.bigfive.step) + ';\n' + (opts.pageJs || '')};
  }
  const links = locales.map(x => `<a href="${rootRel + pathOf(x.lang) + subOf(x)}" hreflang="${hl(x.lang)}" lang="${hl(x.lang)}" data-lang="${x.lang}"${x.lang === L.lang ? ' aria-current="page"' : ''}>${flag(x.lang)}<span>${esc(x.name)}</span></a>`).join('');
  // Keep unrelated comparison articles outside the personality test and its checkout.
  const filterNav = html => sub === types.prefix
    ? html.replace(/<a\b[^>]*>[^<]*<\/a>/gi, link => /mbti/i.test(link) ? '' : link)
    : html;
  const navHtml = filterNav(navHtmlFor(L, rootRel, opts.navKey, sub));
  const footHtml = filterNav(footLinks(L, base));
  const pageFiles = [`src/locales/${L.lang}.json`, 'src/page.html', 'build.js'].concat(opts.files || []);
  const updated = contentDate(L.lang + ':' + sub, [opts.title, opts.description, opts.content].concat(opts.testCopy || []).join('\n'), pageFiles), published = lmNew[L.lang + ':' + sub].p;
  const updatedHtml = opts.noDate ? '' : `<p class="updated"><time datetime="${updated}">${esc(t('pages.updated', { date: fmtDate(updated, L) }))}</time></p>`;
  const crumbs = [{ name: L.ui['nav.home'], href: homeHref }].concat(opts.crumbs || []);
  const crumbsHtml = crumbs.map((c, i) => i === crumbs.length - 1 ? `<span aria-current="page">${esc(c.name)}</span>` : `<a href="${c.href}">${esc(c.name)}</a><span>›</span>`).join('');
  const hreflang = own.length < 2 ? '' : own.flatMap(x => hls(x.lang).map(h => `<link rel="alternate" hreflang="${h}" href="${urlOf(x.lang) + sub}">`)).concat(own.includes(def) ? [`<link rel="alternate" hreflang="x-default" href="${siteUrl}/${sub}">`] : []).join('\n');
  const bf = sub.startsWith('big-five/') || sub.startsWith('temperament/');
  const orgId = siteUrl + '/#organization';
  const orgRef = (bf || sub.startsWith(testPaths.anxiety) || sub.startsWith(testPaths.enneagram) || sub.startsWith(testPaths.eq) || sub.startsWith(testPaths.iq)) && opts.article ? { '@id': orgId } : null;
  const ld = JSON.stringify([
    { '@context': 'https://schema.org', '@type': opts.ldType || (opts.article ? 'Article' : 'WebPage'), headline: opts.article ? opts.title : undefined, name: opts.title, description: opts.description, url: urlOf(L.lang) + sub, inLanguage: hl(L.lang),
      ...(opts.application || {}),
      datePublished: opts.article ? (published < updated ? published : updated) : undefined, dateModified: opts.article ? updated : undefined, author: opts.article ? orgRef || { '@type': 'Organization', name: 'DISC Test', url: siteUrl + '/' } : undefined,
      image: opts.article ? (opts.ogImage || `${siteUrl}/og/${L.lang}.png`) : opts.application?.image,
      primaryImageOfPage: !opts.article && opts.ldType !== 'WebApplication' && opts.ogImage ? { '@type': 'ImageObject', url: opts.ogImage, width: 1200, height: 630 } : undefined, publisher: opts.article ? orgRef || { '@type': 'Organization', name: 'DISC Test', url: siteUrl + '/', logo: `${siteUrl}/icon-512.png` } : undefined,
      isPartOf: { '@type': 'WebSite', name: opts.siteName || 'DISC Test', url: siteUrl + '/' } },
    ...(opts.article ? [orgRef ? { ...orgLd(), '@id': orgId } : orgLd()] : []),
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: i === 0 ? urlOf(L.lang) : urlOf(L.lang) + (c.sub || sub) })) }
  ].concat(opts.ldExtra || [])).replace(/</g, '\\u003c');
  const miniL = { lang: L.lang, name: L.name, dir: L.dir, dateLocale: L.dateLocale, ui: Object.fromEntries(Object.entries(L.ui).filter(([k]) => k === 'langLabel' || k === 'root.continue' || k.startsWith('consent.') || (opts.uiKeys && opts.uiKeys.test(k)) || (opts.content.includes('id="embedTest"') && EMBED_UI.test(k)))) };
  Object.assign(miniL.ui, noticeUi(L));
  // opts.bare — самостоятельная страница (лендинг): без шапки сайта (название и выбор языка), пунктов меню, хлебных крошек и подвала; opts.css — стили только этой страницы
  const tpl = !opts.bare ? pageTpl : pageTpl.replace(/\s*<header class="topbar">[\s\S]*?<\/header>/, '').replace(/\s*<footer class="foot">[\s\S]*?<\/footer>/, '')
    .replace(/\s*<nav class="crumbs">__CRUMBS__<\/nav>/, '');
  const socials = socialLinks(L.lang);
  const html = tpl.replace('<meta property="og:type" content="article">', m => (bf || sub.startsWith(testPaths.anxiety) || sub.startsWith(testPaths.enneagram) || sub.startsWith(testPaths.eq) || sub.startsWith(testPaths.iq) || opts.ldType === 'WebApplication' || sub === 'tests/' || sub === 'help/' || opts.ldType === 'AboutPage') && !opts.article ? '<meta property="og:type" content="website">' : m)
    .replace('</head>', () => opts.css ? `<style>${opts.css}</style>\n</head>` : '</head>')
    .replace(/__LANG__/g, hl(L.lang)).replace(/__DIR__/g, L.dir)
    .replace('<meta property="og:image:alt" content="__TITLE__">', m => opts.ogAlt ? '<meta property="og:image:alt" content="'+esc(opts.ogAlt)+'">' : m)
    .replace(/__TITLE__/g, esc(opts.title)).replace(/__DESC__/g, esc(opts.description))
    .replace('__ROBOTS__', opts.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large')
    .replace(/__CANONICAL__/g, urlOf(L.lang) + sub).replace(/__OG_LOCALE__/g, OG_LOCALE[L.lang] || L.lang)
    .replace(/__OG_ALTERNATES__/g, () => own.filter(x => x !== L).map(x => `<meta property="og:locale:alternate" content="${OG_LOCALE[x.lang] || x.lang}">`).join('\n'))
    .replace(/__OG_IMAGE__/g, opts.ogImage || `${siteUrl}/og/${L.lang}.png`).replace(/__HREFLANG__/g, hreflang).replace(/__HEAD_EXTRA__/g, () => opts.localAnswers ? '<meta name="referrer" content="no-referrer"><script src="/delivery-'+L.lang+'.js"></script>' : headExtraFor(L,sub==='pdf/' || sub.startsWith('extended-report/')))
    .replace(/__ROOT_REL__/g, rootRel).replace('__JSON_LD__', () => ld)
    .replace(/__FONTS_HEAD__/g, () => fontsHead(f, L)).replace('__STYLE__', () => styleBlock.replace(/__FONT_HEAD__/g, f.head).replace(/__FONT_BODY__/g, f.body))
    .replace('__FLAG_SPRITE__', () => flagSprite(locales.map(x => x.lang)))
    .replace(/__BRAND__/g, esc(opts.siteName || L.brand)).replace(/__HOME_HREF__/g, homeHref).replace(/__LANG_LABEL__/g, esc(L.ui.langLabel))
    .replace('__LANG_SWITCHER__', () => switcher).replace('__NAV__</nav>', () => navHtml + '</nav>' + mobileTag).replace('__CRUMBS__', () => crumbsHtml).replace('__FOOT_LINKS__', () => footHtml).replace('__MATERIALS__', () => filterNav(materialsHtml(L, base, sub)))
    // **текст** в локали — жирный (с 2026-11-16: «отчёт о команде бесплатно» на «Для организаций» и «Услугах»); экранирование звёздочки не трогает
    .replace('__CONTENT__', () => opts.content.replace(/\*\*([^*<>]+?)\*\*/g, '<b>$1</b>') + updatedHtml)
    .replaceAll('__SELFMIO__', selfmio)
    .replace('__CTA_FLOAT__', () => opts.content.includes('class="cta cta-top') || opts.content.includes('id="embedTest"') ? `<a class="btn ctafloat no-print" id="ctaFloat" href="${homeHref}" data-goal="cta-float">${esc(t('cta.button'))}</a>` : '')
    .replace('__SOCIALS__', () => socials.html)
    .replace('__SOCIAL_CONTAINER__', socials.container).replace('__SOCIAL_ANCHOR__', socials.anchor)
    .replace(/__FOOTER__/g, esc(opts.footer || L.ui.footer))
    .replace(/^ *__FOOT_NOTE__\r?\n/m, () => opts.privacy ? `    <div class="privacy">${esc(opts.privacy)}</div>\n` : '')
    .replace('__LEGAL__', () => (opts.freeTest ? '' : payMethodsHtml(L)) + (sub === 'contact/' ? legalHtml(L) : '') + rightsHtml(L)).replace('__LANG_LINKS__', () => links)
    .replace('__LOCALE_JSON__', () => JSON.stringify(miniL).replace(/</g, '\\u003c'))
    .replace(/__SUBPATH__/g, sub).replace('__PAGE_LANGS_JSON__', () => opts.langs ? JSON.stringify(own.map(x => x.lang)) : 'null')
    .replace('__LANG_PATH_JSON__', () => JSON.stringify(LANG_PATH)).replace('__LANG_META_JSON__', () => JSON.stringify(LANG_META).replace(/</g, '\\u003c'))
    .replace('__COMMON_JS__', () => (sub === 'big-five/' ? bigfiveMailJs + '\n' : '') +
      (sub === 'extended-report/' ? mailClickJs + '\n' : '') +
      // Retain my-result privacy on the full test page, including reload and Back.
      (sub === testPaths.socionics ? "if(dataHash().startsWith('#r=v1.socionics.')) window.DISC_ANALYTICS=window.DISC_VISIT=null;\n" : '') +
      (opts.localAnswers ? commonJs.replace(/  \(function\(\)\{\s+var A = window\.DISC_ANALYTICS[\s\S]*?\n  \}\)\(\);/, '') : opts.disableClickmap ? commonJs.replace('webvisor:true,clickmap:true', 'webvisor:false,clickmap:false') :
       opts.privateInputs ? commonJs.replace('webvisor:true', 'webvisor:false') : commonJs)).replace('__PAGE_JS__', () => (opts.pageJs || '') + contextHelp(L,sub));
  fs.mkdirSync(path.join(OUT, pathOf(L.lang), sub), { recursive: true });
  fs.writeFileSync(path.join(OUT, pathOf(L.lang), sub, 'index.html'), finishMarks(html));
  (writtenSubs[L.lang] = writtenSubs[L.lang] || []).push(sub);
  if (!opts.noindex) pages.push({ lang: L.lang, sub, date: updated, langs: own });
}

for (const L of locales) {
  const t = tFor(L), base0 = pathOf(L.lang);
  // /styles/
  const deadline = L.content.styleExample;
  const comparison = deadline ? `<h2>${escFull(deadline.title)}</h2>` +
    `<div class="tablewrap"><table class="cmp deadline"><thead><tr>${deadline.head.map(h => `<th scope="col">${escFull(h)}</th>`).join('')}</tr></thead>` +
    `<tbody>${KEYS.map(k => `<tr><th scope="row"><a href="#${k.toLowerCase()}">${k}</a></th>` +
      deadline[k].map(text => `<td>${escFull(text)}</td>`).join('') + '</tr>').join('')}</tbody></table></div>` +
    `<p class="small muted">${escFull(deadline.note)} <a href="../profiles/">${escFull(L.content.home.profilesTitle)} ${arrow(L)}</a></p>` : '';
  const stylesContent = `<div class="eyebrow">DISC</div><h1>${t('pages.styles.h1')}</h1><p class="lead">${escFull(t('pages.styles.lead'))}</p>` + ctaTop(t, '../') + comparison +
    `<p class="seealso"><a href="../colors/">${esc(L.ui['nav.colors'])} ${arrow(L)}</a> · <a href="../compatibility/">${esc(L.ui['nav.compat'])} ${arrow(L)}</a> · <a href="../results/">${esc(L.ui['nav.results'])} ${arrow(L)}</a></p>` +
    KEYS.map(k => { const st = L.styles[k], pr = L.profiles[k], b = '../';
      return `<section class="stylefull" id="${k.toLowerCase()}" style="--k:${colorVar(k)}"><h2><span class="k">${k}</span>${escFull(L.keys[k])} · ${escFull(pr.name)}</h2><p class="muted">${escFull(L.short[k])}</p><p>${escFull(pr.summary)}</p>` +
        `<div class="traits">${st.traits.map(x => `<span>${escFull(x)}</span>`).join('')}</div>` + styleSections(L, k, t, true) +
        `<a class="more" href="${b}profiles/${k.toLowerCase()}/">${t('pages.profile.more', { name: escFull(pr.name) })}</a></section>`; }).join('') +
    ctaBlock(L, t, '../') + `<h2>${t('pages.profiles.h1')}</h2><div class="pgrid">${PROFILE_KEYS.map(k => profileCard(L, k, '../')).join('')}</div>`;
  writeContentPage(L, 'styles/', { navKey: 'nav.styles', title: t('pages.styles.title'), description: t('pages.styles.description'), crumbs: [{ name: t('nav.styles') }], content: stylesContent,
    css: deadline ? '.cmp.deadline{min-width:0}.deadline th:first-child{white-space:nowrap;text-align:center}.deadline tbody th{font-size:16px}.deadline a{display:block;padding:7px 3px;color:var(--ink);text-underline-offset:3px}.deadline td{width:44%}@media(max-width:520px){.deadline th,.deadline td{padding:9px 5px;letter-spacing:normal;overflow-wrap:anywhere}.deadline th{font-size:10px}.deadline td{font-size:13px}}' : '' });
  // /profiles/
  const profilesContent = `<div class="eyebrow">DISC</div><h1>${t('pages.profiles.h1')}</h1><p class="lead">${escFull(t('pages.profiles.lead'))}</p>` + ctaTop(t, '../') +
    `<div class="pgrid">${PROFILE_KEYS.map(k => profileCard(L, k, '../')).join('')}</div>` + profilesTable(L, t, '../') + sectionsHtml(L.content.profiles.sections) + ctaBlock(L, t, '../');
  writeContentPage(L, 'profiles/', { navKey: 'nav.profiles', title: t('pages.profiles.title'), description: t('pages.profiles.description'), crumbs: [{ name: t('nav.profiles') }], content: profilesContent });
  // /profiles/<key>/
  for (const key of PROFILE_KEYS) {
    const pr = L.profiles[key], dp = pr.deep, p = key[0], s2 = key[1] || null, b = '../../';
    const content = `<div class="eyebrow">${t('pages.profile.eyebrow', { key })}</div>` +
      `<div class="rhead">${badge(key)}<div class="rtitle"><h1>${escFull(t('pages.profile.h1', { name: pr.name, key: '\u0000' })).replace('\u0000', ltr(key))}</h1><div class="meta">${escFull(s2 ? L.keys[p] + ' + ' + L.keys[s2] : L.keys[p])}</div></div></div>` +
      `<p class="lead">${escFull(pr.summary)}</p>` + embedTest(L, t, b, 'cta.inlineProfile') +
      (fs.existsSync(path.join(ASSETS, 'og', 'profiles', `${L.lang}-${key.toLowerCase()}.png`)) ? ogFigure(`${b}${pathOf(L.lang) ? '../' : ''}og/profiles/${L.lang}-${key.toLowerCase()}.png`,
        `${t('pages.profile.h1', { name: pr.name, key })} · ${s2 ? L.keys[p] + ' + ' + L.keys[s2] : L.keys[p]}`) : '') +
      (() => { const sc = sampleScore(SAMPLE_NET[key]);
        return `<section class="example"><h2>${t('pages.profile.exampleTitle')}</h2><p>${escFull(t('pages.profile.exampleText', { name: pr.name }))}</p>` +
          `<div class="card graphcard"><div class="graph"><h3>${t('report.graphTitle')}</h3>${graphSVG(sc, { net: true }, { label: t('report.graphAria'), colorVar, keys: KEYS })}</div>` +
          `<div><h3>${t('report.statsTitle')}</h3><div class="stats">` + KEYS.map(k => `<div class="stat" style="--k:${colorVar(k)}"><span class="k">${k}</span><span class="nm">${escFull(L.keys[k])}</span><span class="v">${pct(sc.net[k])}%</span><div class="bar"><i style="width:${pct(sc.net[k])}%"></i></div></div>`).join('') + `</div></div></div></section>`; })() +
      // Уникальный текст профиля (profiles.<код>.deep); ведущий и вторичный стиль — кратко, со ссылкой на «Четыре стиля»:
      // полные описания стилей повторялись на четырёх страницах профилей и на /styles/ (аудит 2, п. 4.1)
      (dp ? `<h2>${t('pages.profile.vs')}</h2><p>${escFull(dp.vs)}</p>` : '') +
      `<div class="sections">` + [p].concat(s2 ? [s2] : []).map((k, i) => `<div class="sec kcol" style="--k:${colorVar(k)}"><h3>${escFull(t(i ? 'pages.profile.secondary' : 'pages.profile.primary', { name: L.keys[k], key: k }))}</h3>` +
        `<p>${escFull(i ? t('report.secondaryAddon', { addon: L.addon[k] }) : L.short[k] + '.')}</p><div class="traits">${L.styles[k].traits.map(x => `<span>${escFull(x)}</span>`).join('')}</div>` +
        `<a class="more" href="${b}styles/#${k.toLowerCase()}">${escFull(t('pages.profile.styleMore', { name: L.keys[k], key: k }))} ${arrow(L)}</a></div>`).join('') + `</div>` +
      (dp ? `<h2>${escFull(t('pages.profile.work', { name: pr.name }))}</h2><p>${escFull(dp.work)}</p>` : '') +
      `<h2>${t('pages.profile.careers')}</h2>${ul(pr.careers)}` +
      // анонс сервиса резюме — сразу после подходящих профессий (с 2026-10-24, где есть content.cvPromo)
      (hasCvPromo(L) ? cvPromoHTML({ P: L.content.cvPromo, esc: escFull, href: b + 'cv/', kind: 'profile' }) : '') +
      `<h2>${t('pages.profile.team')}</h2><p>${escFull(pr.team)}</p>` +
      (dp ? `<h2>${escFull(t('pages.profile.lead', { name: pr.name }))}</h2><p>${escFull(dp.lead)}</p>` +
        `<h2>${t('pages.profile.managed')}</h2><p>${escFull(dp.managed)}</p>` +
        `<h2>${t('pages.profile.pressure')}</h2><p>${escFull(dp.pressure)}</p>` +
        `<h2>${t('pages.profile.develop')}</h2>${ul(dp.develop)}` : '') +
      `<h2>${t('pages.profile.with')}</h2><div class="sections">` + KEYS.map(k => `<div class="sec kcol" style="--k:${colorVar(k)}"><h3>${escFull(t('pages.profile.withKey', { name: L.keys[k], key: k }))}</h3><p>${escFull(pr.with[k])}</p></div>`).join('') + `</div>` +
      (dp ? `<h2>${t('pages.profile.agree')}</h2><p>${escFull(dp.agree)}</p><h2>${t('pages.profile.example')}</h2><p>${escFull(dp.example)}</p>` : '') +
      `<p class="seealso"><a href="${b}compatibility/">${escFull(t('pages.profile.compatLink'))}</a></p>` +
      ctaBlock(L, t, b) +
      // похожие профили — карточки с описанием (обратный порядок букв и профили с тем же ведущим стилем), остальные — только названия
      `<h2>${t('pages.profile.related')}</h2><div class="pgrid">${related(key).map(k => profileCard(L, k, b)).join('')}</div>` +
      `<h2>${t('pages.profile.others')}</h2><p class="chips">${PROFILE_KEYS.filter(k => k !== key && !related(key).includes(k)).map(k => `<a href="${b}profiles/${k.toLowerCase()}/">${badge(k, 'pill')} ${escFull(L.profiles[k].name)}</a>`).join('')}</p>`;
    writeContentPage(L, `profiles/${key.toLowerCase()}/`, { navKey: 'nav.profiles', title: t('pages.profile.title', { name: pr.name, key }),
      // в конце — призыв пройти тест: description видна в выдаче и в карточке ссылки в соцсетях (Facebook и LinkedIn берут текст только оттуда)
      // своё описание профиля (profiles.<код>.metaDesc) + призыв; шаблон из summary давал два двоеточия и обрыв на полуслове (аудит 3, п. 2)
      description: profileDesc(L, key, t),
      crumbs: [{ name: t('nav.profiles'), href: '../', sub: 'profiles/' }, { name: pr.name }], content,
      // пришли по ссылке с ?ref= (прежние ссылки «Поделиться типом» с экрана результата; блок убран 2026-10-21, ссылки уже разосланы) — вверху баннер-приглашение пройти тест
      pageJs: `if(/[?&]ref=/.test(location.search)){ var inv = document.createElement('aside'); inv.className = 'cta invite'; inv.innerHTML = ${jsStr(
        `<div><h2>${escFull(t('invite.title', { name: pr.name }))}</h2><p>${escFull(t('invite.text'))}</p></div><a class="btn" href="${b}">${escFull(t('cta.button'))}</a>`)};` +
        `inv.querySelector('a').addEventListener('click', function(){ if(window.discTrack) window.discTrack('invite'); });` +
        `var m = $('main.content'); m.insertBefore(inv, m.firstChild); var ct = $('.cta-top') || $('#embedTest'); if(ct) ct.remove(); if(window.discTrack) window.discTrack('invite-view'); }`,
      ogImage: fs.existsSync(path.join(ASSETS, 'og', 'profiles', `${L.lang}-${key.toLowerCase()}.png`)) ? `${siteUrl}/og/profiles/${L.lang}-${key.toLowerCase()}.png` : null });
  }
}

// ---------- Текстовые страницы: что такое DISC, FAQ, о проекте, конфиденциальность ----------
const tableHtml = tb => `<div class="tablewrap"><table class="cmp"><thead><tr>${tb.head.map(h => `<th>${escFull(h)}</th>`).join('')}</tr></thead><tbody>${tb.rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${escFull(c)}</td>` : `<th scope="row">${escFull(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB';
const paperForm = require('./src/paper-form');
const aboutPage = require('./src/about');
const paperFiles = require('./src/paper-files.json');
const cabinetMaterials = {};
const pdfInfo = code => paperFiles['disc-test-' + code + '.pdf'];
for (const L of locales) {
  const t = tFor(L), C = L.content;
  teamGuides.slugs.forEach((slug, index) => {
    const {title, description} = C.workshopGuides.articles[index];
    writeContentPage(L, 'teams/' + slug + '/', {
      title, description, article: true, navKey: 'nav.teams',
      crumbs: [{ name: t('nav.teams'), href: '../', sub: 'teams/' }, { name: title }],
      content: teamGuides.render(C.workshopGuides, index, escFull, arrow(L)),
      css: teamGuides.css, files: ['src/team-guides.js']
    });
  });
  const workshopLinks = hasWorkshop(L) ? workshopPage.links(L, escFull, arrow(L)) : {};
  const seeAlso = (base, cur) => `<p class="seealso">${MATERIALS.filter(([k]) => k !== cur).map(([k, sub]) => `<a href="${base + sub}">${esc(L.ui[k])} ${arrow(L)}</a>`).join(' · ')}</p>`;
  // Keep the DISC test and its primary action first. The destination page view
  // identifies a cross-topic visit without adding tracking parameters to URLs.
  const relatedBigFive = slug => {
    const article = C.bigfive?.articles?.find(a => a.slug === slug);
    return article ? `<p class="seealso"><a href="../big-five/${slug}/">${escFull(article.h1)} ${arrow(L)}</a></p>` : '';
  };
  const d = C.disc;
  writeContentPage(L, 'disc/', { navKey: 'nav.disc', article: true, title: d.title, description: d.description, crumbs: [{ name: t('nav.disc') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(d.h1)}</h1><p class="lead">${escFull(d.lead)}</p>` + embedTest(L, t, '../') + sectionsHtml(d.sections) + sourcesHtml(L, t) + ctaBlock(L, t, '../') + relatedBigFive('disc') + seeAlso('../', 'nav.disc'),
    ldExtra: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: d.sourcesTitle, itemListElement: SOURCES.map((sc, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'CreativeWork', name: sc.text, url: sc.url } })) }] });
  // Keep the free tests separate from paid reports and group services.
  const freeTests = (explain = false) => {
    if (!C.temperament || !hasTests(L)) return '';
    const items = testCatalog(C,L).items.concat(anxiety.card(L),ennea.card(L),types.card(L),soc.card(L)).map(it =>
      `<li><a href="../${pathsFor(L)[it.test]}">${escFull(it.name)}</a>${explain ? `<p>${escFull(it.text)}</p>` : ''}</li>`).join('');
    return `<section class="free-tests"><h2><a href="../tests/">${escFull(t('nav.tests'))}</a></h2>` +
      `<p>${escFull(C.temperament.facts[2])}</p><ul>${items}</ul></section>`;
  };
  const atDoc = C.attachment && attachmentDocument(L);
  const f = C.faq;
  const faqItems = atDoc ? f.items.concat({q:atDoc.name+' · '+atDoc.ui.q1,a:atDoc.ui.a1}) : f.items;
  writeContentPage(L, 'faq/', { navKey: 'nav.faq', title: f.title, description: f.description, crumbs: [{ name: t('nav.faq') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(f.h1)}</h1><p class="lead">${escFull(f.lead)}</p>` + ctaTop(t, '../') + faqItems.map(it => `<h2>${escFull(it.q)}</h2><p>${escFull(it.a).replace('{pdf}', `<a href="../pdf/">${escFull(t('nav.pdf'))}</a>`)}</p>`).join('') + ctaBlock(L, t, '../') + freeTests(true) + seeAlso('../', 'nav.faq'),
    ldExtra: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqItems.map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a.replace('{pdf}', t('nav.pdf')) } })) }] });
  writeContentPage(L, 'about/', aboutPage(L, {
    groups: navigationGroups(L), testPaths, labels: navLabels[L.lang], languageCount: cfg.languages.length,
    root: relRoot(L, 'about/'), icon: navigation.icon, esc: escFull, feedbackEmail
  }));
  // /how-reports-are-made/ — «Как готовятся отчёты»: тексты отчётов написал ИИ по правилам редакции, расчёт и сборку делает программа, правила и
  // проверка — за человеком. Утверждения страницы описывают то, как отчёты готовятся на самом деле (сборщик расширенного отчёта, расчёт на сайте):
  // после смены порядка подготовки отчётов текст страницы править вместе с ним. {results}, {contact}, {privacy} — ссылки, {price} — цена услуги
  if (hasHowMade(L)) {
    const hm = withPrice(L, C.howMade), rich = str => escFull(str).replace(/&lt;(\/?)b&gt;/g, '<$1b>'), link = (sub2, text) => `<a href="../${sub2}">${escFull(text)}</a>`;
    const names = { results: t('nav.results'), contact: t('nav.contact'), privacy: t('nav.privacy') };
    const links = { results: link('results/', names.results), contact: feedbackEmail ? link('contact/', names.contact) : escFull(names.contact), privacy: link('privacy/', names.privacy) };
    const fillLinks = html => html.replace(/\{(\w+)\}/g, (m, k) => k in links ? links[k] : m), plain = str => String(str).replace(/<\/?b>/g, '').replace(/\{(\w+)\}/g, (m, k) => k in names ? names[k] : m);
    const more = [hasProduct(L) ? ['extended-report/', C.product.h1] : null, ['results/', names.results], ['about/', t('nav.about')]].filter(Boolean);
    writeContentPage(L, HOWMADE_SUB, { navKey: 'nav.howMade', langs: locales.filter(hasHowMade), title: hm.title, description: hm.description, crumbs: [{ name: t('nav.howMade') }],
      content: fillLinks(`<div class="eyebrow">DISC</div><h1>${escFull(hm.h1)}</h1><p class="lead">${escFull(hm.lead)}</p>` +
        `<ul class="xfacts">${hm.facts.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
        `<h2>${escFull(hm.stepsTitle)}</h2><ol>${hm.steps.map(x => `<li>${rich(x)}</li>`).join('')}</ol>` + sectionsHtml(hm.sections) + (hm.pair && hasPair(L) ? sectionsHtml([hm.pair]) : '') + (hm.bigfive && hasBfBuy(L) ? sectionsHtml([{...hm.bigfive,h:bfCatalog[L.lang].standardName+' / '+bfCatalog[L.lang].premiumName}]) : '') +
        (C.careerTest && hm.careerMethod ? sectionsHtml([{h:C.careerTest.report.name,p:[hm.careerMethod]}]) +
          `<p class="seealso career-guide">${link(testPaths.career,C.careerTest.name)} · ${link(testPaths.career+'report/',C.careerTest.report.name)}</p>` : '') +
        (atDoc ? sectionsHtml([{id:'attachment', h:atDoc.h,
          p:[atDoc.method,atDoc.ui.calc,atDoc.ui.pilot,atDoc.order,atDoc.ui.focus]}])+attachmentLinks(atDoc) : '') +
        `<h2>${escFull(hm.benefitsTitle)}</h2><div class="hmgrid">${hm.benefits.map(b => `<div><h3>${escFull(b.h)}</h3><p>${escFull(b.p)}</p></div>`).join('')}</div>` +
        `<h2>${escFull(hm.limitsTitle)}</h2><ul>${hm.limits.map(x => `<li>${rich(x)}</li>`).join('')}</ul>` +
        `<h2>${escFull(hm.faqTitle)}</h2>` + hm.faq.map(it => `<h3 class="xq">${escFull(it.q)}</h3><p>${escFull(it.a)}</p>`).join('')) + ctaBlock(L, t, '../') +
        `<p class="seealso">${more.map(([sub2, name]) => `<a href="../${sub2}">${escFull(name)} ${arrow(L)}</a>`).join(' · ')}</p>`,
      ldExtra: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: hm.faq.map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: plain(it.a) } })) }] });
  }
  // content.privacy.purchase — раздел о данных покупателя платной услуги: есть только в языках с офертой (сейчас — русский), встаёт перед «Как удалить данные»
  const pv = C.privacy, pvSecs = pv.purchase && hasOffer(L) ? pv.sections.slice(0, 4).concat([pv.purchase], pv.sections.slice(4)) : pv.sections;
  if (!pdOn) writeContentPage(L, 'privacy/', { navKey: 'nav.privacy', title: pv.title, description: pv.description, crumbs: [{ name: t('nav.privacy') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(pv.h1)}</h1>` + sectionsHtml(pvSecs).replace(/\{email\}/g, feedbackEmail ? `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>` : '—')
      .replace(/\{offer\}/g, () => hasOffer(L) ? `<a href="../offer/">${escFull(C.offer.linkText)}</a>` : '') });
  // Новая редакция (pdConsent): content.policy — те же разделы на всех языках; policy.purchase (данные покупателя) встаёт перед «Ваши права»
  // в языках с офертой; policy.legal — полный текст политики по статье 18.1 закона № 152-ФЗ, только в русской версии.
  // /consent/ — согласие на обработку персональных данных отдельным документом (на него ведёт галочка в формах); в индекс не идёт.
  else {
    const po = C.policy, cd = C.consentDoc, poSecs = po.purchase && hasOffer(L) ? po.sections.slice(0, 6).concat([policyPurchase(L)], po.sections.slice(6)) : po.sections;
    if (atDoc) {
      const purchase = poSecs.findIndex(s=>s.h===po.purchase?.h);
      const paragraphs = [atDoc.ui.private];
      if (purchase!==-1) paragraphs.push(atDoc.ui.policy,atDoc.retention);
      poSecs.splice(purchase===-1 ? 2 : purchase+1, 0, {id:'attachment',h:atDoc.name,p:paragraphs});
    }
    const pdFill = (html, version) => html.replace(/\{email\}/g, feedbackEmail ? `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>` : '—')
      .replace(/\{contact\}/g, feedbackEmail ? `<a href="../contact/">${escFull(t('nav.contact'))}</a>` : escFull(t('nav.contact')))
      .replace(/\{owner\}/g, escFull(pdOwner(L))).replace(/\{date\}/g, escFull(pdDate(L, version)))
      .replace(/\{consent\}/g, `<a href="../consent/">${escFull(t('pd.consentLink'))}</a>`).replace(/\{privacy\}/g, `<a href="../privacy/">${escFull(t('nav.privacy'))}</a>`)
      .replace(/\{offer\}/g, () => hasOffer(L) ? `<a href="../offer/">${escFull(C.offer.linkText)}</a>` : '')
      .replace(/\s*\{reset\}/g, cfg.yandexMetrikaId && analyticsMode(L) === 'optin' ? ` <button class="link" type="button" id="cookieReset">${escFull(t('pd.cookieChange'))}</button>` : '');
    writeContentPage(L, 'privacy/', { navKey: 'nav.privacy', title: po.title, description: po.description, crumbs: [{ name: t('nav.privacy') }],
      content: pdFill(`<div class="eyebrow">DISC</div><h1>${escFull(po.h1)}</h1><p class="lead">${escFull(po.lead)}</p>` + sectionsHtml(poSecs) +
        (po.legal ? `<h2 id="full">${escFull(po.legal.h1)}</h2>` + po.legal.sections.map(sec => `<h3 style="font-size:15px;text-transform:none;letter-spacing:0;color:var(--ink);margin:20px 0 6px">${escFull(sec.h)}</h3>` + sec.p.map(par => `<p>${escFull(par)}</p>`).join('')).join('') : ''), consentVersion(L,cfg.policyVersion || pdVersion)),
      // «Изменить выбор cookie»: отметка о выборе стирается, после перезагрузки уведомление спрашивает заново, счётчик без согласия не загружается
      pageJs: `(function(){ var b = $('#cookieReset'); if(b) b.addEventListener('click', function(){ try{ localStorage.removeItem('disc.consent'); }catch(e){} location.reload(); }); })();` });
    writeContentPage(L, 'consent/', { noindex: true, noDate: true, title: cd.title, description: cd.description, crumbs: [{ name: t('nav.privacy'), href: '../privacy/', sub: 'privacy/' }, { name: cd.h1 }],
      content: pdFill(`<div class="eyebrow">DISC</div><h1>${escFull(cd.h1)}</h1><p class="lead">${escFull(cd.lead)}</p>` + sectionsHtml(cd.sections) + `<p class="small muted">${escFull(cd.edition)}</p>`) });
  }
  // /results/ — расшифровка результатов: текст + три примера графика (DI, SC, сбалансированный)
  const rs = C.results, exNet = { D: 4, I: 2, S: -2, C: -4 };
  const exampleHtml = ex => { const key = ex.key, sc = sampleScore(key === 'flat' ? exNet : SAMPLE_NET[key]);
    const title = key === 'flat' ? t('pages.results.flatTitle') : `${L.profiles[key].name} (${key})`;
    return `<div class="example card"><h3>${escFull(title)}</h3><div class="graph">${graphSVG(sc, { net: true }, { label: t('report.graphAria'), colorVar, keys: KEYS })}</div><div class="stats">` +
      KEYS.map(k => `<div class="stat" style="--k:${colorVar(k)}"><span class="k">${k}</span><span class="nm">${escFull(L.keys[k])}</span><span class="v">${pct(sc.net[k])}%</span><div class="bar"><i style="width:${pct(sc.net[k])}%"></i></div></div>`).join('') +
      `</div><p>${escFull(ex.text)}</p>` + (key !== 'flat' ? `<a class="more" href="../profiles/${key.toLowerCase()}/">${t('pages.profile.more', { name: escFull(L.profiles[key].name) })}</a>` : '') + `</div>`; };
  const resultLinks = rs.graphLink ? `<p class="chips"><a href="#graph">${escFull(rs.graphLink)}</a>` +
    `<a href="../profiles/">${escFull(rs.profilesLink)} ${arrow(L)}</a></p>` : '';
  writeContentPage(L, 'results/', { navKey: 'nav.results', article: true, title: rs.title, description: rs.description, crumbs: [{ name: t('nav.results') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(rs.h1)}</h1><p class="lead">${escFull(rs.lead)}</p>` + resultLinks + embedTest(L, t, '../', 'cta.inlineResults') + sectionsHtml(rs.sections.slice(0, 3)) +
      `<div class="examples">${rs.examples.map(exampleHtml).join('')}</div>` + sectionsHtml(rs.sections.slice(3)) + ctaBlock(L, t, '../') + relatedBigFive('results') + seeAlso('../', 'nav.results') });
  // /colors/ — DISC по цветам: четыре цветные карточки, подробный разбор каждого цвета, текст и свой призыв «Узнать свой цвет»
  const co = C.colors;
  // Схема четырёх цветов картинкой (docs/img/disc-colors-<язык>.svg) для Google Картинок: D слева вверху, I справа, S справа внизу,
  // C слева внизу, как в круге DISC. Шрифт системный: в <img> веб-шрифты страницы недоступны (аудит 3, п. 10)
  const xmlEsc = x => String(x).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const QUAD = { D: [0, 0, '#C9453D', '#fff'], I: [1, 0, '#D6961F', '#1B2027'], S: [1, 1, '#3A9A69', '#fff'], C: [0, 1, '#3B6FB6', '#fff'] };
  const colorsSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"${L.dir === 'rtl' ? ' direction="rtl"' : ''}><title>${xmlEsc(co.h1)}</title>` +
    `<rect width="1200" height="630" fill="#F3F4F6"/>` + KEYS.map(k => { const [cx, cy, bg, ink] = QUAD[k], x = 24 + cx * 588, y = 24 + cy * 303, mx = x + 282;
      return `<rect x="${x}" y="${y}" width="564" height="279" rx="22" fill="${bg}"/>` +
        `<text x="${mx}" y="${y + 128}" text-anchor="middle" fill="${ink}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="108" direction="ltr">${k}</text>` +
        `<text x="${mx}" y="${y + 196}" text-anchor="middle" fill="${ink}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif" font-weight="700" font-size="40">${xmlEsc(co.colors[k].name)}</text>` +
        `<text x="${mx}" y="${y + 240}" text-anchor="middle" fill="${ink}" fill-opacity=".85" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif" font-size="28">${xmlEsc(L.keys[k])}</text>`; }).join('') + `</svg>\n`;
  fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'img', `disc-colors-${L.lang}.svg`), colorsSvg);
  const colorType = k => { const c = co.colors[k];
    return `<section class="colortype" id="type-${k.toLowerCase()}" style="--k:${colorVar(k)}"><h2><span class="k">${k}</span>${escFull(c.h)}</h2>` +
      `<h3>${escFull(co.labels.signs)}</h3>${ul(c.signs)}<h3>${escFull(co.labels.blind)}</h3><p>${escFull(c.blind)}</p><h3>${escFull(co.labels.talk)}</h3>${ul(c.talk)}` +
      `<a class="more" href="../profiles/${k.toLowerCase()}/">${t('pages.profile.more', { name: escFull(L.profiles[k].name) })}</a></section>`; };
  const colorLinks = co.jumpLabel ? `<nav class="chips colorlinks" aria-label="${escFull(co.jumpLabel)}">` +
    KEYS.map(k => `<a href="#type-${k.toLowerCase()}"><i aria-hidden="true" style="background:${colorVar(k)}"></i>${k} · ${escFull(co.colors[k].name)}</a>`).join('') + '</nav>' : '';
  writeContentPage(L, 'colors/', { navKey: 'nav.colors', article: true, title: co.title, description: co.description, crumbs: [{ name: t('nav.colors') }],
    css: colorLinks ? '.colorlinks i{height:10px;width:10px;border-radius:50%;align-self:center}.colorlinks a{min-height:40px;align-items:center}@media(max-width:520px){.colorlinks a{flex:1 1 43%;padding:6px 9px}}' : '',
    content: `<div class="eyebrow">DISC</div><h1>${escFull(co.h1)}</h1><p class="lead">${escFull(co.lead)}</p>` + colorLinks + embedTest(L, t, '../', 'cta.inlineColors') + `<div class="colorgrid">` +
      KEYS.map(k => { const c = co.colors[k]; return `<section class="colorcard" id="${k.toLowerCase()}" style="--k:${colorVar(k)}"><div class="swatch">${k}</div><h2>${escFull(c.name)}</h2><p class="muted">${escFull(c.tagline)}</p><p>${escFull(c.text)}</p><div class="traits">${L.styles[k].traits.map(x => `<span>${escFull(x)}</span>`).join('')}</div><a class="more" href="#type-${k.toLowerCase()}">${escFull(c.h)} ↓</a></section>`; }).join('') +
      `</div>` + `<aside class="cta"><div><h2>${escFull(co.cta.title)}</h2><p>${escFull(co.cta.text)}</p></div><a class="btn" href="../" data-goal="cta-bottom">${escFull(co.cta.button)}</a></aside>` +
      KEYS.map(colorType).join('') + `<figure class="ogfig"><img src="${relRoot(L, 'colors/')}img/disc-colors-${L.lang}.svg" width="1200" height="630" alt="${escFull(co.h1)}" loading="lazy" decoding="async"></figure>` + sectionsHtml(co.sections) +
      `<aside class="cta"><div><h2>${escFull(co.cta.title)}</h2><p>${escFull(co.cta.text)}</p></div><a class="btn" href="../" data-goal="cta-bottom">${escFull(co.cta.button)}</a></aside>` + relatedBigFive('disc') + seeAlso('../', 'nav.colors') });
  // /compatibility/ — матрица пар и 10 страниц пар стилей
  const cp = C.compatibility;
  const pairNames = k => k[0] === k[1] ? { a: k[0], b: k[1] } : { a: L.keys[k[0]], b: L.keys[k[1]] };
  const pairCard = (k, base) => { const nm = pairNames(k);
    return `<a class="pcard" href="${base}${pairSlug(k)}/">${badge(k)}<span><strong>${escFull(nm.a)} + ${escFull(nm.b)}</strong><small>${k[0] === k[1] ? escFull(L.keys[k[0]]) : ltr(k[0] + ' · ' + k[1])}</small><p>${escFull(truncate(cp.pairs[k].summary, 110))}</p></span></a>`; };
  const matrix = `<h2>${t('pages.compat.matrix')}</h2><div class="tablewrap plain"><table class="matrix"><thead><tr><th></th>${KEYS.map(k => `<th style="color:${colorVar(k)}">${k}</th>`).join('')}</tr></thead><tbody>` +
    KEYS.map(a => `<tr><th style="color:${colorVar(a)}">${a}</th>` + KEYS.map(b => { const k = KEYS.indexOf(a) <= KEYS.indexOf(b) ? a + b : b + a;
      return `<td><a href="./${pairSlug(k)}/" style="--kp:${colorVar(k[0])};--ks:${colorVar(k[1])}" aria-label="${escFull(t('pages.compat.pairLink', { a: L.keys[k[0]], b: L.keys[k[1]] }))}"><b>${k[0]}</b><i>${k[1]}</i></a></td>`; }).join('') + `</tr>`).join('') + `</tbody></table></div>`;
  writeContentPage(L, 'compatibility/', { navKey: 'nav.compat', article: true, title: cp.title, description: cp.description, crumbs: [{ name: t('nav.compat') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(cp.h1)}</h1><p class="lead">${escFull(cp.lead)}</p>` + ctaTop(t, '../', 'cta.inlinePair') + matrix + `<div class="pgrid">${PAIRS.map(k => pairCard(k, './')).join('')}</div>` +
      sectionsHtml(cp.sections) + ctaBlock(L, t, '../') + relatedBigFive('relationships') + seeAlso('../', 'nav.compat') });
  for (const k of PAIRS) {
    const a = k[0], b2 = k[1], pr = cp.pairs[k], names = pairNames(k), base = '../../';
    const content = `<div class="eyebrow">${t('nav.compat')} · ${ltr(a + ' + ' + b2)}</div>` +
      `<div class="rhead">${badge(k)}<div class="rtitle"><h1>${escFull(t('pages.compat.h1', names))}</h1><div class="meta">${ltr(a + ' · ' + b2)}</div></div></div>` +
      `<p class="lead">${escFull(pr.summary)}</p><p>${escFull(pr.text)}</p>` + ctaTop(t, base, 'cta.inlinePair') +
      (fs.existsSync(path.join(ASSETS, 'og', 'pairs', `${L.lang}-${pairSlug(k)}.png`)) ? ogFigure(`${base}${pathOf(L.lang) ? '../' : ''}og/pairs/${L.lang}-${pairSlug(k)}.png`, t('pages.compat.h1', names)) : '') +
      // H2 над карточками «Что объединяет / Где трения / Советы»: раньше после H1 сразу шли H3 (аудит 3, п. 12)
      `<h2>${escFull(t('pages.compat.together'))}</h2><div class="sections"><div class="sec"><h3>${t('pages.compat.common')}</h3>${ul(pr.common)}</div><div class="sec"><h3>${t('pages.compat.friction')}</h3>${ul(pr.friction)}</div>` +
      Object.keys(pr.tips).map(s => `<div class="sec kcol" style="--k:${colorVar(s)}"><h3>${escFull(t('pages.compat.tips', { name: L.keys[s], key: s }))}</h3>${ul(pr.tips[s])}</div>`).join('') + `</div>` +
      // свой текст пары (pairs.<код>.deep): руководитель и подчинённый в обе стороны, совещания, конфликт, вне работы, правила
      (pr.deep ? `<h2>${escFull(t('pages.compat.lead', { a, b: b2 }))}</h2><p>${escFull(pr.deep.lead)}</p>` +
        (pr.deep.leadRev ? `<h2>${escFull(t('pages.compat.lead', { a: b2, b: a }))}</h2><p>${escFull(pr.deep.leadRev)}</p>` : '') +
        `<h2>${t('pages.compat.meeting')}</h2><p>${escFull(pr.deep.meeting)}</p><h2>${t('pages.compat.conflict')}</h2><p>${escFull(pr.deep.conflict)}</p>` +
        `<h2>${t('pages.compat.life')}</h2><p>${escFull(pr.deep.life)}</p><h2>${t('pages.compat.rules')}</h2>${listHtml('ol', pr.deep.rules)}` : '') +
      // отчёт «DISC на двоих» (hasPair, с 2026-11-14, по просьбе заказчика; content.pair.compat — только русская версия): описание подходит любой
      // паре с такими ведущими стилями, отчёт — о вас двоих. Кнопка — на «Пригласить» страницы /pair/ (свой результат она берёт из disc.last)
      (hasPair(L) && C.pair.compat ? (PC => `<aside class="pcpair"><div class="eyebrow">${escFull(PC.eyebrow)}</div><h2>${escFull(PC.title)}</h2>` +
        `<p>${escFull((a === b2 ? PC.textSame : PC.text).replace('{a}', a).replace('{b}', b2))} ${escFull(PC.more)}</p><p class="small muted">${escFull(PC.note.replace('{price}', fmtPrice(L, pairPrice(L).price)))}</p>` +
        `<p class="pcpair-btns"><a class="btn" href="${base}pair/#invite" data-goal="pair-compat">${escFull(PC.button)}</a><a class="more" href="${base}pair/">${escFull(PC.link)} ${arrow(L)}</a></p></aside>`)(C.pair.compat) : '') +
      `<p class="seealso">${[...new Set([a, b2])].map(s => `<a href="${base}profiles/${s.toLowerCase()}/">${t('pages.profile.more', { name: escFull(L.profiles[s].name) })}</a>`).join(' · ')}</p>` +
      ctaBlock(L, t, base) + `<h2>${t('pages.compat.other')}</h2><p class="chips">${PAIRS.filter(x => x !== k).map(x => { const n2 = pairNames(x); return `<a href="../${pairSlug(x)}/">${badge(x, 'pill')} ${escFull(n2.a)} + ${escFull(n2.b)}</a>`; }).join('')}</p>`;
    writeContentPage(L, `compatibility/${pairSlug(k)}/`, { navKey: 'nav.compat', article: true, title: t('pages.compat.title', names), description: truncDesc(L, t('pages.compat.description', names)),
      crumbs: [{ name: t('nav.compat'), href: '../', sub: 'compatibility/' }, { name: a + b2 }], content,
      css: hasPair(L) && C.pair.compat ? `.pcpair{border:2px solid var(--ink);border-radius:14px;padding:20px 22px;margin:30px 0}.pcpair h2{margin-top:4px}` +
        `.pcpair-btns{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;margin-bottom:0}@media (max-width:640px){.pcpair{padding:16px}}` : undefined,
      ogImage: fs.existsSync(path.join(ASSETS, 'og', 'pairs', `${L.lang}-${pairSlug(k)}.png`)) ? `${siteUrl}/og/pairs/${L.lang}-${pairSlug(k)}.png` : null });
  }
  // /teams/ — DISC для команды и HR
  const tm = C.teams;
  const feedback = tm.feedbackTitle ? `<h2 id="feedback">${escFull(tm.feedbackTitle)}</h2><p>${escFull(tm.feedbackIntro)}</p>` +
    `<ul>${KEYS.map(k => `<li><strong>${k}</strong> ${escFull(tm['feedback' + k])}</li>`).join('')}</ul>` : '';
  const offline = C.pdf.exerciseLink ? `<p>${escFull(C.pdf.offline)} <a href="../pdf/#workshop">${escFull(C.pdf.exerciseLink)} ${arrow(L)}</a></p>` : '';
  writeContentPage(L, 'teams/', { navKey: 'nav.teams', article: true, title: tm.title, description: tm.description, crumbs: [{ name: t('nav.teams') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(tm.h1)}</h1><p class="lead">${escFull(tm.lead)}</p>` + ctaTop(t, '../') + feedback + (hasWorkshop(L) ? workshopLinks.teaser : '') + (C.group ? sectionsHtml(tm.sections.slice(0, 3)) + (workshopLinks.mapLink || '') + offline + `<p class="seealso">${escFull(C.group.teamsLink)} <a href="../group/">${escFull(C.group.h1)} ${arrow(L)}</a></p>` + sectionsHtml(tm.sections.slice(3)) : sectionsHtml(tm.sections)) +
      (hasBusiness(L) ? `<p class="seealso"><a href="../business/">${escFull(C.business.h1)}${bizSep(L)}${escFull(bizLower(L, C.business.packsTitle))} ${arrow(L)}</a></p>` : '') +
      ctaBlock(L, t, '../') + relatedBigFive('work') + seeAlso('../', 'nav.teams') });
  // /group/ — провести тест в группе (с 2026-10-26, по разбору источников: большинство прохождений — по ссылке, которую ведущий разослал группе):
  // готовый текст приглашения, ссылка с меткой ?ref=group и QR-код, как собрать результаты в панели администратора (#admin), материалы для занятия.
  // Тексты — content.group; кнопки «Скопировать» — скрипт страницы (цель group-copy); QR — src/qr.js при сборке
  if (C.group) {
    const G = C.group, gLink = urlOf(L.lang) + '?ref=group';
    const gInvite = G.invite.replace('{link}', gLink).replace('{share}', t('share.profile')).replace('{copy}', t('share.copyLink'));
    if (!qrLib) { qrLib = {}; vm.createContext(qrLib); vm.runInContext(fs.readFileSync(path.join(__dirname, 'src', 'qr.js'), 'utf8'), qrLib); }
    const gQr = qrLib.qrSVG(gLink, { label: G.qrAlt });
    const gMore = { kit: hasKit(L) ? `<a href="../kit/">${escFull(C.kit.h1)}</a>` : '', pdf: `<a href="../pdf/">${escFull(t('nav.pdf'))}</a>`,
      teams: `<a href="../teams/">${escFull(t('nav.teams'))}</a>`, business: hasBusiness(L) ? `<a href="../business/">${escFull(C.business.h1)}</a>` : '' };
    const gItems = G.more.map(x => { const k = (/^\{(\w+)\}/.exec(x) || [])[1]; return k && gMore[k] ? escFull(x).replace('{' + k + '}', gMore[k]) : ''; }).filter(Boolean);
    writeContentPage(L, 'group/', { navKey: 'nav.teams', langs: locales.filter(x => x.content.group), title: G.title, description: G.description, crumbs: [{ name: t('nav.teams'), href: '../teams/', sub: 'teams/' }, { name: G.h1.replace(/\u00a0/g, ' ').replace(/\u2060/g, '') }],
      content: `<div class="eyebrow">DISC</div><h1>${escFull(G.h1)}</h1><p class="lead">${escFull(G.lead)}</p>` +
        `<ul class="xfacts">${G.facts.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
        (hasWorkshop(L) ? workshopLinks.teaser : '') +
        `<h2>${escFull(G.inviteTitle)}</h2><p>${escFull(G.inviteLead)}</p>` +
        `<div class="ginvite" id="gInvite">${escFull(gInvite)}</div>` +
        `<p><button class="btn" type="button" data-copy="invite">${escFull(G.copyText)}</button></p>` +
        `<h2>${escFull(G.linkTitle)}</h2><p>${escFull(G.linkLead)}</p>` +
        `<div class="glink"><input type="text" dir="ltr" readonly value="${escFull(gLink)}" aria-label="${escFull(G.linkTitle)}" id="gLink"><button class="btn secondary" type="button" data-copy="link">${escFull(G.copyLink)}</button></div>` +
        `<div class="gqr">${gQr}<p><a href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(gQr)}" download="disc-test-qr.svg" data-goal-copy="qr">${escFull(G.qrDownload)}</a></p></div>` +
        offline + `<h2>${escFull(G.collectTitle)}</h2><ol>${G.collect.map(x => `<li>${escFull(x).replace('{admin}', `<a href="../#admin">${escFull(G.adminLink)}</a>`)}</li>`).join('')}</ol>` +
        `<h2>${escFull(G.rulesTitle)}</h2>` + listHtml('ul', G.rules) +
        `<h2>${escFull(G.moreTitle)}</h2><ul>${gItems.map(x => `<li>${x}</li>`).join('')}</ul>` + (workshopLinks.mapLink || ''),
      css: `.ginvite{white-space:pre-line;background:var(--soft);border-radius:12px;padding:16px 18px;margin:0 0 12px}` +
        `.glink{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 16px}.glink input{flex:1 1 220px;min-width:0;font:inherit;padding:10px 12px;border-radius:10px;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink)}` +
        `.gqr{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.gqr svg{width:160px;height:160px;border-radius:8px}.gqr p{margin:0}`,
      pageJs: `(function(){ var T = ${JSON.stringify({ invite: gInvite, link: gLink, copied: G.copied })};
  function copy(s, btn){ var done = function(){ var was = btn.textContent; btn.textContent = T.copied; setTimeout(function(){ btn.textContent = was; }, 2000); };
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(s).then(done, function(){ fallback(s); done(); }); } else { fallback(s); done(); } }
  function fallback(s){ var ta = document.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); }catch(e){} ta.remove(); }
  document.querySelectorAll('[data-copy]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-copy'); copy(T[k], b); if(window.discTrack) window.discTrack('group-copy', {what: k}); }); });
  var q = document.querySelector('[data-goal-copy]'); if(q) q.addEventListener('click', function(){ if(window.discTrack) window.discTrack('group-copy', {what: 'qr'}); });
  var i = document.getElementById('gLink'); if(i) i.addEventListener('focus', function(){ i.select(); });
})();` });
  }
  // /cv/ — лендинг сервиса «Резюме под каждую вакансию» (с 2026-10-22, решение заказчика; первая редакция того же дня продавала ручную услугу в Telegram):
  // заявка на ранний доступ, первым 1000 — скидка 50%, оплаты на странице нет. Две одинаковые формы (первый экран и конец страницы, src/cv.js) →
  // форма обратной связи сервера, тема «Заявка на ранний доступ к сервису CV». Только там, где в локали есть content.cv (сейчас русская версия).
  // С 2026-10-24 (по просьбе заказчика) на лендинг ведут блоки-анонсы content.cvPromo: главная, экран результата, страницы профилей и «Услуги»
  // (раздел «Поиск работы»); в меню и подвале ссылки нет. С 2026-10-24 (решение заказчика) открыта для поисковиков и входит в sitemap
  if (!cvOn && C.cv) {
    // сервис снят (cvService: false): на месте лендинга — переадресация на главную языка, вне sitemap
    (goneSubs[L.lang] = goneSubs[L.lang] || []).push('cv/');
    fs.mkdirSync(path.join(OUT, pathOf(L.lang), 'cv'), { recursive: true });
    fs.writeFileSync(path.join(OUT, pathOf(L.lang), 'cv', 'index.html'), `<!doctype html><html lang="${hl(L.lang)}"><head><meta charset="utf-8"><title>${esc(L.brand)}</title>` +
      `<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=../"><link rel="canonical" href="${urlOf(L.lang)}">` +
      `<script>location.replace('../')</script></head><body><a href="../">${esc(L.brand)}</a></body></html>\n`);
  }
  if (cvOn && C.cv && feedbackEmail) {
    const V = C.cv, F = V.form, A = V.author, D = V.demo, K = ['--d', '--i', '--s', '--c'];
    const fill = str => escFull(str).replace(/\{email\}/g, `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`);
    const VT = { name: t('intro.nameLabel'), email: F.email, button: F.button, subject: F.subject, message: F.message, sentTitle: F.sentTitle, sent: F.sent,
      nameRequired: t('intro.nameRequired'), emailRequired: t('intro.emailRequired'), pdRequired: L.ui['pd.required'] || '', sending: t('contact.sending'),
      sendFailed: t('contact.sendFailed'), tooMany: t('contact.tooMany') };
    // фото основателя — src/assets/img (копируются в docs/img); путь от страницы /<язык>/cv/ к корню сайта
    const imgRel = '../'.repeat((pathOf(L.lang) + 'cv/').split('/').length - 1);
    const form = k => cvFormHTML({ T: VT, esc: escFull, email: feedbackEmail, pdLabel: pdOn ? pdLabelHtml(L, '../') : '' }, k);
    const tick = `<svg class="cvtick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const cta = (cls) => `<a class="btn ${cls || ''}" href="#cvfinal" data-cta>${escFull(V.button)}</a>`;
    const ldFaq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: V.faq.map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a.replace(/\{email\}/g, feedbackEmail) } })) };
    const demo = `<figure class="cvdemo" aria-label="${escFull(D.label)}"><figcaption class="cvdemo-label">${escFull(D.label)}</figcaption>` +
      `<div class="cvdemo-head"><div><strong>${escFull(D.role)}</strong><span>${escFull(D.company)}</span></div>` +
      `<div class="cvscorebox"><div class="cvscore" style="--p:${(+D.score) * 10}%"><b>${escFull(D.score)}</b><span>${escFull(D.scoreOf)}</span></div>` +
        (D.scoreLabel ? `<small>${escFull(D.scoreLabel)}</small>` : '') + `</div></div>` + (D.scoreNote ? `<p class="cvscorenote">${escFull(D.scoreNote)}</p>` : '') +
      `<ul class="cvrows">${D.rows.map(r => `<li class="s-${r.s}"><span>${escFull(r.t)}</span><em>${escFull(r.v)}</em></li>`).join('')}</ul>` +
      `<div class="cvverdict${D.verdictTag ? ' go' : ''}"><b>${escFull(D.verdictTitle)}</b>${D.verdictTag ? `<span class="cvgo">${escFull(D.verdictTag)}</span>` : ''}<p>${escFull(D.verdict)}</p></div>` +
      // файлы примера: переключатель «Русский / English» и одна строка файлов на выбранном языке (без скрипта — обе строки с меткой RU / EN)
      `<div class="cvlangs cvdemo-files"><div class="cvlangsw" role="group" aria-label="${escFull(V.example && V.example.profile.cvFile ? V.example.profile.cvFile.langSwitch : '')}">` +
        D.fileGroups.map((g, i) => `<button type="button" data-l="${i}" aria-pressed="${i === 0}">${escFull(g.label)}</button>`).join('') + `</div>` +
      D.fileGroups.map((g, i) => `<div class="cvfiles${i === 0 ? ' on' : ''}" data-l="${i}"><span class="cvlang">${escFull(g.lang)}</span>${g.files.map(f => f.f ? `<a href="${imgRel}files/${f.f}" download data-dl="${f.dl}">${escFull(f.t)}</a>` : `<button type="button" disabled>${escFull(f.t)}</button>`).join('')}</div>`).join('') + `</div>` + (D.more && V.example ? `<a class="cvmore" href="#example">${escFull(D.more)} ↓</a>` : '') + `</figure>`;
    // «Пример: от единого резюме до отклика» (с 2026-10-22, по просьбе заказчика): четыре вкладки на вымышленном кандидате; без скрипта все панели видны подряд
    const X = V.example;
    // сравнение «вакансия — кандидатка» в оценке: в обеих таблицах вакансия — первый столбец (синим), кандидатка — второй (серым); на телефоне строка — карточка с подписями
    const cmpTable = (title, cols, rows, a, b, ka, kb) => `<h3>${escFull(title)}</h3><table class="cvcmp"><colgroup><col><col><col class="c-res"></colgroup><thead><tr>` +
      `<th class="k-${ka}"><span>${escFull(cols[0])}</span></th><th class="k-${kb}"><span>${escFull(cols[1])}</span></th><th>${escFull(cols[2])}</th></tr></thead><tbody>` +
      rows.map(r => `<tr class="s-${r.s}"><td class="k-${ka}" data-l="${escFull(cols[0])}">${escFull(r[a])}</td><td class="k-${kb}" data-l="${escFull(cols[1])}">${escFull(r[b])}</td>` +
        `<td class="cvres" data-l="${escFull(cols[2])}"><em>${escFull(r.v)}</em></td></tr>`).join('') + `</tbody></table>`;
    const exPanels = X ? [
      // единое резюме: всё, что собрано о кандидате, с пометкой «войдёт в CV под эту вакансию» / «останется в едином резюме»; счётчик считается из самих данных
      (() => {
        const P = X.profile, tag = it => `<li class="${it.in ? 'in' : 'out'}">${escFull(it.t)}</li>`;
        // файлы готового резюме: cvFile.file — начало имени файла (без ключа — пример Ирины Соколовой), пустая строка — файлов нет, кнопки неактивны
        const cvBase = P.cvFile && P.cvFile.file !== undefined ? P.cvFile.file : 'cv-example-irina-sokolova';
        const all = [].concat(...P.jobs.map(j => j.items), ...P.early.map(j => j.items), P.intern.items, ...P.sections.map(s => s.items));
        const nIn = all.filter(x => x.in).length + 1, nAll = all.length + 1;   // + перерыв в работе: в CV входит одна строка о нём
        const titles = j => j.titles ? `<div class="cvtitles"><p class="cvtitles-l">${escFull(P.titlesLabel)}</p><ul>` +
          j.titles.map(x => `<li class="${x.pick ? 'cvsel' : ''}"><b>${escFull(x.t)}</b> <i>— ${escFull(x.src)}${x.pick ? ` · ${escFull(P.pickLabel)}` : ''}</i></li>`).join('') + `</ul></div>` : '';
        const job = j => `<div class="cvjob"><p class="cvjob-period">${escFull(j.period)}</p><p class="cvjob-role"><b>${escFull(j.role)}</b> · ${escFull(j.company)}</p>` +
          titles(j) + `<ul class="cvmarks">${j.items.map(tag).join('')}</ul>` + (j.note ? `<p class="cvflag"><b>${escFull(P.flagLabel)}.</b> ${escFull(j.note)}</p>` : '') + `</div>`;
        const G = P.gap;
        const gap = `<div class="cvjob cvgap"><p class="cvjob-period">${escFull(G.period)}</p><p class="cvjob-role"><b>${escFull(G.title)}</b></p>` +
          `<p class="cvgap-l">${escFull(G.label)}:</p><ul class="cvvariants">${G.variants.map(v => `<li><b>${escFull(v.t)}</b> <i>${escFull(v.src)}</i></li>`).join('')}</ul>` +
          `<p class="cvflag">${escFull(G.resolved)}</p><p class="cvpick">${escFull(G.pick)}</p></div>`;
        const I2 = P.intern;
        const intern = `<div class="cvjob cvdim"><p class="cvjob-period">${escFull(I2.period)}</p><p class="cvjob-role"><b>${escFull(I2.role)}</b> · ${escFull(I2.company)}</p>` +
          `<ul class="cvmarks">${I2.items.map(tag).join('')}</ul><p class="cvwhy">${escFull(I2.why)}</p></div>`;
        return `<div class="cvdoc"><div class="cvdoc-head"><strong>${escFull(P.name)}</strong><span>${escFull(P.headline)}</span></div>` +
          `<p class="cvsrc">${escFull(P.sources)}</p>` +
          (P.cvFile ? `<div class="cvfile"><div class="cvfile-t"><strong>${escFull(P.cvFile.title)}</strong><p>${escFull(P.cvFile.text)}</p></div>` +
            `<div class="cvfile-b cvlangs"><div class="cvlangsw" role="group" aria-label="${escFull(P.cvFile.langSwitch)}">${P.cvFile.langs.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === 0}">${escFull(l.label)}</button>`).join('')}</div>` +
              `${P.cvFile.langs.map((l, i) => `<div class="cvfile-row${i === 0 ? ' on' : ''}" data-l="${i}"><span class="cvlang">${escFull(l.label)}</span>` +
              (cvBase ? `<a class="btn" href="${imgRel}files/${cvBase}${l.sfx}.pdf" download data-dl="pdf${l.sfx}">${escFull(P.cvFile.pdf)}</a>` +
              `<a class="btn btn-ghost" href="${imgRel}files/${cvBase}${l.sfx}.docx" download data-dl="docx${l.sfx}">${escFull(P.cvFile.docx)}</a></div>` :
              `<button type="button" class="btn" disabled>${escFull(P.cvFile.pdf)}</button><button type="button" class="btn btn-ghost" disabled>${escFull(P.cvFile.docx)}</button></div>`)).join('')}</div></div>` : '') +
          `<div class="cvlegend"><span class="in">${escFull(P.legendIn)}</span><span class="out">${escFull(P.legendOut)}</span></div>` +
          `<p class="cvcount">${escFull(P.count).replace('{in}', `<b>${nIn}</b>`).replace('{all}', `<b>${nAll}</b>`)}</p>` +
          `<h3>${escFull(P.expTitle)}</h3>` + P.jobs.map(job).join('') + gap + P.early.map(job).join('') + intern +
          P.sections.map(s => `<h3>${escFull(s.h)}</h3><ul class="cvmarks${s.items.length > 3 && s.items.every(x => !x.in) ? ' wrap' : ''}">${s.items.map(tag).join('')}</ul>${s.why ? `<p class="cvwhy">${escFull(s.why)}</p>` : ''}`).join('') +
          `<h3>${escFull(P.skillsTitle)}</h3><p class="cvchips">${P.skills.map(x => `<span>${escFull(x)}</span>`).join('')}</p></div>`;
      })(),
      // что ищет кандидат: профиль поиска — по нему считается вторая часть оценки («подходит ли вакансия кандидату»)
      (() => { const S = X.search;
        return `<div class="cvdoc"><div class="cvdoc-head"><strong>${escFull(S.title)}</strong><span>${escFull(S.subtitle)}</span></div>` +
          `<dl class="cvwant">${S.groups.map(g => `<div><dt>${escFull(g.h)}</dt><dd><ul>${g.items.map(x => `<li>${escFull(x)}</li>`).join('')}</ul></dd></div>`).join('')}</dl>` +
          `<h3>${escFull(S.stopTitle)}</h3><ul class="cvminus">${S.stop.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
          `<div class="cvshort"><h3>${escFull(S.otherTitle)}</h3><p>${escFull(S.other)}</p></div>` +
          `<p class="cvwhy cvwant-note">${escFull(S.note)}</p></div>`; })(),
      // вакансия
      `<div class="cvdoc"><div class="cvdoc-head"><strong>${escFull(X.vacancy.role)}</strong><span>${escFull(X.vacancy.company)}</span></div><p class="cvsrc">${escFull(X.vacancy.meta)}</p>` +
        X.vacancy.sections.map(sct => `<h3>${escFull(sct.h)}</h3><ul>${sct.items.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>`).join('') + `</div>`,
      // оценка
      `<div class="cvdoc"><div class="cvdoc-head cvscorehead"><div><strong>${escFull(X.vacancy.role)}</strong><span>${escFull(X.vacancy.company)}</span></div>` +
        `<div class="cvscorebox"><div class="cvscore cvscore-lg" style="--p:${(+X.score.total) * 10}%"><b>${escFull(X.score.total)}</b><span>${escFull(X.score.of)}</span></div>` +
        (X.score.label ? `<small>${escFull(X.score.label)}</small>` : '') + `</div></div>` + (X.score.note ? `<p class="cvscorenote">${escFull(X.score.note)}</p>` : '') +
        `<p class="cvparts">${X.score.parts.map(x => `<span>${escFull(x.label)}: <b>${escFull(x.value)}</b></span>`).join('')}</p>` +
        cmpTable(X.score.reqTitle, X.score.reqCols, X.score.rows, 't', 'why', 'vac', 'cand') +
        cmpTable(X.score.critTitle, X.score.critCols, X.score.crit, 'offer', 'want', 'vac', 'cand') +
        `<div class="cvverdict${X.score.verdictTag ? ' go' : ''}"><b>${escFull(X.score.verdictTitle)}</b>${X.score.verdictTag ? `<span class="cvgo">${escFull(X.score.verdictTag)}</span>` : ''}<p>${escFull(X.score.verdict)}</p></div>` +
        `<div class="cvtopskip"><div><h3>${escFull(X.score.topTitle)}</h3><ul class="cvplus">${X.score.top.map(x => `<li>${escFull(x)}</li>`).join('')}</ul></div>` +
        `<div><h3>${escFull(X.score.skipTitle)}</h3><ul class="cvminus">${X.score.skip.map(x => `<li>${escFull(x)}</li>`).join('')}</ul></div></div></div>`,
      // сопроводительное письмо
      // кнопки «Скопировать текст» у полной и короткой версии (src/cv.js, initCvTabs): копируют текст блока .cvcopy-src без строки «Тема»
      (() => { const LT = X.letter, copyBtn = `<button type="button" class="cvcopy" data-copied="${escFull(LT.copied)}">${escFull(LT.copy)}</button>`;
        return `<div class="cvdoc cvletter"><p class="cvsrc">${escFull(LT.subject)}</p>` +
          `<div class="cvletter-full"><div class="cvcopy-head"><h3>${escFull(LT.fullTitle)}</h3>${copyBtn}</div>` +
          `<div class="cvcopy-src">${LT.body.map(x => `<p>${escFull(x)}</p>`).join('')}<p class="cvsign">${escFull(LT.sign)}</p></div></div>` +
          `<div class="cvshort"><div class="cvcopy-head"><h3>${escFull(LT.shortTitle)}</h3>${copyBtn}</div><div class="cvcopy-src"><p>${escFull(LT.short)}</p></div></div></div>`; })(),
      // дашборд: макет личного кабинета — вакансии с оценкой, советом и документами; элементы некликабельные, счётчики фильтров считаются из строк
      (() => { const DB = X.dashboard, cnt = r => DB.rows.filter(x => x.rec === r).length;
        const tone = n => n >= 7 ? 'hi' : n >= 5 ? 'mid' : 'lo';
        return `<div class="cvdash"><div class="cvdash-head"><strong>${escFull(DB.title)}</strong><span>${escFull(DB.lead)}</span></div>` +
          `<div class="cvdash-f" aria-hidden="true"><span class="on">${escFull(DB.all)} <b>${DB.rows.length}</b></span>` +
            ['go', 'maybe', 'no'].map(r => `<span class="r-${r}">${escFull(DB.recLabels[r])} <b>${cnt(r)}</b></span>`).join('') + `</div>` +
          `<table class="cvdash-t"><thead><tr>${DB.cols.map(c => `<th>${escFull(c)}</th>`).join('')}</tr></thead><tbody>` +
          DB.rows.map(r => `<tr class="r-${r.rec}"><td class="d-vac"><b>${escFull(r.role)}</b><span>${escFull(r.company)} · ${escFull(r.place)}</span></td>` +
            `<td class="d-score"><span class="cvdash-score t-${tone(r.score)}"><b>${r.score}</b> ${escFull(DB.of)}</span></td>` +
            `<td class="d-rec"><span class="cvdash-rec r-${r.rec}">${escFull(DB.recLabels[r.rec])}</span><small>${escFull(r.why)}</small></td>` +
            `<td class="d-docs">${r.rec === 'no' ? `<span class="cvdash-none">${escFull(DB.noDocs)}</span>` : DB.docs.map(d => `<span class="cvdash-doc" aria-disabled="true">${escFull(d)}</span>`).join('')}</td></tr>`).join('') +
          `</tbody></table><p class="cvwhy cvdash-note">${escFull(DB.note)}</p></div>`; })()
    ] : [];
    const exampleHtml = X ? `<section class="cvsec" id="example"><h2>${escFull(X.title)}</h2><p class="cvsub">${escFull(X.lead)}</p>` +
      `<div class="cvex" id="cvEx"><div class="cvtabs" role="tablist" aria-label="${escFull(X.title)}">` +
        X.tabs.map((tb, i) => `<button type="button" role="tab" id="cvt${i}" aria-controls="cvp${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span>${i + 1}</span>${escFull(tb)}</button>`).join('') + `</div>` +
        exPanels.map((h, i) => `<div class="cvpanel" role="tabpanel" id="cvp${i}" aria-labelledby="cvt${i}" tabindex="0"><h3 class="cvpanel-title">${escFull(X.tabs[i])}</h3>${h}</div>`).join('') +
        // свёрнутый пример (с 2026-10-24, по просьбе заказчика): вкладка видна не целиком, внизу «Показать полностью» — логика в src/cv.js
        (X.more ? `<div class="cvexmore"><button type="button" class="btn secondary" aria-expanded="false">${escFull(X.more)}</button></div>` : '') +
        // те же вкладки в конце блока (с 2026-10-23, по просьбе заказчика): долистав вкладку до конца, видно, что есть другие шаги
        `<div class="cvtabs cvtabs-end" role="group" aria-label="${escFull(X.title)}">` +
        X.tabs.map((tb, i) => `<button type="button" data-i="${i}" aria-controls="cvp${i}" aria-pressed="${i === 0}"><span>${i + 1}</span>${escFull(tb)}</button>`).join('') + `</div>` +
      `</div><p class="cvsub small">${escFull(X.note)}</p></section>` : '';
    // языковые версии лендинга друг на друга не ссылаются (с 2026-10-24, решение заказчика): langs — только сама локаль, без hreflang и og:locale:alternate;
    // cvIndex в site.config.json — языки, где страница открыта поисковикам и входит в sitemap (остальные — noindex, пока заказчик не одобрит)
    const filesOff = D.fileGroups.some(g => g.files.some(f => !f.f)) || !!(X && X.profile.cvFile && X.profile.cvFile.file === '') || !!(V.english && V.english.downloads.some(d => !d.f));
    writeContentPage(L, 'cv/', { bare: true, noDate: true, langs: [L], noindex: !!cfg.cvIndex && !cfg.cvIndex.includes(L.lang), css: [cvCss].concat(filesOff ? [cvOffCss] : [], L.lang !== 'ru' ? [cvPhotoCss] : [], CV_CJK.includes(L.lang) ? [cvCjkCss] : []).join('\n'), title: V.title, description: V.description,
      crumbs: [{ name: V.h1 }], ldExtra: [ldFaq], files: ['src/cv.js', 'src/cv.css'].concat(filesOff ? ['src/cv-off.css'] : [], L.lang !== 'ru' ? ['src/cv-photo.css'] : [], CV_CJK.includes(L.lang) ? ['src/cv-cjk.css'] : []),
      content: `<div class="cvpage">` +
        `<section class="cvhero"><div class="cvhero-text"><p class="cvbadge">${escFull(V.badge)}</p><h1>${escFull(V.h1)}</h1><p class="lead">${escFull(V.lead)}</p>` +
          `<ul class="cvpoints">${V.heroPoints.map(x => `<li>${tick}${escFull(x)}</li>`).join('')}</ul></div>` +
          `<div class="cvformcard" id="request"><h2>${escFull(V.formTitle)}</h2><p class="cvformlead">${escFull(V.formLead)}</p>${form('1')}<p class="cvnote">${escFull(V.formNote)}</p></div></section>` +
        // порядок блоков (с 2026-10-24, по просьбе заказчика): проблема → как работает → что получите → пример → «ничего не выдумываем» → английский →
        // кто создаёт → тарифы → вопросы → заявка; блоки с cvband — на своём фоне во всю ширину (через один), чтобы страница делилась на «главы»
        `<section class="cvsec cvband"><h2>${escFull(V.painTitle)}</h2><ul class="cvpain">${V.pain.map((x, i) => `<li style="--k:var(${K[i % 4]})"><h3>${escFull(x.h)}</h3><p>${escFull(x.p)}</p></li>`).join('')}</ul></section>` +
        `<section class="cvsec cvhow"><div><h2>${escFull(V.howTitle)}</h2><ol class="cvsteps">${V.how.map(x => `<li><strong>${escFull(x.h)}</strong><span>${escFull(x.p)}</span></li>`).join('')}</ol>${cta()}</div>${demo}</section>` +
        `<section class="cvsec cvband"><h2>${escFull(V.featuresTitle)}</h2><ul class="cvgrid">${V.features.map((x, i) => `<li style="--k:var(${K[i % 4]})"><h3>${escFull(x.h)}</h3><p>${escFull(x.p)}</p></li>`).join('')}</ul></section>` +
        exampleHtml +
        `<section class="cvsec cvband"><h2>${escFull(V.honestTitle)}</h2><div class="cvhonest"><p>${escFull(V.honest)}</p>${listHtml('ul', V.honestList)}</div></section>` +
        // «CV на английском — без переводчика» (с 2026-10-23, по просьбе заказчика): почему простого перевода мало, пример строк RU → EN, скачивание английских примеров
        (V.english ? (E => `<section class="cvsec cven" id="english"><h2>${escFull(E.title)}</h2><p class="cvsub">${escFull(E.lead)}</p>` +
          `<ul class="cvgrid cven-points">${E.points.map((x, i) => `<li style="--k:var(${K[(i + 3) % 4]})"><h3>${escFull(x.h)}</h3><p>${escFull(x.p)}</p></li>`).join('')}</ul>` +
          `<div class="cven-cmp"><h3>${escFull(E.compareTitle)}</h3><div class="cven-rows"><div class="cven-hd"><span>${escFull(E.ruLabel)}</span><span></span><span>${escFull(E.enLabel)}</span></div>` +
            E.compare.map(r => `<div class="cven-row"><span class="ru">${escFull(r.ru)}</span><span class="arr" aria-hidden="true">→</span><span class="en" lang="${escFull(r.lang || 'en')}">${escFull(r.en)}</span></div>`).join('') + `</div></div>` +
          `<div class="cven-dl"><span>${escFull(E.downloadsTitle)}:</span>${E.downloads.map(d => d.f ? `<a class="btn btn-ghost" href="${imgRel}files/${d.f}" download data-dl="${d.dl}">${escFull(d.t)}</a>` : `<button type="button" class="btn btn-ghost" disabled>${escFull(d.t)}</button>`).join('')}</div></section>`)(V.english) : '') +
        `<section class="cvsec cvband"><h2>${escFull(V.founderTitle)}</h2><div class="cvauthor">` +
          `<div class="cvauthor-side">` + (A.photoAlt ? `<img class="cvphoto" src="${imgRel}img/armen-manukyan.webp" srcset="${imgRel}img/armen-manukyan.webp 1x, ${imgRel}img/armen-manukyan-2x.webp 2x" width="280" height="350" alt="${escFull(A.photoAlt)}" loading="lazy" decoding="async">` : '') +
          `<blockquote class="cvquote"><p>${escFull(A.text)}</p></blockquote></div>` +
          `<div class="cvauthor-body"><span class="cvname">${escFull(A.name)}</span><p class="cvrole">${escFull(A.role)}</p>` + listHtml('ul', A.facts) + `</div>` +
          // ссылка на личный сайт — только если в локали есть author.site (в английской версии её нет: автор без привязки к стране, с 2026-10-24)
          (A.site ? `<p class="cvsite"><span>${escFull(A.siteLabel)}</span><a href="${escFull(A.siteUrl)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>${escFull(A.site)} <span aria-hidden="true">${arrow(L)}</span></a></p>` : '') + `</div></section>` +
        `<section class="cvsec" id="pricing"><h2>${escFull(V.pricingTitle)}</h2><p class="cvsub">${escFull(V.pricingLead)}</p><ul class="cvplans">` +
          V.plans.map((p, i) => `<li class="${i === 1 ? 'hot' : ''}"><div class="cvplan-head"><h3>${escFull(p.name)}</h3>${p.tag ? `<span class="cvtag">${escFull(p.tag)}</span>` : ''}</div>` +
            `<p class="cvprice">${p.old ? `<s>${escFull(p.old)}</s>` : ''}<b>${escFull(p.price)}</b><span>${escFull(p.per)}</span></p>` +
            `<ul>${p.items.map(x => `<li>${tick}${escFull(x)}</li>`).join('')}</ul></li>`).join('') +
          `</ul><p class="cvsub small">${escFull(V.pricingNote)}</p>${cta('cvcenter')}</section>` +
        `<section class="cvsec cvband cvfaq"><h2>${escFull(V.faqTitle)}</h2>` + V.faq.map(it => `<details><summary>${escFull(it.q)}</summary><p>${fill(it.a)}</p></details>`).join('') + `</section>` +
        `<section class="cvfinal" id="cvfinal"><h2>${escFull(V.finalTitle)}</h2><p>${escFull(V.finalLead)}</p>${form('2')}</section>` +
        `</div><div class="xbar no-print" id="cvFloat"><a class="btn" href="#cvfinal" data-cta>${escFull(V.floatButton)}</a><button class="xbar-x" type="button" id="cvFloatX" aria-label="${escFull(V.floatClose)}" title="${escFull(V.floatClose)}">×</button></div>`,
      pageJs: (L.lang === 'ru' ? cvJs : cvJsBare) + `initCvForm({T: ${JSON.stringify(VT).replace(/</g, '\\u003c')}, L: L, esc: esc, $: $, endpoint: ${jsStr(cfg.sendEndpoint)}, token: ${jsStr(cfg.sendToken)}, email: ${jsStr(feedbackEmail)}, pdVersion: ${jsStr(pdOn ? consentVersion(L) : '')}});` });
  }
  // /disc-vs-mbti/ — сравнение моделей: таблица после второй секции
  const mb = C.mbti;
  writeContentPage(L, 'disc-vs-mbti/', { navKey: 'nav.mbti', article: true, title: mb.title, description: mb.description, crumbs: [{ name: t('nav.mbti') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(mb.h1)}</h1><p class="lead">${escFull(mb.lead)}</p>` + ctaTop(t, '../') + sectionsHtml(mb.sections.slice(0, 2)) + tableHtml(mb.table) + sectionsHtml(mb.sections.slice(2)) +
      `<p class="seealso"><a href="../disc/#sources">${esc(t('pages.sourcesLink'))} ${arrow(L)}</a></p>` + ctaBlock(L, t, '../') + relatedBigFive('mbti') + seeAlso('../', 'nav.mbti') });
  // Обе страницы выдают ссылки только по почте. Публичная сборка читает лишь размеры и число страниц.
  const pd = C.pdf, pi = pdfInfo(L.lang), PPR = C.paper;
  const pc = pd.compare, li = a => '<ul>' + a.map(x => `<li>${escFull(x)}</li>`).join('') + '</ul>';
  const makePaper = (product, base, meta) => paperForm.render({L, product, esc:escFull, pd:pdLabelHtml(L,base),meta,
    endpoint:cfg.sendEndpoint,token:cfg.sendToken,version:consentVersion(L)});
  const discForm = makePaper('disc','../',t('pages.pdf.meta',{pages:pi.pages,size:fmtSize(pi.size)}));
  const paperMail = discForm.html + (hasWorkshop(L) ? workshopLinks.afterDownload : '');
  const PG = PPR.group ? PPR.group : null;
  const paperGroup = PG ? `<section class="pdfgroup"><h2>${escFull(PG.title)}</h2><div class="pdfcmp">` +
    `<div class="card"><h3>${escFull(PG.kitTitle)}</h3><p>${escFull(PG.kitText)}</p><p class="download"><a class="btn secondary" href="../kit/" data-goal="pdf-kit">${escFull(PG.kitButton)}</a></p></div>` +
    (hasBusiness(L) ? `<div class="card"><h3>${escFull(PG.bizTitle)}</h3><p>${escFull(PG.bizText)}</p><p class="download"><a class="btn secondary" href="../business/" data-goal="pdf-business">${escFull(PG.bizButton)}</a></p></div>` : '') +
    `</div></section>` : '';
  const quickEntry = PPR && PPR.score && pi ? `<a class="more" href="../#paper">${escFull(pd.entry)} ${arrow(L)}</a>` : '';
  const pdfCompare = `<div class="pdfcmp"><section class="card"><h2>${escFull(pc.paperTitle)}</h2>${li(pc.paper)}${paperMail}${quickEntry}</section>` +
    `<section class="card on"><h2>${escFull(pc.onlineTitle)}</h2>${li(pc.online)}` +
    sampleCardHTML({ L, t, esc: escFull, KEYS, colorVar }, { graph: false, cls: 'hgcard flat' }) +
    `<p class="download"><a class="btn" href="../" data-goal="pdf-online">${escFull(pc.button)}</a><span class="muted">${escFull(t('intro.startNote'))}</span></p></section></div>`;
  // Баллы с бумажного бланка вводятся в существующей форме DISC. После скачивания можно вернуться к вводу баллов.
  const example = pd.example ? `<section class="card"><h3>${escFull(pd.exampleTitle)}</h3><p>${escFull(pd.example)}</p><p>${escFull(pd.sumExample)}</p></section>` : '';
  const workshop = pd.exercise ? `<section id="workshop"><h2>${escFull(pd.exerciseTitle)}</h2><p>${escFull(pd.exercise)}</p></section>` : '';
  writeContentPage(L, 'pdf/', { navKey: 'nav.pdf', title: pd.title, description: pd.description, crumbs: [{ name: t('nav.pdf') }],
    content: `<div class="eyebrow">DISC</div><h1>${escFull(pd.h1)}</h1><p class="lead">${escFull(pd.lead)}</p>` + pdfCompare + (hasWorkshop(L) ? workshopLinks.teaser : paperGroup) +
      sectionsHtml(pd.sections.slice(0, -1)) + example + sectionsHtml(pd.sections.slice(-1)) + quickEntry +
      workshop + (workshopLinks.paperGuide || '') + `<p><a class="btn" href="#paper-request">${escFull(PPR.mail.button)}</a></p>` + ctaBlock(L, t, '../') + seeAlso('../', 'nav.pdf'),
    files:['src/paper-form.js','src/paper-files.json'],
    css:discForm.css + (hasWorkshop(L) ? workshopPage.afterCss : ''),
    pageJs:discForm.js + (hasWorkshop(L) ? workshopPage.afterJs : '') });

  // /services/ — платная услуга (все языки); /offer/ и /refund/ — публичная оферта и условия возврата, только в языках, где эти разделы есть (hasOffer).
  // В текстах подставляются {price}, {inn}, {seller} (исполнитель с ИНН), {email}, {site} и ссылки {contact}, {privacy}, {offer}, {refund}
  if (hasServices(L)) {
    const sv = C.services, of = C.offer, rf = C.refund, docs = hasOffer(L), own = locales.filter(hasOffer), price = markR(L);
    if (!offerTermsPrice(L) && /\{offerPrice\}/.test(JSON.stringify([sv, of || '', rf || '']))) throw new Error(`${L.lang}: в услуге или оферте есть {offerPrice}, а специальная цена не задана`);
    const link = (sub2, text) => `<a href="../${sub2}">${escFull(text)}</a>`;
    const vars = Object.assign({ price, offerPrice: offerTermsPrice(L), site: escFull(siteUrl),
      email: feedbackEmail ? `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>` : '—',
      contact: feedbackEmail ? link('contact/', t('nav.contact')) : escFull(t('nav.contact')), privacy: link('privacy/', t('nav.privacy')) },
      docs ? { inn: legalInn, seller: escFull(of.seller.replace('{inn}', legalInn)), offer: link('offer/', of.linkText), refund: link('refund/', rf.linkText) } : {});
    const fillHtml = html => html.replace(/\{(\w+)\}/g, (m, k) => k in vars ? vars[k] : m);
    const retailOffer = hasProduct(L) && reportChoices(L);
    const svcCrumb = { name: t('nav.services'), href: '../services/', sub: 'services/' }, docLink = (sub2, d) => `<a href="../${sub2}">${escFull(d.h1)} ${arrow(L)}</a>`;
    // раздел «Поиск работы» (cvPart ниже)
    const CP = hasCvPromo(L) ? C.cvPromo.services : null, cvPlans = CP ? C.cv.plans : [], cvFrom = CP ? CP.price.replace('{price}', cvPlans[0].price) : '';
    // Одна запись на каждый доступный PDF. Краткий список и карточки используют одни и те же цены.
    const catalog = sv.catalog, personal = [], pairs = [];
    function editionsFor(key, offer, path, action, hash) {
      for (const edition of ['standard', 'premium']) {
        const premium = edition === 'premium';
        const highlights = premium ? [offer.large, offer.includes, ...offer.items.slice(3)] : [offer.small, ...offer.items.slice(0, 3)];
        const sections = premium ? offer.sections : offer.sections.slice(0, 8);
        personal.push({
          id: key + '-' + edition, name: offer[edition + 'Name'], amount: premium ? offer.priceText : sv.price,
          body: `<p>${escFull(highlights.join(' · '))}</p>` +
            `<details><summary>${escFull(catalog.contents)}</summary>${listHtml('ol', sections)}</details>` +
            `<p><a class="more" href="../${path}/?edition=${edition}#${hash}">${escFull(action)} ${arrow(L)}</a></p>`
        });
      }
    }
    const detailsLink = C.business?.services?.orgButton;
    if (retailOffer) editionsFor('disc', retailOffer, 'extended-report', detailsLink || retailOffer.compare, 'buy');
    else personal.push({ id: 'disc', name: sv.name, amount: sv.price, body: `<p>${escFull(sv.text)}</p>` });
    if (hasBfBuy(L)) editionsFor('big-five', bfChoices(L), 'big-five', catalog.test, 'last');
    if(payEndpoint && hasTests(L)) {
      const a=attachment.data(L.lang);
      personal.push({id:'attachment', name:a.ui.book+' · '+a.names[0],amount:sv.price,
        body:`<p>${escFull(a.ui.pitch)}</p><p><a class="more" href="../attachment/report/">${escFull(a.ui.preview)} ${arrow(L)}</a> · <a class="more" href="../attachment/">${escFull(a.ui.start)} ${arrow(L)}</a></p>`});
    }
    const cr = C.careerTest?.report;
    if (cr && payEndpoint) personal.push({
      id: 'career', name: cr.name, amount: sv.price,
      body: `<p>${escFull(cr.eyebrow)}</p><p>${escFull(cr.lead)}</p>` +
        `<p><a class="more" href="../career-test/report/">${escFull(cr.previewTitle)} ${arrow(L)}</a> · ` +
        `<a class="more" href="../career-test/">${escFull(C.careerTest.start)} ${arrow(L)}</a></p>`
    });
    if (hasPair(L)) {
      const pair = C.pair.services;
      pairs.push({ id: 'disc-pair', name: pair.name, amount: pair.price.replace('{price}', fmtPrice(L, pairPrice(L).price)),
        body: `<p>${escFull(pair.text)}</p><p><a class="more" href="../pair/">${escFull(pair.more)} ${arrow(L)}</a></p>` });
    }
    if (duoCopy(L)) {
      const d = duoCopy(L);
      pairs.push({ id: 'big-five-duo', name: d.h1, amount: duo.rate(L, cfg).cost, label: d.shop[24],
        body: `<p>${escFull(d.tagline)}</p><p><a class="more" href="../big-five/duo/">${detailsLink ? escFull(detailsLink) + ' ' + arrow(L) : escFull(d.shop[23])}</a> · ` +
          `<a class="more" href="../big-five/duo/example.pdf" target="_blank" rel="noopener">${escFull(d.shop[31])}</a></p>` });
    }
    // сервис «Резюме под каждую вакансию» (с 2026-10-24, по просьбе заказчика; где есть content.cvPromo): раздел «Поиск работы» с карточкой —
    // название, анонс, тарифы и цены (из content.cv.plans лендинга, чтобы не расходились), кнопка на лендинг (цель Метрики cv-promo-services)
    function cvPart() {
      if (!CP) return '';
      // бесплатный тариф («0 ₽», «$0») показывается словом из per («бесплатно», «free»), а не ценой
      const plansLine = cvPlans.map(p => `<span>${escFull(`${p.name} — ${/^\D*0(?![\d.,])/.test(p.price) ? p.per : p.price + ' ' + p.per}`)}</span>`).join(' · ');
      return `<h2 class="svcpart" id="cv">${escFull(CP.part)}</h2>` +
        `<section class="service"><div><h2>${escFull(CP.name)}</h2><p>${escFull(CP.text)}</p><p class="svcplans">${plansLine}</p></div>` +
        `<p class="price"><small>${escFull(sv.priceLabel)}</small>${escFull(cvFrom)}</p>` +
        `<a class="btn" href="../cv/" data-goal="cv-promo-services">${escFull(CP.button)}</a></section>`;
    }
    function companyOffers() {
      const offers=[], w=C.workshop, x=require('./src/locales/services/catalog.json')[L.lang];
      const people=w.people.replace('{n}','10');
      if(hasBusiness(L)){
        const S=C.business.services, retail=packRetail(L), minPrice=Math.min(...packPrices(L));
        const maxDiscount=markPct('max',Math.max(...packPrices(L).map(v=>Math.floor((1-v/retail)*100))));
        const fill=str=>str.replace(/\{minPrice\}/g,fmtPrice(L,minPrice)).replace(/\{maxDiscount\}/g,maxDiscount);
        const fee=n=>n*packPrice(L,businessPacks.filter(p=>p.from<=n).at(-1));
        const min=businessPacks[0].from;
        offers.push({id:'disc-codes',tags:'codes',name:x.codeName,info:fill(S.orgPrice),lead:fill(S.orgText),
          price:pairMoney(L,fee(min)),unit:C.business.packRow.replace('{n}',min),href:'../business/',action:S.orgButton,image:'chart'});
        if(hasWorkshop(L))offers.push({id:'disc-workshop',tags:'training',name:w.headline,info:w.bundle+' · '+w.duration,lead:w.lead,
          price:pairMoney(L,fee(10)+kitPrice(L)),unit:people,href:'../business/#buy',action:w.choose,
          extra:[['../business/#example',w.example],['../business/#workshop-prices',w.costTitle]]});
        if(hasKitBuy(L))offers.push({id:'disc-kit',facilitator:true,tags:'training',name:C.kit.h1,info:C.kit.facts.slice(0,2).join(' · '),
          price:pairMoney(L,kitPrice(L)),lead:C.kit.lead,href:'../kit/',action:S.orgButton,image:'chart'});
        for(const [copy,mod,slug,tags,image] of [
          [packCopy(L),pack,'report-pack','codes','pentagon'],
          [facCopy(L),facilitator,'facilitator-kit','training','pentagon'],
          [careerCopy(L),careerKit,'career-kit','career','bag']
        ])if(copy){
          const {cost,each}=mod.rate(L,cfg);
          offers.push({id:'bf-'+slug,facilitator:slug!=='report-pack',tags,name:copy.h1,info:each?copy.each.replace('{each}',each):copy.meta,
            price:cost,lead:copy.tagline,href:'../big-five/'+slug+'/',action:copy.more,image});
        }
        for(const p of hrProducts(L))offers.push({id:'guide-'+p.id,facilitator:true,tags:p.id==='career'?'career training':'training',
          name:p.copy.name,price:p.cost,info:p.copy.meta,lead:p.copy.lead,href:'../'+p.page,
          action:p.more,image:p.id==='career'?'sign':'pulse'});
        if(C.group&&L.ui['nav.group'])offers.push({id:'group',tags:'training',name:C.group.h1,lead:C.group.lead,
          price:require('./src/locales/cabinet/'+L.lang+'.json').free,href:'../group/',action:t('nav.group'),image:'grid'});
      }
      if(hasGift(L)){
        const g=C.gift.services, fill=str=>str.replace(/\{price\}/g,price).replace(/\{months\}/g,GIFT.months)
          .replace(/\{from\}/g,GIFT.offFrom).replace(/\{pct\}/g,GIFT.offPct);
        offers.push({id:'gift-card',tags:'codes gift',name:g.name,lead:fill(g.text),price:fill(g.price),href:'../gift/',action:g.more,image:'gift'});
      }
      return offers;
    }
    for(const product of hrProducts(L)){
      const {id,root,nav,page,copy}=product;
      const title=id==='career'?C.careerTest.name:C.temperament.name;
      writeContentPage(L,page,{
        ...hrKits.render(product,L,payEndpoint,feedbackEmail,urlOf(L.lang)+page,escFull),
        navKey:nav, langs:locales.filter(l=>hrProducts(l).some(p=>p.id===id)),privateInputs:true,
        crumbs:[{name:title,href:'../',sub:root},{name:copy.name}]
      });
    }
    const papers=testCatalog(C,L).items.filter(it=>['disc','bigfive','temperament','career','attachment'].includes(it.test))
      .map(({name,test})=>({test,name,href:'../'+testPaths[test]+'pdf/'}));
    const offers=companyOffers();
    // Use the same names, localized prices and destinations as the services catalog.
    const materialPath=href=>new URL(href,urlOf(L.lang)+'services/').pathname;
    cabinetMaterials[L.lang]={
      discKitMinor:Math.round(kitPrice(L)*100),
      kits:offers.filter(o=>o.facilitator).map(({name,info,lead,price,href})=>({name,info:info||lead,price,href:materialPath(href)})),
      papers:papers.map(({name,href})=>({name,href:materialPath(href)+'#paper-request'})),
      paperHint:C.paper.mail.lead
    };
    const shop=require('./src/services/build').render({L,e:escFull,personal,pairs,cabinet:!!cabinet&&hasBusiness(L),
      offers,papers,freeTests:freeTests(),cv:cvPart(),payEndpoint,
      terms:sectionsHtml(sv.sections)+(docs&&sv.docs?`<p>${escFull(sv.docs)}</p>`:'')+
        (docs?`<p class="seealso">${hasBusiness(L)?docLink('business/',C.business)+' · ':''}${docLink('offer/',of)} · ${docLink('refund/',rf)}</p>`:'')});
    writeContentPage(L,'services/',{...shop,navKey:'nav.services',langs:locales.filter(hasServices),
      privateInputs:true,crumbs:[{name:t('nav.services')}],content:fillHtml(shop.content)});
    // /business/ — «Для организаций»: пакеты кодов доступа к расширенному отчёту (цены — businessPacks), как это работает, данные участников,
    // границы применения, оплата по счёту, вопросы и форма заявки (src/business.js → форма обратной связи сервера, тема «Заявка для организации: …»)
    if (hasBusiness(L)) {
      const B = C.business, retail = packRetail(L), pct = p => Math.floor((1 - packPrice(L, p) / retail) * 100);   // вниз: скидку не преувеличиваем
      const bv = Object.assign({}, vars, { minPack: String(businessPacks[0].from), maxDiscount: markPct('max', Math.max(...businessPacks.map(pct))), retail: markR(L), months: String(businessMonths),
        report: link('extended-report/', C.product.h1), teams: link('teams/', t('nav.teams')) });
      const fillB = html => html.replace(/\{(\w+)\}/g, (m, k) => k in bv ? bv[k] : m), plainB = str => String(str).replace(/\{(minPack|maxDiscount|retail|months)\}/g, (m, k) => bv[k]);
      const packs = `<div class="tablewrap"><table class="cmp packs"><thead><tr>${B.packsHead.map(h => `<th scope="col">${escFull(h)}</th>`).join('')}</tr></thead><tbody>` +
        businessPacks.map(p => `<tr><td>${escFull(B.packRow.replace("{n}", p.from))}</td><td>${escFull(B.packPrice.replace('{price}', fmtPrice(L, packPrice(L, p))))}</td><td>${escFull(B.packDiscount.replace('{pct}', markPct(packPrice(L, p), pct(p))))}</td></tr>`).join('') + `</tbody></table></div>`;
      const F = B.form, BT = { name: t('intro.nameLabel'), email: t('contact.emailLabel'), size: F.size, sizes: F.sizes, interest: F.interest, interests: F.interests,
        comment: F.comment, commentPlaceholder: F.commentPlaceholder, button: F.button, subject: F.subject, sent: F.sent, needInterest: F.needInterest,
        requiredNote: t('intro.requiredNote'), nameRequired: t('intro.nameRequired'), emailRequired: t('intro.emailRequired'), pdRequired: L.ui['pd.required'] || '',
        sending: t('contact.sending'), sendFailed: t('contact.sendFailed'), tooMany: t('contact.tooMany'), privacyNote: F.privacy };
      const ws = hasWorkshop(L);
      const wsPacks = businessPacks.map(p => ({from:p.from, price:packPrice(L,p)}));
      const intro = ws ? workshopPage.landing({L, esc:escFull, root:relRoot(L,'business/'), arrow:arrow(L), packs:wsPacks, kit:kitPrice(L), months:businessMonths, note:bizNoteHtml(L, B.buy.note), methods:payMethodsHtml(L)}) : null;
      const how = ws ? [C.workshop.how, ...B.how.slice(1)] : B.how;
      writeContentPage(L, 'business/', { navKey: 'nav.services', langs: locales.filter(hasBusiness), title: ws ? C.workshop.seoTitle : plainB(B.title), description: ws ? C.workshop.seoDescription : plainB(B.description), crumbs: [svcCrumb, { name: t('nav.business') }],
        content: fillB((intro || (`<div class="eyebrow">${escFull(t('nav.services'))}</div><h1>${escFull(B.h1)}</h1><p class="lead">${escFull(B.lead)}</p>` +
          `<ul class="xfacts">${B.facts.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
          (hasBizBuy(L) ? `<p class="small sendstatus kitstatus" id="bizStatus" aria-live="polite" hidden></p><p><a class="btn" href="#buy" data-goal="biz-cta">${escFull(B.buy.button)}</a></p>` : `<p><a class="btn" href="#request">${escFull(F.button)}</a></p>`) +
          `<h2>${escFull(B.forTitle)}</h2>` + listHtml('ul', B.for) +
          `<h2>${escFull(B.packsTitle)}</h2><p>${escFull(B.packsText)}</p>` + packs + `<p class="small muted">${escFull(B.packsNote)}</p>` +
          (hasBizBuy(L) ? `<h2 id="buy" class="kitbuyh">${escFull(B.buy.title)}</h2><p>${escFull(B.buy.lead)}</p>` + bizBuyHTML(L) : ''))) +
          (cabinet ? cabinet.entry(L, escFull) : '') +
          `<h2>${escFull(B.howTitle)}</h2>` + listHtml('ol', how) + (hasBizBuy(L) && B.guide ? bizGuideHTML(L, bv, B.guide, 'code') : '') + (hasBizBuy(L) && B.guideTeam ? bizGuideHTML(L, bv, B.guideTeam, 'team-report') : '') +
          `<h2>${escFull(B.privacyTitle)}</h2>` + B.privacy.map(x => `<p>${escFull(x)}</p>`).join('') +
          `<h2>${escFull(B.boundsTitle)}</h2><p>${escFull(B.bounds)}</p>` +
          `<h2>${escFull(B.teamTitle)}</h2><p>${escFull(B.team)}</p>` +
          `<h2>${escFull(B.payTitle)}</h2>` + B.pay.map(x => `<p>${escFull(x)}</p>`).join('') +
          `<h2>${escFull(B.faqTitle)}</h2>` + B.faq.map(it => `<h3 class="xq">${escFull(it.q)}</h3><p>${escFull(it.a)}</p>`).join('') +
          `<h2 id="request">${escFull(F.title)}</h2><p>${escFull(F.lead)}</p>`) +
          businessHTML({ T: BT, esc: escFull, email: feedbackEmail, pdLabel: pdOn ? pdLabelHtml(L, '../') : '' }) +
          `<p class="seealso">${docLink('extended-report/', C.product)} · ${docLink('services/', sv)} · ${docLink('offer/', of)}</p>`,
        files: ['src/business.js'].concat(ws ? ['src/workshop.js','src/workshop-client.js','src/workshop.css','src/workshop.svg'] : []).concat(hasBizBuy(L) ? ['src/biz-buy.js'].concat(fs.existsSync(path.join(ASSETS, 'business')) ? fs.readdirSync(path.join(ASSETS, 'business')).filter(f => f.startsWith(L.lang + '-')).map(f => 'src/assets/business/' + f) : []) : []), css: hasBizBuy(L) ? bizCss + guideCss + (ws ? workshopPage.css : '') : undefined,
        pageJs: businessJs + `initBusiness({T: ${JSON.stringify(BT).replace(/</g, '\\u003c')}, L: L, esc: esc, $: $, endpoint: ${jsStr(cfg.sendEndpoint)}, token: ${jsStr(cfg.sendToken)}, email: ${jsStr(feedbackEmail)}, pdVersion: ${jsStr(pdOn ? consentVersion(L) : '')}});` +
          (hasBizBuy(L) ? bizBuyJs + (ws ? workshopPage.js : '') + `initBizBuy({${ws ? 'workshop: initWorkshop, copy: ' + JSON.stringify(workshopPage.clientCopy(L)).replace(/</g, '\\u003c') + ', kitPrice: ' + kitPrice(L) + ', ' : ''}T: ${JSON.stringify(bizBuyT(L)).replace(/</g, '\\u003c')}, L: L, esc: esc, $: $, endpoint: ${jsStr(payEndpoint)}, packs: ${JSON.stringify(wsPacks)}, retail: ${packRetail(L)}, min: ${businessPacks[0].from}, max: 1000, cur: ${jsStr(L.content.services.currency)}, email: ${jsStr(feedbackEmail)}});` : '') });
      // страница команды для покупателя кодов (/business/team/#t=…, ссылка из письма с кодами): только числа и кнопка «Получить отчёт о команде»; в поиск не попадает
      if (hasBizBuy(L)) { const TP = B.teamPage, mailA = `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`;
        const TT = Object.assign({}, TP, { notFoundHtml: escFull(TP.notFound).replace('{email}', mailA), errorHtml: escFull(TP.error).replace('{email}', mailA) });
        writeContentPage(L, 'business/team/', { noindex: true, noDate: true, navKey: 'nav.services', langs: [L], title: TP.title, description: TP.description,
          crumbs: [Object.assign({}, svcCrumb, { href: '../../services/' }), { name: t('nav.business'), href: '../', sub: 'business/' }, { name: TP.h1 }], css: teamCss,
          content: `<div class="eyebrow">${escFull(t('nav.business'))}</div><h1>${escFull(TP.h1)}</h1><p class="lead">${escFull(TP.lead.replace('{days}', '3'))}</p>` +
            `<div id="teamBox" aria-live="polite"></div>` + `<h2>${escFull(TP.howTitle)}</h2>` +
            `<ol>${TP.how.map(x => `<li>${escFull(x).replace('{group}', C.group ? `<a href="../../group/">${escFull(TP.groupLink)}</a>` : escFull(TP.groupLink))}</li>`).join('')}</ol>` +
            `<p class="seealso"><a href="../">${escFull(C.business.h1)} ${arrow(L)}</a></p>`,
          files: ['src/biz-buy.js'],
          pageJs: bizBuyJs + `initTeamPage({T: ${JSON.stringify(TT).replace(/</g, '\\u003c')}, L: L, esc: esc, $: $, endpoint: ${jsStr(payEndpoint)}});` }); }
    }
    // /kit/ — набор ведущего: что внутри (с картинками-образцами), кому подойдёт, план занятия, цена и заявка (src/business.js, цель kit-request)
    if (hasKit(L)) {
      const KT = C.kit, F = KT.form, kprice = fmtPrice(L, kitPrice(L));
      const kv = s2 => String(s2).replace(/\{price\}/g, kprice);
      // покупка на сайте (hasKitBuy, с 2026-11-06): кнопка вверху ведёт к форме «Купить» в разделе о цене; заявка остаётся только для оплаты по счёту
      // (buy.invoice, русская версия), в остальных языках вместо неё — строка «Вопросы — на e-mail»
      const KB = hasKitBuy(L) ? KT.buy : null, inv = KB && KB.invoice;
      const KF = { name: t('intro.nameLabel'), email: t('contact.emailLabel'), size: F.size, sizes: F.sizes, interest: F.interest, interests: KB ? null : F.interests,
        comment: F.comment, commentPlaceholder: F.commentPlaceholder, button: F.button, subject: F.subject, sent: F.sent, needInterest: F.needInterest,
        requiredNote: t('intro.requiredNote'), nameRequired: t('intro.nameRequired'), emailRequired: t('intro.emailRequired'), pdRequired: L.ui['pd.required'] || '',
        sending: t('contact.sending'), sendFailed: t('contact.sendFailed'), tooMany: t('contact.tooMany'), privacyNote: F.privacy, goal: 'kit-request' };
      const inside = `<div class="kitgrid">` + KT.inside.map(it => `<article class="kititem">` +
        (it.img && fs.existsSync(path.join(ASSETS, 'kit', it.img + '.jpg')) ? `<a class="kitimg" href="${relRoot(L, 'kit/')}kit/${it.img}.jpg" target="_blank" rel="noopener"><img src="${relRoot(L, 'kit/')}kit/${it.img}.jpg" alt="${escFull(it.alt)}" loading="lazy" decoding="async"></a>` : '') +
        `<h3>${escFull(it.title)}</h3><p>${escFull(it.text)}</p></article>`).join('') + `</div>`;
      writeContentPage(L, 'kit/', { navKey: 'nav.services', langs: locales.filter(hasKit), title: kv(KT.title), description: kv(KT.description), crumbs: [svcCrumb, { name: KT.h1 }],
        content: `<div class="eyebrow">${escFull(t('nav.services'))}</div><h1>${escFull(KT.h1)}</h1><p class="lead">${escFull(KT.lead)}</p>` +
          `<ul class="xfacts">${KT.facts.map(x => `<li>${escFull(kv(x))}</li>`).join('')}</ul>` +
          (KB ? `<p class="small sendstatus kitstatus" id="kitStatus" aria-live="polite" hidden></p>` : '') +
          `<p><a class="btn" href="${KB ? '#buy' : '#request'}" data-goal="kit-cta">${escFull(KB ? KB.button : KT.button)}</a></p>` +
          (hasWorkshop(L) ? workshopLinks.kitLink + `<p>${workshopLinks.priceLink}</p>` : '') +
          `<h2>${escFull(KT.insideTitle)}</h2>` + inside +
          `<h2>${escFull(KT.forTitle)}</h2>` + listHtml('ul', KT.for) +
          `<h2>${escFull(KT.planTitle)}</h2>` + listHtml('ol', KT.plan) +
          (hasBusiness(L) ? `<h2>${escFull(KT.reportTitle)}</h2><p>${hasWorkshop(L) ? workshopLinks.kitHow : escFull(KT.report).replace('{business}', link('business/', KT.reportLink))}</p>` : '') +
          (KB ? `<h2 id="buy" class="kitbuyh">${escFull(KT.priceTitle)}</h2>` + KB.price.map(x => `<p>${escFull(kv(x))}</p>`).join('') + kitBuyHTML(L, KB, kv)
            : `<h2>${escFull(KT.priceTitle)}</h2>` + KT.price.map(x => `<p>${escFull(kv(x))}</p>`).join('')) +
          `<h2>${escFull(KT.faqTitle)}</h2>` + KT.faq.map(it => `<h3 class="xq">${escFull(it.q)}</h3><p>${escFull(it.a)}</p>`).join('') +
          (KB && !inv ? `<p>${escFull(KB.questions).replace('{email}', `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`)}</p>`
            : `<h2 id="request">${escFull(inv ? inv.title : F.title)}</h2><p>${escFull(inv ? inv.lead : F.lead)}</p>` +
              businessHTML({ T: KF, esc: escFull, email: feedbackEmail, pdLabel: pdOn ? pdLabelHtml(L, '../') : '' })) +
          `<p class="seealso"><a href="../pdf/">${escFull(t('nav.pdf'))} ${arrow(L)}</a>` + (C.group ? ` · <a href="../group/">${escFull(C.group.h1)} ${arrow(L)}</a>` : '') + (hasBusiness(L) ? ` · ${docLink('business/', C.business)}` : '') + `</p>`,
        files: ['src/business.js', 'src/kit-buy.js'],
        pageJs: (KB && !inv ? '' : businessJs + `initBusiness({T: ${JSON.stringify(KF).replace(/</g, '\\u003c')}, L: L, esc: esc, $: $, endpoint: ${jsStr(cfg.sendEndpoint)}, token: ${jsStr(cfg.sendToken)}, email: ${jsStr(feedbackEmail)}, pdVersion: ${jsStr(pdOn ? consentVersion(L) : '')}});`) +
          (KB ? kitBuyJs + `initKitBuy({T: ${JSON.stringify(kitBuyT(L, KB)).replace(/</g, '\\u003c')}, L: L, esc: esc, $: $, endpoint: ${jsStr(payEndpoint)}, price: ${kitPrice(L)}, currency: ${jsStr((C.services && C.services.currency) || 'USD')}, email: ${jsStr(feedbackEmail)}});` : '') });
    }
    // /gift/ — подарочные сертификаты (hasGift, с 2026-11-14): что это, образец (вид сертификата — giftCertHTML из src/gift.js, PDF-образцы — src/assets/gift/),
    // как воспользоваться, что получит человек, форма заказа (src/gift.js: число, именные, куда прислать, подпись, e-mail, оплата) и вопросы.
    // Блок «Вам подарили…» показывается получателю, открывшему ссылку с сертификата (#g=<код>). Цены — метка обычной цены (markR) и пересчёт в скрипте.
    if (hasGift(L)) {
      const GT = C.gift, GO = GT.order, CT = GT.cert, gprice = markR(L), home = urlOf(L.lang), gsite = siteUrl;
      const gv = str => String(str).replace(/\{price\}/g, gprice).replace(/\{months\}/g, GIFT.months).replace(/\{from\}/g, GIFT.offFrom).replace(/\{pct\}/g, GIFT.offPct).replace(/\{max\}/g, GIFT.max);
      if (!qrLib) { qrLib = {}; vm.createContext(qrLib); vm.runInContext(fs.readFileSync(path.join(__dirname, 'src', 'qr.js'), 'utf8'), qrLib); }
      const SAMPLE = 'K7MP3QXT9HWA', sampleUrl = home + 'gift/#g=' + SAMPLE, gqr = qrLib.qrSVG(sampleUrl, { dark: '#1B2027' });
      const until = new Intl.DateTimeFormat(L.dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(2027, 10, 14)));
      const certOf = new Function(giftJs + '; return giftCertHTML;')();
      const sampleCert = certOf(CT, { name: GT.sampleName, from: GT.sampleFrom, code: SAMPLE.replace(/(.{4})(?=.)/g, '$1-'), url: sampleUrl, qr: gqr, until, sample: true, home, site: gsite, email: feedbackEmail, lang: L.lang });
      const pdfs = ['named', 'plain'].filter(k => fs.existsSync(path.join(ASSETS, 'gift', `${L.lang}-${k}.pdf`)));
      const pair = (b, tx) => `<li><b>${escFull(b)}</b> ${escFull(gv(tx))}</li>`;
      const M = GT.mock, only = retailOffer.items.slice(0,3);
      const pdfLink = k => `<a href="${relRoot(L, 'gift/')}gift/${L.lang}-${k}.pdf" target="_blank" rel="noopener">${escFull(k === 'named' ? GT.samplePdfNamed : GT.samplePdfPlain)}</a>`;
      const opt = (name, value, x, checked) => `<label class="go-opt"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}><span><b>${escFull(x[0])}</b><small>${escFull(x[1])}</small></span></label>`;
      const email = `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`;
      const faqA = a => escFull(gv(a)).replace('{email}', email).replace('{business}', hasBusiness(L) ? `<a href="../business/">${escFull(GO.businessLink)}</a>` : escFull(GO.businessLink))
        .replace('{refund}', `<a href="../refund/">${escFull(GT.refundLink)}</a>`);
      const content = `<section class="gift-for" id="giftFor" hidden><div class="eyebrow">${escFull(GT.recipient.eyebrow)}</div><h2>${escFull(GT.recipient.title)}</h2>` +
          `<p class="gf-text"></p><div class="gf-acts"><a class="btn" href="../#test">${escFull(GT.recipient.start)}</a><span class="gf-result" hidden><a href="../">${escFull(GT.recipient.result)}</a> — ${escFull(GT.recipient.resultNote)}</span></div></section>` +
        `<div class="eyebrow">${escFull(GT.eyebrow)}</div><h1>${escFull(GT.h1)}</h1><p class="lead">${escFull(GT.lead)}</p>` +
        `<ul class="xfacts">${GT.facts.map(x => `<li>${escFull(gv(x))}</li>`).join('')}</ul>` +
        `<p class="small sendstatus giftstatus" id="giftStatus" aria-live="polite" hidden></p><a class="small help-status" href="../help/#lostgift">${escFull(GT.faq[4].q)}</a>` +
        `<p class="gift-ctas"><a class="btn" href="#order" data-goal="gift-cta">${escFull(GT.cta)}</a><a class="gift-link" href="#sample">${escFull(GT.sampleLink)}</a></p>` +
        `<h2>${escFull(GT.whoTitle)}</h2><div class="gift-who">${GT.who.map(x => `<div><b>${escFull(x[0])}</b><span>${escFull(x[1])}</span></div>`).join('')}</div>` +
        `<h2 id="sample">${escFull(GT.sampleTitle)}</h2><p>${escFull(GT.sampleText)}</p>` +
        `<div class="gift-tabs" role="tablist" aria-label="${escFull(GT.tabsLabel)}"><button type="button" role="tab" aria-selected="true" data-v="named">${escFull(GT.tabs[0])}</button><button type="button" role="tab" aria-selected="false" data-v="plain">${escFull(GT.tabs[1])}</button></div>` +
        `<div class="certbox" id="giftSample">${sampleCert}</div>` +
        (pdfs.length === 2 ? `<p class="gift-pdfs small">${escFull(GT.samplePdf).replace('{named}', pdfLink('named')).replace('{plain}', pdfLink('plain'))}</p>` : '') +
        `<ul class="gift-ticks">${GT.ticks.map(x => pair(x[0], x[1])).join('')}</ul>` +
        `<h2>${escFull(GT.howTitle)}</h2><p>${escFull(GT.howLead)}</p><ol class="gift-how">` +
          GT.how.map((x, i) => `<li><div class="gh-t"><b>${escFull(x[0])}</b><span>${escFull(x[1]).replace('{site}', `<a href="../">${escFull(home.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`)}</span></div><div class="gh-pic" aria-hidden="true"><div class="ghm">` +
            (i === 0 ? `<div class="ghm-h">${escFull(M.head)}</div><div class="ghm-l"></div><div class="ghm-l short"></div><span class="ghm-btn">${escFull(M.start)}</span>`
              : i === 1 ? `<div class="ghm-h">${escFull(M.block)}</div><div class="ghm-row"><span class="ghm-in">${escFull(M.email)}</span><span class="ghm-btn">${escFull(M.buy)}</span></div><span class="ghm-a">${escFull(M.code)}</span>`
              : `<div class="ghm-lb">${escFull(M.codeLabel)}</div><span class="ghm-in mono">${SAMPLE.replace(/(.{4})(?=.)/g, '$1-')}</span><div class="ghm-lb">${escFull(M.email)}</div><span class="ghm-in">${escFull(M.emailSample)}</span><span class="ghm-btn">${escFull(M.get)}</span>`) +
            `</div></div></li>`).join('') + `</ol><p class="small muted">${escFull(GT.howNote)}</p>` +
        `<h2>${escFull(GT.getTitle)}</h2><p>${escFull(GT.getLead)}</p><ul class="gift-only">${only.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
        (sampleCount(L) >= 4 ? `<div class="gift-sheets">${[2, 3].map(i => `<img src="${relRoot(L, 'gift/')}extended/${L.lang}-i-${i}-s.webp" alt="${escFull(GT.sheetAlt.replace('{n}', i))}" loading="lazy" decoding="async">`).join('')}</div>` : '') +
        `<p class="small"><a href="../extended-report/">${escFull(GT.more)} ${arrow(L)}</a></p>` +
        `<h2 id="order">${escFull(GO.title)}</h2><p>${escFull(GT.getLead)}</p><form class="gift-order" id="giftOrder" novalidate>` +
          `<section class="go-step"><div class="go-n">1</div><div class="go-b"><h3>${escFull(GO.qtyTitle)}</h3><div class="go-qty">` +
            `<button type="button" class="go-pm" data-d="-1" aria-label="${escFull(GO.less)}">−</button><input type="number" id="giftQty" min="1" max="${GIFT.max}" value="${GIFT.offFrom}" inputmode="numeric" aria-label="${escFull(GO.qtyLabel)}">` +
            `<button type="button" class="go-pm" data-d="1" aria-label="${escFull(GO.moreBtn)}">+</button><span class="go-chips">${[1, 3, 5, 10, 20].filter(k => k <= GIFT.max).map(k => `<button type="button" class="go-chip" data-n="${k}">${k}</button>`).join('')}</span></div>` +
            `<p class="go-price" id="giftPrice" aria-live="polite"></p><p class="small muted">${escFull(gv(GO.big)).replace('{business}', hasBusiness(L) ? `<a href="../business/">${escFull(GO.businessLink)}</a>` : escFull(GO.businessLink))}</p></div></section>` +
          `<section class="go-step"><div class="go-n">2</div><div class="go-b"><h3>${escFull(GO.namedTitle)}</h3><div class="go-opts">${opt('gnamed', '0', GO.named[0], true)}${opt('gnamed', '1', GO.named[1])}</div></div></section>` +
          `<section class="go-step"><div class="go-n">3</div><div class="go-b"><h3>${escFull(GO.toTitle)}</h3><div class="go-opts">${opt('gto', 'me', GO.to[0], true)}${opt('gto', 'each', GO.to[1])}</div>` +
            `<div class="go-recip" id="giftRecip" hidden><div class="go-rhead"><b id="giftRecipTitle"></b><button type="button" class="gift-link" id="giftPasteBtn">${escFull(GO.paste)}</button></div>` +
            `<div class="go-paste" id="giftPasteBox" hidden><label for="giftPasteTa" class="small">${escFull(GO.pasteHint).replace('{fmt}', '<span id="giftPasteFmt"></span>')}</label><textarea id="giftPasteTa" class="ym-disable-keys" rows="5"></textarea>` +
            `<p><button type="button" class="btn go-sm" id="giftPasteApply">${escFull(GO.pasteApply)}</button></p></div><div class="go-rows" id="giftRows"></div></div></div></section>` +
          `<section class="go-step"><div class="go-n">4</div><div class="go-b"><h3>${escFull(GO.signTitle)}</h3>` +
            `<div class="field"><label for="giftFrom">${escFull(GO.fromLabel)} <span class="muted">${escFull(GO.fromOptional)}</span></label><input type="text" id="giftFrom" class="ym-disable-keys" maxlength="60" placeholder="${escFull(GO.fromPh)}"><div class="hint">${escFull(GO.fromHint)}</div></div>` +
            `<div class="field"><label for="giftEmail">${escFull(GO.emailLabel)}<span class="req">*</span></label><input type="email" id="giftEmail" class="ym-disable-keys" autocomplete="email" inputmode="email" maxlength="64" required><div class="hint" id="giftEmailHint">${escFull(GO.emailHint)}</div></div>` +
            `<label class="check go-agree" id="giftAgreeRow" hidden><input type="checkbox" id="giftAgree"><span id="giftAgreeText"></span></label></div></section>` +
          `<section class="go-sum"><div class="go-prev"><div class="go-prevt small muted">${escFull(GO.previewTitle)}</div><div class="certbox" id="giftLive"></div></div>` +
            `<div class="go-total"><div class="small muted" id="giftSumWhat"></div><div class="go-big" id="giftSumBig"></div><div class="small" id="giftSumOld"></div>` +
            `<button class="btn go-pay" type="submit" id="giftPay">${escFull(GO.pay.replace('{total}', ''))}</button><p class="small sendstatus err" id="giftErr" aria-live="polite" hidden></p>` +
            `<p class="xnote">${escFull(GO.note).replace('{offer}', `<a href="../offer/">${escFull(C.offer.linkText)}</a>`)}</p>${payMethodsHtml(L)}</div></section>` +
        `</form>` +
        `<h2>${escFull(GT.faqTitle)}</h2>` + GT.faq.map(it => `<h3 class="xq">${escFull(it.q)}</h3><p>${faqA(it.a)}</p>`).join('') +
        `<p class="seealso"><a href="../extended-report/">${escFull(C.product.h1)} ${arrow(L)}</a>` + (hasBusiness(L) ? ` · <a href="../business/">${escFull(C.business.h1)} ${arrow(L)}</a>` : '') +
          ` · <a href="../offer/">${escFull(C.offer.h1)} ${arrow(L)}</a> · <a href="../refund/">${escFull(C.refund.h1)} ${arrow(L)}</a></p>`;
      const GTjs = { order: GO, recipient: GT.recipient, sampleName: GT.sampleName, sampleFrom: GT.sampleFrom };
      writeContentPage(L, 'gift/', { navKey: 'nav.services', langs: locales.filter(hasGift), title: gv(GT.title), description: gv(GT.description), crumbs: [{ name: t('nav.services'), href: '../services/', sub: 'services/' }, { name: GT.h1 }],
        css: giftCss+'\n#giftStatus[hidden]+.help-status{display:none}', content, files: ['src/gift.js', 'src/gift.css'].concat(pdfs.map(k => `src/assets/gift/${L.lang}-${k}.pdf`)),
        pageJs: giftJs + `\ninitGift({T: ${JSON.stringify(GTjs).replace(/</g, '\\u003c')}, C: ${JSON.stringify(CT).replace(/</g, '\\u003c')}, G: ${JSON.stringify(GIFT)}, base: ${langPair(L)[0]}, cur: ${jsStr(giftCur(L))}, endpoint: ${jsStr(payEndpoint)}, ` +
          `L: L, esc: esc, $: $, lsGet: lsGet, lsSet: lsSet, email: ${jsStr(feedbackEmail)}, qr: ${jsStr(gqr)}, sampleCode: ${jsStr(SAMPLE.replace(/(.{4})(?=.)/g, '$1-'))}, sampleUrl: ${jsStr(sampleUrl)}, until: ${jsStr(until)}, home: ${jsStr(home)}, site: ${jsStr(gsite)}});` });
    }
    // /pair/ — «DISC на двоих» (hasPair, с 2026-11-14, по просьбе заказчика; все языки с покупкой). Описание отчёта и «Пригласить»; по ссылке
    // #i=<код> — приглашение, по #p=<код>~<код> — сравнение двух профилей с формой заказа, после банка — статус (src/pair.js, src/pair.css).
    // Отчёт пишется под заказ (сессия Claude по обезличенным данным, сервер — private/server/src/pair.js), приходит в течение 24 часов
    if (hasPair(L)) {
      const PT = C.pair, PO = PT.order, home = urlOf(L.lang);
      const PP = pairPrice(L), pv = str => String(str).replace(/\{price\}/g, fmtPrice(L, PP.price)).replace(/\{owner\}/g, fmtPrice(L, PP.owner));
      const email = `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>`;
      const faqA = a => escFull(pv(a)).replace('{email}', email).replace('{refund}', `<a href="../refund/">${escFull(PT.refundLink)}</a>`);
      const sheets = [1, 2, 3, 4].filter(i => fs.existsSync(path.join(ASSETS, 'pair', `${L.lang}-${i}.webp`)));
      const radio = (name, value, label, checked, id) => `<label class="po-opt"><input type="radio" name="${name}" value="${value}"${id ? ` id="${id}"` : ''}${checked ? ' checked' : ''}><span>${escFull(label)}</span></label>`;
      const content =
        // приглашение (#i=…): видно только по ссылке
        `<section class="pr-invite" id="pairInvite" hidden><div class="eyebrow">${escFull(PT.invite.eyebrow)}</div><h2 id="piTitle"></h2><p>${escFull(PT.invite.text)}</p><p class="small muted" id="piProfile"></p>` +
          `<p><a class="btn" id="piStart" href="../#test">${escFull(PT.invite.start)}</a></p>` +
          `<div class="pr-have" id="piHave" hidden><h3>${escFull(PT.invite.haveTitle)}</h3><p class="small">${escFull(PT.invite.haveText)}</p>` +
          `<label class="check"><input type="checkbox" id="piConsent"><span id="piConsentText"></span></label><p class="small sendstatus err" id="piErr" hidden></p>` +
          `<p><button class="btn secondary" type="button" id="piCompare">${escFull(PT.invite.compare)}</button></p></div></section>` +
        // сравнение (#p=…)
        `<section class="pr-compare" id="pairCompare" hidden><div class="eyebrow">${escFull(PT.h1)}</div><h1 id="pcTitle"></h1><p class="lead">${escFull(PT.compare.lead)}</p>` +
          `<div class="pr-chartbox"><div id="pcChart"></div><p class="small muted" id="pcLegend"></p><h3>${escFull(PT.compare.profiles)}</h3><ul id="pcProfiles"></ul></div>` +
          // с 2026-11-14 (по просьбе заказчика): бесплатное описание пары — только затравка (summary), без text, common и friction —
          // они остаются на страницах совместимости; вместо них — «Чего нет в бесплатном сравнении, но есть в отчёте» (compare.only)
          `<h2>${escFull(PT.compare.pairTitle)}</h2><p id="pcSummary"></p>` +
          `<div class="pr-two"><div><h3>${escFull(PT.compare.closeTitle)}</h3><p id="pcClose"></p></div><div><h3>${escFull(PT.compare.gapTitle)}</h3><p id="pcGap"></p></div></div>` +
          `<section class="pr-only"><h2>${escFull(PT.compare.only.title)}</h2><p>${escFull(PT.compare.only.text)}</p><ul>${PT.compare.only.items.map(x => `<li><b>${escFull(x[0])}</b> — ${escFull(x[1])}</li>`).join('')}</ul></section>` +
          (sheets.length ? `<div class="pr-sheets">${sheets.map(i => `<img src="${relRoot(L, 'pair/')}pair/${L.lang}-${i}.webp" alt="${escFull(PT.sheetAlt.replace('{n}', i))}" loading="lazy" decoding="async" width="480" height="679">`).join('')}</div>` : '') +
          `<h2 id="order">${escFull(PO.title)}</h2><form class="pr-order" id="pairOrder" novalidate>` +
            `<div class="field"><label for="poEmail">${escFull(PO.emailLabel)}<span class="req">*</span></label><input type="email" id="poEmail" class="ym-disable-keys" autocomplete="email" inputmode="email" maxlength="64" required><div class="hint">${escFull(PO.emailHint)}</div></div>` +
            `<div class="field"><label for="poCopy">${escFull(PO.copyLabel)} <span class="muted">${escFull(PO.copyOptional)}</span></label><input type="email" id="poCopy" class="ym-disable-keys" inputmode="email" maxlength="64"><div class="hint">${escFull(PO.copyHint)}</div></div>` +
            `<fieldset class="po-rel"><legend>${escFull(PO.relTitle)}</legend><div class="po-opts">${PO.rels.map((r, i) => radio('porel', r[0], r[1], i === PO.rels.length - 1)).join('')}</div><p class="small muted">${escFull(PO.relHint)}</p>` +
              `<div class="po-lead" id="poLead" hidden><b class="small">${escFull(PO.leadTitle)}</b><div class="po-opts">${radio('polead', 'a', '', false, 'poLeadA')}${radio('polead', 'b', '', false, 'poLeadB')}</div></div></fieldset>` +
            `<div class="po-total"><div class="po-big" id="poPrice">${escFull(pairMoney(L, PP.price))}</div><p class="small muted">${escFull(pv(PO.priceNote))}</p>` +
            `<label class="check"><input type="checkbox" id="poAgree"><span>${escFull(PO.agree).replace('{offer}', `<a href="../offer/">${escFull(C.offer.linkText)}</a>`)}</span></label>` +
            `<button class="btn po-pay" type="submit" id="poPay">${escFull(pv(PO.buy))}</button><p class="small sendstatus err" id="poErr" aria-live="polite" hidden></p>` +
            `<p class="xnote">${escFull(PO.when)}</p>${payMethodsHtml(L)}</div></form>` +
          `<div class="pr-sharecard"><h3>${escFull(PT.compare.shareTitle)}</h3><p class="small">${escFull(PT.compare.shareText)}</p><div id="pcShare"></div></div></section>` +
        // описание отчёта (без хэша и под приглашением)
        `<p class="pr-status" id="pairStatus" aria-live="polite" hidden></p><a class="small help-status" href="../help/#pair">${escFull(helpCenter.copy(L.lang).topics.pair[0])}</a>` +
        `<div id="pairLanding"><div class="eyebrow">${escFull(PT.eyebrow)}</div><h1>${escFull(PT.h1)}</h1><p class="lead">${escFull(PT.lead)}</p>` +
          `<ul class="xfacts">${PT.facts.map(x => `<li>${escFull(pv(x))}</li>`).join('')}</ul>` +
          `<p><a class="btn" href="#invite" data-goal="pair-cta">${escFull(PT.cta)}</a></p>` +
          `<h2>${escFull(PT.howTitle)}</h2><ol class="pr-how">${PT.how.map(x => `<li><b>${escFull(x[0])}</b><span>${escFull(x[1])}</span></li>`).join('')}</ol>` +
          `<h2>${escFull(PT.insideTitle)}</h2><ul class="pr-inside">${PT.inside.map(x => `<li><b>${escFull(x[0])}</b> — ${escFull(x[1])}</li>`).join('')}</ul>` +
          (sheets.length ? `<h3>${escFull(PT.sheetsTitle)}</h3><div class="pr-sheets">${sheets.map(i => `<img src="${relRoot(L, 'pair/')}pair/${L.lang}-${i}.webp" alt="${escFull(PT.sheetAlt.replace('{n}', i))}" loading="lazy" decoding="async" width="480" height="679">`).join('')}</div>` : '') +
          `<h2>${escFull(PT.forTitle)}</h2><div class="pr-for">${PT.for.map(x => `<div><b>${escFull(x[0])}</b><span>${escFull(x[1])}</span></div>`).join('')}</div>` +
          `<h2>${escFull(PT.madeTitle)}</h2><p>${escFull(PT.made).replace('{howMade}', `<a href="../${HOWMADE_SUB}">${escFull(PT.howMadeLink)}</a>`)}</p><p class="small muted">${escFull(PT.limits)}</p>` +
          `<h2 id="invite">${escFull(PT.inviteTitle)}</h2><div class="pr-invitebox" id="pairInviteBox"><p>${escFull(PT.inviteNoTest)}</p><p><a class="btn" href="../#test">${escFull(PT.ctaTest)}</a></p></div>` +
          `<h2>${escFull(PT.faqTitle)}</h2>` + PT.faq.map(it => `<h3 class="xq">${escFull(it.q)}</h3><p>${faqA(it.a)}</p>`).join('') +
          `<p class="seealso"><a href="../extended-report/">${escFull(C.product.h1)} ${arrow(L)}</a> · <a href="../compatibility/">${escFull(t('nav.compat'))} ${arrow(L)}</a> · ` +
            `<a href="../offer/">${escFull(C.offer.h1)} ${arrow(L)}</a> · <a href="../refund/">${escFull(C.refund.h1)} ${arrow(L)}</a></p></div>`;
      const PTjs = { invite: PT.invite, compare: PT.compare, order: PO, status: PT.status, inviteText: PT.inviteText, inviteNoTest: PT.inviteNoTest, inviteMsg: PT.inviteMsg, ctaTest: PT.ctaTest,
        inviteBtn: PT.inviteBtn, yourName: PT.yourName, yourNameHint: PT.yourNameHint, needYourName: PT.needYourName, noName: PT.mail.noName };   // имя для результата без имени — с 2026-11-15
      const pairsJs = Object.fromEntries(Object.entries(C.compatibility.pairs).map(([k, v]) => [k, { summary: v.summary }]));
      const profJs = Object.fromEntries(Object.entries(L.profiles).map(([k, v]) => [k, { name: v.name }]));
      writeContentPage(L, 'pair/', { navKey: 'nav.services', langs: locales.filter(hasPair), title: pv(PT.title), description: pv(PT.description), crumbs: [{ name: t('nav.services'), href: '../services/', sub: 'services/' }, { name: PT.h1 }],
        css: pairCss+'\n#pairStatus[hidden]+.help-status{display:none}', content, files: ['src/pair.js', 'src/pair.css'].concat(sheets.map(i => `src/assets/pair/${L.lang}-${i}.webp`)),
        pageJs: pairJs + `\ninitPair({T: ${JSON.stringify(PTjs).replace(/</g, '\\u003c')}, pairs: ${JSON.stringify(pairsJs).replace(/</g, '\\u003c')}, profiles: ${JSON.stringify(profJs).replace(/</g, '\\u003c')}, ` +
          `BK: ${BLOCK_KEYS}, price: ${PP.price}, cur: ${jsStr(PP.cur)}, money: ${jsStr(L.content.services.price)}, loc: ${jsStr(L.dateLocale)}, endpoint: ${jsStr(payEndpoint)}, lang: ${jsStr(L.lang)}, home: '../', email: ${jsStr(feedbackEmail)}, esc: esc, $: $, lsGet: lsGet, lsSet: lsSet});` });
    }
    // /big-five/ — тест «Большая пятёрка» (с 2026-11-14, по решению заказчика; русская версия, с 2026-11-15 — все 13 языков; content.bigfive в локали).
    // Новый тест на своих адресах: главная и шапка не трогаются (правила поиска — private/TESTS-PLAN.md, раздел 2.2); hreflang — между языками,
    // Для каждой статьи hreflang и переключатель ведут на тот же slug, x-default — английская версия.
    // Тест и результат — в браузере (src/bigfive.js), на сервер ничего не уходит. Стартовый блок (#bfApp) отдаётся в HTML для поисковиков.
    if (L.content.bigfive) {
      const B = L.content.bigfive;
      const fmtT = (str, v) => String(str).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
      if (C.temperament) {
        writeContentPage(L, 'temperament/', temperament.page(L, escFull, bigfiveCss));
        const poster=require('./src/test-video/temperament')(L.lang)?.poster;
        if (poster) fs.copyFileSync(path.join(SRC,'test-video',poster),path.join(OUT,pathOf(L.lang),'temperament',poster));
        const {pages,size}=paperFiles['temperament-test-'+L.lang+'.pdf'];
        const form=makePaper('temperament','../../',fmtT(B.paper.meta,{pages,size:fmtSize(size)}));
        for (const [slug, article] of temperament.guides(L, escFull, bigfiveCss, form))
          writeContentPage(L, 'temperament/' + slug + '/', article);
      }
      if (duoCopy(L)) {
        const sub='big-five/duo/';
        const page=duo.render(L,cfg,payEndpoint,feedbackEmail,urlOf(L.lang)+sub,escFull);
        writeContentPage(L,sub,{...page,navKey:bfNavKey(L,''),langs:locales.filter(duoCopy),privateInputs:true,
          crumbs:[{name:B.h1,href:'../',sub:'big-five/'},{name:B.duo.h1}]});
        fs.copyFileSync(path.join(SRC,'assets/bigfive/duo-example-'+L.lang+'.pdf'),path.join(OUT,pathOf(L.lang),sub,'example.pdf'));
      }
      if (packCopy(L)) {
        const sub = 'big-five/report-pack/';
        const page = pack.render(L,cfg,payEndpoint,feedbackEmail,urlOf(L.lang)+sub,escFull);
        writeContentPage(L,sub,{...page,navKey:bfNavKey(L,''),langs:locales.filter(packCopy),privateInputs:true,
          crumbs:[{name:B.h1,href:'../',sub:'big-five/'},{name:B.reportPack.h1}]});
      }
      if (facCopy(L)) {
        const sub = 'big-five/facilitator-kit/';
        const page = facilitator.render(L, facilitator.rate(L, cfg), payEndpoint, feedbackEmail, urlOf(L.lang) + sub, escFull);
        writeContentPage(L, sub, { ...page, navKey: bfNavKey(L, ''), langs: locales.filter(facCopy), privateInputs: true,
          crumbs: [{ name: B.h1, href: '../', sub: 'big-five/' }, { name: B.facilitatorKit.h1 }] });
      }
      if (careerCopy(L)) {
        const sub = 'big-five/career-kit/';
        const page = careerKit.render(L, careerKit.rate(L, cfg), payEndpoint, feedbackEmail, urlOf(L.lang) + sub, escFull);
        writeContentPage(L, sub, { ...page, navKey: bfNavKey(L, ''), langs: locales.filter(careerCopy), privateInputs: true,
          crumbs: [{ name: B.h1, href: '../', sub: 'big-five/' }, { name: B.careerKit.h1 }] });
        fs.copyFileSync(path.join(SRC, careerKit.sample(L)), path.join(OUT, pathOf(L.lang), sub, 'guide.jpg'));
      }
      // статьи о Большой пятёрке (content.bigfive.articles, с 2026-11-15): /big-five/<slug>/, список — на странице теста, ссылки «Подробнее о черте» — в результате
      const A = B.articles || [], AU = B.articlesUi || {}, artBySlug = Object.fromEntries(A.map(x => [x.slug, x]));
      const practice = L.content.bigfivePractice;
      if (practice) for (const [i, slug] of bfPractice.slugs.entries()) {
        const a = practice.articles[i], sub = 'big-five/' + slug + '/';
        const { content, downloads } = bfPractice.render(L, i, hl(L.lang), escFull);
        writeContentPage(L, sub, { navKey: bfNavKey(L, ''), article: true, title: a.title, description: a.description,
          langs: locales.filter(x => x.content.bigfivePractice), privateInputs: true,
          crumbs: [{ name: B.h1, href: '../', sub: 'big-five/' }, { name: a.h1 }],
          content: content + (['couples','relationships'].includes(slug) ? duoCard(L,'../') : '') + (['consultation', 'job-choice'].includes(slug) ? careerCard(L, '../') : '') + (slug==='workshop' ? facCard(L,'../') : '') + (['consultation','workshop'].includes(slug) ? packCard(L,'../') : ''),
          css: bigfiveCss + bfPractice.css, pageJs: bfPractice.pageJs, files: ['src/bigfive.css', ...bfPractice.files] });
        for (const [file, html] of Object.entries(downloads)) {
          fs.writeFileSync(path.join(OUT, pathOf(L.lang), sub, file), html);
        }
      }
      const bfArtList = () => A.length ? `<h2 id="bfGuides">${escFull(AU.title)}</h2><ul class="bf-arts">` +
        A.map(x => `<li><a href="${x.slug}/"><strong>${escFull(x.h1)}</strong></a></li>`).join('') + '</ul>' : '';
      const sources = refs => `<ul class="bf-src">${refs.map(ref => {
        const url = bfReferences.find(([pattern]) => pattern.test(ref))?.[1];
        const label = escFull(ref);
        return `<li dir="auto">${url ? `<a href="${url}">${label}</a>` : label}</li>`;
      }).join('')}</ul>`;
      const TRAIT_ART = { O: 'openness', C: 'conscientiousness', E: 'extraversion', A: 'agreeableness', N: 'neuroticism' };
      const BF_TRAITS = [['O', ['IT', 'OP']], ['C', ['IN', 'OR']], ['E', ['EN', 'AS']], ['A', ['CO', 'PO']], ['N', ['VO', 'WI']]];   // порядок OCEAN, как в src/bigfive.js
      const more = Object.fromEntries(Object.entries(TRAIT_ART).filter(([, v]) => artBySlug[v]).map(([k, v]) => [k, v + '/']));
      const video = require('./src/test-video/big-five')(L.lang);
      fs.copyFileSync(path.join(SRC,'test-video',video.poster), path.join(OUT,pathOf(L.lang),video.poster));
      const bibliography = B.sections.at(-1);
      const content = `<div class="eyebrow">${escFull(B.eyebrow)}</div><h1>${escFull(B.h1)}</h1>` +
        `<div id="bfApp" class="bf-app"><p class="lead">${escFull(B.lead)}</p><ul class="bf-facts">${[B.facts[0], B.facts[2]].map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
        `<div class="bf-start" id="bfStartBox"><button type="button" class="btn" id="bfStart" disabled>${escFull(B.start)}</button>` +
        (B.paper?.entry ? `<p class="bf-last"><button type="button" class="linkbtn" id="bfPaper" disabled>${escFull(B.paper.entry.introLink)}</button></p>` : '') +
        '</div></div>' +
        `<div id="bfAbout"><p class="bf-note">${escFull(B.facts[3])} · ${escFull(AU.reportNote)}</p><p class="bf-shortcuts"><a href="#bfGuides">${escFull(AU.title)}</a> · ${practice ? `<a href="#practice">${escFull(practice.heading)}</a> · ` : ''}<a href="pdf/">${escFull(B.paperPage.title)}</a></p>` +
        testGuide.preview(L,'bigfive',escFull) + video.html + testGuide.method(L,'bigfive',escFull) +
        sectionsHtml(B.sections.slice(0, -1)) + `<h2>${escFull(bibliography.h)}</h2>` + sources(bibliography.ul) +
        `<h2>${escFull(B.faqTitle)}</h2>` + B.faq.map(it => `<h3 class="bf-fq">${escFull(it.q)}</h3><p>${escFull(it.a)}</p>`).join('') + bfArtList() + (practice ? bfPractice.links(practice, escFull) : '') + careerCard(L, '') + facCard(L, '') + packCard(L, '') + duoCard(L, '') + attachment.recommendation(L,escFull,'../') + `</div>`;
      const {how, heading, question, inside, related} = L.content.situations.display;
      const ui = {how, heading, question, inside, related, own:L.ui['report.own'], close:L.ui['share.close'],
        save:L.ui['share.title'], share:L.ui['share.profile'], copy:L.content.group.copyText, copied:L.ui['toast.copied'],
        manual:L.ui['toast.copyManual'], printNA:L.ui['toast.printNA'], discName:L.brand, footer:footShort(L,'../'),
        kit:facCopy(L) ? {h1:B.facilitatorKit.h1, text:B.facilitatorKit.tagline, more:B.facilitatorKit.more} : null};
      const BT = { ui, lang:L.lang, situations: B.situations, redeem:packCopy(L)?B.reportPack.redeem:undefined, start: B.start, resume: B.resume, restart: B.restart, showLast: B.showLast, step: B.step, count: B.count, hint: B.hint, scale: B.scale,
        next: B.next, back: B.back, finish: B.finish, needAll: B.needAll, items: B.items, result: B.result, traits: B.traits, aspects: B.aspects,
        paper: B.paper && B.paper.entry && paperFiles[`big-five-test-${L.lang}.pdf`] ? B.paper.entry : undefined };   // ввод сумм с бланка (#paper, с 2026-11-16)
      // покупка расширенного отчёта под результатом (hasBfBuy): тексты формы — те же, что у отчёта DISC (homePay), имя — своя подсказка; листы образца — /bigfive/
      const BR = B.report, bfSheets = ['standard','premium',2,3,4];
      const buy = hasBfBuy(L) ? (() => { const HP = homePay(L, false), base = '../../' + pathOf(L.lang);
        const T = Object.assign({}, HP, { code: null, guarantee: '', payPage: '', noteHtml: HP.noteHtml.replace(/\{base\}/g, base), errorHtml: HP.errorHtml.replace(/\{base\}/g, base), nameHint: BR.block.nameHint || HP.nameHint });
        const choice = bfReportChoice(L);
        return { T, choice,
          thanks: BR.thanks, fail: BR.fail, endpoint: payEndpoint, L: { lang: L.lang, dateLocale: L.dateLocale },
          price: withPrice(L, L.content.product.price), currency:choice.editions.currency }; })() : null;
      writeContentPage(L, 'big-five/', { navKey: bfNavKey(L, ''), footer: B.facts[0], testCopy: JSON.stringify([B.items, B.scale, B.hint]), langs: locales.filter(x => x.content.bigfive), ldType: 'WebApplication', title: B.title, description: B.description, crumbs: [{ name: B.h1 }],
        privateInputs:!!packCopy(L) || !!C.temperament, css: video.css+bigfiveCss+(C.temperament ? temperament.questionCss : '')+(packCopy(L)?'\n'+pack.redeemCss:'')+'\n'+bigfiveSituationsCss+'\n'+resultPriceCss+'\n'+situationsCss, content, files: [...video.files, 'src/bigfive.js', 'src/bf-result.js', 'src/bigfive-mail.js', 'src/bigfive.css', 'src/bigfive-situations.css','src/result-price.js','src/result-price.css'].concat(packCopy(L)?['src/bf-pack-redeem.js','src/bf-pack-redeem.css']:[]).concat(buy ? ['src/pay.js','src/bf-editions.json','src/editions.js','src/editions.css'].concat(bfSheets.map(i => `src/assets/bigfive/${L.lang}-v2-${i}.webp`)) : []),
        ldExtra: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: B.faq.map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })) }],
        pageJs: video.js + (buy ? editionPayJs + '\n' + resultPriceJs + '\n' : '') + situationsJs + '\n' + bfResultJs + '\n' + (packCopy(L)?pack.redeemJs+'\n':'') + bigfiveJs + (C.temperament ? temperament.continuation(L) : '') + (duoCopy(L)?'\n'+duo.entry(L,cfg):'') + `\ninitBigFive({${C.temperament ? 'temperament:resumeTemperament, ' : ''}T: ${JSON.stringify(BT).replace(/</g, '\\u003c')}, loc: ${jsStr(L.dateLocale)}, home: '../', more: ${JSON.stringify(more)}, moreText: ${jsStr(AU.traitMore || '')}, ` +
          `buy: ${buy ? JSON.stringify(buy).replace(/</g, '\\u003c') : 'null'}, esc: esc, $: $, lsGet: lsGet, lsSet: lsSet});` });
      // страницы статей: заголовок, вводный абзац, разделы, призыв к тесту после второго раздела и в конце, вопросы (FAQPage), источники, «Читайте также»
      for (const x of A) {
        const trait = Object.keys(TRAIT_ART).find(k => TRAIT_ART[k] === x.slug);
        const prompt = trait ? fmtT(AU.prompts.trait, { name: B.traits[trait].name }) : AU.prompts[x.slug] || AU.prompts.general;
        const cta = g => `<aside class="bf-cta"><p class="bf-ctat">${escFull(g === 'bf-article' ? prompt : AU.ctaTitle)}</p><p>${escFull(AU.ctaText)}</p><a class="btn" href="../" data-goal="${g}">${escFull(AU.ctaButton)}</a></aside>`;
        // «10 аспектов» (cards: 'aspects', с 2026-11-16): после первого раздела — карточки по чертам (описание черты, высокий и низкий уровень каждого аспекта,
        // ссылка на статью о черте), как сетка «16 профилей» у DISC; тексты — content.bigfive.traits и aspects (те же, что в результате теста)
        const LV = B.result.levels, capF = v => String(v).charAt(0).toUpperCase() + String(v).slice(1);
        const aspCards = x.cards === 'aspects' ? `<h2>${escFull(x.cardsTitle)}</h2><div class="bf-acards">` + BF_TRAITS.map(([k, as]) => { const T = B.traits[k];
          return `<section class="bf-acard"><h3>${escFull(T.name)}${T.en && !T.name.includes(T.en) ? ' <span>('+escFull(T.en)+')</span>' : ''}</h3><p class="bf-awhat">${escFull(T.what)}</p><div class="bf-apair">` +
            as.map(a => { const A = B.aspects[a]; return `<div><strong>${escFull(A.name)}</strong><p><b>${escFull(capF(LV[4]))}:</b> ${escFull(A.high)}</p><p><b>${escFull(capF(LV[0]))}:</b> ${escFull(A.low)}</p></div>`; }).join('') +
            `</div>` + (artBySlug[TRAIT_ART[k]] ? `<a class="bf-amore" href="../${TRAIT_ART[k]}/">${escFull(fmtT(AU.traitMore, { name: T.name }))} ${arrow(L)}</a>` : '') + `</section>`; }).join('') + `</div>` : '';
        const secs = x.sections.map((sec, i) => sectionsHtml([sec]) + (i === (aspCards ? 0 : 1) && x.sections.length > 3 ? cta('bf-article') : '') + (i === 0 ? aspCards : '')).join('');
        const rel = (x.related || []).filter(sl => artBySlug[sl] && sl !== x.slug);
        // статья без разделов («Вопросы и ответы», с 2026-11-16): вопросы сразу после вводного абзаца, без заголовка «Вопросы», призыв к тесту — после них
        const faqHtml = (x.faq && x.faq.length ? (x.sections.length ? `<h2>${escFull(AU.faqTitle)}</h2>` : '') + x.faq.map(it => `<h3 class="bf-fq">${escFull(it.q)}</h3><p>${escFull(it.a)}</p>`).join('') : '');
        const content = `<div class="eyebrow">${escFull(AU.eyebrow)}</div><h1>${escFull(x.h1)}</h1><p class="lead">${escFull(x.lead)}</p>` +
          secs + testGuide.practical(L,'bigfive',x.slug,escFull) + faqHtml + cta('bf-article-end') +
          (x.slug === 'disc' ? `<p><a href="../../" data-goal="bf-disc">${escFull(C.tests.items.find(it => it.test === 'disc').button)} ${arrow(L)}</a></p>` : '') +
          (x.sources && x.sources.length ? `<h2>${escFull(AU.sourcesTitle)}</h2>` + sources(x.sources) : '') +
          `<h2>${escFull(AU.relatedTitle)}</h2><ul class="bf-arts">${rel.map(sl => `<li><a href="../${sl}/"><strong>${escFull(artBySlug[sl].h1)}</strong></a></li>`).join('')}</ul>`;
        writeContentPage(L, `big-five/${x.slug}/`, { navKey: bfNavKey(L, x.slug), langs: locales.filter(locale => locale.content.bigfive?.articles?.some(article => article.slug === x.slug)), article: true, title: x.title, description: x.description, crumbs: [{ name: B.h1, href: '../', sub: 'big-five/' }, { name: x.h1 }],
          css: bigfiveCss, content, files: ['src/bigfive.css'],
          ldExtra: x.faq && x.faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: x.faq.map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })) }] : [] });
      }
      // /big-five/pdf/ — тот же путь, отдельная цель для выдачи файла.
      const BP = B.paper && { ...B.paper, ...B.paperPage, h1: B.paperPage.title, description: B.paperPage.lead, onlineNote: AU.ctaText };
      if (BP) {
        const {pages,size} = paperFiles[`big-five-test-${L.lang}.pdf`];
        const form = makePaper('bigfive','../../',fmtT(BP.meta,{pages,size:fmtSize(size)}));
        const dl = '<div class="card">' + form.html + '</div>';
        const content = `<div class="eyebrow">${escFull(AU.eyebrow)}</div><h1>${escFull(BP.h1)}</h1><p class="lead">${escFull(BP.lead)}</p>` + dl +
          sectionsHtml(BP.sections.slice(0, 2)) + `<p><a href="../#paper">${escFull(BP.entry.introLink)} ${arrow(L)}</a></p>` + sectionsHtml(BP.sections.slice(2)) +
          `<aside class="bf-cta"><p class="bf-ctat">${escFull(AU.ctaTitle)}</p><p>${escFull(BP.onlineNote)}</p><a class="btn" href="../" data-goal="bf-paper-online">${escFull(BP.online)}</a></aside>` +
          `<h2>${escFull(AU.relatedTitle)}</h2><ul class="bf-arts">${['what', 'aspects', 'results'].filter(sl => artBySlug[sl]).map(sl => `<li><a href="../${sl}/"><strong>${escFull(artBySlug[sl].h1)}</strong></a></li>`).join('')}<li><a href="../"><strong>${escFull(B.h1)}</strong></a></li></ul>`;
        writeContentPage(L, 'big-five/pdf/', { navKey: bfNavKey(L, 'pdf'), langs: locales, title: BP.title, description: BP.description, crumbs: [{ name: B.h1, href: '../', sub: 'big-five/' }, { name: BP.h1 }],
          css:bigfiveCss + form.css, content, files:['src/bigfive.css','src/paper-form.js','src/paper-files.json'], pageJs:form.js });
      }
    }
    // /tests/ — «Все тесты» (с 2026-11-15, по просьбе заказчика; где hasTests): карточки тестов сайта (content.tests.items, test — disc или bigfive;
    // «Большая пятёрка» — только там, где в локали есть content.bigfive), «Какой тест выбрать» и другие форматы DISC (бланк, группа, «DISC на двоих» — где есть).
    // Все ссылки — обычные <a href> в HTML сборки. Цели tests-disc, tests-bigfive.
    if (hasTests(L)) {
      if (C.careerTest) {
        writeContentPage(L, testPaths.career, careerTest.page(L, escFull, {endpoint:payEndpoint, site:cfg.siteUrl, minutes:offerMinutes, regular:langPair(L)[0], price:langPair(L)[1], lang:L.lang, currency:L.content.services.currency, labels:C.careerTest.checkout}));
        careerTest.copySamples(path.join(OUT, pathOf(L.lang), testPaths.career),L.lang);
        const poster = require('./src/locales/career-test-video/'+L.lang+'.json').poster;
        fs.copyFileSync(path.join(SRC,'test-video',poster), path.join(OUT,pathOf(L.lang),poster));
        const {pages,size}=paperFiles['career-test-'+L.lang+'.pdf'];
        const form=makePaper('career','../../',t('pages.pdf.meta',{pages,size:fmtSize(size)}));
        for (const [slug, article] of careerGuide(L).guides(escFull, bigfiveCss, form))
          writeContentPage(L, testPaths.career+slug+'/', article);
      }
      for(const [sub,page] of anxiety.pages(L,escFull,payEndpoint,urlOf(L.lang)))writeContentPage(L,sub,page);
      for(const [sub,page] of ennea.pages(L,escFull,payEndpoint,urlOf(L.lang)))writeContentPage(L,sub,page);
      writeContentPage(L,types.prefix,types.page(L,escFull,langPair(L)[0],payEndpoint));
      for(const [sub,page] of soc.pages(L,escFull,payEndpoint,pathOf(L.lang)))writeContentPage(L,sub,page);
      for(const [sub,page] of eqGuide.pages(L,escFull,urlOf(L.lang))) writeContentPage(L,sub,page);
      eqGuide.samples(L,path.join(OUT,pathOf(L.lang),testPaths.eq));
      for(const [sub,page] of iqGuide.pages(L,escFull,siteUrl,urlOf(L.lang))) writeContentPage(L,sub,page);
      const atMeta = require('./src/attachment/blank.json')[L.lang];
      const atForm = makePaper('attachment','../../',t('pages.pdf.meta',{pages:4,size:fmtSize(atMeta)}));
      for(const [sub,page] of attachment.pages(L,escFull,{endpoint:payEndpoint,site:cfg.siteUrl,minutes:offerMinutes,
        regular:langPair(L)[0],price:langPair(L)[1],lang:L.lang,currency:C.services.currency},atForm,path.join(OUT,pathOf(L.lang),testPaths.attachment)))
        writeContentPage(L,sub,page);
      const T = anxiety.catalog(L,ennea.catalog(L,soc.catalog(L,types.catalog(L,eqGuide.catalog(L,testCatalog(C,L)))))), BF = C.bigfive, bfArt = sl => BF && (BF.articles || []).find(x => x.slug === sl);
      // IQ has no printable questionnaire. Include it in the interactive directory only.
      T.items.push({test:'iq', ...T.iq, more:T.iqGuide.labels.what});
      for(const item of T.items)if(!Object.hasOwn(pathsFor(L),item.test))throw Error('Missing test route and result email configuration: '+item.test);
      const TEST_LINKS = { anxiety:{href:'../anxiety/',more:'../anxiety/gad-7/',worksheet:false}, enneagram:{href:'../enneagram/',more:'../enneagram/method/',worksheet:false}, socionics:{href:'../socionics/',more:'../socionics/method/',worksheet:false}, types:{href:'../'+types.prefix,more:'../'+types.prefix+'#method',worksheet:false}, eq:{href:'../'+testPaths.eq,more:'../'+testPaths.eq+'what/',worksheet:false}, iq:{href:'../'+testPaths.iq, more:'../'+testPaths.iq+'what/', worksheet:false}, attachment:{href:'../attachment/',more:'../attachment/what/'}, career: C.careerTest ? {href:'../'+testPaths.career, more:'../career-test/what/'} : null, temperament: C.temperament ? {href:'../'+testPaths.temperament, more:'../temperament/what/'} : null, disc: { href: '../'+testPaths.disc, more: '../disc/' }, bigfive: BF ? { href: '../'+testPaths.bigfive, more: bfArt('what') ? '../big-five/what/' : '' } : null };
      const catalogPage = { navKey: 'nav.tests', langs: locales.filter(hasTests), crumbs: [{ name: t('nav.tests') }] };
      if (L.lang === 'ru') {
        writeContentPage(L, 'tests/', { ...catalogPage, ...testFinder.catalog(T.items, TEST_LINKS, urlOf(L.lang), esc) });
      } else {
        const cards = T.items.filter(it => TEST_LINKS[it.test]).map(it => { const lk = TEST_LINKS[it.test];
          const pdf = lk.worksheet === false ? '' : `<a class="tmore" href="${lk.href}pdf/" aria-label="${escFull(it.name)} · PDF">PDF</a>`;
          return `<section class="tcard${it.test === 'temperament' ? ' tcard-temperament' : ''}"><div class="thead"><h2>${escFull(it.name)}</h2><p>${escFull(it.text)}</p></div><ul class="tfacts">${it.facts.map(x => `<li>${escFull(x)}</li>`).join('')}</ul>` +
            `<p class="tact"><a class="btn" href="${lk.href}" data-goal="tests-${it.test}">${escFull(it.button)}</a>` + (lk.more ? `<a class="tmore" href="${lk.more}">${escFull(it.more)} ${arrow(L)}</a>` : '') + pdf + `</p></section>`; }).join('');
        const choose = T.choose.map(x => `<p>${escFull(x)}</p>`).join('') +
          ['disc', 'mbti'].map(slug => bfArt(slug) ? relatedBigFive(slug) : '').join('');
        const fm = [['pdf', 'pdf/', C.pdf && C.pdf.h1], ['group', 'group/', C.group && L.ui['nav.group'] && C.group.h1], ['pair', 'pair/', hasPair(L) && C.pair.h1]].filter(([k, , h]) => h && T.formats[k]);
        const formats = fm.length ? `<h2>${escFull(T.formatsTitle)}</h2><ul class="tformats">` + fm.map(([k, sub2, h]) => `<li><a href="../${sub2}"><strong>${escFull(h)}</strong><small>${escFull(T.formats[k])}</small></a></li>`).join('') + `</ul>` : '';
        const tcss = `.tcards{display:grid;gap:14px;margin:22px 0 8px}.tcard{border:1px solid var(--line-strong);border-radius:14px;padding:18px 20px}.tcard h2{margin:0 0 8px;font-size:21px}.tcard p{margin:0 0 10px}` +
          `.tfacts{list-style:none;padding:0;margin:0 0 14px;display:flex;flex-wrap:wrap;gap:8px}.tfacts li{background:var(--soft);border-radius:999px;padding:5px 12px;font-size:14px}` +
          `.tact{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin:0!important}.tmore{font-weight:600}` +
          `.tformats{list-style:none;padding:0;margin:0;display:grid;gap:10px}.tformats a{display:block;padding:12px 14px;border:1px solid var(--line-strong);border-radius:12px;color:var(--ink);text-decoration:none}` +
          `.tformats a:hover,.tcard:hover{border-color:var(--ink)}.tformats strong{display:block}.tformats small{display:block;color:var(--muted);font-size:14px;margin-top:3px}` +
          `@media(min-width:720px){.tcards{grid-template-columns:1fr 1fr}.tcard{display:flex;flex-direction:column}.tcard .tact{margin-top:auto!important}}` +
          // на компьютере плашки и кнопки обеих карточек — на одном уровне (по просьбе заказчика): строки карточек — общие строки сетки (subgrid)
          `@supports(grid-template-rows:subgrid){@media(min-width:720px){.tcard{display:grid;grid-row:span 3;grid-template-rows:subgrid;row-gap:0}.tcard .tact{margin-top:0!important}}}`;
        writeContentPage(L, 'tests/', { ...catalogPage, title: T.title, description: T.description, css: tcss + (C.careerTest ? '.tcard{min-width:0;overflow-wrap:anywhere;background:var(--surface)}' : C.temperament ? '.tcard-temperament{grid-column:1/-1;background:var(--surface)}' : ''),
          content: `<div class="eyebrow">${escFull(T.eyebrow)}</div><h1>${escFull(T.h1)}</h1><p class="lead">${escFull(T.lead)}</p>${testGuide.chooser(T, TEST_LINKS, escFull, arrow(L))}<div class="tcards">${cards}</div>` +
            `<h2>${escFull(T.chooseTitle)}</h2>${choose}${formats}`,
          ldExtra: [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: T.items.filter(it => TEST_LINKS[it.test]).map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: urlOf(L.lang) + pathsFor(L)[it.test] })) }] });
      }
    }
    // /extended-report/ — страница расширенного отчёта: что внутри, листы образца картинками, сравнение с кратким отчётом, цена.
    // Блок покупки по умолчанию ведёт на тест. У кого результат сохранён на этом устройстве (disc.last), тому скрипт страницы меняет его:
    // при заданном payEndpoint — на форму с полем e-mail и кнопкой «Купить» (src/pay.js), без него — на заявку через форму обратной связи
    // с готовым текстом и ссылкой на результат (передаются через sessionStorage, см. src/contact.js)
    if (hasProduct(L)) {
      const pr = withPrice(L, {...C.product, pay: discPayText(L)}), root = '../' + (pathOf(L.lang) ? '../' : ''), rich = str => escFull(str).replace(/&lt;(\/?)b&gt;/g, '<$1b>');
      const pay = payEndpoint && C.product.pay ? pr.pay : null;
      const choices = retailOffer;
      const full = escFull(choices.premiumName), basic = escFull(choices.standardName);
      const variants = [`${basic} · ${escFull(choices.small)} · <bdi data-report-price>${escFull(pr.price)}</bdi>`,
        `${full} · ${escFull(choices.large)} · <bdi>${escFull(choices.priceText)}</bdi>`];
      const offerHeading = (heading, edition) => `<h2>${escFull(heading)}<span class="edition-detail"> · ${edition}</span></h2>`;
      const buyBox = id => `<section class="service xbuy"${pay && id ? ` id="${id}"` : ''}><div><h2>${escFull(pr.buy.testTitle)}</h2><p>${escFull(pr.buy.testText)}</p></div><p class="price"><small>${escFull(pr.priceLabel)}</small>${escFull(pr.price)}</p>` +
        `<a class="btn" href="../" data-goal="ext-page-test">${escFull(pr.buy.testButton)}</a>` + (pay && pay.guarantee ? `<p class="xguar">${escFull(pay.guarantee)}</p>` : '') + `</section>`;
      const samples = hasSamples(L);
      // Как и у формы заказа, результат из ссылки имеет приоритет над сохранённым на устройстве.
      const excerptJs = `(function(){
  var r = resultFromUrl() || lsGet('disc.last');
  if(!r || !r.t || !Array.isArray(r.m) || !Array.isArray(r.l) || r.m.length !== 24 || r.l.length !== 24) return;
  var KEYS = ${JSON.stringify(KEYS)}, BLOCK_KEYS = ${BLOCK_KEYS};
  if(r.m.some(function(m,i){ return !BLOCK_KEYS[i][m] || !BLOCK_KEYS[i][r.l[i]] || m === r.l[i]; })) return;
  ${discResultFor(L)}
  var sc=score(r), cls=classify(sc);
  discPages.pending={sc:sc,cls:cls,at:Date.parse(r.t)};
  $('.xbuy').insertAdjacentHTML('beforebegin', reportExcerptHTML(cls.key));
})();\n`;
      const sample = !samples ? '' : pr.sampleAlt.map((alt, i) => `<figure><a href="${root}extended/${L.lang}-i-${i === 0 ? 'premium' : i + 1}.webp" target="_blank" rel="noopener" data-goal="ext-page-sample">` +
        `<img src="${root}extended/${L.lang}-i-${i === 0 ? 'premium' : i + 1}-s.webp" width="440" height="623" alt="${escFull(alt)}" loading="lazy" decoding="async"></a><figcaption>${escFull(pr.sampleCaption[i])}</figcaption></figure>`).join('');
      // Only old links may display the original 13-section report at the standard price.
      const legacyCompare = `<div class="tablewrap" id="legacyCompare" hidden><table class="cmp"><thead><tr>${pr.compareHead.map((h, i) => i===2 ? `<th scope="col">${basic}</th>` : `<th scope="col">${escFull(h)}</th>`).join('')}</tr></thead><tbody>` +
        pr.compare.map(r => `<tr><th scope="row">${escFull(r[0])}</th><td>${escFull(r[1])}</td><td>${escFull(r[2])}</td></tr>`).join('') + `</tbody></table></div>`;
      const columns = [pr.compareHead[1],choices.standard,choices.premium];
      const compareRows = pr.compare.map(([topic, free, paid], i) => {
        const values = [
          [paid, paid], [paid, paid], [choices.small, choices.large],
          [choices.items.slice(0,3).join(' · '), [choices.includes,...choices.items.slice(3)].join(' · ')],
          ['—',paid], [pr.price,choices.priceText]
        ][i];
        return `<tr><th scope="row">${escFull(topic)}</th>${[free,...values].map((v,n)=>`<td data-edition="${escFull(columns[n])}"><span${i===5 && n===1?' data-report-price':''}>${escFull(v)}</span></td>`).join('')}</tr>`;
      });
      const compare = `<div class="tablewrap" id="editionCompare"><table class="cmp"><thead><tr><th></th><th scope="col">${escFull(pr.compareHead[1])}</th><th scope="col">${basic}</th><th scope="col">${full}</th></tr></thead><tbody>${compareRows.join('')}</tbody></table></div>`;
      writeContentPage(L, 'extended-report/', { navKey: 'nav.services', langs: locales.filter(hasProduct), title: choices.standardName + ' / ' + choices.premiumName, description: [choices.standardName, choices.small, choices.premiumName, choices.large].join(' · '), crumbs: [svcCrumb, { name: pr.h1 }],
        content: fillHtml(`<div class="eyebrow">${escFull(t('nav.services'))}</div><h1>${escFull(pr.h1)}<span class="edition-detail"> / ${full}</span></h1><p class="lead">${escFull(pr.lead)}</p>` +
          `<ul class="xfacts edition-facts">${variants.map(x => `<li>${x}</li>`).join('')}</ul>` + buyBox('buy') +
          (samples ? `<h2 id="sample">${escFull(pr.sampleTitle)}<span class="edition-detail"> · ${full}</span></h2><p>${escFull(pr.sampleNote)}</p><div class="xsample">${sample}</div>` : '') +
          `${offerHeading(pr.forTitle,full)}` + listHtml('ul', pr.for) +
          `<h2>${escFull(pr.insideTitle)}</h2><p>${escFull(pr.insideLead)}</p><h3 class="edition-detail">${basic} · ${escFull(choices.small)}</h3><ol>${pr.inside.slice(0,8).map(x => `<li>${rich(x)}</li>`).join('')}</ol><h3 class="edition-detail">${full} · ${escFull(choices.large)}</h3><p class="edition-detail">${escFull(choices.includes)}</p><ol start="9">${pr.inside.slice(8).map(x => `<li>${rich(x)}</li>`).join('')}</ol>` +
          `<h2>${escFull(choices.compare)}</h2>` + compare + legacyCompare + `<p class="small muted">${escFull(pr.compareNote)}</p>` +
          `<h2>${escFull(pr.howTitle)}</h2>` + listHtml('ol', pay ? pay.how : pr.how) + buyBox() +
          `${offerHeading(pr.faqTitle,full)}` + pr.faq.map(it => `<h3 class="xq">${escFull(it.q)}</h3><p>${escFull(it.a)}</p>`).join('') + `<p class="small muted">${escFull(pr.docs)}</p>`) +
          `<p class="seealso">${hasGift(L) ? `<a href="../gift/">${escFull(C.gift.h1)} ${arrow(L)}</a> · ` : ''}${docLink('services/', sv)} · ${docLink('offer/', of)} · ${docLink('refund/', rf)}</p>`,
        files: samples ? pr.sampleAlt.map((_, i) => `src/assets/extended/${L.lang}-i-${i === 0 ? 'premium' : i + 1}.webp`) : [],
        css: excerptCss + '\n' + discPreview.css + '\n' + editionFormsCss + '\n.xbuy>p.price{display:none}',
        pageJs: discPreview.client(L,OUT,root) + resultFromUrlJs + excerptJs + (pay ? (L.lang==='ru'?fullPortrait.forDisc(discPayJs):discPayJs) + `\ninitPayBuy({barClose: ${jsStr(pr.promo.close)}, editions: ${JSON.stringify(choices).replace(/</g,'\\u003c')}, T: ${JSON.stringify(Object.assign({ checkout: pay.remind.button, noteHtml: fillHtml(escFull(pay.note)), errorHtml: fillHtml(escFull(pay.error)), methodsHtml: payMethodsHtml(L) },
          Object.fromEntries(['title', 'text', 'emailLabel', 'emailPlaceholder', 'button', 'badEmail', 'wait', 'guarantee', 'payPage', 'nameLabel', 'nameHint', 'nameRequired'].map(k => [k, pay[k]])), { offer: payOffer(L), sale: paySale(L), code: payCodeT(L, fillHtml) })).replace(/</g, '\\u003c')}, endpoint: ${jsStr(payEndpoint)}, L: L, esc: esc, lsGet: lsGet, lsSet: lsSet});` : `(function(){
  var r = resultFromUrl() || lsGet('disc.last'); if(!r || !r.t || !r.m || !r.l || !r.m.join) return;
  var B = ${JSON.stringify(pr.buy).replace(/</g, '\\u003c')}, d = new Date(r.t), date = isNaN(d) ? '' : d.toLocaleDateString(L.dateLocale, {day:'numeric', month:'long', year:'numeric'});
  function b64e(s){ return btoa(unescape(encodeURIComponent(s))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''); }
  var code = 'DISC1.' + b64e(JSON.stringify({n:r.name||'', e:r.email||'', p:r.pos||'', t:r.t, m:r.m.join(''), l:r.l.join('')})), link = new URL('../', location.href).href + '#r=' + code;
  document.querySelectorAll('.xbuy').forEach(function(box){
    box.querySelector('h2').textContent = B.orderTitle.replace('{date}', date);
    box.querySelector('div p').textContent = B.orderText;
    var a = box.querySelector('a.btn'); a.textContent = B.orderButton; a.href = '../contact/'; a.setAttribute('data-goal', 'ext-page-order');
    a.addEventListener('click', function(){ try{ sessionStorage.setItem('disc.order', JSON.stringify({topic:'extended', code:code, subject:(document.querySelector('h1')||{}).textContent||'', name:r.name||'', email:r.email||'', message:B.orderMsg.replace('{link}', link)})); }catch(e){} });
  });
})();`) });
      // «Спасибо» и «Оплата не прошла»: на них банк возвращает покупателя после оплаты и после отказа (?order=<номер заказа>).
      // Служебные страницы: закрыты от индексации, в sitemap не идут. Номер заказа, e-mail и статус подставляет скрипт (src/pay.js)
      if (pay) {
        const th = pay.thanks, fl = pay.fail, own2 = locales.filter(x => hasProduct(x) && x.content.product.pay);   // страницы есть только в языках с покупкой
        const orderLabels = JSON.stringify({standard:choices.standardName + ' · ' + choices.small, premium:choices.premiumName + ' · ' + choices.large});
        const crumbs2 = h1 => [{ name: t('nav.services'), href: '../../services/', sub: 'services/' }, { name: 'DISC', href: '../', sub: 'extended-report/' }, { name: h1 }];
        const fill2 = html => html.replace(/\{contact\}/g, () => `<a href="../../contact/">${escFull(t('nav.contact'))}</a>`).replace(/\{email\}/g, () => vars.email);
        const pick = (o, keys) => JSON.stringify(Object.fromEntries(keys.map(k => [k, o[k]]))).replace(/</g, '\\u003c');
        // знак над заголовком: зелёная галочка на «Спасибо», красный «кирпич» на «Оплата не прошла» — исход виден сразу, до чтения текста
        const payMark = kind => `<svg class="paymark ${kind}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="currentColor"/>` +
          (kind === 'ok' ? '<path d="M18 33.5l9.5 9.5L46 24" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' : '<rect x="13" y="26" width="38" height="12" rx="2" fill="#fff"/>') + '</svg>';
        // Предложение отдельного отчёта после оплаты личного DISC. Включается текстами в локали.
        const portraitCard = fullPortrait.offer('thanks',L.lang);
        const bf = L.lang!=='ru' && hasBfBuy(L) && th.bigFive && {...th.bigFive,report:bfCatalog[L.lang].after};
        // Используем запись цены из формы Big Five, включая валюту и метки для обновления из панели.
        const bfOffer = bf && payOffer(L);
        const bfCost = str => str.replace(/\{(regular|special)\}/g, (_, key) =>
          (key === 'regular' ? pr.price : bfOffer.priceText).replace(/ /g, '\u00a0'));
        const gap = ['zh', 'zh-hant', 'ja'].includes(L.lang) ? '' : ' ';
        const afterDisc = bf ? `<aside id="afterDisc" class="no-print" aria-labelledby="afterDiscTitle" hidden>
          <div class="bf-next-sheets" aria-hidden="true">${[2, "standard"].map(n => `<img src="${relRoot(L, 'extended-report/thanks/')}bigfive/${L.lang}-v2-${n}-s.webp" loading="lazy" width="132" height="187" alt="">`).join('')}</div>
          <div class="bf-next-label"><bdi lang="en">${escFull(bf.label)}</bdi></div>
          <h2 id="afterDiscTitle"></h2><p class="bf-next-intro"></p>
          <div class="bf-next-actions"><a class="btn" href="../../big-five/?src=disc-thanks" target="_blank" rel="noopener noreferrer"><span></span>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
            <span class="bf-next-time"></span></div>
          <p class="bf-next-details"><span class="bf-next-free">${escFull(bf.free)}${gap}</span>${escFull(bf.report)}${gap}<span class="bf-next-cost">${escFull(bf.separate)}</span></p>
        </aside>` : '';
        const statusHook = '\n        try{ showPortraitReceipt(s,rec); }catch(e){}' + (bf ? '\n        try{ c.onStatus(s); }catch(e){}' : '');
        const thanksJs = payTemplate.replace('/*__ON_PAY_STATUS__*/',statusHook) + '\n' + fullPortrait.receipt(L.lang) +
          (bf ? '\n'+fs.readFileSync(path.join(SRC,'after-disc.js'),'utf8') : '');
        const bfText = bf && { ...bf, regular: bfCost(bf.regular), standard: bfCost(bfOffer ? bf.standard : bf.regular) };
        const bfStatus = bf ? `, onStatus: afterDiscStatus(${pick(bfText, ['title','intro','start','time','resume','saved','lastTitle','lastIntro','open','separate','regular','standard'])})` : '';
        writeContentPage(L, 'extended-report/thanks/', { noindex: true, noDate: true, navKey: 'nav.services', langs: own2, title: 'DISC · ' + th.h1, description: th.lead, crumbs: crumbs2(th.h1),
          css: (bf ? fs.readFileSync(path.join(SRC, 'after-disc.css'), 'utf8') : '') + fullPortrait.css,
          content: payMark('ok') + `<div class="eyebrow" id="orderedReport">DISC</div><h1>${escFull(th.h1)}</h1><p class="lead" id="payLead">${escFull(th.lead)}</p>` +
            `<p class="notice payorder ym-hide-content" id="payOrder" hidden></p><p class="small sendstatus" id="payStatus" aria-live="polite" hidden></p><p><a href="../../help/#missing">${escFull(helpCenter.copy(L.lang).answers.missing[0])}</a></p>` +
            afterDisc + portraitCard +
            fill2(`<h2>${escFull(th.nextTitle)}</h2>` + listHtml('ul', th.next) + `<h2>${escFull(th.helpTitle)}</h2>` + th.help.map(x => `<p>${escFull(x)}</p>`).join('')) +
            `<p class="seealso"><a href="../../">${escFull(th.back)} ${arrow(L)}</a>${hasGift(L) ? ` · <a href="../../gift/">${escFull(C.gift.h1)} ${arrow(L)}</a>` : ''} · <a href="../../refund/">${escFull(rf.h1)} ${arrow(L)}</a></p>`,
          pageJs: thanksJs +
            `\ninitPayThanks({labels: ${orderLabels}, T: ${pick(th, ['leadEmail', 'order', 'statusWait', 'statusPaid', 'statusSent'])}, endpoint: ${jsStr(payEndpoint)}, price: ${langPair(L)[0]}, currency: ${jsStr(sv.currency)}, lsGet: lsGet, lsSet: lsSet, $: $${bfStatus}});` });
        writeContentPage(L, 'extended-report/failed/', { noindex: true, noDate: true, navKey: 'nav.services', langs: own2, title: 'DISC · ' + fl.h1, description: fl.lead, crumbs: crumbs2(fl.h1),
          content: payMark('fail') + `<div class="eyebrow" id="orderedReport">DISC</div><h1>${escFull(fl.h1)}</h1><p class="lead">${escFull(fl.lead)}</p>` +
            `<p class="notice payorder ym-hide-content" id="payOrder" hidden></p>` +
            `<h2>${escFull(fl.tryTitle)}</h2>` + listHtml('ul', fl.try) + `<p><a href="../../help/#charged">${escFull(helpCenter.copy(L.lang).answers.charged[0])}</a></p><p class="payretry"><a class="btn" href="../#buy">${escFull(fl.button)}</a></p>` +
            fill2(`<p class="small muted">${escFull(fl.charged)}</p>`) +
            `<p class="seealso"><a href="../../refund/">${escFull(rf.h1)} ${arrow(L)}</a> · <a href="../../contact/">${escFull(t('nav.contact'))} ${arrow(L)}</a></p>`,
          pageJs: payJs + `\ninitPayFail({labels: ${orderLabels}, T: ${pick(fl, ['order'])}, lsGet: lsGet, lsSet: lsSet, $: $});` });
      }
    }
    if (docs) {
    // note — оговорка в переводах оферты и условий возврата: при расхождении действует русский текст; {original} — ссылка на него
    const reportTerms = retailOffer ? `<p class="notice">${escFull(C.reportTerms)} <a href="../extended-report/">${escFull(retailOffer.standardName)} · ${escFull(retailOffer.small)} / ${escFull(retailOffer.premiumName)} · ${escFull(retailOffer.large)}</a></p>` : '';
    const careerDoc = C.careerTest && payEndpoint && of.careerReport && rf.careerReport
      ? `<p class="seealso career-guide"><a href="../${testPaths.career}">${escFull(C.careerTest.name)}</a> · <a href="../${testPaths.career}report/">${escFull(C.careerTest.report.name)}</a></p>` : '';
    const reportLinks = careerDoc + (atDoc && payEndpoint ? attachmentLinks(atDoc) : '');
    const docNote = (d, sub2) => d.note ? `<p class="notice">${escFull(d.note).replace(/\{original\}/g, () => `<a href="${'../' + (pathOf(L.lang) ? '../' : '')}ru/${sub2}" hreflang="ru" dir="ltr">${escFull(siteUrl.replace(/^https?:\/\//, ''))}/ru/${sub2}</a>`)}</p>` : '';
    writeContentPage(L, 'offer/', { navKey: 'nav.services', langs: own, title: of.title, description: of.description, crumbs: [svcCrumb, { name: of.h1 }],
      content: fillHtml(`<div class="eyebrow">${escFull(t('nav.services'))}</div><h1>${escFull(of.h1)}</h1><p class="muted">${escFull(of.edition)}</p>${docNote(of, 'offer/')}<p>${escFull(of.lead)}</p>` + reportTerms + sectionsHtml(offerSections(L))) +
        reportLinks + `<p class="seealso">${docLink('refund/', rf)} · ${docLink('services/', sv)}</p>` });
    writeContentPage(L, 'refund/', { navKey: 'nav.services', langs: own, title: rf.title, description: rf.description, crumbs: [svcCrumb, { name: rf.h1 }],
      content: fillHtml(`<div class="eyebrow">${escFull(t('nav.services'))}</div><h1>${escFull(rf.h1)}</h1><p class="lead">${escFull(rf.lead)}</p>${docNote(rf, 'refund/')}` + reportTerms + sectionsHtml(refundSections(L))) +
        reportLinks + `<p class="seealso">${docLink('offer/', of)} · ${docLink('services/', sv)}</p>` });
    }
  }
  // /unsubscribe/ — отписка от рассылки: код из ссылки в письме (#u=…) страница сама отправляет серверу при открытии ({action: 'unsubscribe'})
  // и пишет «Вы отписались» с зелёной галочкой (с 2026-10-25, по просьбе заказчика: без лишнего нажатия; так же устроена /subscribe/).
  // Запрос шлёт скрипт страницы, а не сам переход по ссылке: сканеры ссылок в почте, которые только скачивают страницу, никого не отписывают.
  // Кнопка «Отписаться» — только для повтора после сбоя. Сервер отвечает ok и на повторную отписку: страницу можно открыть снова.
  if (cfg.sendEndpoint) {
    const un = C.unsubscribe, mailLink = feedbackEmail ? `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>` : '';
    writeContentPage(L, 'unsubscribe/', { noindex: true, noDate: true, title: un.title, description: un.description, crumbs: [{ name: un.h1 }],
      content: `<div class="eyebrow">DISC</div><h1>${escFull(un.h1)}</h1><p class="lead">${escFull(un.lead)}</p>` +
        `<div class="card contactcard"><p class="sendstatus" id="uStatus" aria-live="polite">${escFull(t('unsub.wait'))}</p><div class="actions"><button class="btn" type="button" id="uBtn" hidden>${escFull(t('unsub.button'))}</button></div></div>`,
      uiKeys: /^unsub\./,
      pageJs: `(function(){ var btn = $('#uBtn'), st = $('#uStatus'), m = /[#&]u=([A-Za-z0-9_-]{22})(?:&|$)/.exec(dataHash()), mail = ${jsStr(mailLink)};
  function status(kind, html){ st.hidden = false; st.className = 'sendstatus ' + kind; st.innerHTML = html; }
  if(!m){ status('err', t('unsub.bad', {email: mail})); return; }
  function unsubscribe(){
    btn.hidden = true; status('muted', esc(t('unsub.wait')));
    // Content-Type не задаём: «простой» запрос без preflight
    fetch(${jsStr(cfg.sendEndpoint)}, {method: 'POST', body: JSON.stringify({token: ${jsStr(cfg.sendToken)}, action: 'unsubscribe', u: m[1]}), redirect: 'follow'})
      .then(function(res){ return res.text(); })
      .then(function(txt){ var j = null; try{ j = JSON.parse(txt); }catch(e){}
        if(j && j.error === 'bad link'){ status('err', t('unsub.bad', {email: mail})); return; }
        if(!j || !j.ok) throw new Error('failed');
        status('ok', '<span style="display:flex;gap:12px;align-items:center"><svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="flex:none">' +
          '<circle cx="12" cy="12" r="12" fill="currentColor"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '<span>' + esc(t('unsub.done')) + '</span></span>'); if(window.discTrack) window.discTrack('unsubscribe'); })
      .catch(function(){ btn.hidden = false; status('err', t('unsub.failed', {email: mail})); });
  }
  btn.addEventListener('click', unsubscribe);
  unsubscribe();
})();` });
  }
  // /subscribe/ — подтверждение подписки с главной: ключ из ссылки в письме (#c=…) страница сама отправляет серверу при открытии ({action: 'confirmSubscribe'})
  // и пишет «Подписка подтверждена» (с 2026-10-22, по просьбе заказчика: без лишнего нажатия). Запрос шлёт скрипт страницы, а не сам переход по ссылке:
  // сканеры ссылок в почте, которые только скачивают страницу, подписку не подтверждают. Кнопка «Подтвердить подписку» — только для повтора после сбоя.
  if (homeSub) {
    const sc = C.subscribeConfirm, mailLink = feedbackEmail ? `<a href="mailto:${escFull(feedbackEmail)}">${escFull(feedbackEmail)}</a>` : '';
    writeContentPage(L, 'subscribe/', { noindex: true, noDate: true, title: sc.title, description: sc.description, crumbs: [{ name: sc.h1 }],
      content: `<div class="eyebrow">DISC</div><h1>${escFull(sc.h1)}</h1><p class="lead">${escFull(sc.lead)}</p>` +
        `<div class="card contactcard"><p class="sendstatus" id="cStatus" aria-live="polite">${escFull(t('subc.wait'))}</p><div class="actions"><button class="btn" type="button" id="cBtn" hidden>${escFull(t('subc.button'))}</button></div></div>`,
      uiKeys: /^subc\./,
      pageJs: `(function(){ var btn = $('#cBtn'), st = $('#cStatus'), m = /[#&]c=([A-Za-z0-9_-]{22})(?:&|$)/.exec(dataHash()), mail = ${jsStr(mailLink)};
  function status(kind, html){ st.hidden = false; st.className = 'sendstatus ' + kind; st.innerHTML = html; }
  if(!m){ status('err', t('subc.bad', {email: mail})); return; }
  function confirm(){
    btn.hidden = true; status('muted', esc(t('subc.wait')));
    fetch(${jsStr(cfg.sendEndpoint)}, {method: 'POST', body: JSON.stringify({token: ${jsStr(cfg.sendToken)}, action: 'confirmSubscribe', c: m[1]}), redirect: 'follow'})
      .then(function(res){ return res.text(); })
      .then(function(txt){ var j = null; try{ j = JSON.parse(txt); }catch(e){}
        if(j && j.error === 'bad link'){ status('err', t('subc.bad', {email: mail})); return; }
        if(!j || !j.ok) throw new Error('failed');
        // зелёная галочка в кружке перед надписью (по просьбе заказчика от 2026-10-22): с первого взгляда видно, что подписка прошла
        status('ok', '<span style="display:flex;gap:12px;align-items:center"><svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="flex:none">' +
          '<circle cx="12" cy="12" r="12" fill="currentColor"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '<span>' + esc(t('subc.done')) + '</span></span>'); if(window.discTrack) window.discTrack('subscribe'); })
      .catch(function(){ btn.hidden = false; status('err', t('subc.failed', {email: mail})); });
  }
  btn.addEventListener('click', confirm);
  confirm();
})();` });
  }
  // /contact/ — форма обратной связи (только при заданном feedbackEmail); разметка из src/contact.js, там же логика страницы
  if (feedbackEmail) {
    const help = helpCenter.build(L,{esc:escFull,email:feedbackEmail,months:GIFT.months});
    writeContentPage(L,'help/',help.page);
    const ct = C.contact, maxLabel = '10 ' + (L.ui['contact.mb'] || 'MB');
    // обратная связь: служебная страница без своего текста — в индекс не нужна и в sitemap не идёт, ссылки с неё учитываются (аудит 3, п. 12)
    writeContentPage(L, 'contact/', { navKey: 'nav.contact', ldType: 'ContactPage', noindex: true, title: ct.title, description: ct.description, crumbs: [{ name: t('nav.contact') }],disableClickmap:true,
      content: contactHTML({ t, esc: escFull, email: feedbackEmail, maxLabel, h1: ct.h1, lead: helpCenter.copy(L.lang).lead, pdLabel: pdOn && cfg.sendEndpoint ? pdLabelHtml(L, '../') : '' }),
      uiKeys: /^(contact\.|intro\.(nameRequired|emailRequired)$|pd\.required$)/, files: ['src/contact.js'],
      pageJs: help.stats + '\n' + contactJs + `initContact({subjects:${help.subjects},L:L, t:t, esc:esc, $:$, endpoint:${jsStr(cfg.sendEndpoint)}, token:${jsStr(cfg.sendToken)}, email:${jsStr(feedbackEmail)}, maxBytes:${MAX_CONTACT_BYTES}, pdVersion:${jsStr(pdOn && cfg.sendEndpoint ? consentVersion(L) : '')}});` });
  }
}

// /en/ (язык по умолчанию) перенаправляет в корень: адрес существовал раньше и мог быть сохранён
fs.mkdirSync(path.join(OUT, def.lang), { recursive: true });
fs.writeFileSync(path.join(OUT, def.lang, 'index.html'), `<!doctype html><html lang="${def.lang}"><head><meta charset="utf-8"><title>${esc(def.brand)}</title><meta http-equiv="refresh" content="0; url=../"><link rel="canonical" href="${siteUrl}/"><script>location.replace('../'+location.hash)</script></head><body><a href="../">${esc(def.brand)}</a></body></html>\n`);

// Снятые языки (retiredLanguages в site.config.json: код → язык, куда вести). Хинди снят 2026-10-25 по решению заказчика
// (за месяц один посетитель): прежние адреса /hi/… и разосланные ссылки (#r=…, #u=…, #c=…) ведут на ту же страницу
// другого языка, хэш переносится. Сам язык в сборку не входит: ни страниц, ни sitemap, ни hreflang, ни пункта в меню.
for (const [code, to] of Object.entries(cfg.retiredLanguages || {})) {
  const T = locales.find(L => L.lang === to);
  if (!T || locales.some(L => L.lang === code)) continue;   // при сборке части языков (LANGS) целевого может не быть
  // goneSubs: /hi/cv/ был переадресацией на /cv/; после снятия сервиса резюме (2026-11-04) пропал и отвечал 404 в Search Console — теперь ведёт на главную
  const gone = goneSubs[to] || [];
  for (const sub of [''].concat(writtenSubs[to] || [], gone)) {
    const dest = gone.includes(sub) ? '' : sub;
    const rel = '../'.repeat(1 + sub.split('/').filter(Boolean).length) + pathOf(to) + dest, abs = urlOf(to) + dest;
    fs.mkdirSync(path.join(OUT, code, sub), { recursive: true });
    fs.writeFileSync(path.join(OUT, code, sub, 'index.html'), `<!doctype html><html lang="${hl(to)}"><head><meta charset="utf-8"><title>${esc(T.brand)}</title>` +
      `<meta http-equiv="refresh" content="0; url=${rel}"><link rel="canonical" href="${abs}">` +
      `<script>location.replace(${JSON.stringify(rel)}+location.hash)</script></head><body><a href="${rel}">${esc(T.brand)}</a></body></html>\n`);
  }
}

// Старые ссылки на бланки. GitHub Pages добавляет / к пути каталога, затем
// index.html сразу открывает форму на языке файла, в том числе без JavaScript.
// Только HTML, без публичных копий бланков и без записей в sitemap.
for (const L of locales) {
  for (const [test, sub, label] of [
    ['disc', 'pdf/', L.content.pdf.h1],
    ['big-five', 'big-five/pdf/', L.content.bigfive.paperPage.title]
  ]) {
    const name = `${test}-test-${L.lang}.pdf`;
    if (!paperFiles[name] || !fs.existsSync(path.join(OUT, pathOf(L.lang), sub, 'index.html'))) {
      throw new Error('Missing paper form or metadata for ' + name);
    }
    const dir = path.join(OUT, 'pdf', name);
    const href = '../../' + pathOf(L.lang) + sub;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html>
<html lang="${hl(L.lang)}" dir="${L.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=${href}">
<link rel="canonical" href="${urlOf(L.lang) + sub}">
<title>${escFull(label)}</title>
</head>
<body><a href="${href}">${escFull(label)}</a></body>
</html>
`);
  }
}

// 404: тексты на всех языках, язык выбирает скрипт страницы (по началу пути, прежнему выбору или языку браузера);
// без JavaScript — язык по умолчанию. Старые ссылки #r=… и #admin перенаправляются на главную (аудит 3, п. 6)
const NF_LINKS = [['nav.home', ''], ['nav.disc', 'disc/'], ['nav.profiles', 'profiles/'], ['nav.results', 'results/'], ['nav.faq', 'faq/']];
const nfData = Object.fromEntries(locales.map(L => [L.lang, { lang: hl(L.lang), dir: L.dir, path: pathOf(L.lang), title: L.ui['notFound.title'], text: L.ui['notFound.text'], cta: L.ui['cta.button'],
  links: NF_LINKS.map(([k, sub]) => [L.ui[k], sub]) }]));
fs.writeFileSync(path.join(OUT, '404.html'), nfTpl.replace(/__BASE__/g, basePath).replace('__NF_JSON__', () => JSON.stringify(nfData).replace(/</g, '\\u003c'))
  .replace(/__DEF_LANG_CODE__/g, def.lang).replace(/__DEF_LANG__/g, hl(def.lang))
  .replace(/__NF_TITLE__/g, () => esc(def.ui['notFound.title'])).replace('__NF_TEXT__', () => esc(def.ui['notFound.text'])).replace('__NF_CTA__', () => esc(def.ui['cta.button']))
  .replace('__NF_LINKS__', () => NF_LINKS.map(([k, sub]) => `<li><a href="${basePath + sub}">${esc(def.ui[k])}</a></li>`).join('')));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// Clean-param (Яндекс): метка ?ref=<сеть> в ссылках «Поделиться типом» не меняет страницу — робот не обходит такие адреса
// как отдельные. В русском разделе робот также обходит копии с меткой etext.
// Сохраняем canonical и все параметры, которые влияют на работу теста.
// One private, noindex landing for links that require a server-side entitlement check.
const mailButtons = {
  en:['Try again','Download'], es:['Reintentar','Descargar'], zh:['重试','下载'], 'zh-hant':['重試','下載'],
  ru:['Повторить попытку','Скачать файл'], ar:['إعادة المحاولة','تنزيل'], pt:['Tentar novamente','Baixar'],
  fr:['Réessayer','Télécharger'], de:['Erneut versuchen','Herunterladen'], ja:['再試行','ダウンロード'],
  id:['Coba lagi','Unduh'], tr:['Tekrar dene','İndir'], pl:['Spróbuj ponownie','Pobierz']
};
const mailLabels = Object.fromEntries(locales.map(L => {
  const {wait, error, limit, expired, noFile} = L.content.bigfive.facilitatorKit.status;
  const [retry, download] = mailButtons[L.lang];
  return [L.lang, {dir:L.dir, loading:L.content.business.teamPage.loading, wait, error, limit, expired, noFile, retry, download}];
}));
fs.mkdirSync(path.join(OUT, 'mail-action'), {recursive:true});
fs.writeFileSync(path.join(OUT, 'mail-action', 'index.html'), fs.readFileSync(path.join(SRC, 'mail-action.html'), 'utf8')
  .replace('__MAIL_LABELS__', () => JSON.stringify(mailLabels).replace(/</g, '\\u003c'))
  .replace(/__CONTACT__/g, escFull(feedbackEmail)));

const accountHeader = require('./src/navigation/account-header')(locales,{nav:L=>navHtmlFor(L,'/',null),fonts:FONTS,mobileTag});
const visitConfig = visitStats && {url:cfg.sendEndpoint, token:cfg.sendToken || '', host:new URL(cfg.siteUrl).hostname};
const accountCounter = 'const trackCabinet = (' + require('./src/account-visits') + ').bind(null,' + JSON.stringify(visitConfig) + ');';
if (cabinet) cabinet.build(OUT,locales,payEndpoint,BLOCK_KEYS,accountHeader,accountCounter,cabinetMaterials);
for(const L of locales) require('./src/portrait/build')(OUT,payEndpoint,BLOCK_KEYS,{
  L,pathOf,hl,escFull,arrow,accountHeader,accountCounter,fonts:fontsHead(FONTS[L.lang]||FONTS.default,L),
  typography:FONTS[L.lang]||FONTS.default,reportPrice:L.content.services.price.replace('{price}',servicePrice(L))
});
for(const L of locales){
  const sub='full-portrait/',canonical=urlOf(L.lang)+sub,typography=FONTS[L.lang]||FONTS.default;
  const alternates=locales.flatMap(x=>hls(x.lang).map(h=>'<link rel="alternate" hreflang="'+h+'" href="'+urlOf(x.lang)+sub+'">'))
    .concat('<link rel="alternate" hreflang="x-default" href="'+urlOf(def.lang)+sub+'">').join('\n');
  const languageLinks='<div class="wrap languages" aria-label="'+escFull(L.ui.langLabel)+'">'+locales.map(x=>
    '<a href="'+urlOf(x.lang)+sub+'" lang="'+hl(x.lang)+'" hreflang="'+hl(x.lang)+'" dir="'+x.dir+'"'+(x.lang===L.lang?' aria-current="page"':'')+'>'+escFull(x.name)+'</a>').join('')+'</div>';
  const content=fullPortrait.build(path.join(OUT,pathOf(L.lang),sub),{L,endpoint:payEndpoint,blocks:BLOCK_KEYS,canonical,
    fonts:fontsHead(typography,L),hl:hl(L.lang),typography,alternates,languageLinks,original:urlOf('ru')+'portrait/example.pdf'});
  pages.push({lang:L.lang,sub,date:contentDate(L.lang+':'+sub,content,['src/locales/full-portrait/'+L.lang+'.json','src/full-portrait/landing.html'])});
}
// The free IQ result stays local. Only the optional order submits responses.
if (!ONLY || ONLY.includes('ru')) {
  const pilot = path.join(OUT, pathOf('ru'), 'iq-pilot');
  fs.mkdirSync(pilot, {recursive:true});
  require('./src/iq-pilot/release')(pilot);
}
const thinkingIntl = require('./src/iq-pilot/international');
for (const lang of thinkingIntl.languages) {
  if (!ONLY || ONLY.includes(lang)) thinkingIntl.publish(path.join(OUT, pathOf(lang)), lang);
}
for (const L of locales) {
  if(hasTests(L))require('./src/eq/product').docs(path.join(OUT,pathOf(L.lang)),L.lang,eqGuide.read(L),escFull);
  if(hasTests(L))soc.docs(path.join(OUT,pathOf(L.lang)),L.lang,escFull);
  if(hasTests(L))anxiety.docs(path.join(OUT,pathOf(L.lang)),L.lang,escFull);
  if(hasTests(L))ennea.docs(path.join(OUT,pathOf(L.lang)),L.lang,escFull);
  if(hasTests(L))types.docs(path.join(OUT,pathOf(L.lang)),L.lang,langPair(L)[0],escFull);
  if(hasServices(L))require('./src/services/build').finish(path.join(OUT,pathOf(L.lang)),L,escFull,langPair(L)[0]);
  const file = path.join(OUT, pathOf(L.lang), testPaths.iq, 'index.html');
  const source = fs.readFileSync(file,'utf8');
  const rootRel = pathOf(L.lang) ? '../../' : '../';
  const typography = FONTS[L.lang] || FONTS.default;
  const header = require('./src/iq-pilot/header')({
    typography, fonts:fontsHead(typography,L).replace(/<link[^>]*>/g,''),
    tpl, home:rootRel + pathOf(L.lang), sprite:flagSprite(locales.map(x=>x.lang)),
    switcher:pageLanguageMenu(L, rootRel, () => testPaths.iq), languageMenu, testHeaderCss, testHeaderJs
  });
  const html = iqGuide.welcome(source,L,escFull,{siteUrl,urlOf,hls,locales,def,og:OG_LOCALE})
    .replace('</head>', () => header.head + '</head>')
    .replace('<body>', () => '<body>' + header.body)
    .replace('</body>',()=>'<script>'+contextHelp(L,'iq-pilot/')+'</script></body>');
  fs.writeFileSync(file,html);
  const date = contentDate(L.lang+':'+testPaths.iq, html, [
    'src/locales/'+L.lang+'.json','src/iq-pilot/ru.html','src/iq-pilot/guide.js','src/iq-pilot/international.js'
  ]);
  pages.push({lang:L.lang,sub:testPaths.iq,date});
}
if(process.env.F360_SITE==='1') require('./src/feedback360/build').build({
  OUT,locales,payEndpoint,pathOf,hls,urlOf,pages,accountHeader:typeof accountHeader==='undefined'?null:accountHeader
});
// Common optional email step for every individual online test.
require('./src/result-email/build').publish({OUT,locales,pathsFor,pathOf,endpoint:cfg.sendEndpoint,
  token:cfg.sendToken,enabled:!!(pdOn && resultEmail && emailStep && cfg.sendEndpoint),newsletter,pdConsentText,escFull});
// Independent of the optional email form. IQ permits inline scripts only.
if (profileStats) {
  const counter = require('./src/test-activity');
  for (const L of locales) for (const [test, sub] of Object.entries(pathsFor(L))) {
    if (['disc','bigfive','temperament','career','attachment'].includes(test)) continue;
    const file = path.join(OUT, pathOf(L.lang), sub, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    for (const step of ['start','finish']) {
      if (!html.includes("window.testActivity?.('" + step + "')")) throw Error('Missing ' + step + ' counter for ' + file);
    }
    const args = JSON.stringify([test, cfg.sendEndpoint, cfg.sendToken || '', new URL(cfg.siteUrl).hostname]).replace(/</g,'\\u003c');
    const tag = '<script>(' + counter + ')(...' + args + ');</script>';
    fs.writeFileSync(file, html.replace('</head>', () => tag + '</head>'));
  }
}
// Count only explicit online finishes, including both ways of continuing to Big Five.
if (profileStats) {
  const script = require('./src/test-path');
  for (const L of locales) {
    const paths = pathsFor(L);
    const config = {host:new URL(cfg.siteUrl).hostname, url:cfg.sendEndpoint,
      token:cfg.sendToken || '', optin:analyticsMode(L)==='optin'};
    const args = JSON.stringify([config,Object.keys(paths)]).replace(/</g,'\\u003c');
    const tag = '<script>(' + script + ')(...' + args + ');</script>';
    for (const [test,sub] of Object.entries(paths)) {
      const file = path.join(OUT, pathOf(L.lang), sub, 'index.html');
      const html = fs.readFileSync(file, 'utf8');
      if (!html.includes('window.testPath?.(') || !html.includes('</head>'))
        throw Error('Missing completion hook for ' + test + ' in ' + file);
      fs.writeFileSync(file, html.replace('</head>', () => tag + '</head>'));
    }
  }
}
// The personal journey has its own localization schedule.
for (const L of locales) {
  const guide=anxiety.catalog(L,ennea.catalog(L,soc.catalog(L,types.catalog(L,eqGuide.catalog(L,testCatalog(L.content,L)))))).guide;
  require('./src/portrait/journey/build')(path.join(OUT,pathOf(L.lang)),pathsFor(L),payEndpoint,L,'/'+pathOf(L.lang),guide.questions);
}
if(process.env.LOYALTY_SITE==='1') require('./src/loyalty/build').build({
  OUT,locales,payEndpoint,pathOf,hls,urlOf,pages,accountHeader:typeof accountHeader==='undefined'?null:accountHeader
});
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nClean-param: ref\nClean-param: etext /ru/\nSitemap: ${siteUrl}/sitemap.xml\n`);
const altFor = (sub, own = locales) => own.length < 2 ? '' : own.flatMap(x => hls(x.lang).map(h => `<xhtml:link rel="alternate" hreflang="${h}" href="${urlOf(x.lang) + sub}"/>`)).join('') + (own.includes(def) ? `<xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/${sub}"/>` : '');
// Sitemap по языкам: sitemap.xml — индекс, sitemap-<язык>.xml — страницы и PDF одного языка.
// В Search Console по каждому файлу видно, сколько адресов языка проиндексировано.
const maxDate = ds => ds.reduce((a, b) => (b > a ? b : a), '');
const smIndex = [];
for (const L of locales) {
  const own = pages.filter(pg => pg.lang === L.lang), files = extraUrls.filter(u => u.lang === L.lang);
  const urls = own.map(pg => `  <url><loc>${urlOf(pg.lang) + pg.sub}</loc><lastmod>${pg.date}</lastmod>${altFor(pg.sub, pg.langs)}</url>`)
    .concat(files.map(u => `  <url><loc>${u.loc}</loc><lastmod>${u.date}</lastmod></url>`));
  fs.writeFileSync(path.join(OUT, `sitemap-${L.lang}.xml`), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
  smIndex.push(`  <sitemap><loc>${siteUrl}/sitemap-${L.lang}.xml</loc><lastmod>${maxDate(own.map(p => p.date).concat(files.map(u => u.date)))}</lastmod></sitemap>`);
}
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${smIndex.join('\n')}\n</sitemapindex>\n`);
// полная сборка переписывает список целиком (удалённые страницы уходят), сборка части языков (LANGS) сохраняет чужие записи
fs.writeFileSync(LASTMOD_FILE, JSON.stringify(Object.fromEntries(Object.entries(ONLY ? Object.assign({}, lmOld, lmNew) : lmNew).sort(([a], [b]) => a.localeCompare(b))), null, 0).replace(/\},"/g, '},\n"') + '\n');
if (cfg.customDomain) fs.writeFileSync(path.join(OUT, 'CNAME'), cfg.customDomain + '\n');
// Подтверждение домена для платёжной системы.
fs.writeFileSync(path.join(OUT, 'verification-7d9f7.txt'), '7d9f7bea373751cae6575e3e22d83f');
// Postmaster Mail проверяет права на домен по публичному файлу в корне сайта.
const mailruVerification = 'a9ca57ed7e31efc5';
fs.writeFileSync(path.join(OUT, `mailru-verification${mailruVerification}.html`), `mailru-verification: ${mailruVerification}`);
// Почтовые сервисы получают SVG Tiny PS по постоянному адресу из default._bimi.
fs.copyFileSync(path.join(ASSETS, 'bimi.svg'), path.join(OUT, 'bimi.svg'));
// IndexNow (Bing, Яндекс, Seznam, Naver): файл-ключ в корне сайта подтверждает, что уведомления шлёт владелец; отправка — scripts/indexnow.js
const indexNowKey = String(cfg.indexNowKey || '').replace(/[^A-Za-z0-9-]/g, '');
if (indexNowKey) fs.writeFileSync(path.join(OUT, indexNowKey + '.txt'), indexNowKey + '\n');

// Иконки, og-картинки, манифест (файлы готовятся заранее командой node scripts/make-assets.js)
for (const f of ['favicon.svg', 'favicon.ico', 'favicon-120.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
  const src = path.join(ASSETS, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, f)); else console.warn('WARNING: missing asset ' + f + ' (run node scripts/make-assets.js)');
}
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
for (const f of fs.existsSync(path.join(ASSETS, 'fonts')) ? fs.readdirSync(path.join(ASSETS, 'fonts')) : []) if (f.endsWith('.woff2')) fs.copyFileSync(path.join(ASSETS, 'fonts', f), path.join(OUT, 'fonts', f));
// листы образца расширенного отчёта (картинки; готовятся вручную из PDF образца, см. PROJECT.md от 2026-10-09)
if (fs.existsSync(path.join(ASSETS, 'extended'))) { fs.mkdirSync(path.join(OUT, 'extended'), { recursive: true });
  // <язык>-mail.jpg — листы образца для письма подписчикам (content.mailing.promo): JPEG, а не WebP — WebP показывают не все почтовые программы
  for (const f of fs.readdirSync(path.join(ASSETS, 'extended'))) if (f.endsWith('.webp') || /^[a-z-]+-mail\.jpg$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'extended', f), path.join(OUT, 'extended', f)); }
// образцы подарочного сертификата (страница /gift/, с 2026-11-14): собирает private/server/test/gift-sample.js тем же кодом, что сервер
// листы образца отчёта «DISC на двоих» (страница /<язык>/pair/): общая папка /pair/ в корне сайта
// листы образца расширенного отчёта «Большая пятёрка» (с 2026-11-16): src/assets/bigfive/<язык>-<n>.webp и уменьшенные -s.webp → /bigfive/
if (fs.existsSync(path.join(ASSETS, 'bigfive'))) { fs.mkdirSync(path.join(OUT, 'bigfive'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ASSETS, 'bigfive'))) if (/^[a-z-]+-(?:\d|v2-(?:standard|premium|[234]))(-s)?\.webp$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'bigfive', f), path.join(OUT, 'bigfive', f)); }
// снимки инструкции «Как участнику ввести код» (страница «Для организаций», с 2026-11-16)
if (fs.existsSync(path.join(ASSETS, 'business'))) { fs.mkdirSync(path.join(OUT, 'business'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ASSETS, 'business'))) if (/^[a-z-]+-(code|team)-\d-[a-z]+\.webp$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'business', f), path.join(OUT, 'business', f)); }
if (fs.existsSync(path.join(ASSETS, 'pair'))) { fs.mkdirSync(path.join(OUT, 'pair'), { recursive: true });
  // <язык>-mail.jpg — листы образца для письма подписчикам о «DISC на двоих» (JPEG: WebP показывают не все почтовые программы;
  // образцы письма — private/mailing-preview/pair-mail.py)
  for (const f of fs.readdirSync(path.join(ASSETS, 'pair'))) if (/^[a-z-]+-(\d\.webp|mail\.jpg)$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'pair', f), path.join(OUT, 'pair', f)); }
if (fs.existsSync(path.join(ASSETS, 'gift'))) { fs.mkdirSync(path.join(OUT, 'gift'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ASSETS, 'gift'))) if (/^[a-z-]+-(named|plain)\.pdf$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'gift', f), path.join(OUT, 'gift', f)); }
// картинки-образцы набора ведущего (страница /kit/, с 2026-10-25): готовит private/kit/make-kit.js
if (fs.existsSync(path.join(ASSETS, 'kit'))) { fs.mkdirSync(path.join(OUT, 'kit'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ASSETS, 'kit'))) if (/^[a-z-]+-[a-z]+\.jpg$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'kit', f), path.join(OUT, 'kit', f)); }
// файлы для скачивания (пример CV в PDF и DOCX на лендинге /ru/cv/, с 2026-10-22)
if (fs.existsSync(path.join(ASSETS, 'files'))) { fs.mkdirSync(path.join(OUT, 'files'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ASSETS, 'files'))) if (/\.(pdf|docx)$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'files', f), path.join(OUT, 'files', f)); }
// картинки страниц (фото основателя на лендинге /ru/cv/, с 2026-10-22)
if (fs.existsSync(path.join(ASSETS, 'img'))) { fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ASSETS, 'img'))) if (/\.(webp|png|jpe?g)$/.test(f)) fs.copyFileSync(path.join(ASSETS, 'img', f), path.join(OUT, 'img', f)); }
// В международных версиях у портрета такой же нейтральный адрес, как у подписи под ним.
fs.copyFileSync(path.join(ASSETS, 'img', 'armen-manukyan-2x.webp'), path.join(OUT, 'img', 'founder.webp'));
fs.mkdirSync(path.join(OUT, 'pdf'), { recursive: true });
for (const f of fs.existsSync(path.join(ASSETS, 'pdf')) ? fs.readdirSync(path.join(ASSETS, 'pdf')) : []) if (f.endsWith('.pdf') && !/^(?:disc|big-five|temperament|career)-test-/.test(f)) fs.copyFileSync(path.join(ASSETS, 'pdf', f), path.join(OUT, 'pdf', f));
fs.mkdirSync(path.join(OUT, 'og'), { recursive: true });
for (const L of locales) {
  const src = path.join(ASSETS, 'og', L.lang + '.png');
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, 'og', L.lang + '.png')); else console.warn('WARNING: missing og image for ' + L.lang);
}
fs.mkdirSync(path.join(OUT,'og','iq'), { recursive:true });
fs.mkdirSync(path.join(OUT,'og','eq'), { recursive:true });
for (const L of locales) fs.copyFileSync(path.join(ASSETS,'og','eq',L.lang+'.png'), path.join(OUT,'og','eq',L.lang+'.png'));
for (const L of locales) fs.copyFileSync(path.join(ASSETS,'og','iq',L.lang+'.png'), path.join(OUT,'og','iq',L.lang+'.png'));
// og-картинки 10 пар совместимости: src/assets/og/pairs/<язык>-<пара>.png
const ogPairs = path.join(ASSETS, 'og', 'pairs');
if (fs.existsSync(ogPairs)) { fs.mkdirSync(path.join(OUT, 'og', 'pairs'), { recursive: true });
  for (const f of fs.readdirSync(ogPairs)) if (f.endsWith('.png') && locales.some(L => f.startsWith(L.lang + '-') && /^[a-z]-[a-z]\.png$/.test(f.slice(L.lang.length + 1)))) fs.copyFileSync(path.join(ogPairs, f), path.join(OUT, 'og', 'pairs', f)); }
// og-картинки 16 профилей на каждом языке (для «Поделиться типом»): src/assets/og/profiles/<язык>-<код>.png
const ogProfiles = path.join(ASSETS, 'og', 'profiles');
if (fs.existsSync(ogProfiles)) { fs.mkdirSync(path.join(OUT, 'og', 'profiles'), { recursive: true });
  for (const f of fs.readdirSync(ogProfiles)) if (f.endsWith('.png') && locales.some(L => f.startsWith(L.lang + '-') && /^[a-z]{1,2}\.png$/.test(f.slice(L.lang.length + 1)))) fs.copyFileSync(path.join(ogProfiles, f), path.join(OUT, 'og', 'profiles', f)); }
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({ name: 'DISC Test', short_name: 'DISC', start_url: basePath, display: 'standalone', background_color: '#F3F4F6', theme_color: '#1B2027',
  icons: [{ src: basePath + 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: basePath + 'icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 2) + '\n');

// Google Apps Script для отправки писем: шаблон + данные из локалей (названия стилей, профили, тексты письма)
const mailData = {};
for (const L of locales) {
  const email = {};
  for (const k of Object.keys(L.ui)) if (k.startsWith('email.')) email[k.slice(6)] = L.ui[k];
  // письму и PDF-отчёту нужны название профиля и краткое описание, описания четырёх стилей и подписи разделов отчёта;
  // роли, поведение в команде и советы по общению (страницы профилей) в скрипт не кладём
  const profiles = {};
  for (const k of Object.keys(L.profiles)) profiles[k] = { name: L.profiles[k].name, summary: L.profiles[k].summary };
  const report = {};
  for (const k of ['flat', 'statsTitle', 'statMeta', 'traits', 'secondary', 'secondaryAddon', 'strengths', 'growth', 'motivation', 'communication', 'stress', 'environment']) report[k] = L.ui['report.' + k];
  // consent — текст у галочки согласия на рассылку: скрипт записывает его в таблицу рядом с отметкой о согласии
  mailData[L.lang] = { name: L.name, dir: L.dir, brand: L.brand, keys: L.keys, addon: L.addon, styles: L.styles, profiles, email, report, rights: L.ui.rights, consent: L.ui['share.subscribe'], consentB: L.ui['share.subscribeB'] || '',
    pd: { v: consentVersion(L), text: pdConsentText(L) },   // согласие на обработку данных: редакция и текст — свой сервер сохраняет их рядом с отметкой о согласии
    cta: { title: L.ui['cta.title'], text: L.ui['cta.text'], desc: L.ui['pages.profile.descCta'] },
    // подписка с главной: текст у галочки согласия (сервер сохраняет его с отметкой о согласии) и письмо со ссылкой подтверждения
    nl: { consent: L.ui['nl.consent'], mail: L.content.subscribeMail } };
  // Письмо с временной ссылкой. Ссылка создаётся только на сервере.
  const paper = L.content.paper, bfGuide = L.content.bigfive.paperPage.sections[0];
  mailData[L.lang].paper = {copy:paper.mail, letter:paper.letter, online:urlOf(L.lang)+'?ref=mail',
    bigfive:{guideTitle:bfGuide.h,guide:bfGuide.p}, download:L.ui['pages.pdf.download']};
  if (L.content.temperament) {
    const { wording, newsletterEdition } = require('./src/temperament/copy');
    const t=L.content.temperament.paper;
    mailData[L.lang].paper.temperament={...t.letter,
      download:wording(L).download||L.ui['pages.pdf.download'],
      newsletter:t.requestForm?.newsletter||paper.mail.newsletter,newsletterEdition};
  }
  // покупка набора ведущего на сайте (hasKitBuy, с 2026-11-06): название и цена для платёжной страницы и чека, письмо со ссылками на файлы и адреса страниц для него
  if (L.content.careerTest) mailData[L.lang].paper.career=careerGuide(L).paper;
  if (hasKitBuy(L)) { const home = urlOf(L.lang);
    mailData[L.lang].kit = { name: L.content.kit.h1, price: kitPrice(L), currency: (L.content.services && L.content.services.currency) || 'USD', dateLocale: L.dateLocale, mail: L.content.kit.mail,
      page: home + 'kit/', online: home, pdf: pdfInfo(L.lang) ? home + 'pdf/' : '', group: L.content.group ? home + 'group/' : '' }; }
  // подарочные сертификаты (hasGift, с 2026-11-14): название для платёжной страницы и чека, порог и размер скидки, предел, срок кода, тексты сертификата
  // и писем (покупателю и получателю), адреса страницы сертификатов (на неё ведут код и QR-код сертификата) и главной версии
  if (hasGift(L)) { const home = urlOf(L.lang), GT = L.content.gift;
    mailData[L.lang].gift = Object.assign({ name: GT.name, page: home + 'gift/', home, dateLocale: L.dateLocale, dir: L.dir, cert: GT.cert, mail: GT.mail, rmail: GT.rmail, original: L.content.giftOriginal, sampleName: GT.sampleName, sampleFrom: GT.sampleFrom }, GIFT); }
  // «DISC на двоих» (hasPair, с 2026-11-14): название для платёжной страницы и чека, цены, адрес страницы (возврат с оплаты), тексты писем
  if (hasPair(L)) { const PP = pairPrice(L);
    mailData[L.lang].pair = { name: L.content.pair.name, brand: L.content.pair.h1, price: PP.price, owner: PP.owner, currency: PP.cur, page: urlOf(L.lang) + 'pair/', home: urlOf(L.lang), dateLocale: L.dateLocale, dir: L.dir, mail: L.content.pair.mail,
      // письмо подписчикам о «DISC на двоих» (content.mailing.pair, с 2026-11-14): тексты, запись цены языка, есть ли картинка листов (src/assets/pair/<язык>-mail.jpg → /pair/<язык>-mail.jpg)
      news: L.content.mailing && L.content.mailing.pair, priceTpl: L.content.services.price || '{price}', plain: !!(L.content.mailing && L.content.mailing.sale && L.content.mailing.sale.plain),
      image: fs.existsSync(path.join(ASSETS, 'pair', L.lang + '-mail.jpg')) }; }
  // расширенный отчёт «Большая пятёрка» (с 2026-11-16, пока русская версия; Т-Банк): название для платёжной страницы и чека, адрес страницы теста (возврат с оплаты),
  // письмо покупателю. Цены — те же, что у расширенного отчёта DISC (решение заказчика от 2026-11-16; src/prices.js и amountFor в src/pay.js сервера).
  // sale — "bfBuy": true в site.config.json: без него сервер заказы не принимает
  if (L.content.bigfive && L.content.bigfive.report) {
    mailData[L.lang].bigfive = { name: L.content.bigfive.report.name, sale: hasBfBuy(L), page: urlOf(L.lang) + 'big-five/', home: urlOf(L.lang), mail: L.content.bigfive.report.mail }; }
  // файл с кодами доступа для покупателя (панель, страница партии → «Скачать коды файлом», с 2026-11-12): заголовки столбцов на языке партии и адрес,
  // где вводить код, — главная этого языка
  if (hasBusiness(L) && Array.isArray(L.content.business.csv)) mailData[L.lang].codes = { csv: L.content.business.csv, home: urlOf(L.lang) };
  // покупка пакета кодов на сайте и отчёт о команде (hasBizBuy, с 2026-11-16): цены пакетов в валюте языка, пределы, адреса страниц, письма с кодами и с отчётом;
  // team — версия текста вопроса о согласии (сервер задаёт вопрос только там, где он есть)
  if (hasBizBuy(L)) { const home = urlOf(L.lang), B = L.content.business, X = L.content.product.pay.code;
    mailData[L.lang].codes.buy = { brand: B.mail.brand, payName: B.buy.payName, packs: businessPacks.map(p => ({ from: p.from, price: packPrice(L, p) })), currency: L.content.services.currency, min: businessPacks[0].from, max: 1000,
      page: home + 'business/', teamPage: home + 'business/team/', home, group: L.content.group ? home + 'group/' : home, mail: B.mail, teamMail: B.teamMail };
    if (X && X.team) mailData[L.lang].codes.team = { v: X.team.v }; }
  // письмо с расширенным отчётом (платная услуга): тексты есть только в языках, где отчёт написан
  if (L.content.extendedMail) mailData[L.lang].extended = Object.assign({editions:L.content.reportMail}, L.content.extendedMail);
  // оплата расширенного отчёта на своём сервере: название услуги для платёжной страницы и чека, письмо-напоминание о неоконченной оплате, валюта заказа (USD или EUR через Prodamus)
  if (L.content.product && L.content.product.pay && L.content.product.pay.remind) mailData[L.lang].pay = { name: L.content.services.name, remind: L.content.product.pay.remind, dateLocale: L.dateLocale, currency: L.content.services.currency };
  // письмо подписчикам с призывом купить расширенный отчёт (с 2026-10-25; отправляет свой сервер, src/promo.js): только где отчёт продаётся и есть тексты письма.
  // Тезисы, подпись к листам, кнопка и «бесплатно» — из блока «Расширенный отчёт» (product.block); цена — обычная (servicePrice).
  // image — есть ли картинка листов образца для писем (src/assets/extended/<язык>-mail.jpg; сайт отдаёт её по адресу /extended/<язык>-mail.jpg)
  const MP = L.content.mailing && L.content.mailing.promo, PP = L.content.product;
  if (MP && PP && PP.pay && PP.block) mailData[L.lang].promo = Object.assign({}, MP, { list: MP.list, sample: '', button: MP.button, free: PP.block.free,
    price: MP.price, cur: L.content.services.currency, dateLocale: L.dateLocale,   // {price} подставляет ядро (extPriceText): цены меняются в панели
    image: false });
  // письмо распродажи для подписчиков и вечернее напоминание (с 2026-11-08; отправляет свой сервер, src/sale.js): тексты content.mailing.sale, остальное — из письма подписчикам
  const MS = L.content.mailing && L.content.mailing.sale;
  if (MS && mailData[L.lang].promo) mailData[L.lang].sale = MS;
}
// Блок о расширенном отчёте в PDF краткого отчёта и в теле письма с результатом: в языках, где есть страница отчёта и тексты `content.product.pdf`.
// Листы образца — только там, где есть и их картинки для PDF, и подписи (hasSamples): они вшиваются в данные ядра, при сборке PDF сеть закрыта.
// В остальных языках блок без листов: на их месте строка о заявке (content.product.block.soon). Включается ключом "reportAd": true в site.config.json;
// для образца без включения — переменной REPORT_AD=1 (site.config.json не меняется).
if (cfg.reportAd === true || process.env.REPORT_AD === '1') {
  for (const L of locales) {
    const P = L.content.product, dir = path.join(SRC, 'assets', 'extended');
    // -p.jpg — листы образца для PDF: JPEG шириной 367 px (sips -s format jpeg -s formatOptions 62 -Z 520 из <язык>-i-<n>.webp); в docs/ не копируются.
    // Именно JPEG: его Chrome кладёт в PDF как есть, а WebP разворачивает в несжатую картинку — файл выходил втрое тяжелее
    // какие листы образца показать в блоке — content.product.pdf.sheets (номера листов образца со страницы отчёта)
    if (!hasProduct(L) || !P.pdf || !P.block) continue;
    const sheets = hasSamples(L) ? [2,3] : [];
    const files = sheets.map(n => path.join(dir, L.lang + '-i-' + n + '-p.jpg'));
    const withSheets = sheets.length > 0 && files.every(f => fs.existsSync(f));
    // ни листов, ни строки о заявке — блок не строим; там, где отчёт продаётся (product.pay), он строится и без листов образца
    if (!withSheets && !P.block.soon && !P.pay) continue;
    mailData[L.lang].reportAd = Object.assign({ eyebrow: L.brand, title: editions[L.lang].standardName + ' · ' + editions[L.lang].small,
      lead: P.pdf.lead, facts: [], hook: P.block.hook, list: P.pdf.list || editions[L.lang].items.slice(0,3) },
      withSheets ? { sample: P.block.sample, captions: sheets.map(n => P.sampleCaption[n - 1]) } : {},
      { price: P.block.price, cur: L.content.services && L.content.services.currency, dateLocale: L.dateLocale, button: P.block.button, free: P.block.free, where: P.pdf.where },   // {price} — ядро, extPriceText
      withSheets ? { images: files.map(f => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64')) } : P.block.soon ? { soon: P.block.soon } : {});
  }
}
const gsTpl = fs.readFileSync(path.join(SRC, 'apps-script.template.js'), 'utf8');
const gs = gsTpl
  .replace('__SITE_URL__', siteUrl).replace('__SEND_TOKEN__', String(cfg.sendToken || '').replace(/['\\]/g, ''))
  .replace('__SENDER_EMAIL__', senderEmail).replace('__CONTACT_TO__', feedbackEmail).replace('__PRICE_RUB__', String(servicePrices.RUB || 0)).replace('__PRICE_USD__', String(servicePrices.USD || 0)).replace('__OFFER_RUB__', String(offerPrices.RUB || 0)).replace('__OFFER_USD__', String(offerPrices.USD || 0)).replace('__PRICE_EUR__', String(servicePrices.EUR || 0)).replace('__OFFER_EUR__', String(offerPrices.EUR || 0)).replace('__OFFER_MIN__', String(offerMinutes)).replace('__LANG_PRICES__', JSON.stringify(langPrices)).replace('__MAX_CONTACT_BYTES__', String(MAX_CONTACT_BYTES))
  .replace('__DESC_AB__', String(descAB)).replace('__DESC_AB_FROM__', descABFrom)
  .replace('__BLOCK_KEYS__', BLOCK_KEYS).replace('__DATA__', () => JSON.stringify(mailData));
fs.mkdirSync(path.join(ROOT, 'backend', 'apps-script'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'backend', 'apps-script', 'Code.gs'), gs);
// Бот в Telegram (отдельный проект Apps Script, только русский): цена, реквизиты и адрес для вопросов — из тех же настроек, что и сайт.
// Собирается, когда есть всё, на что бот ссылается: русская версия с офертой, цена в рублях, ИНН и страница обратной связи.
const ruL = locales.find(L => L.lang === 'ru');
const hasBot = !!(ruL && hasOffer(ruL) && servicePrices.RUB && legalInn && feedbackEmail);
if (hasBot) {
  const bot = fs.readFileSync(path.join(SRC, 'telegram-bot.template.js'), 'utf8')
    .replace('__SITE_URL__', siteUrl).replace('__PRICE_RUB__', String(servicePrices.RUB)).replace('__OFFER_RUB__', String(offerPrices.RUB || 0)).replace('__CONTACT_EMAIL__', feedbackEmail)
    .replace('__SERVICE_NAME__', () => JSON.stringify(ruL.content.services.name))
    .replace('__LEGAL__', () => JSON.stringify(ruL.ui.legal.replace('{inn}', legalInn).split(' · ').join('\n')));
  fs.mkdirSync(path.join(ROOT, 'backend', 'telegram-bot'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'backend', 'telegram-bot', 'Code.gs'), bot);
}
console.log(`Built ${locales.length} languages, ${pages.length} pages (root = ${def.lang}) → docs/ (${locales.map(L => L.lang).join(', ')}); backend/apps-script/Code.gs${hasBot ? ', backend/telegram-bot/Code.gs' : ''}${cfg.sendEndpoint ? '' : ' (sendEndpoint не задан: письма не отправляются)'}${feedbackEmail ? '' : ' (feedbackEmail не задан: страницы /contact/ нет)'}`);
