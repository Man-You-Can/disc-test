/* Тест «Большая пятёрка» (/<язык>/big-five/, с 2026-11-14, по решению заказчика; сначала только русская версия — content.bigfive в локали).
   Вопросник — BFAS (Big Five Aspect Scales; DeYoung, Quilty, Peterson, 2007): 100 утверждений из открытого банка IPIP (ipip.ori.org —
   разрешено любое использование, в том числе коммерческое), 10 аспектов по 10 утверждений, ответ — по шкале 1–5. Перевод — свой
   (content.bigfive.items, ключи — код аспекта и номер утверждения в порядке страницы BFAS на сайте IPIP: сначала прямые, потом обратные).
   Место среди других («выше, чем у N из 100») — по средним и разбросу из Weisberg, DeYoung, Hirsh (2011), табл. 2, сырые баллы мужчин и
   женщин поровну (около 2600 англоязычных участников): приблизительно (об этом — вопрос в FAQ страницы; оговорку под результатом заказчик убрал 2026-11-15).
   Всё считается в браузере; на сервер ничего не уходит. Ответы и прогресс — в disc.bf, последний результат — в disc.bfLast
   (тексты о данных говорят о хранении ответов, прогресса и последнего результата в браузере). Цели: bf-start, bf-finish, bf-disc.
   Расширенный отчёт (с 2026-11-16, o.buy — где он продаётся): выбор ситуации и форма покупки (payForms из src/pay.js —
   те же цены, специальная цена и распродажа, что у отчёта DISC). На сервер оплаты уходят только при нажатии «Купить»: код BF1.<суммы десяти аспектов>.<дата и
   время прохождения по Москве>, имя для отчёта и e-mail. После оплаты банк возвращает на эту страницу с ?order=…&pay=ok|fail — карточка с состоянием заказа.
   Цели: bf-ext-buy, bf-ext-start, bf-ext-error (форма), bf-ext-done, bf-ext-fail (возврат с оплаты). Заказ в браузере — disc.bfpay. */
// Один расчёт для самого теста и старых результатов без готового кода на главной.
function bfScoring(){
  // аспекты по чертам; POS — сколько первых утверждений аспекта прямые (остальные — обратные), как на странице BFAS
  var TRAITS = [['O', ['IT','OP']], ['C', ['IN','OR']], ['E', ['EN','AS']], ['A', ['CO','PO']], ['N', ['VO','WI']]];   // порядок OCEAN
  var POS = {VO:6, WI:6, CO:5, PO:4, IN:4, OR:6, EN:5, AS:6, IT:6, OP:6};
  // нормы [среднее, ст. отклонение] по шкале 1–5: Weisberg, DeYoung, Hirsh (2011), Frontiers in Psychology 2:178, табл. 2 (мужчины и женщины поровну)
  var NORM_MF = {EN:[3.40,.66,3.56,.68], AS:[3.34,.64,3.28,.68], CO:[3.78,.60,4.04,.56], PO:[3.52,.61,3.74,.61], IN:[3.25,.68,3.21,.73],
    OR:[3.38,.61,3.49,.63], VO:[2.63,.75,2.86,.77], WI:[2.73,.69,3.02,.71], IT:[3.62,.61,3.48,.63], OP:[3.57,.61,3.74,.60],
    E:[3.37,.55,3.42,.59], A:[3.65,.50,3.89,.50], C:[3.32,.54,3.35,.58], N:[2.68,.65,2.94,.67], O:[3.60,.51,3.61,.52]};
  var NORM = {};
  Object.keys(NORM_MF).forEach(function(k){ var x = NORM_MF[k], d = (x[0] - x[2]) / 2;
    NORM[k] = [(x[0] + x[2]) / 2, Math.sqrt((x[1] * x[1] + x[3] * x[3]) / 2 + d * d)]; });
  // порядок показа — перемешан один раз и закреплён (два утверждения одного аспекта подряд не идут)
  var ORDER = ["VO9","OP3","OR4","IN7","PO4","CO6","AS5","EN9","IN1","CO5","AS10","WI8","IT1","VO7","WI3","IN10","OR1","WI10","AS1","EN8",
    "AS8","EN3","PO1","IN3","CO8","IT9","OP6","VO5","OP4","VO2","AS3","EN1","PO8","EN4","IT7","PO9","IT8","AS4","CO4","IN4",
    "OR7","OP5","EN10","CO2","OR9","PO7","CO10","WI9","EN5","VO8","WI5","OP10","AS9","OR2","IT5","IN6","OR10","IN5","OP8","WI4",
    "IT10","OP7","PO2","OP9","PO10","VO3","CO9","VO6","WI7","IT6","CO1","WI1","OP2","VO10","EN7","AS2","WI6","CO7","OR5","PO3",
    "IT3","AS6","CO3","IN8","PO6","EN6","VO1","IT4","PO5","OR3","AS7","IN2","EN2","IT2","OR6","WI2","VO4","OR8","OP1","IN9"];
  var PER = 10, PAGES = ORDER.length / PER, N = ORDER.length;
  // норм. распределение: доля людей ниже z (Абрамовиц — Стиган, 7.1.26)
  function cdf(z){ var t = 1 / (1 + .3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-z * z / 2);
    return z < 0 ? (1 - y) / 2 : (1 + y) / 2; }
  function pctl(key, raw){ var nm = NORM[key]; return Math.max(1, Math.min(99, Math.round(100 * cdf((raw - nm[0]) / nm[1])))); }
  // r.a — 100 ответов онлайн-теста; r.s — суммы десяти аспектов (10–50) с бумажного бланка (#paper, с 2026-11-16)
  function sums(r){
    var raw = {}, a = r.a;
    Object.keys(POS).forEach(function(k){ raw[k] = r.s ? +r.s[k] : 0; });
    if(!r.s) ORDER.forEach(function(id, i){ var k = id.slice(0, 2), n = +id.slice(2), v = +a.charAt(i); raw[k] += n <= POS[k] ? v : 6 - v; });
    return raw;
  }
  // код результата для покупки отчёта: суммы аспектов в порядке сервера и время прохождения по Москве (ГГГГММДДЧЧММ)
  var CODE_ORDER = ['IT','OP','IN','OR','EN','AS','CO','PO','VO','WI'];
  function bfCode(r){ var x = sums(r), t = Math.min(+r.d || Date.now(), Date.now());
    return 'BF1.' + CODE_ORDER.map(function(k){ return (x[k] < 10 ? '0' : '') + x[k]; }).join('') + '.' + new Date(t + 3 * 3600000).toISOString().slice(0, 16).replace(/[-T:]/g, ''); }
  function score(r){
    var asp = {}, raw = sums(r);
    Object.keys(raw).forEach(function(k){ raw[k] /= 10; asp[k] = pctl(k, raw[k]); });
    var tr = {};
    TRAITS.forEach(function(t){ tr[t[0]] = pctl(t[0], (raw[t[1][0]] + raw[t[1][1]]) / 2); });
    return {tr: tr, asp: asp};
  }
  function validSums(s){ return !!s && Object.keys(POS).every(function(k){ var v = s[k]; return typeof v === 'number' && v >= 10 && v <= 50 && v === Math.round(v); }); }
  return {TRAITS, POS, ORDER, PER, PAGES, N, validSums, score, bfCode, pctl};
}
if(typeof module !== 'undefined') module.exports = bfScoring;

function initBigFive(o){
  // rtl (арабский): полоса заполняется справа, маркер ставится от правого края, стрелки — влево
  var RTL = document.documentElement.dir === 'rtl', ARR = RTL ? '←' : '→';
  var T = o.T, esc = o.esc, lsGet = o.lsGet, lsSet = o.lsSet, $ = function(id){ return document.getElementById(id); };
  var track = function(g){
    if(typeof bfInvite !== "undefined" && bfInvite && (g==='bf-start' || g==='bf-finish')) bfInvite.signal(g.slice(3));
    if(window.discTrack) window.discTrack(g);
  };
  var fmt = function(s, v){ return String(s).replace(/\{(\w+)\}/g, function(m, k){ return v && k in v ? v[k] : m; }); };
  var {TRAITS, POS, ORDER, PER, PAGES, N, validSums, score, bfCode} = bfScoring();
  var app = $('bfApp'), about = $('bfAbout');
  if(!app) return;

  // The fragment is present only on the real result CTA, never in the menu or demo.
  // Keep the flag on this specific attempt so a later resume can finish it.
  var careerEntry = false;
  if (location.hash === '#from-career' && !location.search) {
    try {
      var referring = new URL(document.referrer);
      careerEntry = referring.origin === location.origin && referring.pathname === new URL('../career-test/',location.href).pathname;
    } catch (e) {}
    if (careerEntry) track('career-bf-open');
    try { history.replaceState(Object.assign({},history.state,{careerEntry:careerEntry}), '', location.pathname); } catch (e) {}
  } else if (!location.hash && !location.search && history.state && history.state.careerEntry === true) {
    careerEntry = true; // reload before the first answer
  }
  function consumeEntry(){
    careerEntry = false;
    if (history.state && history.state.careerEntry) {
      try { history.replaceState(Object.assign({},history.state,{careerEntry:false}), '', location.href); } catch (e) {}
    }
  }
  function beginOnline(s){
    var fresh = !s;
    if (fresh) s = blank();
    if (careerEntry) {
      consumeEntry();
      s.fromCareer = true;
      track('career-bf-start');
    }
    if (fresh) track('bf-start');
    test(s);
  }

  function blank(){ return {v: 1, a: new Array(N + 1).join('0'), p: 0}; }
  function load(){ var s = lsGet('disc.bf'); return s && s.v === 1 && typeof s.a === 'string' && s.a.length === N && /^[0-5]+$/.test(s.a) ? s : null; }
  function answered(s){ return s.a.replace(/0/g, '').length; }
  function setAns(s, i, v){ s.a = s.a.slice(0, i) + v + s.a.slice(i + 1); }

  function level(p){ return p <= 15 ? 0 : p <= 35 ? 1 : p <= 64 ? 2 : p <= 84 ? 3 : 4; }
  function tier(p){ return p <= 35 ? 'low' : p >= 65 ? 'high' : 'mid'; }
  function top(offset){
    var padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    window.scrollTo(0, Math.max(0, app.getBoundingClientRect().top + window.pageYOffset - Math.max(offset || 70, padding)));
  }
  function showAbout(on){ if(about) about.hidden = !on; }

  /* ---- стартовый экран: продолжить / прошлый результат ---- */
  function intro(){
    showAbout(true);
    var s = load(), last = lsGet('disc.bfLast'), html = app.getAttribute('data-intro') ? null : app.innerHTML;
    if(html !== null){ app.setAttribute('data-intro', '1'); app._intro = html; }
    else app.innerHTML = app._intro;
    var box = $('bfStartBox');
    if(!box) return;
    var n = s ? answered(s) : 0;
    var parts = [];
    if(s && n > 0 && n < N) parts.push('<button type="button" class="btn" id="bfResume">' + esc(fmt(T.resume, {n: n, total: N})) + '</button>' +
      '<button type="button" class="linkbtn" id="bfRestart">' + esc(T.restart) + '</button>');
    else parts.push('<button type="button" class="btn" id="bfStart">' + esc(T.start) + '</button>');
    if(T.paper) parts.push('<p class="bf-last"><button type="button" class="linkbtn" id="bfPaper">' + esc(T.paper.introLink) + '</button></p>');
    if(last && (typeof last.a === 'string' && last.a.length === N || validSums(last.s))) parts.push('<p class="bf-last"><button type="button" class="linkbtn" id="bfShowLast">' + esc(T.showLast) + '</button></p>');
    // On a first visit the server-rendered controls are already in place.
    // Keep the lead and buttons in the DOM while the rest of the page loads.
    if(n > 0 || last || !$('bfStart') || !!T.paper !== !!$('bfPaper')) box.innerHTML = parts.join('');
    else box.querySelectorAll('button').forEach(function(button){ button.disabled = false; });
    var b;
    if(T.redeem && location.hash==='#code'){
      var notice=document.createElement('div');notice.className='bp-before';
      notice.innerHTML='<strong>'+esc(T.redeem.entry)+'</strong><p>'+esc(T.redeem.before)+'</p>';
      box.before(notice);
    }
    if((b = $('bfStart'))) b.onclick = function(){ beginOnline(); };
    if((b = $('bfResume'))) b.onclick = function(){ beginOnline(s); };
    if((b = $('bfRestart'))) b.onclick = function(){ beginOnline(); };
    if((b = $('bfShowLast'))) b.onclick = function(){ consumeEntry(); result(last); };
    if((b = $('bfPaper'))) b.onclick = function(){ consumeEntry(); try{ history.replaceState(history.state, '', location.pathname + location.search + '#paper'); }catch(e){} paper(); };
  }

  /* ---- ввод результата с бумажного бланка (#paper, с 2026-11-16; тексты T.paper = content.bigfive.paper.entry — пока русская версия) ----
     QR-код у таблицы подсчёта в PDF ведёт сюда (?ref=pdf#paper). Человек вводит суммы десяти аспектов (10–50), сайт открывает обычный экран результата;
     ничего не отправляется, результат сохраняется в браузере, как после онлайн-теста. */
  function paper(){
    var P = T.paper; if(!P) return intro();
    showAbout(false);
    var h = '<div class="bf-paper"><div class="eyebrow">' + esc(P.eyebrow) + '</div><h2 class="bf-h">' + esc(P.title) + '</h2><p>' + esc(P.lead) + '</p>' +
      // разметка без таблицы: общие стили таблиц сайта на телефоне не дают ей уместиться в карточку
      '<form class="card bf-pform" id="bfPForm" novalidate><p class="bf-phead"><span>' + esc(P.colAspect) + '</span><span>' + esc(P.colSum) + '</span></p>' +
      TRAITS.map(function(t){ return '<div class="bf-pt"><p class="bf-ptn"><strong>' + esc(T.traits[t[0]].name) + '</strong><span class="muted small">' + esc(P.traitSum) + ': <b data-tr="' + t[0] + '">—</b></span></p>' +
        t[1].map(function(a){ return '<div class="bf-prow"><label for="bfP' + a + '">' + esc(T.aspects[a].name) + '</label><input type="number" inputmode="numeric" min="10" max="50" step="1" id="bfP' + a + '" data-a="' + a + '"></div>'; }).join('') + '</div>'; }).join('') +
      '<p class="small muted">' + esc(P.note) + '</p><p class="bf-err" id="bfPErr" role="alert" hidden>' + esc(P.errEmpty) + '</p>' +
      '<div class="bf-nav"><span></span><button class="btn" type="submit">' + esc(P.button) + '</button></div></form>' +
      '<p class="small muted bf-palt">' + esc(P.alt) + ' <button type="button" class="linkbtn" id="bfPStart">' + esc(P.altButton) + '</button></p></div>';
    app.innerHTML = h;
    top();
    var form = $('bfPForm'), err = $('bfPErr');
    var val = function(a){ var v = $('bfP' + a).value.trim(); return /^\d{1,2}$/.test(v) ? +v : null; };
    var ok = function(v){ return v !== null && v >= 10 && v <= 50; };
    var upd = function(){ TRAITS.forEach(function(t){ var x = val(t[1][0]), y = val(t[1][1]); app.querySelector('[data-tr="' + t[0] + '"]').textContent = ok(x) && ok(y) ? x + y : '—'; }); };
    form.addEventListener('input', function(){ err.hidden = true; upd(); });
    form.addEventListener('submit', function(e){ e.preventDefault();
      var s = {}, miss = null;
      Object.keys(POS).forEach(function(k){ s[k] = val(k); });
      TRAITS.forEach(function(t){ t[1].forEach(function(a){ if(!miss && !ok(s[a])) miss = a; }); });
      if(miss){ err.hidden = false; try{ $('bfP' + miss).focus(); }catch(x){} return; }
      var r = {s: s, d: Date.now()};
      lsSet('disc.bfLast', r); track('bf-paper-result');
      try{ history.replaceState(history.state, '', location.pathname + location.search); }catch(x){}
      result(r);
    });
    $('bfPStart').onclick = function(){ try{ history.replaceState(history.state, '', location.pathname + location.search); }catch(x){} var x = blank(); lsSet('disc.bf', x); track('bf-start'); test(x); };
    upd();
  }

  /* ---- тест: 10 страниц по 10 утверждений, ответ 1–5 ---- */
  function test(s){
    showAbout(false);
    var p = Math.min(s.p || 0, PAGES - 1);
    // первая страница с неотвеченным утверждением, если вернулись к незаконченному тесту
    for(var q = 0; q < PAGES; q++){ if(s.a.slice(q * PER, q * PER + PER).indexOf('0') >= 0){ p = Math.min(p, q); break; } }
    page(s, p);
  }
  function page(s, p){
    s.p = p; lsSet('disc.bf', s);
    var from = p * PER, n = answered(s);
    var h = '<div class="bf-test"><div class="bf-prog" aria-hidden="true"><i style="width:' + Math.round(100 * n / N) + '%"></i></div>' +
      '<p class="bf-meta"><span>' + esc(fmt(T.step, {n: p + 1, total: PAGES})) + '</span><span id="bfCount">' + esc(fmt(T.count, {n: n, total: N})) + '</span></p>' +
      (p === 0 ? '<p class="bf-hint">' + esc(T.hint) + '</p>' : '') + '<ol class="bf-items" start="' + (from + 1) + '">';
    for(var i = from; i < from + PER; i++){
      var id = ORDER[i], v = +s.a.charAt(i);
      h += '<li class="bf-item' + (v ? ' done' : '') + '" id="bfI' + i + '"><p class="bf-q" id="bfQ' + i + '">' + esc(T.items[id]) + '</p>' +
        '<div class="bf-scale" role="radiogroup" aria-labelledby="bfQ' + i + '">';
      for(var k = 1; k <= 5; k++) h += '<label class="bf-opt"><input type="radio" name="bf' + i + '" value="' + k + '"' + (v === k ? ' checked' : '') + '><span class="dot" aria-hidden="true"></span><span class="sr">' + esc(T.scale[k - 1]) + '</span></label>';
      h += '</div><div class="bf-ends" aria-hidden="true"><span>' + esc(T.scale[0]) + '</span><span>' + esc(T.scale[4]) + '</span></div></li>';
    }
    h += '</ol><p class="bf-err" id="bfErr" role="alert" hidden>' + esc(T.needAll) + '</p><div class="bf-nav">' +
      (p > 0 ? '<button type="button" class="btn secondary" id="bfBack">' + esc(T.back) + '</button>' : '<span></span>') +
      '<button type="button" class="btn" id="bfNext">' + esc(p === PAGES - 1 ? T.finish : T.next) + '</button></div></div>';
    app.innerHTML = h;
    top();
    app.querySelectorAll('.bf-scale input').forEach(function(inp){
      inp.addEventListener('change', function(){
        var i = +inp.name.slice(2);
        setAns(s, i, inp.value); lsSet('disc.bf', s);
        var li = $('bfI' + i); if(li) li.className = 'bf-item done';
        var c = answered(s); $('bfCount').textContent = fmt(T.count, {n: c, total: N});
        app.querySelector('.bf-prog i').style.width = Math.round(100 * c / N) + '%';
        $('bfErr').hidden = true;
        // к следующему неотвеченному на этой странице
        for(var j = i + 1; j < from + PER; j++){ if(s.a.charAt(j) === '0'){ var nx = $('bfI' + j);
          if(nx && nx.getBoundingClientRect().top > window.innerHeight * .6) try{ nx.scrollIntoView({behavior: 'smooth', block: 'center'}); }catch(e){}
          break; } }
      });
    });
    var b;
    if((b = $('bfBack'))) b.onclick = function(){ page(s, p - 1); };
    $('bfNext').onclick = function(){
      var miss = s.a.slice(from, from + PER).indexOf('0');
      if(miss >= 0){ $('bfErr').hidden = false; var li = $('bfI' + (from + miss)); if(li) try{ li.scrollIntoView({behavior: 'smooth', block: 'center'}); }catch(e){} return; }
      if(p < PAGES - 1) return page(s, p + 1);
      var r = {a: s.a, d: Date.now()};
      lsSet('disc.bfLast', r); lsSet('disc.bf', null); track('bf-finish');
      if (s.fromCareer === true && answered(s) === N) track('career-bf-finish');
      const tr=score(r).tr, keys=Array.from('OCEAN');
      const k=keys.reduce((a,b)=>Math.abs(tr[a]-50)>=Math.abs(tr[b]-50)?a:b);
      if(!window.resultEmailStep?.('bigfive',keys.map(k=>tr[k]),()=>result(r),T.traits[k][tier(tr[k])]))result(r);
    };
  }

  // Для старых результатов, онлайн-теста и бумажного бланка используем одни и те же
  // процентили. Выбор вопроса не меняет баллы, код BF1 или содержание платного PDF.
  var topics = ['interview', 'load', 'space'], Q = T.situations;
  function adviceFor(sc){
    var t = sc.tr, a = sc.asp, key = 'balanced', distance = 0;
    TRAITS.forEach(function(pair){
      var k = pair[0], band = tier(t[k]), delta = Math.abs(t[k] - 50);
      if(band !== 'mid' && delta > distance){ key = k + band; distance = delta; }
    });
    var quiet = tier(t.E) === 'low', social = tier(t.E) === 'high';
    var curious = tier(t.O) === 'high', flexible = tier(t.C) === 'low';
    if(quiet && curious) key = 'explore';
    if(social && flexible) key = 'social';
    var talk = quiet ? 'quiet' : social ? 'team' : curious || tier(a.IT) === 'high' ? 'learn' :
      tier(a.OR) === 'high' ? 'order' : 'typical';
    var helpful = tier(t.A) === 'high' || tier(a.CO) === 'high';
    var thorough = tier(t.C) === 'high' || tier(a.IN) === 'high';
    var load = helpful && thorough ? 'help' : tier(a.WI) === 'high' ? 'worry' :
      thorough ? 'finish' : flexible || tier(a.IN) === 'low' ? 'scatter' : 'check';
    var space = tier(a.VO) === 'high' ? 'tense' : tier(a.AS) === 'low' && helpful ? 'gentle' :
      quiet || tier(a.EN) === 'low' ? 'quiet' : social ? 'social' : 'pause';
    return { key: key, intro: Q.intro[key], interview: Q.interview[talk], load: Q.load[load], space: Q.space[space] };
  }
  function questionsHTML(){
    var paths = {
      interview:'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 11q9 5 18 0M12 12v4',
      load:'M3 12h4l3-8 4 16 3-8h4',
      space:'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5'
    };
    return '<section class="bf-choices no-print" aria-labelledby="bfAsk"><div class="bf-questions"><div class="bf-prompt"><h3 id="bfAsk">'+esc(Q.title)+'</h3><p>'+esc(Q.hint)+'</p></div>'+
      '<div class="bf-answers"><div class="bf-options" role="group" aria-labelledby="bfAsk">'+topics.map(function(k){
        return '<button type="button" class="bf-topic" data-topic="'+k+'" aria-pressed="false" aria-controls="bfReply">'+
          '<span class="bf-symbol"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg></span>'+
          '<span>'+esc(Q[k].question)+'</span><span class="bf-mark" aria-hidden="true"></span></button>';
      }).join('')+'</div><div class="bf-answer" hidden><button type="button" class="linkbtn" id="bfAll">'+(RTL?'→':'←')+' '+esc(Q.back)+'</button>'+
      '<div id="bfReply" aria-live="polite" aria-atomic="true"><h3></h3><p></p><blockquote></blockquote></div></div></div></div>'+
      (o.buy ? '<p id="bfBenefit" hidden></p>' : '')+'</section>';
  }
  function bindQuestions(advice){
    var panel=app.querySelector('.bf-questions'), buttons=panel.querySelectorAll('.bf-topic'), reply=$('bfReply'), back=$('bfAll'), current;
    function choose(button){
      current=button;
      var k=button && button.dataset.topic;
      buttons.forEach(function(b){ b.setAttribute('aria-pressed',String(b===button)); });
      panel.classList.toggle('bf-picked',!!k);
      reply.parentNode.hidden=!k;
      if(o.buy){
        $('bfBenefit').hidden=!k;
        $('bfBenefit').textContent=o.buy.choice.editions.premium+' · '+(k ? Q[k].offer : Q.summary);
      }
      if(!k) return;
      reply.querySelector('h3').textContent=Q[k].question;
      reply.querySelector('p').textContent=advice[k].advice;
      reply.querySelector('blockquote').textContent=advice[k].example;
      if(back.getClientRects().length){
        back.focus({preventScroll:true});
        if(back.getBoundingClientRect().top<0) back.scrollIntoView({block:'start'});
      }
      track('bf-situation-'+k);
    }
    buttons.forEach(function(b){ b.onclick=function(){ choose(current===b ? null : b); }; });
    back.onclick=function(){ var last=current; choose(null); if(last)last.focus({preventScroll:true}); };
    $('bfExpand').onclick=function(){
      this.setAttribute('aria-expanded',String(!$('bfDetails').classList.toggle('bf-folded')));
    };
  }

  /* ---- результат ---- */
  function bar(p){ return '<span class="bf-bar" aria-hidden="true"><i style="width:' + p + '%"></i><b style="' + (RTL ? 'right:' : 'left:') + p + '%"></b></span>'; }
  // Только экран результата получает широкую колонку и короткую навигацию DISC.
  function resultMode(on){
    var wrap = $('app'), foot = wrap.querySelector('.foot');
    wrap.classList.toggle('bf-result-mode',on);
    foot.classList.toggle('short',on);
    if(!wrap.querySelector('.bf-step')){
      var step=document.createElement('span');
      step.className='step bf-step';
      step.textContent=T.ui.own;
      wrap.querySelector('.tools').prepend(step);
      foot.insertAdjacentHTML('afterbegin','<div class="footshort">'+T.ui.footer+'</div>');
    }
    if(window.discXbar) window.discXbar.set(on ? {show:false} : null);
  }
  function result(r){
    showAbout(false);
    var sc = score(r), R = T.result, advice = adviceFor(sc), d = '';
    // для карточки на главной DISC (с 2026-11-16): числа черт и код для покупки отчёта — рядом с последним результатом в этом браузере
    if(o.buy) try{ var lr = lsGet('disc.bfLast'); if(lr && lr.d === r.d && !(lr.tr && lr.code)){ lr.tr = sc.tr; lr.code = bfCode(r); lsSet('disc.bfLast', lr); } }catch(e){}
    try{ d = new Date(r.d).toLocaleDateString(o.loc || 'ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}); }catch(e){}
    var view = bfResultView(T, TRAITS, sc, advice, tier, d ? fmt(R.date, {date:d}) : '');
    var h = '<div class="bf-res">'+view.profile+
      (o.buy ? view.meaning()+buyHTML() : '')+view.highlights+
      '<button class="bf-expand no-print" id="bfExpand" type="button" aria-expanded="false" aria-controls="bfDetails">'+esc(Q.details)+'<span aria-hidden="true">⌄</span></button>'+
      '<div id="bfDetails" class="bf-folded">'+(d ? '<p class="muted small">' + esc(fmt(R.date, {date: d})) + '</p>' : '') + '<p>' + esc(R.lead) + '</p>';
    TRAITS.forEach(function(t){ var k = t[0], p = sc.tr[k], TR = T.traits[k];
      // английское название черты после своего — кроме английской версии, где оно уже есть в названии
      h += '<section class="card bf-trait"><h3>' + esc(TR.name) + (TR.en && TR.name.indexOf(TR.en) < 0 ? ' <span class="muted">· ' + esc(TR.en) + '</span>' : '') + '</h3>' +
        '<p class="bf-pos"><strong>' + esc(fmt(R.above, {n: p})) + '</strong> · ' + esc(R.levels[level(p)]) + '</p>' + bar(p) +
        '<p class="muted small bf-what">' + esc(TR.what) + '</p><p>' + esc(TR[tier(p)]) + '</p><div class="bf-asps">' +
        t[1].map(function(a){ var q = sc.asp[a], A = T.aspects[a];
          return '<div class="bf-asp"><p class="bf-an"><strong>' + esc(A.name) + '</strong> <span class="muted small">' + esc(fmt(R.aboveShort, {n: q})) + '</span></p>' + bar(q) +
            '<p class="small">' + esc(A[tier(q) === 'high' ? 'high' : tier(q) === 'low' ? 'low' : 'mid']) + '</p></div>'; }).join('') + '</div>' +
        // ссылка на статью о черте (с 2026-11-15; o.more — {O: 'openness/', …} и текст ссылки, где статьи есть)
        (o.more && o.more[k] ? '<p class="bf-more"><a href="' + esc(o.more[k]) + '">' + esc(fmt(o.moreText, {name: TR.name})) + ' ' + ARR + '</a></p>' : '') + '</section>';
    });
    h += '</div>';
    h += questionsHTML()+view.end+
      '<p class="bf-again no-print"><button type="button" class="linkbtn" id="bfAgain">' + esc(R.again) + '</button></p></div>';
    app.innerHTML = h;
    resultMode(true);
    view.bind(app);
    $('bfTitle').focus({preventScroll:true});
    window.scrollTo(0,0);
    // цель ссылки на тест DISC: page.html вешает data-goal только на ссылки, которые есть при загрузке
    var dl = app.querySelector('a[data-goal="bf-disc"]'); if(dl) dl.addEventListener('click', function(){ track('bf-disc'); });
    $('bfAgain').onclick = function(){ resultMode(false); var x = blank(); lsSet('disc.bf', x); track('bf-start'); test(x); };
    bindQuestions(advice);
    if(o.buy) buyMount(r);
  }

  /* ---- расширенный отчёт: можно купить и без выбора вопроса ---- */
  function buyHTML(){
    var choice=o.buy.choice;
    return '<div class="bf-buy no-print" id="bfBuy"><div id="bfPayBox"><div class="bf-offer">'+
      editionOffer(choice,{pay:{}},false)+'</div>'+
      '<div class="bf-paybox sit-checkout" id="bfCheckout" hidden><button type="button" class="linkbtn sit-close" id="bfClose">'+esc(choice.close)+'</button></div></div></div>';
  }
  function buyMount(r){
    var box = $('bfPayBox'); if(!box || typeof payForms !== 'function') return;
    var code = bfCode(r), who = lsGet('disc.who') || {}, m = /[?&]src=([a-z0-9-]{1,20})(?:&|$)/.exec(location.search);
    var g = payForms({T: o.buy.T, endpoint: o.buy.endpoint, L: o.buy.L, esc: esc, lsGet: lsGet, lsSet: lsSet, orderPath: '/bigfive/order', payKey: 'disc.bfpay', ownOffer: true,
      goals: {buy: 'bf-ext-buy', start: 'bf-ext-start', error: 'bf-ext-error'},
      body: function(name, email, x){
        var invite=typeof bfInvite !== "undefined" && bfInvite ? bfInvite.current() : undefined;
        return {lang:o.buy.L.lang,code:code,name:name,email:email,from:invite?'bfmail':x.source,bfInvite:invite};
      }});
    var f = g.add({id: 'bfPayEmail', code: code, t: new Date(Math.min(+r.d || Date.now(), Date.now())).toISOString(), source: m ? m[1] : 'result', email: who.email,
      price: o.buy.price, withName: function(n){ return n; }});
    if(f.nameInput && who.name) f.nameInput.value = String(who.name).slice(0, 80);
    var checkout=$('bfCheckout'), buy=box.querySelector('.get'), close=$('bfClose');
    buy.id='bfPurchase';
    buy.setAttribute('aria-controls','bfCheckout');
    var initial=new URLSearchParams(location.search).get('edition');
    if(initial==='premium') box.querySelector('input[value=premium]').checked=true;
    checkout.appendChild(f.form);
    bindEditions(box.querySelector('.sit-offer'),o.buy.choice,g);
    if(window.IntersectionObserver){
      var visible=new IntersectionObserver(function(entries){
        if(entries[0].intersectionRatio < .9)return;
        visible.disconnect();
        payTrack('bf-situation-price-view');
      },{threshold:.9});
      visible.observe(buy);
    }
    function toggle(on){
      if(g.busy)return;
      checkout.hidden=!on;
      box.querySelector('.bf-offer').hidden=on;
      buy.setAttribute('aria-expanded',String(on));
      (on?close:buy).focus({preventScroll:true});
      (on?checkout:box).scrollIntoView({block:'nearest'});
    }
    buy.onclick=function(){
      toggle(true);
      var selected=app.querySelector('.bf-topic[aria-pressed="true"]');
      payTrack('bf-situation-buy',{topic:selected ? selected.dataset.topic : 'direct',edition:f.edition});
    };
    close.onclick=function(){toggle(false);};
    if(T.redeem) mountBfPack({t:T.redeem,box:box,code:code,endpoint:o.buy.endpoint,lang:o.buy.L.lang,esc:esc});
  }
  /* ---- возврат с оплаты (?order=…&pay=ok|fail): карточка над тестом ---- */
  function payReturn(kind, order){
    var X = kind === 'ok' ? o.buy.thanks : o.buy.fail, rec = lsGet('disc.bfpay'), mine = rec && rec.order && rec.order === order ? rec : null;
    var el = document.createElement('div'); el.className = 'card bf-paynote ' + (kind === 'ok' ? 'ok' : 'fail'); el.setAttribute('role', 'status');
    el.innerHTML = '<h2>' + esc(X.title) + '</h2><p>' + esc(kind === 'ok' ? (mine && mine.email ? fmt(X.text, {email: mine.email}) : X.textNoEmail) : X.text) + '</p>' +
      (order ? '<p class="muted small">' + esc(fmt(X.order, {order: order})) + '</p>' : '') + '<p class="small sendstatus" hidden></p>' +
      (kind !== 'ok' && lsGet('disc.bfLast') ? '<p><button type="button" class="btn" id="bfPayAgain">' + esc(X.button) + '</button></p>' : '');
    var edition=(mine && mine.edition) || new URLSearchParams(location.search).get('edition');
    if(edition==='standard'||edition==='premium'){
      var label=document.createElement('p');
      label.textContent=o.buy.choice.editions[edition+'Name'];
      el.insertBefore(label,el.children[1]);
    }
    app.parentNode.insertBefore(el, app);
    var again = $('bfPayAgain'); if(again) again.onclick = function(){ el.parentNode.removeChild(el); result(lsGet('disc.bfLast')); var b = $('bfBuy'); if(b) try{ b.scrollIntoView({block: 'start'}); }catch(e){} };
    if(!mine) return;
    if(kind !== 'ok'){ if(!mine.fail){ mine.fail = true; lsSet('disc.bfpay', mine); track('bf-ext-fail'); } return; }
    if(!mine.done){ mine.done = true; lsSet('disc.bfpay', mine); if(window.discTrack) window.discTrack('bf-ext-done', {order_price: mine.price || 0, currency: o.buy.currency || 'RUB'}); }
    if(!mine.key || !o.buy.endpoint) return;
    var st = el.querySelector('.sendstatus'), TEXT = {'new': X.statusWait, paid: X.statusPaid, sent: X.statusSent}, tries = 0;
    (function ask(){
      fetch(o.buy.endpoint + '/status', {method:'POST',credentials:'omit',referrerPolicy:'no-referrer',body:JSON.stringify({order:order,key:mine.key,proof:window.discReportProof && window.discReportProof()})}).then(function(res){ return res.json(); }).then(function(j){
        var s = j && j.ok ? String(j.status) : '';
        if(TEXT[s]){ st.textContent = TEXT[s]; st.className = 'small sendstatus' + (s === 'new' ? '' : ' ok'); st.hidden = false; } else st.hidden = true;
        if(window.discReportAction) window.discReportAction(st,j,order,mine.key,function(){location.reload();});
        if(!j.reportReady && (s === 'new' || s === 'paid') && ++tries < 28) setTimeout(ask, 4000); }).catch(function(){ if(++tries < 45) setTimeout(ask, 8000); });
    })();
  }

  var ret = o.buy && /[?&]pay=(ok|fail)(?:&|$)/.exec(location.search), ordm = /[?&]order=([A-Za-z0-9_-]{4,50})(?:&|$)/.exec(location.search);
  // #last — ссылка «Открыть результат» с карточки на главной DISC: сразу прошлый результат (с формой покупки отчёта)
  var lastR = location.hash === '#last' ? lsGet('disc.bfLast') : null;
  if(lastR && !(typeof lastR.a === 'string' && lastR.a.length === N || validSums(lastR.s))) lastR = null;
  if(o.temperament && !ret && !location.search && (!location.hash || location.hash === '#temperament')){
    intro();
    if(o.temperament({app, T, track, showAbout, lsGet, lsSet, result, esc})) return;
  } else if(T.paper && location.hash === '#paper') paper(); else if(lastR){ intro(); result(lastR); } else intro();
  if(ret) payReturn(ret[1], ordm ? ordm[1] : '');
}
