(()=>{
'use strict';
// Only scale totals. No names, item responses, result links or free text in a profile.
function portraitModel(T=require('../locales/portrait/ru.json')){
  const price=299000;
  const titles=T.titles||{disc:'DISC',bf:'Большая пятёрка',tp:'Темперамент',career:'Профориентация',at:'Тип привязанности'};
  const names=T.names||{
    disc:['Доминирование','Влияние','Постоянство','Добросовестность'],
    bf:['Открытость опыту','Добросовестность','Экстраверсия','Доброжелательность','Нейротизм','Интеллект','Открытость','Трудолюбие','Организованность','Энтузиазм','Напористость','Сострадание','Вежливость','Эмоциональная изменчивость','Склонность к беспокойству'],
    tp:['Экстраверсия','Эмоциональная устойчивость'],
    career:['Практика','Исследования','Творчество','Помощь людям','Предпринимательство','Организация'],
    at:['Тревога за отношения','Избегание близости']
  };
  const keys=Object.keys(titles);
  function clean(x){
    if(!x||!keys.includes(x.kind)||!Number.isSafeInteger(x.at)||x.at<1609459200000||x.at>Date.now()+600000)return null;
    const k=x.kind,v=x.v,range=(lo,hi)=>n=>Number.isInteger(n)&&n>=lo&&n<=hi;
    if(!Array.isArray(v)||v.length!==names[k].length)return null;
    if(k==='disc'){
      if(!v.every(range(-24,24))||v.reduce((a,b)=>a+b,0)!==0||v.reduce((a,b)=>a+Math.abs(b),0)>48)return null;
    }else if(!v.every(k==='career'?range(0,20):k==='at'?range(100,500):range(1,99)))return null;
    return {kind:k,at:x.at,v:v.slice()};
  }
  function combine(rows){
    const p={};
    for(const row of rows){
      const x=clean(row);
      if(x&&(!p[x.kind]||p[x.kind].at<x.at))p[x.kind]=x;
    }
    // Temperament describes two of the five traits. Never count them twice as evidence.
    if(p.bf)p.tp={kind:'tp',at:p.bf.at,v:[p.bf.v[2],100-p.bf.v[4]],derived:true};
    return p;
  }
  const rank=v=>v.map((_,i)=>i).sort((a,b)=>v[b]-v[a]);
  const level=n=>n<=35?T.below:n>=65?T.above:T.average;
  const decimals=new Intl.NumberFormat(T.locale||'ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
  const mean=v=>decimals.format(v/100);
  function discKey(v){
    const [i,j]=rank(v);
    if(v[i]<=2||v[i]===v[j])return '';
    return 'DISC'[i]+(v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'');
  }
  function summary(x){
    const v=x.v,n=names[x.kind],[i]=rank(v);
    if(x.kind==='disc'){
      const key=discKey(v);
      return key?key+' · '+n[i]:T.mixed;
    }
    if(x.kind==='bf')return n[rank(v.slice(0,5))[0]]+' · '+level(Math.max(...v.slice(0,5)));
    if(x.kind==='career')return Math.min(...v)===v[i]?(T.flat||'Интересы выражены одинаково'):v[i]<=10?(T.weak||'Пока нет ярко выраженного интереса'):n.filter((_,k)=>v[k]===v[i]).join(' · ');
    return n.map((name,k)=>name+' · '+(x.kind==='at'?mean(v[k])+'/5':level(v[k]))).join(' / ');
  }
  const routes=[
    [T.negotiation,'disc','bf'],[T.tasks,'career','bf'],
    [T.intimacy,'at','bf'],[T.pressure,'disc','tp'],[T.team,'disc','career']
  ];
  function hint(p,i){
    if(!routes[i].slice(1).every(k=>p[k]))return '';
    const b=p.bf?.v,d=p.disc?.v,a=p.at?.v;
    if(i===0){
      if(d[1]>2&&b[9]>=65&&b[10]<=35)return T.social;
      return summary(p.disc)+' · '+names.bf[10]+' · '+level(b[10])+' — '+(b[10]>=65?T.ask:d[2]>2?T.pause:T.terms);
    }
    if(i===1)return summary(p.career)+' — '+(b[8]>=65?T.plan:T.trial);
    if(i===2)return (a[0]>350?T.anxiety:a[1]>350?T.distance:T.support)+' '+(b[10]<=35?T.simple:T.clarify);
    if(i===3)return (d[0]>2?T.rush:T.usual)+' '+(p.tp.v[1]<=35?T.rethink:T.urgent);
    return summary(p.career)+' — '+(d[1]>2?T.pitch:T.project);
  }
  return {price,titles,keys,names,clean,combine,summary,level,mean,routes,hint,rank,discKey};
}
if(typeof module!=='undefined')module.exports=portraitModel;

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


'use strict';
// Stable item keys. Each block contains one activity for each interest.
// Changing the wording or order non-trivially requires a new storage version.
function careerModel() {
  const keys = Array.from('RIASEC');
  const order = ['IARSEC', 'AECIRS', 'CREASI', 'SEIACR', 'ECRISA']
    .flatMap((set, i) => Array.from(set, id => id + i));
  const pairKey = (x, y) => keys.filter(k => k === x || k === y).join('');
  const valid = a => Array.isArray(a) && a.length <= order.length &&
    Array.from(a).every(v => Number.isInteger(v) && v >= 0 && v <= 4);
  function profile(a) {
    if (!valid(a) || a.length !== order.length) throw Error('Incomplete career profile');
    const scores = Object.fromEntries(keys.map(id => [id, 0]));
    order.forEach((key, i) => { scores[key[0]] += a[i]; });
    const rank = keys.slice().sort((x, y) => scores[y] - scores[x]);
    const [first, second, third] = rank.map(k => scores[k]);
    const flat = first === scores[rank[5]];
    const mode = flat ? 'flat' : first <= 10 ? 'weak' : first === third ? 'many' : second <= 10 || second === third ? 'single' : 'pair';
    return { scores, rank, mode, tie: second === third };
  }
  // Keep the leaders. Ask only about the part the scores cannot resolve.
  function directions({scores,rank,mode}) {
    const [a,b] = rank;
    if (mode === 'pair') return [[a],[b]];
    if (mode === 'single') {
      return [[a], rank.slice(1).filter(k=>scores[b]<=10 || scores[k]===scores[b])];
    }
    const possible = mode === 'many' ? rank.filter(k=>scores[k]===scores[a]) : rank;
    return [possible,possible];
  }
  return { keys, order, valid, profile, pairKey, directions };
}

function initAccountHeader(){
  const bar=document.querySelector('.topbar');
  function closeOutside(e){
    for(const section of document.querySelectorAll('.topbar .nav-section[open],#company-controls .user[open]')){
      if(!section.contains(e.target))section.open=false;
    }
  }
  document.addEventListener('focusin',closeOutside);
  document.addEventListener('click',closeOutside);
  bar.addEventListener('toggle',e=>{
    const d=e.target;
    if(d.matches('.nav-section')){
      if(d.open){
        closeOutside(e);
        d.querySelector('.nav-panel').scrollTop=0;
      }else for(const item of d.querySelectorAll('details[open]'))item.open=false;
    }else if(d.matches('.navmenu[open]')){
      const panel=d.closest('.nav-panel');
      for(const other of panel.querySelectorAll('.navmenu[open]'))if(other!==d)other.open=false;
      panel.scrollTop=d.offsetTop-panel.querySelector('.nav-caption').offsetHeight;
    }
  },true);
  function close(d){
    d.open=false;
    d.querySelector('summary').focus({preventScroll:true});
  }
  bar.addEventListener('click',e=>{
    const section=e.target.closest('.nav-section');
    if(!section)return;
    if(e.target.closest('.nav-dismiss'))close(section);
    if(e.target.closest('a'))section.open=false;
  });
  document.addEventListener('keydown',e=>{
    const current=e.target.closest('.sitenav details[open],#company-controls .user[open]');
    if(current&&e.key==='Escape'){e.preventDefault();close(current)}
  });
}
function initAccountLanguage(picker,onChange){
  const trigger=picker.querySelector('summary'),links=[...picker.querySelectorAll('a[data-lang]')];
  for(const link of links)link.addEventListener('click',e=>{
    const code=link.dataset.lang;
    try{localStorage.setItem('disc.lang',JSON.stringify(code))}catch{}
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const current=link.hasAttribute('aria-current');
    if(current||onChange){
      e.preventDefault();picker.open=false;trigger.focus({preventScroll:true});
      if(!current)onChange(code);
    }
  });
  function closePicker(e){if(picker.open&&!picker.contains(e.target))picker.open=false}
  document.addEventListener('click',closePicker);
  document.addEventListener('focusin',closePicker);
  picker.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&picker.open){
      e.preventDefault();picker.open=false;trigger.focus();return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();picker.open=true;
    const i=links.indexOf(document.activeElement),n=links.length;
    if(e.key==='Home')links[0].focus();
    else if(e.key==='End')links[n-1].focus();
    else if(i<0)picker.querySelector('[aria-current]').focus();
    else links[(i+(e.key==='ArrowDown'?1:n-1))%n].focus();
  });
}
const trackCabinet = (function accountVisits(config, kind, lang) {
  const noop = () => {};
  if (!config || location.hostname !== config.host || navigator.webdriver || window.top !== window.self) return noop;
  const key = 'disc.accountVisit.' + kind;
  let visit, visible = false, signed = false, login = '';
  const dayOf = ms => Math.floor((ms + 10800000) / 86400000);
  const gap = (day, last) => Number.isInteger(last) && last <= day ? Math.min(367, day - last) : -1;
  function send(step) {
    try {
      if (!visit) return;
      const {id, lang, gap, localGap, entry} = visit;
      fetch(config.url, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', keepalive:true,
        body:JSON.stringify({action:'accountVisit', token:config.token, kind, id, lang, gap, localGap, entry, step})}).catch(noop);
    } catch {}
  }
  function open() {
    try {
      const now = Date.now(), day = dayOf(now);
      let stored, available = true;
      try {
        if (localStorage.getItem('disc.nostat') === '1') return;
        stored = JSON.parse(localStorage.getItem(key));
      } catch { available = false; }
      const previous = stored?.at;
      const days = stored?.days || {};
      if (previous <= now && now - previous < 1800000 && dayOf(previous) === day && stored.visit?.id) {
        visit = stored.visit;
      } else {
        visit = {id:crypto.randomUUID(), lang, gap:gap(day, dayOf(previous)), localGap:gap(day, days[lang]),
          entry:kind === 'company' && location.pathname.endsWith('/tests/') ? 'tests' : 'main'};
        days[lang] = day;
      }
      try {
        if (available) localStorage.setItem(key, JSON.stringify({at:now, visit, days}));
      } catch { available = false; }
      if (!available) visit.gap = visit.localGap = -2;
      send('open');
      if (login || signed) send(login || 'signed');
    } catch {}
  }
  function show() {
    if (visible || document.visibilityState !== 'visible') return;
    visible = true;
    document.removeEventListener('visibilitychange', show);
    try {
      if (navigator.locks) return void navigator.locks.request(key, open).catch(open);
    } catch {}
    open();
  }
  document.addEventListener('visibilitychange', show);
  show();
  return step => {
    if (step === 'signed') {
      if (signed || login) return;
      signed = true;
    } else login = step;
    send(step);
  };
}).bind(null,{"url":"https://api.disc-test.org/","token":"kR7UiShTyG7Wws7t16NkgKN3","host":"disc-test.org"});
'use strict';
function portraitTrail(T,esc){
const routeIcon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const icons={
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  job:'<rect x="2.5" y="7" width="19" height="13.5" rx="2.4"/><path d="M8 7V5a1.8 1.8 0 0 1 2-1.8h4A1.8 1.8 0 0 1 16 5v2M3 12.5c5 2 13 2 18 0M12 13v3"/>',
  heart:'<path d="M12 20 4.2 12.4C-1 6.7 6.4.8 11 5.4l1 1.1 1-1.1c4.6-4.6 12 1.3 6.8 7Z"/>',
  disc:'<path d="M5 19v-8m5 8V4m5 15v-5m5 5V7" stroke-width="2.6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  replay:'<path d="M4.6 8a8.6 8.6 0 1 1-1 6M4 3v5.5h5.5"/><path d="M10 9v6l5-3z" fill="currentColor" stroke-width="1"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="2.4"/>',
  history:'<path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h6M12 7v5l3 2"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6"/>',
  folder:'<path d="M2 7V5a1 1 0 0 1 1-1h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zm0 3h20"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  spark:'<path d="m10 3 1.6 5.2a5 5 0 0 0 3.2 3.2L20 13l-5.2 1.6a5 5 0 0 0-3.2 3.2L10 23l-1.6-5.2a5 5 0 0 0-3.2-3.2L1 13l5.2-1.6a5 5 0 0 0 2.2-3.2zm9-2v6m-3-3h6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
  flag:'<path d="M5 22V4c6-5 9 4 16 0v11c-8 3-10-5-16 0"/>'
};
const flight=(x,y,s=1,c='#133f41')=>`<path transform="translate(${x} ${y}) rotate(-8) scale(${s})" fill="none" stroke="${c}" stroke-linecap="round" stroke-width="1.8" d="M-11 -4Q-4 -5 0 1Q3 -6 11 -7"/>`;
function forest(x,n,step,y,slope,size,color){
 return '<g fill="'+color+'">'+Array.from({length:n},(_,i)=>{
   const h=size*(.35+.65*Math.pow(Math.sin(i*17.213+4.4),2)),py=y+slope*i;
   return `<path transform="translate(${x+i*step} ${py}) scale(${h/40})" d="M0-40 -5-22 -2-23 -7-14 -4-15 -9-4 -1-6 -1 3 1 3 1-6 9-4 4-15 7-14 2-23 5-22Z"/>`
 }).join('')+'</g>';
}
// Coordinates are in the same local units as the mountain artwork.
// Each cubic ends at the next section of the portrait.
const stops=[[70,228],[155,207],[245,181],[189,138],[293,114],[348,56]];
const turns=[
 [101,224,99,199],
 [184,213,284,213],
 [218,158,135,166],
 [212,118,269,133],
 [347,91,271,89]
];
const trailPart=i=>'M'+stops[i]+' C'+turns[i]+' '+stops[i+1];
const trailLine='M'+stops[0]+turns.map((t,i)=>' C'+t+' '+stops[i+1]).join('');
function peaks(){
 return `<defs>
 <linearGradient id="ridge" x1="0" x2=".24" y1="0" y2="1"><stop stop-color="#81aaf4"/><stop offset="1" stop-color="#3562ba"/></linearGradient>
 <linearGradient id="valley" x2="0" y2="1"><stop stop-color="#658ecf"/><stop offset="1" stop-color="#3359a2"/></linearGradient>
 <linearGradient id="green" x2=".85" y2=".6"><stop stop-color="#4086a9"/><stop offset="1" stop-color="#295892"/></linearGradient>
 <linearGradient id="sunset" x2=".4" y2="1"><stop stop-color="#ffc16a"/><stop offset="1" stop-color="#ffe4a0"/></linearGradient>
 <path id="frontHill" d="M-5 174 53 162 89 148 127 138 144 128 165 130 222 100 243 104 279 81 301 88 336 56 359 56 388 79 401 82 465 133V272H-5Z"/>
 <clipPath id="slope"><use href="#frontHill"/></clipPath>
 </defs>
 <circle cx="356" cy="69" r="52" fill="url(#sunset)"/><circle cx="356" cy="69" r="59" stroke="#f8be5b" fill="none" stroke-width="1"/>
 <g fill="#fff" opacity=".77">
 <path d="M78 53q3-5 15-5c2-13 22-13 26-4q11-3 15 5 10 0 16 4Z"/>
 <path d="M239 67q3-5 17-6c2-10 15-10 18-3q10-2 14 5l13 4Z"/>
 <path d="M390 48q8-6 15-5c2-9 13-9 16-2q8-2 10 4l13 3Z"/></g>
 ${flight(175,46,.7,'#325078')}${flight(196,33,.52,'#325078')}${flight(203,54,.43,'#325078')}
 <g transform="translate(40 43)"><circle r="17" stroke="#6288af" fill="none" opacity=".53"/>
 <path d="M0 -23 4 -4 23 0 4 4 0 23 -4 4 -23 0 -4 -4Z" fill="#6990b7"/>
 <path d="M0 -23V0L-4 -4Z M0 0H23L4 4ZM0 0V23L4 4ZM0 0H-23L-4 -4Z" fill="#fff"/>
 <path d="M0 -23 4 -4 0 0Z" fill="#e86a45"/><circle r="2" fill="#224573"/>
 <text y="-26" font-size="10" text-anchor="middle" fill="#375884" font-weight="600">${T.lang==="ru"?"С":"N"}</text></g>
 <path d="M0 94 27 76 52 96 87 70 107 85 121 77 165 108 220 65 235 74 246 68 275 90 315 70 381 115 423 69 456 92V242H0Z" fill="#b3cff5"/>
 <path d="M0 92 40 122 73 94 91 103 146 63 162 78 175 82 202 108 244 91 266 106 284 92 324 110 385 97 412 111 464 75V240H0Z" fill="#87aee6"/>
 <path d="M146 63 175 82 205 112 153 94 127 115 132 89Z" fill="#6693da"/>
 <path d="M112 88 146 63 162 78 175 82 188 95 161 85 157 89 145 77 132 89 133 81Z" fill="#f1f8ff"/>
 <path d="M0 128 24 113 69 126 86 119 133 143 182 114 218 136 334 99 377 112 406 102 460 75V251H0Z" fill="#6593d9"/>
 <path d="M10 151H206L146 189 15 180Z" fill="#a6e2fc"/>
 <path d="M31 159H106M44 155H77M18 164H64" stroke="#e5f6ff" stroke-width="1.8" stroke-linecap="round"/>
 <path d="M0 123Q41 140 91 169L0 189Z" fill="#4776bc"/>
 ${forest(0,17,5,129,2.4,22,'#4776bc')}
 <use href="#frontHill" fill="url(#ridge)"/>
 <g clip-path="url(#slope)">
 <path d="M354 46 341 69 360 73 343 113 396 99 367 136 454 164V64Z" fill="#4169b5"/>
 <path d="M391 82 409 101 380 94 436 136 456 110Z" fill="#34579d"/>
 <path d="M247 110 292 86 327 94 302 101 288 125 227 131Z" fill="#8bbaf0"/>
 <path d="M-5 189 213 155 260 155 352 115 400 139 454 109V260H-5Z" fill="url(#valley)"/>
 <path d="M-7 183Q69 134 234 193Q320 224 392 172L454 244V267H-5Z" fill="url(#green)"/>
 <g fill="none" stroke="#d4e5ff" stroke-width=".8" opacity=".26">
 ${Array.from({length:16},(_,i)=>`<path transform="translate(${-2*i} ${i*8})" d="M-8 146C65 127 118 160 177 121S249 142 336 64Q348 52 384 66T509 149"/>`).join('')}
 </g>
 </g>
 <path d="M303 87 336 56H359L388 79 401 82 416 94 382 84 370 87 359 76 345 86 342 73 320 88 324 80Z" fill="#f6fbff"/>
 <path d="M345 86 354 65 370 87 361 70 382 84 373 68 389 80 359 56Z" fill="#cbe0fc"/>
 <path d="M359 56V13" stroke="#1b3570" stroke-width="2.6" stroke-linecap="round"/>
 <path fill="#fa593a" d="M360 14C374 8 383 23 401 21L387 29 394 35C381 35 374 23 360 29Z"/>
 <path d="M359 14Q373 8 386 20 372 16 359 21Z" fill="#ff8758"/>
 <circle cx="359" cy="12" r="2.3" fill="#17386c"/>
 <g fill="#2b5593"><path d="M462 116Q396 118 357 156T270 218L457 223Z"/></g>
 ${forest(342,23,5.6,172,-2.5,35,'#2b5593')}
 <path fill="#224681" d="M-2 159Q60 170 110 196L52 204 0 210ZM264 217 356 174 376 170 438 124 466 115V270H276Z"/>
 ${forest(0,17,5,167,1.8,46,'#224681')}${forest(305,24,7,203,-3.3,36,'#224681')}
 <path d="M-4 203 44 185 116 218 214 252 299 211 353 214 458 146V273H-5Z" fill="#163976"/>
 ${forest(296,17,11,220,-4.2,62,'#163976')}
 <path d="M-6 220Q42 198 88 232T229 248Q293 229 372 215T470 178V273H-8Z" fill="#0f2a59"/>
 ${forest(3,6,6,224,-.3,65,'#0f2a59')}${forest(117,11,10,261,-.1,28,'#0f2a59')}${forest(318,15,10,232,-2.6,72,'#0f2a59')}
 <g transform="translate(28 197)"><path d="M1 14 15 1 32 14V27H1Z" fill="#f8cd7b"/><path d="M16 4H36L47 14V27H28V14Z" fill="#a6603c"/>
 <path d="M5 8V0H10V9" fill="#7e4c40"/><path fill="#f15d33" d="M-3 15 14 -1H36L50 15H27L14 3 2 15Z"/>
 <path d="M0 15 14 1 28 15H50" stroke="#ff9764" stroke-width="2" fill="none"/>
 <path d="M8 16h8v11H8ZM20 16h5v5h-5Z" fill="#183766"/><path d="M33 16h4v6h-4Zm7 0h4v6h-4Z" fill="#ffdf88"/></g>`;
}
function hiker(){
 return `<g class="walker" pointer-events="none">
 <ellipse cx="0" cy="0" rx="14" ry="4" fill="#132c58" opacity=".35"/>
 <g class="stride" stroke-linecap="round" stroke-linejoin="round">
 <g class="back-leg"><path d="M1-19 -5-10 -9-4" stroke="#162a4e" stroke-width="6" fill="none"/><path d="M-9-5 -12-1 -5-1" stroke="#101d32" stroke-width="4" fill="none"/></g>
 <g class="front-leg"><path d="M1-18 7-13 7-3" stroke="#1e375c" stroke-width="6.3" fill="none"/><path d="M6-4 7-1 13-1" stroke="#111e36" stroke-width="4" fill="none"/></g>
 <g class="torso">
 <path d="M0-36 -5-21 7-17 10-31Z" stroke="#632d29" stroke-width="2"/>
 <path d="M-5-33 Q3-40 9-33L9-17Q3-14-6-18Z" fill="#ff6732" stroke="#923326" stroke-width="1.3"/>
 <path d="M-4-31 Q-2-34 4-33L2-18 -6-19Z" fill="#dc3f22"/>
 <rect x="-14" y="-35" width="13" height="19" rx="4" transform="rotate(10 -8 -25)" fill="#ffb331" stroke="#273459" stroke-width="1.6"/>
 <rect x="-14" y="-37" width="15" height="6" rx="2.5" transform="rotate(10 -8 -25)" fill="#384669" stroke="#16264c" stroke-width="1.2"/>
 <path d="M-12-24 -5-23 -6-19 -13-20Z" fill="#ee742f"/><path d="M-7-31 -8-27" stroke="#694128" stroke-width="2"/>
 <path d="M-1-42Q0-48 8-46Q13-45 12-40L14-38 12-37Q12-33 9-33L3-34Z" fill="#ffcf97" stroke="#542f2a" stroke-width="1.1"/>
 <path d="M-2-42Q-3-35 5-35L6-41Z" fill="#362640"/><circle cx="10.1" cy="-40" r=".95" fill="#2b2442"/>
 <path d="M-2-42Q-1-51 8-49 14-48 13-42Z" fill="#fb5c32" stroke="#9e312b" stroke-width="1.2"/>
 <path d="M-2-42 14-42" stroke="#ac3526" stroke-width="3.3"/><circle cx="5" cy="-50" r="2.8" fill="#ff792f"/>
 <path d="M-2-34 9-33" stroke="#f9bd40" stroke-width="3"/>
 <g class="pole"><path d="M18-32 14-1" stroke="#152641" stroke-width="1.9"/><path d="M17-32 17-27" stroke="#192745" stroke-width="3.5"/>
 <path d="M4-30 9-23 16-27" fill="none" stroke="#9a392a" stroke-width="7"/><path d="M4-30 9-23 16-27" fill="none" stroke="#ff7336" stroke-width="5"/><circle cx="17" cy="-28" r="3" fill="#192c50"/></g>
 </g></g></g>`
}
function mountainMap(path,n,link){
 const label=T.filled.replace('{n}',n);
 return `<div class="map" role="group" dir="ltr" aria-label="${esc(label)}">
 <svg viewBox="0 0 450 258" class="mountains" aria-hidden="true">
 ${peaks()}
 <g fill="none" stroke-linecap="round" stroke-linejoin="round">
 <path d="${trailLine}" stroke="#193678" stroke-opacity=".44" stroke-width="7"/>
 <path d="${trailLine}" stroke="#fff" stroke-width="3.8" stroke-dasharray="3.4 7"/>
 ${turns.map((_,i)=>`<path class="trail-segment" d="${trailPart(i)}" stroke="#ffd057" stroke-width="4.8" opacity="${i<n?1:0}"/>`).join('')}
 </g>
 <circle fill="#ffcf54" stroke="#fff" stroke-width="2" cx="70" cy="228" r="5"/>
 ${hiker()}</svg>
 ${path.map((k,i)=>{
  const [x,y]=stops[i+1];
  const desc=esc((i+1)+'. '+T.titles[k]+' · '+(i<n?T.myTests:T.take));
  return `<a href="${link(k)}" class="waypoint" aria-label="${desc}" title="${desc}" style="left:${100*x/450}%;top:${100*y/258}%"><span>${routeIcon('check',15)}<b>${i+1}</b></span></a>`;
 }).join('')}
 </div>`;
}
let trailFrame=0;
function locateWalker(map,stage){
 const legs=map.querySelectorAll('.trail-segment');
 const stop=Math.floor(stage),index=Math.min(4,stop),part=stage-index;
 const line=legs[index], length=line.getTotalLength(), distance=length*part;
 const {x,y}=line.getPointAtLength(distance);
 const walking=part>0&&part<1;
 const face=walking?Math.sign(line.getPointAtLength(Math.min(length,distance+2)).x-line.getPointAtLength(Math.max(0,distance-2)).x)||1:1;
 const swing=walking?Math.sin(stage*Math.PI*10):0;
 const traveler=map.querySelector('.walker');
 traveler.setAttribute('transform',`translate(${x} ${y-3}) scale(${face} 1)`);
 traveler.querySelector('.torso').setAttribute('transform',`translate(0 ${-Math.abs(swing)*1.6})`);
 traveler.querySelector('.front-leg').setAttribute('transform',`rotate(${swing*24} 1 -18)`);
 traveler.querySelector('.back-leg').setAttribute('transform',`rotate(${-swing*24} 1 -18)`);
 traveler.querySelector('.pole').setAttribute('transform',`rotate(${-swing*11} 4 -30)`);
 legs.forEach((leg,i)=>{
  leg.setAttribute('opacity',i<stage?1:0);
  if(i===index&&walking) leg.setAttribute('stroke-dasharray',distance+' '+(length+1));
  else leg.removeAttribute('stroke-dasharray');
 });
 map.querySelectorAll('.waypoint').forEach((el,i)=>{
  el.classList.toggle('reached',i<stop);
  el.classList.toggle('here',!walking&&i+1===stop);
 });

}
function climb(from,to){
 cancelAnimationFrame(trailFrame);
 const map=document.querySelector('#profile .map');
 if(!map)return;
 if(from>=to||matchMedia('(prefers-reduced-motion: reduce)').matches){locateWalker(map,to);return}
 const begin=performance.now()+130;
 const duration=to-from>2?850:1190;
 locateWalker(map,from);
 const tick=time=>{
  if(!map.isConnected)return;
  const t=Math.max(0,(time-begin)/duration);
  if(t>=to-from){locateWalker(map,to);return}
  const i=Math.floor(t),u=Math.min(1,(t-i)/.88);
  locateWalker(map,from+i+u*u*(3-2*u));
  trailFrame=requestAnimationFrame(tick);
 };
 trailFrame=requestAnimationFrame(tick);
}
return {icon:routeIcon,draw:mountainMap,climb};
}

'use strict';
// A checkpoint is earned once per section. The latest scores drive the results,
// but retaking a test must not move any of the earlier checkpoints.
function portraitRoute(M,rows,topic){
 const profile=M.combine(rows);
 const visited=new Set();
 for(const x of rows.slice().sort((a,b)=>a.at-b.at)){
   if(!M.clean(x))continue;
   visited.add(x.kind);
   if(x.kind==='bf')visited.add('tp');
 }
 const route={career:1,at:2,disc:0}[topic];
 const suggested=M.routes[route].slice(1).find(k=>!profile[k]);
 const remaining=['disc','bf','career','at'].filter(k=>!profile[k]);
 const next=suggested||remaining[0];
 const upcoming=remaining.sort((a,b)=>a===next?-1:b===next?1:0)
   .flatMap(k=>k==='bf'&&!profile.tp?[k,'tp']:[k]);
 return {profile,route,suggested,next,path:[...visited,...upcoming],count:visited.size,left:remaining.length};
}

'use strict';
// The same short readings as on the test and in the result email. The account
// stores only scale totals, so never reconstruct answers or result codes.
function freeReading(M,T,row,copy){
 const x=M.clean(row);
 if(!x)throw Error('Missing result');
 const {kind:k,v}=x;
 const rank=M.rank(v),[i,j]=rank;
 const unit={disc:T.diff,bf:T.percentiles,tp:T.percentiles,career:T.scales,at:T.means}[k];
 const values=v.map((n,a)=>({
   label:M.names[k][a],value:k==='at'?M.mean(n):String(n),
   ratio:k==='at'?(n-100)/400:k==='career'?n/20:k==='disc'?(n+24)/48:n/100
 }));
 let title='',intro='',note='',sections=[];
 if(k==='disc'){
   // Keep ambiguous or flat scores neutral, as in the account.
   if(v[i]<=2||v[i]===v[j]){
     title=T.mixed;
     intro=v[i]<=2?copy.flat:v.map((n,a)=>n===v[i]?M.names.disc[a]:'').filter(Boolean).join(' · ');
     sections=v.map((n,a)=>[M.names.disc[a],copy.styles['DISC'[a]].traits.join(' · ')]);
   }else{
     const primary='DISC'[i],secondary=v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'';
     const key=primary+secondary,profile=copy.profiles[key],style=copy.styles[primary];
     title=key+' · '+profile.name;
     intro=profile.summary;
     sections=[[copy.strengths,...style.strengths],[copy.growth,...style.growth]];
   }
 }else if(k==='bf'){
   const scores=v.slice(0,5);
   const main=scores.reduce((a,n,b)=>Math.abs(n-50)>Math.abs(scores[a]-50)?b:a,0);
   title=M.names.bf[main]+' · '+M.level(scores[main]);
   intro=copy.bf.readings[main][scores[main]<=35?'L':scores[main]>=65?'H':'M'];
   note=copy.bf.note;
 }else if(k==='career'){
   title=M.summary(x);
   intro=copy.career.note;
   // Never arbitrarily break a tie at the third position.
   const cutoff=Math.max(10,v[rank[3]]);
   sections=rank.filter(a=>v[a]>cutoff).map(a=>[M.names.career[a],copy.career.readings[a]]);
 }else{
   // Attachment means are stored in hundredths. The endpoints 2.50 and 3.50
   // belong to the middle band, unlike the BFAS percentile cutoffs.
   const band=k==='at'?n=>n<250?'L':n>350?'H':'M':n=>n<=35?'L':n>=65?'H':'M';
   const key=v.map(band).join('');
   [title,intro]=copy[k].profiles[key];
   note=copy[k].note;
   sections=k==='tp'?[copy.temperament[key]]:[[copy.today,copy.attachment[key].example,copy.attachment[key].practice]];
 }
 return {kind:k,title,intro,note,sections,values,unit,name:M.titles[k],derived:row.derived?T.derived:''};
}

const journeyCopy={"profiles":{"D":{"name":"Battant","summary":"Vous allez droit au but, et vite : vous prenez l'initiative, décidez sans longues discussions et ne craignez pas les résistances. Ce qui compte pour vous : garder le contrôle et obtenir des résultats mesurables."},"I":{"name":"Enthousiaste","summary":"Vous avancez grâce aux autres : vous nouez facilement des liens, communiquez votre enthousiasme et convainquez par la parole et votre bonne humeur. La reconnaissance et les échanges vivants comptent pour vous ; les formalités et la routine vous lassent vite."},"S":{"name":"Pilier","summary":"Vous créez de la stabilité : vous tenez parole, allez au bout de ce que vous commencez, soutenez les autres et apaisez les conflits. La prévisibilité, la confiance et le temps de s'habituer au changement comptent pour vous."},"C":{"name":"Analyste","summary":"Vous vous appuyez sur les faits et les normes : vous vérifiez, analysez, planifiez et n'aimez pas les décisions hâtives. La qualité et la justesse comptent davantage pour vous que la vitesse et l'effet produit."},"DI":{"name":"Pionnier","summary":"Vous avancez vite vers votre objectif et savez entraîner les autres. Votre dynamisme et votre enthousiasme vous aident à convaincre. Quand vous décidez sur le vif, vous risquez de négliger certains détails ou de sous-estimer les risques."},"DC":{"name":"Stratège","summary":"Vous visez la qualité et attendez autant de vous-même que des autres. Vous cherchez à comprendre les liens entre les éléments d’un problème et vous fondez vos décisions sur des arguments solides. Les tâches complexes vous réussissent, mais votre rigueur peut parfois passer pour de la froideur ou un excès de sévérité."},"DS":{"name":"Pragmatique","summary":"Ténacité et fiabilité : vous avancez avec obstination vers l'objectif, mais sans bruit, et allez au bout des choses. Vous tenez à la fois à l'autonomie et à la stabilité, une combinaison rare."},"ID":{"name":"Fédérateur","summary":"Vous prenez volontiers l’initiative et savez communiquer votre enthousiasme. Vous ralliez facilement les autres à vos projets, mais vous risquez de surestimer vos forces et de sous-estimer le temps à consacrer aux détails."},"IS":{"name":"Mentor","summary":"Votre chaleur inspire confiance. Vous savez soutenir les autres et les rassembler. Vous tenez beaucoup à la qualité des relations et à l’ambiance du groupe. Les conflits et les demandes trop fermes peuvent vous mettre mal à l’aise."},"IC":{"name":"Orateur","summary":"Éloquence et précision : vous savez présenter de façon convaincante une position bien réfléchie. Vous alliez sociabilité et attention aux faits, mais pouvez hésiter entre spontanéité et prudence."},"SI":{"name":"Diplomate","summary":"Votre calme et votre bienveillance créent un climat de confiance. Vous arrondissez les angles et soutenez l’équipe. Vous avez du mal à dire non et à défendre une décision impopulaire."},"SC":{"name":"Spécialiste","summary":"Fiabilité et soin : vous travaillez avec méthode, respectez les règles et menez les choses à terme sans précipitation. Vous appréciez la stabilité et des attentes claires ; les changements brusques et la pression vous pèsent."},"SD":{"name":"Bâtisseur","summary":"Vous menez les choses à bien avec patience et fermeté, sans vous perdre en discussions inutiles. Les autres savent qu’ils peuvent compter sur vous dans la durée, même si votre persévérance passe parfois pour de l’entêtement."},"CD":{"name":"Perfectionniste","summary":"Vous exigez autant de précision de vous-même que des autres. Vous repérez vite les erreurs et n’hésitez pas à les signaler. Vous excellez dans les missions complexes qui demandent une expertise pointue, mais vous pouvez parfois manquer de souplesse et d’ouverture."},"CS":{"name":"Expert","summary":"Vous prenez le temps de réfléchir, vérifiez les détails et vous appuyez sur des méthodes éprouvées. On peut compter sur votre rigueur et votre constance, même si l’incertitude et les changements rapides vous pèsent."},"CI":{"name":"Conseiller","summary":"Vous savez approfondir une question et l’expliquer en termes simples. Vous alliez prudence dans vos conclusions et aisance dans les échanges. Il vous arrive d’hésiter entre communiquer vos résultats et les vérifier une dernière fois."}},"styles":{"D":{"strengths":["Vous décidez vite et assumez vos décisions","Vous gardez le cap en situation de crise et agissez quand les autres hésitent","Vous vous fixez des objectifs ambitieux et les atteignez","Vous parlez franchement, sans ambiguïté"],"growth":["Impatience envers ceux qui travaillent plus lentement ou plus prudemment","Tendance à imposer une décision sans examiner les autres options","Une brusquerie que les autres ressentent comme de la pression"],"traits":["Franc-parler","Détermination","Goût des résultats concrets","Indépendance","Exigence"]},"I":{"strengths":["Vous établissez facilement le contact et savez vous faire apprécier","Vous inspirez et motivez l'équipe","Vous générez des idées et voyez des opportunités là où d'autres voient des problèmes","Vous restez optimiste dans les situations difficiles"],"growth":["Des promesses faites sous le coup de l'émotion, difficiles à tenir ensuite","Un manque d'attention aux détails et aux délais","Tendance à parler plus qu'à écouter"],"traits":["Sociabilité","Optimisme","Expressivité","Persuasion","Spontanéité"]},"S":{"strengths":["On peut durablement compter sur vous","Vous savez écouter et soutenir les autres","Vous travaillez avec patience et méthode","Vous fédérez l'équipe et apaisez les conflits"],"growth":["Résistance au changement, même bénéfique","Difficulté à dire non et à défendre votre position","Désaccord passé sous silence pour préserver la paix"],"traits":["Patience","Fiabilité","Calme","Attention aux autres","Constance"]},"C":{"strengths":["Un travail de grande qualité et le souci du détail","Logique et objectivité dans les évaluations","Capacité à anticiper les risques et à planifier","Discipline et respect des engagements"],"growth":["Difficulté à tenir les délais à force de vouloir tout perfectionner","Tendance à porter un jugement trop sévère sur vous-même et sur les autres","Tendance à se réfugier dans l'analyse au lieu d'agir"],"traits":["Précision","Esprit d'analyse","Prudence","Esprit méthodique","Réserve"]}},"flat":"Profil équilibré : aucun style ne ressort nettement. Cela traduit généralement une souplesse de comportement, mais peut parfois révéler une hésitation dans les réponses. Le style dominant a été déterminé d'après la valeur la plus élevée.","strengths":"Points forts","growth":"Axes de progression","bf":{"kind":"traits","name":"Big Five","labels":["Ouverture à l'expérience","Conscienciosité","Extraversion","Agréabilité","Névrosisme"],"min":1,"max":99,"percentile":true,"note":"Chaque trait reçoit un score de 1 à 99 : le nombre de personnes sur 100 qui obtiennent moins que vous. 50, c'est exactement le milieu. Un score élevé n'est pas meilleur qu'un score bas : chaque pôle a ses forces et ses risques.","readings":[{"L":"Vous avez l’esprit pratique et appréciez les solutions claires, utiles et éprouvées. Les idées abstraites et les expériences vous intéressent quand vous y voyez une application concrète. On peut compter sur vous lorsqu’il faut du bon sens et de la constance.","M":"Vous vous ouvrez à la nouveauté quand elle a du sens, sans la rechercher pour elle-même. Une idée ou un livre peut vous passionner, mais vous savez aussi travailler sereinement selon une méthode éprouvée : tout dépend des circonstances.","H":"La nouveauté vous intéresse : idées, livres, lieux, points de vue inhabituels. Vous repérez facilement les liens entre les choses, aimez comprendre comment tout fonctionne et restez sensible à la beauté. La routine et le « c'est comme ça » vous lassent vite : au travail, il vous faut de la place pour explorer."},{"L":"Vous adaptez facilement vos projets à vos envies du moment et les règles rigides vous déplaisent. Vous savez improviser, mais respecter les délais, garder une routine et veiller aux détails peut vous demander plus d’efforts. Des rappels et quelques règles simples peuvent vous aider.","M":"Vous savez vous organiser quand l’enjeu est important et vous accorder plus de souplesse le reste du temps. Vous faites des plans que vous adaptez au besoin.","H":"Vous tenez parole, organisez votre travail à l’avance et terminez ce que vous commencez. Vous aimez que tout soit en ordre et les autres savent qu’ils peuvent compter sur vous. En revanche, il vous est parfois difficile de lâcher prise et la négligence des autres peut beaucoup vous agacer."},{"L":"Vous ménagez votre énergie : vous préférez un cercle restreint, les conversations de fond et des moments à vous. Vous ne cherchez pas à être au centre de l'attention ni à prendre la parole en premier. En contrepartie, vous réfléchissez avant de parler.","M":"Vous appréciez autant la compagnie des autres que les moments de solitude. Selon la situation et les personnes présentes, vous pouvez mener la conversation ou écouter.","H":"Les échanges et les activités de groupe vous donnent de l’énergie. Vous faites facilement connaissance, parlez volontiers et prenez des initiatives. Le silence et la solitude vous pèsent vite. Pensez à laisser aussi la parole aux personnes plus discrètes."},{"L":"Vous tenez à votre indépendance et dites franchement ce que vous pensez, même en cas de désaccord. Vous préférez alors résoudre le problème plutôt qu’apaiser les tensions. C’est un atout pour négocier ou prendre des décisions difficiles, mais votre franchise peut parfois heurter votre entourage.","M":"Vous êtes à l’écoute des autres et savez aussi défendre votre point de vue. Vous aidez volontiers, sans vous oublier pour autant.","H":"Vos relations avec les autres comptent beaucoup pour vous. Vous savez vous mettre à leur place, aimez rendre service et cherchez un terrain d’entente. Vous évitez les paroles blessantes. Il est facile de travailler avec vous, mais vous risquez parfois de céder alors que vous auriez intérêt à défendre votre point de vue."},{"L":"Vous faites preuve de stabilité émotionnelle : vous supportez la pression avec calme, vous inquiétez rarement et récupérez vite. Le risque : sous-estimer un danger réel ou ce que vivent les autres.","M":"Vous réagissez au stress comme la plupart des gens : il vous arrive de vous inquiéter ou de vous fâcher, mais vous retrouvez en général vite votre équilibre.","H":"Vous ressentez vivement le stress. Vous vous inquiétez, doutez de vous et mettez du temps à vous remettre des contrariétés. Cette sensibilité vous aide à anticiper les risques, mais elle peut aussi vous épuiser. Pensez à ce qui vous ressource et aux personnes à qui vous pouvez parler de vos inquiétudes."}]},"career":{"kind":"interest","name":"Test d’orientation professionnelle","labels":["Activités manuelles","Recherche","Créativité","Aide aux autres","Entrepreneuriat","Organisation"],"max":20,"note":"Pour chacun des six domaines, nous additionnons les notes de cinq activités, de 0 à 4 chacune. Plus le total est élevé, plus ces activités vous attirent. Le test ne mesure pas vos aptitudes.","readings":["Vous aimez voir un résultat tangible. Cherchez des tâches où vous pouvez assembler, tester et améliorer quelque chose avec vos propres mains.","Les questions qui n’ont pas encore de réponse claire vous attirent. Vous pourriez aimer confronter des faits et tester différentes explications.","Vous aimez trouver votre propre façon d’exprimer une idée. Cherchez des activités qui vous permettent de proposer plusieurs pistes et de mener la meilleure à son terme.","Vous aimez voir quelqu’un comprendre une notion ou acquérir une compétence grâce à votre aide. Privilégiez les activités où vous pouvez observer directement les réactions de la personne.","Vous aimez convaincre et prendre des décisions. Cherchez des postes où vous échangez souvent avec des partenaires et défendez vos idées.","Vous aimez transformer des informations dispersées en un système clair. Cherchez des tâches où la précision, l'ordre et l'attention aux détails déterminent le résultat global."]},"tp":{"kind":"pair","name":"Test de tempérament","labels":["Extraversion","Stabilité émotionnelle"],"min":1,"max":99,"percentile":true,"note":"Sur 100 personnes du groupe de référence, combien obtiendraient un score inférieur au vôtre ? Votre score en donne une estimation.","profiles":{"HH":["Sanguin","Vous animez facilement une conversation et retrouvez vite vos repères en cas d’imprévu."],"HL":["Colérique","Vous prenez volontiers les devants et réagissez vivement face à un obstacle."],"LH":["Flegmatique","Vous écoutez avant de parler et restez généralement calme face aux changements."],"LL":["Mélancolique","Vous préférez peut-être les petits groupes et repensez longtemps à un échange tendu."],"MH":["Sanguin / Flegmatique","Vous gardez généralement votre calme face aux imprévus. Selon les personnes qui vous entourent, vous prenez les devants ou vous préférez écouter."],"ML":["Colérique / Mélancolique","Vous percevez vite les tensions. Parfois, en parler vous fait du bien. À d’autres moments, vous avez besoin de prendre du recul."],"HM":["Sanguin / Colérique","Vous engagez facilement la conversation. Votre réaction face à un imprévu dépend souvent de ce qui est en jeu."],"LM":["Flegmatique / Mélancolique","Vous préférez souvent écouter avant de parler. Certains imprévus vous perturbent à peine, mais d’autres vous préoccupent plus longtemps."],"MM":["Sans type dominant","Aucun tempérament ne domine. Dans quelles situations aimez-vous prendre les devants ? Quand préférez-vous rester en retrait ?"]}},"at":{"kind":"pair","attachment":true,"name":"Test de style d’attachement","labels":["Anxiété relationnelle","Évitement de l'intimité"],"max":100,"note":"La carte reflète vos réponses au sujet d’une seule relation. À un autre moment, vous pourriez répondre autrement. Ces réponses ne permettent de déduire ni ce que ressent votre partenaire ni si vous êtes compatibles.","profiles":{"LL":["Plutôt sécure","Dans cette relation, vous gardez généralement le sentiment d’être proche de votre partenaire, même quand chacun a ses propres projets. D’après vos réponses, vous demandez et acceptez du soutien assez facilement."],"LM":["Peu d’anxiété, distance modérée","Vous voyez rarement dans une pause entre deux échanges une menace pour votre relation. Vos réponses à chaque situation permettent de mieux comprendre dans quelle mesure vous vous confiez facilement."],"LH":["Plutôt évitant","Vous doutez rarement de la solidité du couple. Pourtant, l'idée de devoir montrer à quel point vous avez besoin de soutien peut vous mettre mal à l'aise."],"ML":["Anxiété modérée, proximité facile","D’après vos réponses, vous vous confiez et acceptez du soutien assez facilement. Il est moins évident de savoir à quel point vous avez le sentiment de compter pour votre partenaire."],"MM":["Deux scores dans la zone moyenne","Aucune tendance ne ressort nettement de vos réponses. Vos scores peuvent se situer dans la moyenne si vous avez souvent choisi la réponse du milieu ou si vos réactions varient beaucoup d’une situation à l’autre."],"MH":["Anxiété modérée, évitement marqué","Vos réponses suggèrent que vous avez tendance à garder vos émotions pour vous. Pour mieux comprendre à quel point vous craignez que votre partenaire s’éloigne, examinez vos réponses à chaque situation."],"HL":["Plutôt anxieux","Vous trouvez généralement assez facile de vous rapprocher de votre partenaire et d’accepter son soutien. Si vos échanges changent, vous pouvez vite vous demander si vous comptez toujours autant pour lui."],"HM":["Anxiété élevée, distance modérée","Vos réponses suggèrent que vous vous demandez souvent à quel point vous comptez pour votre partenaire. Vous semblez modérément à l’aise pour montrer ce que vous ressentez."],"HH":["Plutôt craintif-évitant","Deux tendances ressortent de vos réponses. Vous pouvez craindre vivement que votre partenaire s’éloigne et avoir en même temps du mal à montrer à quel point cette proximité compte pour vous."]}},"today":"Que tester aujourd'hui","temperament":{"HH":["Affirmation de soi","AS","Avant d’accepter un projet, décidez quelle tâche terminer en premier."],"HL":["Affirmation de soi","AS","Avant de conclure, demandez si quelqu’un a des réserves."],"LH":["Affirmation de soi","AS","Envoyez votre proposition avant la réunion pour que vos collègues aient le temps d’y réfléchir."],"LL":["Affirmation de soi","AS","Demandez l’ordre du jour et préparez un point à soulever."],"MH":["Affirmation de soi","AS","Après votre prochaine réunion, notez à quel moment vous avez pris la parole pour la première fois et ce que vous vouliez dire. Votre avis a-t-il changé après avoir entendu celui des autres ?"],"ML":["Affirmation de soi","AS","Après votre prochaine réunion, notez à quel moment vous avez pris la parole pour la première fois et ce que vous vouliez dire. Votre avis a-t-il changé après avoir entendu celui des autres ?"],"HM":["Affirmation de soi","AS","Avant de conclure, demandez si quelqu’un a des réserves."],"LM":["Affirmation de soi","AS","Envoyez votre proposition avant la réunion pour que vos collègues aient le temps d’y réfléchir."],"MM":["Affirmation de soi","AS","Après votre prochaine réunion, notez à quel moment vous avez pris la parole pour la première fois et ce que vous vouliez dire. Votre avis a-t-il changé après avoir entendu celui des autres ?"]},"attachment":{"LL":{"example":"Après une dispute, vous pouvez encore ressentir de la colère tout en gardant confiance dans votre relation. C’est peut-être ce qui vous permet d’attendre un peu avant de reprendre la conversation.","practice":"Repensez à ce qui vous a aidé à vous réconcilier la dernière fois. Dites à votre partenaire ce que vous aimeriez refaire ensemble. Donnez un exemple précis."},"LM":{"example":"Après une journée difficile, vous aimez peut-être avoir votre partenaire près de vous, même si vous n’avez pas encore envie d’en parler. Qu’est-ce qui vous ferait le plus de bien à ce moment-là ? Discuter, rester ensemble en silence ou prendre un moment pour vous ?","practice":"La prochaine fois que vous passerez une soirée difficile, essayez de dire à votre partenaire quel soutien vous ferait le plus de bien."},"LH":{"example":"Quand un proche vous demande comment vous allez, vous répondez peut-être d’abord « tout va bien ». Demandez-vous si, après avoir répondu ainsi, vous avez toujours envie de garder vos émotions pour vous.","practice":"Si vous avez besoin de soutien, demandez à votre partenaire quelque chose de simple, sans avoir à tout raconter d’un coup."},"ML":{"example":"Quand un message habituellement chaleureux est remplacé par un simple « d'accord », une question peut surgir : tout va bien entre vous ? Votre volonté d'en parler peut s'avérer utile ici.","practice":"Essayez de commencer par un changement que vous avez remarqué, puis posez une seule question ouverte. Ainsi, votre partenaire aura la possibilité de raconter ce qui se passe."},"MM":{"example":"Comparez vos réponses pour la soirée à deux et pour la pause après une dispute. Vous est-il aussi facile de vous confier dans un moment calme qu’en plein désaccord ?","practice":"Rappelez-vous une conversation où il vous était facile d'être ouvert. Qu'est-ce qui a aidé — le temps, le lieu, les mots du partenaire ? Essayez de reproduire l'une de ces conditions."},"MH":{"example":"Après une confidence, vous avez peut-être envie de prendre un peu de recul. Demandez-vous si vous avez simplement besoin de souffler ou si vous aimeriez aussi savoir comment votre partenaire a réagi à ce que vous lui avez dit.","practice":"Si vous avez besoin d'une pause, essayez d'indiquer quand vous pourrez vous-même revenir à la conversation. Choisissez un moment qui vous convient vraiment."},"HL":{"example":"Après une dispute, attendre est parfois plus difficile que de parler. Tant que vous ne savez pas quand vous vous réconcilierez, cette pause peut vous donner l’impression que votre relation est en danger.","practice":"Si l’attente vous pèse, essayez de convenir d’un moment pour reprendre la conversation. Vous pouvez le fixer même si vous n’êtes pas encore prêts à reparler de la dispute."},"HM":{"example":"Lors d’une soirée, vous aimeriez peut-être que votre partenaire vous accorde plus d’attention. À force de chercher des explications, vous risquez d’oublier de vous demander ce dont vous avez envie sur le moment.","practice":"Demandez-vous ce qui vous ferait du bien maintenant. Si vous êtes à l’aise pour en parler, proposez quelque chose de concret à votre partenaire, par exemple une petite promenade à deux."},"HH":{"example":"Après une conversation franche, il arrive que l'on veuille à la fois entendre une réponse chaleureuse et être seul. Les deux besoins méritent attention. Ils peuvent survenir à des moments différents.","practice":"Lorsque vous vous sentez en sécurité, essayez de dire que vous tenez à garder le contact et d’expliquer quelle limite vous souhaitez poser pour le moment. Les détails peuvent attendre."}}};
function classifySocionics(scores) {
  if(!Array.isArray(scores)||![4,5].includes(scores.length)||!Array.from(scores).every(n=>Number.isInteger(n)&&n>=0&&n<=32))
    throw new Error('Invalid socionics scores');
  const sums=scores.slice(0,4), chosen=scores[4];
  const sides=sums.map((n,i)=>n===16?((chosen??0)>>(3-i))&1:Number(n>16));
  const id=sides.reduce((a,b)=>a*2+b,0);
  if(scores.length===5&&(!sums.includes(16)||chosen!==id))throw Error('Invalid socionics profile');
  return {sides,id,ids:[id]};
}
function profile(scores) {
  if (!Array.isArray(scores) || scores.length !== 4 ||
      !scores.every(n => Number.isInteger(n) && n >= 0 && n <= 5)) throw Error('Bad profile');
  const poles = scores.map((n, i) => 2 * i + Number(n >= 3));
  return {scores, poles, index:poles.reduce((acc,p) => 2*acc+(p%2),0)};
}
function classify(scores){
 const max=Math.max(...scores);
 const ids=scores.map((n,i)=>i).filter(i=>scores[i]>=max-2).sort((a,b)=>scores[b]-scores[a]);
 return max<13||ids.length>2?[]:ids;
}
'use strict';
// A pending result lives in its original tab until the visitor chooses to import.
// Never upload raw responses, dialogue text or journal entries.
function journeyRecords(T,esc,date){
 const J=T.j;
 const {tests,axes,socio,labels,names,types,topics,levels,note}=T.records;
 const extra=k=>Object.hasOwn(tests,k);
 const key=k=>'selfmio.pending.'+k;
 function local(get){
  return Object.keys(tests).map(k=>{
   const x=get(key(k),true);
   if(x?.kind!==k||!Number.isSafeInteger(x.at)||x.at<1609459200000||x.at>Date.now()+600000)return;
   const v=x.v,[,len,hi]=tests[k];
   if(k==='socionics'){
    try{classifySocionics(v)}catch{return}
   }else if(!Array.isArray(v)||v.length!==len||!v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=(k==='iq'&&i===4?23:hi)))return;
   if(k==='iq'&&v.reduce((a,b)=>a+b)>24)return;
   return {kind:k,at:x.at,v};
  }).filter(Boolean);
 }
 function describe({kind:k,v}){
  if(k==='iq'){
   const right=v.slice(0,4).reduce((a,b)=>a+b);
   return [J.iqRight+' · '+right+J.sep+'24',J.iqSkip+' · '+v[4]+' · '+J.iqPoints+' · '+(40+right*5)+'. '+J.iqInfo,J.iqLabels];
  }
  if(k==='eq')return [J.eqName,J.eqCount,topics];
  if(k==='types'){
   const p=profile(v);
   return [names[p.index],p.poles.map(i=>labels[i]).join(' · '),[0,2,4,6].map(i=>labels[i]+' / '+labels[i+1])];
  }
  if(k==='socionics'){
   const {ids,sides}=classifySocionics(v);
   return [socio[ids[0]],sides.map((s,i)=>axes[i][s]).join(' · '),axes.map(a=>a.join(' / '))];
  }
  if(k==='enneagram')return [classify(v).map(i=>types[i]).join(' '+J.or+' ')||J.noType,J.max20,types];
  return ['GAD-7',J.decrypt,[]];
 }
 function show(x){
  const [title,lead,list]=describe(x),k=x.kind,max=tests[k][2];
  const bars=list.map((name,i)=>{
   const n=x.v[i],pair=k==='socionics'||k==='types';
   return '<div class="scale"><div class="row"><span>'+esc(name)+'</span><bdi>'+(pair?(max-n)+' / '+n:n+J.sep+max)+'</bdi></div>'+
    '<div class="rail" aria-hidden="true"><i style="inset-inline-start:0;width:'+100*n/max+'%"></i></div></div>';
  }).join('');
  return '<h3>'+esc(title)+'</h3><p class="sm-lead">'+esc(lead)+'</p>'+
   (bars?'<div class="table">'+bars+'</div>':x.id?'<button class="link" data-do="unlock:'+esc(x.id)+'">'+J.openScore+'</button>':'');
 }
 const title=k=>tests[k][0];
 function archive(x,button){
  return '<details class="line" id="entry-'+esc(x.id)+'"><summary>'+esc(title(x.kind))+' · '+date(x.at)+'</summary>'+show(x)+
   button('remove:'+esc(x.id),T.remove,'link danger')+'</details>';
 }
 function options(list,M){
  const normal=list.map((x,i)=>x.kind==='anxiety'?'':'<label class="check"><input type="checkbox" name="kind" value="'+i+'"><span>'+
   esc(x.chartFor?T.discSync:extra(x.kind)?title(x.kind):M.titles[x.kind])+' · '+date(x.at)+'<br><small>'+esc(extra(x.kind)?describe(x)[0]:M.summary(x))+'</small></span></label>').join('');
  const ax=list.findIndex(x=>x.kind==='anxiety');
  const all=list.length-(ax>=0?1:0)>1?'<button type="button" class="link" id="sm-select">'+(ax>=0?J.selectOther:J.selectAll)+'</button>':'';
  return all+normal+(ax<0?'':'<section class="line"><label class="check"><input type="checkbox" id="sm-private" name="kind" value="'+ax+'"><span>'+esc(title('anxiety'))+' · '+date(list[ax].at)+'<br><small>'+J.privateConsent+'</small></span></label>'+
   '<div id="sm-lock" hidden><label>'+J.password+'<input name="secret" type="password" maxlength="160" minlength="10" autocomplete="new-password" class="ym-disable-keys" disabled></label>'+
   '<small>'+J.length+'</small>'+
   '<label>'+J.repeat+'<input name="repeat" type="password" maxlength="160" autocomplete="new-password" class="ym-disable-keys" disabled></label></div></section>');
 }
 function setup(form){
  const a=form.querySelector('#sm-private'),b=form.querySelector('#sm-select');
  if(b)b.onclick=()=>{
   const inputs=[...form.querySelectorAll('[name=kind]:not(#sm-private)')],flag=inputs.some(el=>!el.checked);
   inputs.forEach(el=>el.checked=flag);
   b.textContent=flag?J.clear:(a?J.selectOther:J.selectAll);
  };
  if(a)a.onchange=()=>{
   const panel=form.querySelector('#sm-lock');panel.hidden=!a.checked;
   for(const input of panel.querySelectorAll('input')){
    input.disabled=!a.checked;input.required=a.checked;if(!a.checked)input.value='';
   }
  };
 }
 // Version 1. Only a fixed-length envelope is stored. Bind it to the owner and date.
 const encode=s=>new TextEncoder().encode(s);
 async function cipher(x,email,password,open){
  if(!globalThis.crypto?.subtle)throw Error(J.unsupported);
  const bytes=open?Uint8Array.from(x.v.match(/../g),s=>parseInt(s,16)):crypto.getRandomValues(new Uint8Array(45));
  const pass=await crypto.subtle.importKey('raw',encode(password.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  const aes=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes.slice(0,16),iterations:600000,hash:'SHA-256'},pass,{name:'AES-GCM',length:256},false,[open?'decrypt':'encrypt']);
  const spec={name:'AES-GCM',iv:bytes.slice(16,28),additionalData:encode('ax1:'+email+':'+x.at)};
  if(open)return new Uint8Array(await crypto.subtle.decrypt(spec,aes,bytes.slice(28)))[0];
  bytes.set(new Uint8Array(await crypto.subtle.encrypt(spec,aes,new Uint8Array(x.v))),28);
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
 }
 async function prepare(items,f,email){
  const x=items.find(r=>r.kind==='anxiety');
  if(!x)return {items};
  const pass=f.get('secret');
  if(!pass||pass.trim().length<10||pass!==f.get('repeat'))throw Error(J.mismatch);
  const v=await cipher(x,email,pass,false);
  return {items:items.map(r=>r===x?{...x,v}:r),privateConsent:true};
 }
 function unlock(x,email,modal,inside){
  if(x?.kind!=='anxiety')return;
  modal(title('anxiety')+' · '+date(x.at),'<label>'+J.decrypt+'<input type="password" required name="secret" class="ym-disable-keys" autocomplete="off" maxlength="160"></label>',J.open,async f=>{
   let n;
   try{n=await cipher(x,email,f.get('secret'),true)}catch{throw Error(J.wrong)}
   if(n>21)throw Error(T.data);
   if(!inside.closest('dialog')?.open)return;
   inside.innerHTML='<h2 id="modalHeading">GAD-7 · '+n+J.sep+'21</h2><strong>'+esc(levels[Math.min(3,Math.floor(n/5))])+'</strong><p>'+esc(note[1])+'</p><p>'+esc(note[2])+'</p>';
  });
 }
 return {extra,local,title,show,archive,options,setup,prepare,unlock,key};
}

// The test and the account use the same chart. A saved net score alone
// cannot identify the original most and least answers.
function discProfile(sc,traits,{keys,display,t,esc,info,secondary=''}){
  var KEYS=['D','I','S','C'];
  function pct(n){ return Math.round((n+24)/48*100); }
  function colorVar(k){ return 'var(--'+k.toLowerCase()+')'; }
  function resultScales(sc){
    return '<div class="scales"><h2 class="label">'+t('report.statsTitle')+'</h2>'+KEYS.map(function(k){
      var v=pct(sc.net[k])+'%';
      return '<div class="score" style="--col:'+colorVar(k)+';--v:'+v+'"><span>'+k+'</span><div>'+esc(keys[k])+'</div><strong dir="ltr">'+v+'</strong><i></i></div>';
    }).join('')+'</div>';
  }
  var labels=[t('report.legendNet'),t('report.legendMost'),t('report.legendLeast')];
  var values=[
    function(k){return (sc.net[k]+24)/2;},
    function(k){return sc.most[k];},
    function(k){return 24-sc.least[k];}
  ];
  function x(i){return 12.5+25*i;}
  function y(v){return (24-v)*100/24;}
  var plot='<div class="plot" role="img" dir="ltr" aria-label="'+esc(t('report.graphAria')+'. '+KEYS.map(function(k){return keys[k]+' '+pct(sc.net[k])+'%';}).join(', '))+'">';
  for(var v=0;v<=24;v+=6) plot+='<div class="gridline v'+v+'" style="top:'+y(v)+'%"><span>'+v+'</span></div>';
  [2,1,0].forEach(function(n){
    if(n && !sc.most) return;
    var points=KEYS.map(function(k,i){return x(i)+','+y(values[n](k));});
    plot+='<div class="series l'+n+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+points.join(' ')+'" vector-effect="non-scaling-stroke"/></svg>'+
      KEYS.map(function(k,i){return '<i style="left:'+x(i)+'%;top:'+y(values[n](k))+'%;--col:'+colorVar(k)+'"></i>';}).join('')+'</div>';
  });
  plot+=KEYS.map(function(k,i){
    return '<div class="letter" style="left:'+x(i)+'%;color:'+colorVar(k)+'">'+k+'<span>'+pct(sc.net[k])+'%</span></div>';
  }).join('')+'</div>';
  var legend=labels.map(function(title,i){
    if(!sc.most) return i?'':'<span class="switch l0"><i></i>'+esc(title)+'</span>';
    return '<button type="button" aria-pressed="true" class="switch l'+i+'" aria-label="'+esc(title)+'"><i></i><span>'+esc(title)+'</span><b>'+esc(i?title:display.net)+'</b></button>';
  }).join('');
  return '<div class="dr no-print" id="resultProfile"><section class="profile card"><div class="chart">'+
    '<div class="head"><h2 class="label">'+t('report.graphTitle')+'</h2><button class="hint" id="sitGraph" type="button" aria-haspopup="dialog">'+info+esc(display.how)+'</button></div>'+
    plot+'<div class="switches">'+legend+'</div></div>'+resultScales(sc)+
    (traits.length?'<div class="qualities"><h2 class="label">'+t('report.traits')+'</h2><div>'+traits.map(function(s){return '<span>'+esc(s)+'</span>';}).join('')+'</div></div>':'')+
    secondary+'</section></div>';
}

function bindDiscLines(profile){
  profile.querySelectorAll('button.switch').forEach(function(button,i){
    button.onclick=function(){
      var on=button.getAttribute('aria-pressed')==='true';
      if(on && profile.querySelectorAll('.switch[aria-pressed=true]').length===1) return;
      button.setAttribute('aria-pressed',String(!on));
      profile.querySelector('.series.l'+i).hidden=on;
    };
  });
}

// Per-question choices never leave the browser. The four net scores and
// the four "most" counts are sufficient to restore the three curves.
function localDiscScores(r,blocks){
 const valid=a=>Array.isArray(a)&&a.length===24&&a.every(i=>Number.isInteger(i)&&i>=0&&i<4);
 if(!r||!valid(r.m)||!valid(r.l)||r.m.some((m,i)=>m===r.l[i]))return null;
 const most={D:0,I:0,S:0,C:0},least={...most};
 blocks.forEach((s,i)=>{most[s[r.m[i]]]++;least[s[r.l[i]]]++});
 return {at:Date.parse(r.t),v:[...'DISC'].map(k=>most[k]-least[k]),most,least};
}
function discChartScores(v,counts){
 if(!Array.isArray(counts)||counts.length!==4)return null;
 const most={},least={};
 let sum=0;
 for(const [i,k] of [...'DISC'].entries()){
   const n=counts[i],m=n-v[i];
   // In a single block the same style cannot be both choices.
   if(!Number.isInteger(n)||n<0||m<0||n+m>24)return null;
   most[k]=n;least[k]=m;sum+=n;
 }
 return sum===24?{most,least}:null;
}
function portraitDisc(x,scores,M,T,copy,esc,icon){
 const key=M.discKey(x.v),primary=key[0],D=T.disc;
 const sc={net:Object.fromEntries([...'DISC'].map((k,i)=>[k,x.v[i]]))};
 if(scores){sc.most=scores.most;sc.least=scores.least}
 const badge=key?'<bdi class="disc-code" dir="ltr">'+[...key].map(k=>'<span style="color:var(--'+k.toLowerCase()+')">'+k+'</span>').join('')+'</bdi>':'';
 const title=key?copy.profiles[key].name:T.mixed;
 const label=key?[...key].map(k=>D.keys[k]).join(' · '):M.titles.disc;
 const intro=key?D.intro[key]:freeReading(M,T,x,copy).intro;
 const traits=key?copy.styles[primary].traits:[];
 return '<div class="disc-overview"><div class="disc-heading">'+badge+'<div><div class="label">'+esc(label)+'</div><h3>'+esc(title)+'</h3></div></div>'+
   '<p>'+esc(intro)+'</p></div>'+
   discProfile(sc,traits,{keys:D.keys,display:D.display,t:k=>D.ui[k],esc,info:icon('info',16)});
}

'use strict';
function mountPortrait(endpoint,blocks,T){
 const $=s=>document.querySelector(s),root=$('#profile'),dialog=$('#modal'),inside=$('#inside');
 const M=portraitModel(T),bf=bfScoring(),career=careerModel();
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const money=n=>'<bdi>'+new Intl.NumberFormat(T.locale,{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100)+'</bdi>';
 const date=n=>new Date(n).toLocaleDateString(T.locale);
 const records=T.records?journeyRecords(T,esc,date):null;
 const address=value=>'<bdi dir="ltr">'+esc(value)+'</bdi>';
// All profiles in one locale file: never send the profile, scores or result URL to fetch a preview.
var discPages = (function(config){
  var arm=function previewArm(at) {
  let x = Math.trunc(at / 4294967296) ^ at ^ 0x5da38e21;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return x < 0 ? 'B' : 'A';
};
  function assignment(at){return Number.isSafeInteger(at) && at>=config.from?arm(at):null;}
  var ui=config.ui, packs=Object.create(null), keys=['D','I','S','C'];
  function load(url){
    if(packs[url]) return packs[url];
    var request=new AbortController(), timer=setTimeout(function(){request.abort();},12000);
    packs[url]=fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:request.signal}).then(function(response){
      if(!response.ok) throw Error('Preview unavailable');
      return response.json();
    }).then(function(data){
      if(!data.shared || !data.profiles) throw Error('Incomplete preview');
      return data;
    }).catch(function(err){delete packs[url]; throw err;}).finally(function(){clearTimeout(timer);});
    return packs[url];
  }
  function fmt(str,args){return str.replace(/\{(\w+)\}/g,function(_,k){return args[k];});}
  function pct(n){return Math.round((n+24)/48*100);}
  function level(n){return n<=20?'vlow':n<=40?'low':n<=60?'mid':n<=80?'high':'vhigh';}
  function assemble(data,sc,cls){
    var p=data.profiles[cls.key], b=data.shared, net=sc.net;
    var order=keys.slice().sort(function(x,y){return net[y]-net[x];});
    var a=order[0], s=order[1], ap=pct(net[a]), sp=pct(net[s]);
    var low=p.cases[order[3]] || Object.values(p.cases)[0];
    // Older saved results can have net scores only. Do not infer the two counts.
    var html=!sc.most||!sc.least?'':'<p class="dp-legend">'+b.tiles_intro+'</p><div class="dp-tiles">'+order.map(function(k){
      return '<div><b class="dp-'+k+'">'+k+'</b><span>'+b.tile_most+' <strong>'+sc.most[k]+'</strong></span>'+
        '<span>'+b.tile_least+' <strong>'+sc.least[k]+'</strong></span><small>'+b.tile[k][level(pct(net[k]))]+'</small></div>';
    }).join('')+'</div>';
    var note=cls.flat?b.flat:ap<=70?fmt(cls.s?b.moderate_pair:b.moderate,{k:a,s:s}):'';
    if(note) html+='<p class="dp-note">'+note+'</p>';
    var gap=net[a]===net[s]?'equal':net[a]-net[s]<=2?'close':net[s]===Math.max(3,Math.round(net[a]*.4))?'edge':'mid';
    html+=p.intro.replace(/<!--notflat-->([\s\S]*?)<!--\/notflat-->/g,cls.flat?'':'$1')
      .replace('%%pure_flat_tail%%',cls.flat?b.pure_flat_tail:'')
      .replace('%%pure_second%%',fmt(b.pure_second[sp>60?'gt60':sp>50?(cls.flat && b.pure_second.flat_gt50?'flat_gt50':'gt50'):'le50'],{k:s,name:b.styles[s].name,pct:sp}))
      .replace('%%pair_second%%',fmt(b.pair_second[gap],{a:a,b:s,a_pct:ap,b_pct:sp,a_name:b.styles[a].name,b_name:b.styles[s].name}));
    order.slice(0,2).forEach(function(k){
      var v=pct(net[k]);
      html+='<p><b>'+fmt(b.scale_head,{k:k,pct:v,name:b.styles[k].name,en:b.styles[k].en})+'</b> '+b.scale[k][level(v)]+'</p>';
    });
    return [html,low[0],p.first+low[1],p.stress].map(function(page){
      return page.replace(/class="(card|blind|sub|lab)"/g,'class="dp-$1"');
    });
  }
  function assembleBrief(data,sc,cls,titles){
    var p=data.profiles[cls.key], b=data.shared, net=sc.net[cls.p], band=level(pct(net));
    var lead=net<=2?'<p>'+b.flat+'</p>':band==='vhigh' && p.lead?p.lead:b.scale[cls.p][band];
    return [lead+p.pair].concat(p.pages).map(function(page,i){
      return '<h2>'+esc(titles[i])+'</h2>'+page+'<p class="dp-note">'+esc(i===3 && p.more?p.more:b.more[i])+'</p>';
    });
  }
  function icon(path){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  }
  function button(cls,text,label){
    return '<button type="button" class="dp-'+cls+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+text+'</button>';
  }
  function attach(box,sc,cls,e,group,product,at){
    var variant=assignment(at)||'A', brief=variant==='B';
    var meta=config.meta[cls.key];
    var readOnly=group===null;
    if(!meta || (!readOnly && !group.forms[0])) return;
    var loc=meta.loc, titles=[fmt(ui.meaning,{n:pct(sc.net[cls.p]),k:cls.p})].concat(meta.titles,meta.scenario);
    var root=box.querySelector('.dp-preview'), pages;
    function current(){return !readOnly && group.forms[0].edition==='premium'?1:0;}
    function refresh(){
      if(!root) return;
      root.querySelectorAll('.dp-cards button>span+span>small').forEach(function(tag,i){
        var label=pageNum(i===3?1:current(),i)+(i===3?' · '+e.premium:'');
        if(tag.textContent!==label) tag.textContent=label;
      });
    }
    var article=product?group.forms[0].form:box;
    function pageNum(ed,i){ return fmt(ui.page,{n:loc[ed][i+1]}); }
    function fetchPages(){
      return load(brief?config.briefUrl:config.url).then(function(data){
        if(!pages) pages=brief?assembleBrief(data,sc,cls,titles):assemble(data,sc,cls);
        return pages;
      });
    }
    function price(ed){
      return article.querySelectorAll(product?'.edition-form bdi':'.plan .rates bdi')[ed];
    }
    function select(ed){
      if(group.busy) return;
      var radio=article.querySelector((product?'.edition-form':'.plan')+' input[value='+(ed?'premium':'standard')+']');
      if(!radio.checked) radio.click();
      var target=product?radio:box.querySelector('.sit-offer').hidden?box.querySelector('.sit-checkout input:not([type=hidden])'):box.querySelector('.get');
      if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center'});}
    }
    function render(ed,index){
      var count=ed?4:3, paper=false, zoom=false, d=document.createElement('dialog');
      var title=meta.name+' · '+(ed?e.premium:e.standard);
      d.className='dp-reader ym-hide-content no-print';
      d.setAttribute('data-nosnippet','');
      d.setAttribute('aria-label',title);
      d.innerHTML='<div class="dp-top"><div><strong>'+esc(title)+'</strong><span>'+esc(ui.note)+'</span></div>'+
        '<div class="dp-mode">'+button('text',esc(ui.text))+button('pdf',esc(ui.pdf))+'</div>'+
        button('close',icon('m6 6 12 12M6 18 18 6'),e.close)+'</div>'+
        '<div class="dp-mid"><div class="dp-index">'+titles.slice(0,count).map(function(t,i){
          return button('tab','<small>'+esc(pageNum(ed,i))+'</small><span>'+esc(t)+'</span>',pageNum(ed,i)+' · '+t);
        }).join('')+'</div><div class="dp-view" tabindex="0" role="region"></div></div>'+
        '<div class="dp-bottom">'+button('prev',icon('M15 5l-7 7 7 7'),e.prev)+
        '<bdi aria-live="polite"></bdi>'+button('next',icon('M9 5l7 7-7 7'),e.next)+
        (readOnly?'':button('pick',esc(ui.choose)+'&nbsp;· <bdi></bdi>'))+'</div>';
      var q=function(x){return d.querySelector(x);}, view=q('.dp-view'), tabs=d.querySelectorAll('.dp-tab');
      var priceText=price(ed), pick=q('.dp-pick');
      function update(){pick.querySelector('bdi').textContent=priceText.textContent;pick.disabled=group.busy || !priceText.textContent;}
      var prices;
      if(pick){
        prices=new MutationObserver(update);
        prices.observe(priceText,{childList:true,subtree:true,characterData:true});
        update();
      }
      function fit(){
        var mode=q('.dp-mode');
        d.style.setProperty('--dp-tabs',mode.offsetTop+'px');
        d.classList.toggle('dp-tight',mode.offsetWidth+count*38+38>d.clientWidth);
        var sheet=q('.dp-sheet');
        if(!sheet || !paper || !d.open) return;
        var size=16;
        sheet.style.fontSize=size+'px';
        while(sheet.scrollHeight>1075 && size>9){size-=.5;sheet.style.fontSize=size+'px';}
        var h=Math.max(1075,sheet.scrollHeight), scale=zoom?1:Math.min(1,(view.clientWidth-24)/760,(view.clientHeight-24)/h);
        scale=Math.max(.12,scale);
        sheet.style.transform='scale('+scale+')';
        sheet.parentNode.style.width=(760*scale)+'px';
        sheet.parentNode.style.height=(h*scale)+'px';
        sheet.parentNode.classList.toggle('dp-zoom',zoom);
      }
      var sizes=window.ResizeObserver?new ResizeObserver(fit):null;
      if(sizes) sizes.observe(view);
      function draw(i){
        index=(i+count)%count;
        zoom=false;
        q('.dp-text').setAttribute('aria-pressed',String(!paper));
        q('.dp-pdf').setAttribute('aria-pressed',String(paper));
        tabs.forEach(function(el,k){el.setAttribute('aria-current',k===index?'page':'false');});
        q('.dp-bottom bdi').textContent=(index+1)+' / '+count;
        view.setAttribute('aria-label',titles[index]);
        if(!pages) return;
        var head='<div class="dp-running"><span>Selfmio &nbsp; / &nbsp; DISC · '+esc(meta.name)+'</span><b>'+esc(pageNum(ed,index))+'</b></div>';
        var content=head+(!brief && (index===0 || index===3)?'<h2>'+esc(index===3?ui.stress:titles[index])+'</h2>':'')+pages[index];
        view.classList.toggle('dp-paper',paper);
        view.innerHTML=paper?'<div class="dp-frame"><div class="dp-sheet dp-copy">'+content+'</div></div>':'<div class="dp-copy">'+content+'</div>';
        fit();
        view.scrollTop=view.scrollLeft=0;
      }
      function start(){
        view.textContent='…';
        view.setAttribute('aria-busy','true');
        fetchPages().then(function(){
          view.removeAttribute('aria-busy');
          if(d.open) draw(index);
        }).catch(function(){
          view.removeAttribute('aria-busy');
          view.innerHTML=button('retry',esc(ui.retry));
          q('.dp-retry').onclick=start;
        });
      }
      q('.dp-close').onclick=function(){d.close();};
      if(pick) pick.onclick=function(){if(!group.busy){d.close();select(ed);}};
      q('.dp-prev').onclick=function(){draw(index-1);};
      q('.dp-next').onclick=function(){draw(index+1);};
      q('.dp-text').onclick=function(){paper=false;draw(index);};
      q('.dp-pdf').onclick=function(){paper=true;draw(index);};
      tabs.forEach(function(tab,i){tab.onclick=function(){draw(i);};});
      var rtl=document.documentElement.dir==='rtl'?-1:1, startTouch, skip=0;
      view.addEventListener('touchstart',function(ev){startTouch=ev.touches.length===1?ev.touches[0]:null;},{passive:true});
      view.addEventListener('touchend',function(ev){
        if(!startTouch || zoom) return;
        var end=ev.changedTouches[0], dx=end.clientX-startTouch.clientX, dy=end.clientY-startTouch.clientY;
        if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.6){
          skip=Date.now()+400;draw(index+(dx<0?rtl:-rtl));
        }
      },{passive:true});
      view.onclick=function(ev){
        if(!ev.target.closest('.dp-frame') || Date.now()<skip) return;
        zoom=!zoom;fit();view.scrollTop=view.scrollLeft=0;
      };
      d.onkeydown=function(ev){
        ev.stopPropagation();
        if(ev.key==='ArrowRight' || ev.key==='ArrowLeft'){
          ev.preventDefault();draw(index+(ev.key==='ArrowRight'?rtl:-rtl));
        }else if(paper && ev.target===view && (ev.key==='Enter'||ev.key===' ')){
          ev.preventDefault();zoom=!zoom;fit();
        }
      };
      d.onclick=function(ev){
        if(ev.target!==d) return;
        var r=d.getBoundingClientRect();
        if(ev.clientX<r.left || ev.clientX>r.right || ev.clientY<r.top || ev.clientY>r.bottom) d.close();
      };
      d.onclose=function(){if(sizes) sizes.disconnect();if(prices) prices.disconnect();d.remove();};
      document.body.appendChild(d);
      d.showModal();
      view.focus({preventScroll:true});
      draw(index);fit();
      if(!pages) start();
      if(document.fonts) document.fonts.ready.then(fit);
      if(window.discTrack) window.discTrack('ext-page-sample');
    }
    if(root){
      root.dataset.previewArm=variant;
      root.classList.add('ym-hide-content');
      root.setAttribute('data-nosnippet','');
      root.innerHTML='<h2 id="meaningTitle">'+esc(ui.title)+'</h2><p>'+esc(brief?config.hint:ui.hint)+'</p><div class="dp-cards">'+
        titles.map(function(t,i){
          return '<button type="button" aria-haspopup="dialog"><span class="dp-leaf" aria-hidden="true"></span>'+
            '<span><small></small>'+esc(t)+'</span>'+
            icon('M5 19 19 5M6 5h13v13')+'</button>';
        }).join('')+'</div>';
      if(!readOnly) group.forms[0].refreshPreview=refresh;
      refresh();
      root.querySelectorAll('button').forEach(function(el,i){
        el.onclick=function(){render(i===3?1:current(),i);};
      });
      // Text thumbnails use the same local data as the reader, without loading sample PDFs.
      function leaves(){
        fetchPages().then(function(){
          root.querySelectorAll('.dp-leaf').forEach(function(leaf,i){
            leaf.innerHTML='<span class="dp-copy"><span class="dp-running">Selfmio · DISC &nbsp; / &nbsp; '+esc(meta.name)+'</span>'+pages[i]+'</span>';
          });
        }).catch(function(){ /* keep the captions and allow retry on click */ });
      }
      leaves();
    }
    if(!product&&!readOnly){
      e.sampleLength=e.sampleLength.map(function(value,i){return value.replace(/\d+/,loc[i][0]);});
      box.querySelectorAll('.plan .count .page-estimate').forEach(function(node,i){
        node.textContent=node.textContent.replace(/\d+/,loc[i][0]);
      });
    }
  }
  function report(group,e){
    var sample=document.getElementById('sample'), grid=document.querySelector('.xsample');
    if(!sample || !grid || !discPages.pending) return;
    var intro=sample.nextElementSibling;
    if(intro && intro.tagName==='P') intro.remove();
    grid.remove();
    var container=document.createElement('section');
    container.id='sample';
    container.className='dp-preview dp-product no-print';
    sample.replaceWith(container);
    attach(document,discPages.pending.sc,discPages.pending.cls,e,group,true,discPages.pending.at);
  }
  return {attach:attach,report:report,assignment:assignment};
})({"ui":{"title":"Pages de votre rapport","hint":"Choisissez une page pour la lire gratuitement.","meaning":"Que signifie votre score de {n} % en {k} ?","page":"Page {n}","text":"Texte","pdf":"Vue PDF","note":"La mise en page et la numérotation peuvent varier dans le PDF final.","retry":"Chargement impossible. Réessayer","choose":"Rapport complet","stress":"Comment réagir sous pression"},"meta":{"D":{"name":"Battant","titles":["Le silence pris pour un accord","Exercice « la question d'abord »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Le débat devient une compétition"},"I":{"name":"Enthousiaste","titles":["La promesse comme marque de sympathie","Exercice « un jour pour répondre »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Une critique devant les autres"},"S":{"name":"Pilier","titles":["Un silence compté comme un oui","Exercice « le jour même »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Un changement annoncé sans prévenir"},"C":{"name":"Analyste","titles":["La vérification sans fin","Exercice « ce qui compte comme terminé »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Une critique de votre travail"},"DI":{"name":"Pionnier","titles":["Un délai annoncé à la place des autres","Exercice « le délai de l'équipe »"],"loc":[[23,4,7,11],[30,4,7,11,23]],"scenario":"Un débat perdu devant les autres"},"DC":{"name":"Stratège","titles":["La méthode fournie avec l'objectif","Exercice « la tâche en deux parties »"],"loc":[[23,4,7,11],[30,4,7,11,23]],"scenario":"On vous contredit sans arguments"},"DS":{"name":"Pragmatique","titles":["Le plan gardé pour soi","Exercice « le plan partagé »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"On exige que vous fassiez autrement"},"ID":{"name":"Fédérateur","titles":["L'objectif qui grandit devant la salle","Exercice « deux chiffres »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"On vous contredit devant les autres"},"IS":{"name":"Mentor","titles":["Chacun repart avec votre soutien","Exercice « une seule réponse pour les deux »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"On attend de vous une décision ferme sur quelqu'un"},"IC":{"name":"Orateur","titles":["Retoucher jusqu'à la dernière minute","Exercice « le gel des données »"],"loc":[[23,4,7,12],[31,4,7,12,23]],"scenario":"Vos diapositives critiquées devant les autres"},"SI":{"name":"Diplomate","titles":["Un « d'accord » pour avoir la paix","Exercice « entendu ou décidé »"],"loc":[[23,4,7,12],[31,4,7,12,23]],"scenario":"On vous demande de choisir votre camp devant les autres"},"SC":{"name":"Spécialiste","titles":["Le refus au nom de la procédure","Exercice « le chemin dans les règles »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Une nouvelle organisation dès lundi"},"SD":{"name":"Bâtisseur","titles":["Un « non » définitif","Exercice « ce qui changerait ma réponse »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Une troisième urgence dans la semaine"},"CD":{"name":"Perfectionniste","titles":["Le critère annoncé après coup","Exercice « la grille de validation »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Vos corrections n'ont pas été prises en compte"},"CS":{"name":"Expert","titles":["L'objection qui arrive après la décision","Exercice « un jour avant de trancher »"],"loc":[[23,4,7,12],[30,4,7,12,23]],"scenario":"Une décision contraire à ce que vous jugez juste"},"CI":{"name":"Conseiller","titles":["La réponse qui arrive trop tard","Exercice « la réponse en deux temps »"],"loc":[[23,4,7,12],[31,4,7,12,23]],"scenario":"On attend votre conclusion, et la vérification n'est pas finie"}},"url":"../../disc-pages-fr-c29c37f2e4ab.json","briefUrl":"../../disc-brief-fr-2af763f616ec.json","hint":"Choisissez une page pour en lire un court extrait.","from":1798546800000});

 initAccountHeader();
 document.querySelectorAll('.topbar .personal-link').forEach(a=>a.setAttribute('aria-current','page'));
 initAccountLanguage($('#language'));
 const auth=document.createElement('button');
 auth.type='button';auth.id='auth';
 const paths={disc:'../',bf:'../big-five/',tp:'../temperament/',career:'../career-test/',at:'../attachment/'};
 const durations={disc:10,bf:15,tp:6,career:5,at:5};
 const reasons=T.reasons;
 const products={anxiety:T.anxietyTitle,disc:'DISC',bigfive:M.titles.bf,career:M.titles.career,attachment:M.titles.at,portrait:T.full};
 const errors={settingsName:T.settings.invalid,stale:T.settings.stale,limit:T.limit,login:T.relogin,email:T.emailError,mail:T.mailError,code:T.badCode,codeLimit:T.codeLimit,link:T.badLink,
   switchAccount:T.wrongAccount,consent:T.badName,changed:T.changed,owned:T.owned,open:T.open,pending:T.pending,file:T.file,
   data:T.data,missing:T.missing,full:T.fullHistory,disabled:T.disabled,bank:T.bank};
 const session='disc.portrait.session',pendingAt='disc.portrait.at';
 const get=(key,temporary=false)=>{try{return JSON.parse((temporary?sessionStorage:localStorage).getItem(key))}catch{return null}};
 let sessionId='',account=null,local=[],busy=false,viewKind='',changeReport;
 let routeScroll=0;
 let order=new URLSearchParams(location.search).get('order');
 if(!/^MP-\d{6}-[A-Z0-9]{6}$/.test(order))order=null;
 const failed=new URLSearchParams(location.search).has('failed');
 // Remove the credential from the address bar before any network request.
 let loginTicket=location.hash.startsWith('#login=')?location.hash.slice(7):null;
 if(location.search||loginTicket!==null){
   const section=order&&!failed?'#reports':/^#(?:reports|result-[a-z]+)$/.test(location.hash)?location.hash:'';
   history.replaceState(null,'',location.pathname+section);
 }
 const visit=trackCabinet('personal',T.lang);
 const syncKey='disc.portrait.changed';
 function notifyTabs(){
   try{localStorage.setItem(syncKey,String(Date.now()))}catch{}
 }
 function clearLegacy(){
   try{sessionStorage.removeItem(session)}catch{}
 }
 window.addEventListener('storage',e=>{
   if(e.key===syncKey){
     clearLegacy();
     root.replaceChildren();inside.replaceChildren();dialog.close();
     location.reload();
   }
 });
 function read(){
   const data=[],add=(kind,at,v)=>{const x=M.clean({kind,at,v});if(x)data.push(x)};
   const disc=localDiscScores(get('disc.last'),blocks);
   if(disc){
     const x=M.clean({kind:'disc',at:disc.at,v:disc.v});
     if(x)data.push({...x,discMost:[...'DISC'].map(k=>disc.most[k])});
   }
   const b=get('disc.bfLast'),tp=get('disc.temperament.v1')||get('disc.temperament.v1',true);
   if(b&&(/^[1-5]{100}$/.test(b.a)||bf.validSums(b.s))){
     const s=bf.score(bf.validSums(b.s)?{s:b.s}:{a:b.a});
     add('bf',Number(b.d),['O','C','E','A','N'].map(k=>s.tr[k]).concat(['IT','OP','IN','OR','EN','AS','CO','PO','VO','WI'].map(k=>s.asp[k])));
   }
   if((!data.some(x=>x.kind==='bf')||records&&tp?.portraitAt)&&tp?.done&&/^[0-5]{100}$/.test(tp.a)&&bf.ORDER.every((item,i)=>!['EN','AS','VO','WI'].includes(item.slice(0,2))||tp.a[i]!=='0')){
     const t=bf.score({a:tp.a}).tr;
     let stamp=tp.portraitAt||tp.completed||get('disc.portrait.tp.time',true);
     if(!stamp){stamp=Date.now();try{sessionStorage.setItem('disc.portrait.tp.time',String(stamp))}catch{}}
     add('tp',stamp,[t.E,100-t.N]);
   }
   const key=get('disc.career.interests.v2')?'disc.career.interests.v2':'disc.career.interests.v1',v=get(key);
   if(career.valid(v)&&v.length===30)add('career',Number(get(key+'.completed')),Object.values(career.profile(v).scores));
   const a=M.clean(get(pendingAt,true));
   if(a?.kind==='at')data.push(a);
   if(records)data.push(...records.local(get));
   return data;
 }
 function msg(s,alert=false){
   const el=$('#msg');el.textContent=s;el.hidden=!s;el.classList.toggle('alert',alert);
   if(s)el.scrollIntoView({block:'nearest'});
 }
 async function api(op,body={},signal=AbortSignal.timeout(30000)){
   const r=await fetch(endpoint+'/portrait/'+op,{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,settings:1,journey:records?1:undefined,discChart:1,lang:T.lang,sessionMode:'cookie',sessionId}),signal});
   if(op==='settings'&&r.status>=500)throw Error(T.settings.saveFailed);
   if(op==='file'&&r.ok&&r.headers.get('content-type')?.startsWith('application/pdf'))return r.blob();
   const x=await r.json();
   if(!x.ok){
     if(x.error==='login'){forget();dialog.close();render()}
     throw Object.assign(new Error(errors[x.error]||T.offline),{code:x.error});
   }
   return x;
 }
 function forget(){
   sessionId='';clearLegacy();account=null;routeScroll=0;
   topic='career';lastCount=0;
   try{sessionStorage.removeItem(topicKey)}catch{}
   try{sessionStorage.removeItem(pendingAt);sessionStorage.removeItem('selfmio.route.ru.v1');sessionStorage.removeItem('selfmio.route.v2');
     for(const k of ['iq','eq','types','socionics','enneagram','anxiety'])sessionStorage.removeItem('selfmio.pending.'+k);
     localStorage.removeItem('selfmio.resume');
     // Do not refill an old guest or DISC address after sign-out or erasure.
     localStorage.setItem('selfmio.resultContact.v1','null');
   }catch{}
 }
 const savedFor=x=>account?.rows.find(r=>r.kind===x.kind&&r.at===x.at);
 const sameValues=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
 // Offer an explicit upgrade only for the exact saved attempt on this device.
 const fresh=()=>local.flatMap(x=>{
   const prev=savedFor(x);
   if(!prev)return [x];
   if(x.kind==='disc'&&!prev.discMost&&sameValues(x.v,prev.v))return [{...x,chartFor:prev.id}];
   return [];
 });
 const button=(act,txt,cls='')=>`<button type="button" class="${cls}" data-do="${act}">${txt}</button>`;
 const trail=portraitTrail(T,esc),icon=trail.icon;
 const topics={
   career:[T.topicCareer,T.careerQuestion,'job',T.careerBenefit],
   at:[T.topicPair,T.pairQuestion,'heart',T.pairBenefit],
   disc:[T.topicTalk,T.talkQuestion,'disc',T.talkBenefit]
 };
 const topicKey='disc.portrait.topic';
 let topic=get(topicKey,true),lastCount=null,updateTopic;
 if(typeof topic!=='string'||!Object.hasOwn(topics,topic))topic='career';
 const canResume=p=>p.tp&&!p.bf&&local.some(x=>x.kind==='tp');
 const testPath=(k,p)=>paths[k]+(k==='bf'&&canResume(p)?'#temperament':'');
 const cta=(k,p,label)=>`<a class="btn" href="${testPath(k,p)}">${label||T.free} ${T.arrow}</a>`;
 const check=text=>`<label class="check"><input type="checkbox" required name="consent"><span>${text}</span></label>`;
 const consentLink=title=>'<a target="_blank" rel="noopener" href="../consent/#portrait">'+title+'</a>';
 const consent=text=>check(text+' '+consentLink(T.consentTitle));
 const scaleWidth=(k,v)=>k==='disc'?(v+24)*100/48:k==='career'?v*5:k==='at'?v/5:v;
 function details(x){
   const k=x.kind,unit={disc:T.diff,bf:T.percentiles,career:T.scales,tp:T.percentiles,at:T.means}[k];
   return `<div class="table"><small>${unit}</small>`+M.names[k].map((name,i)=>{
     const v=x.v[i],w=scaleWidth(k,v),origin=k==='disc'?50:0;
     return `<div class="scale ${k}"><div class="row"><span>${name}</span><bdi>${k==='at'?M.mean(v):v}</bdi></div>
     <div class="rail" aria-hidden="true"><i style="inset-inline-start:${Math.min(w,origin)}%;width:${Math.abs(w-origin)}%"></i></div></div>`;
   }).join('')+'</div>';
 }
 function chart(x){
   const a=x.v,k=x.kind;
   const start='<svg class="mini-chart" viewBox="0 0 84 44" aria-hidden="true">';
   if(k==='bf'){
     const shape=v=>v.map((r,i)=>[42+r*.21*Math.sin(2*Math.PI*i/5),23-r*.21*Math.cos(2*Math.PI*i/5)].join(',')).join(' ');
     return start+[100,65,35].map(v=>`<polygon points="${shape(Array(5).fill(v))}" stroke="#cfc6ed" fill="none"/>`).join('')+`<polygon points="${shape(a.slice(0,5))}" fill="#b397ec" stroke="#764eca" stroke-width="1.8" fill-opacity=".55"/></svg>`;
   }
   if(k==='tp')return start+`<path d="M5 22H79M42 3V41" stroke="#c2a977" stroke-dasharray="3 3"/><path d="M42 22H${6+a[0]*.72}V${41-a[1]*.38}" fill="none" stroke="#e49a25" stroke-width="2"/><circle cx="${6+a[0]*.72}" cy="${41-a[1]*.38}" r="5" fill="#e49a25"/></svg>`;
   const dx=72/a.length,colors=['#db6350','#edaa33','#4ea87d','#4878b8'];
   return start+a.map((v,i)=>{
     const h=Math.max(2,scaleWidth(k,v)*.38);
     return `<rect x="${6+i*dx+dx*.17}" y="${41-h}" width="${dx*.66}" height="${h}" rx="3" fill="${k==='disc'?colors[i]:'currentColor'}"/>`;
   }).join('')+'</svg>';
 }
 // Only send people to a checkout based on this browser's answers when the
 // saved test and the complete local result match. The account has totals only.
 function matchesLocal(x,data){
   const counts=x.discMost||savedFor(x)?.discMost;
   return x.kind!=='at'&&data.some(r=>r.kind===x.kind&&r.at===x.at&&sameValues(r.v,x.v)&&
     (!counts||sameValues(counts,r.discMost)));
 }
 function reportLink(x,primary=false){
   const k=x.kind,cls=primary?'btn disc-buy':'report-link';
   if(k==='tp')return '';
   const source={disc:'disc',bf:'bigfive',at:'attachment',career:'career'}[k];
   if(account?.orders.some(o=>o.source===source))return `<a class="${cls}" href="#reports">${icon('file',15)}${T.reports}</a>`;
   const target={disc:'../extended-report/?edition=standard#buy',bf:'../big-five/?edition=standard#last',career:'../career-test/#result'};
   const price='<bdi>'+esc(T.reportPrice)+'</bdi>';
   const text=primary?'<span>'+esc(T.disc.buy).replace('{price}',price)+'</span>':icon('file',15)+'<span>'+T.report+' · '+price+'</span>';
   if(matchesLocal(x,local))return `<a class="${cls}" data-checkout="${k}" href="${target[k]}">${text}</a>`;
   return button('info:'+k,text,primary?cls:'link report-link');
 }
 function reportInfo(k){
   const info={disc:'../services/#report-disc-standard',bf:'../services/#report-big-five-standard',at:'../attachment/report/',career:'../career-test/report/'};
   if(!Object.hasOwn(info,k))return;
   inside.innerHTML=`<h2 id="modalHeading">${M.titles[k]} · ${T.report}</h2><div class="stack"><p>${T.matchNeeded}</p>
   <a class="btn" href="${info[k]}">${T.report} · <bdi>${esc(T.reportPrice)}</bdi> ${T.arrow}</a>
   <a href="${paths[k]}">${T.again} ${T.arrow}</a></div>`;
   dialog.showModal();
 }
 function otherTests(){
   const list=document.createElement('div');
   list.className='other-tests';
   for(const a of document.querySelectorAll('.nav-list .nav-item')){
     if(!a.querySelector('.nav-i-iq,.nav-i-eq,.nav-i-types,.nav-i-socionics,.nav-i-anxiety,.nav-i-enneagram'))continue;
     const link=a.cloneNode(true);
     link.removeAttribute('aria-current');
     list.append(link);
   }
   return list.childElementCount?`<section class="panel more"><div class="row"><h2>${T.moreTests}</h2><a href="../tests/">${T.allTests} ${T.arrow}</a></div><small>${T.outside}</small>${list.outerHTML}</section>`:'';
 }
 function saveFile(blob,name){
   const link=document.createElement('a');
   link.href=URL.createObjectURL(blob);link.download=name;
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }
 function freeButton(x,action){
   const label=T.freeDownload+' · '+M.titles[x.kind]+' · '+date(x.at);
   return `<button type="button" class="link free-download" data-do="${esc(action)}" aria-label="${esc(label)}">${icon('download',17)}<span>${esc(T.freeDownload)}</span></button>`;
 }
 async function downloadFree(x,ctrl){
   if(!x)throw Error(T.freeError);
   const label=ctrl.querySelector('span');
   ctrl.disabled=true;label.textContent=T.freeWait;
   try{
     const {makePdf}=await import('./'+T.freeModule);
     const blob=await makePdf(M,T,x,date(x.at));
     const names={disc:'DISC',bf:'Big-Five',tp:'Temperament',career:'Career',at:'Attachment'};
     const finished=new Date(x.at);
     const stamp=new Date(x.at-finished.getTimezoneOffset()*60000).toISOString().slice(0,19).replace(/[T:]/g,'-');
     if(ctrl.isConnected)saveFile(blob,'Selfmio-'+names[x.kind]+'-'+T.lang+'-'+stamp+'.pdf');
   }catch{throw Error(T.freeError)}
   finally{ctrl.disabled=false;label.textContent=T.freeDownload}
 }
// The API stores the original IDs. Keep them stable when changing the artwork
// or the display order. Each SVG is also used in the 24 px navigation tab.
const avatars=(()=>{
 const names=T.settings.avatarNames;
 const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
 const disc=(fill,x,y,r)=>'<circle fill="'+fill+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
 const sky=fill=>path(fill,'M0 0H100V100H0Z');
 const peaks=sky('#bad6e6')+
   disc('#fff4ce',26,34,13)+
   path('#809fb9','M0 48 13 40 35 58 76 41 83 44 100 29V100H0Z')+
   path('#f7faf6','M0 81 30 47 37 44 55 18 61 24 74 47 81 49 100 74V100H0Z')+
   path('#6288a6','M0 81 30 47 37 44 55 18 41 50 52 41 46 61 62 47 81 70V100H0Z')+
   path('#294d70','M55 18 61 24 74 47 81 49 100 74V100H42L58 65 67 61 58 44 67 50 56 33 51 39Z')+
   path('#3d667e','M0 55 20 64 41 81 62 86 100 83V100H0Z')+
   path('#193850','M0 72 26 79 42 86 63 77 78 73 100 56V100H0Z');
 const dunes=sky('#f5d6ac')+
   disc('#fff7df',63,34,17)+
   path('#c67750','M0 41Q25 37 56 55L100 61V100H0Z')+
   path('#e8a365','M0 48C43 70 60 33 100 41V100H0Z')+
   path('#a54e36','M0 70C34 56 57 59 81 42Q62 59 61 66L100 73V100H0Z')+
   path('#ffd08a','M0 54C36 53 53 74 100 70V100H0Z')+
   path('#bd6240','M0 55Q26 57 42 70T100 84V100H0Z')+
   path('#763b34','M0 94C26 76 62 89 100 58V100H0Z');
 const pine=(x,y,h)=>{
   const half=Math.round(h/5);
   return 'M'+x+' '+y+'l-'+half+' '+h+'h'+(2*half)+'Z';
 };
 const forest=sky('#d3e2d6')+
   path('#99b7aa','M0 16Q17 18 38 38T100 55V100H0Z')+
   path('#719b8d','M0 68Q30 62 57 43T100 22V100H0Z')+
   path('#e9efdb','M0 59H100V100H0Z')+
   path('#467869',pine(11,28,40)+pine(38,42,23)+pine(50,49,15)+pine(81,31,34)+pine(92,22,44))+
   path('#467869','M0 55 59 64 0 70ZM100 54 62 64 100 69Z')+
   path('#85b7ab','M0 67 85 72 47 74 100 79V100H0Z')+
   path('#22544d',pine(25,15,56)+pine(13,40,30)+pine(33,50,21)+pine(75,41,34)+pine(90,27,48))+
   path('#22544d','M0 65 55 73 0 82ZM100 63 49 80 100 87Z')+
   path('#123c3c',pine(6,24,52)+pine(85,49,37))+
   path('#123c3c','M0 70 100 88V100H0ZM100 76 54 100H100Z');
 const city=sky('#acaac9')+
   path('#e1c4c0','M0 35H100V100H0Z')+
   path('#ffe0be','M0 47H100V100H0Z')+
   path('#777d9e','M0 44H11V61H20V36H34V69H55V53H73V29H84V48H100V100H0Z')+
   path('#414e74','M4 100V51H23V100M36 100V24L58 14V100M63 100V43L81 48V100')+
   path('#202e50','M0 62H13V100H0ZM23 100V51L30 55V100M49 100V18L58 14V100M73 100V46L81 48V100M85 100V56H100V100')+
   path('#ffdfa2','M40 31h5v4h-5ZM40 42h5v4h-5ZM40 62h5v4h-5ZM15 57h5v4h-5ZM66 53h4v4h-4ZM66 62h4v4h-4ZM87 63h5v4h-5Z')+
   path('#162540','M0 83H18V74H32V69H38V78H53V72H68V84H76V65H91V76H100V100H0Z');
 const sail=sky('#70b2ba')+
   path('#abd6d0','M0 48Q40 52 100 37V100H0Z')+
   path('#267b8a','M0 63H100V100H0Z')+
   path('#fdf9e9','M53 12Q33 28 22 61L53 56ZM57 29 78 61 57 58Z')+
   path('#d6e8df','M53 12Q38 36 37 59L22 61Z')+
   path('#16465b','M16 65Q50 68 84 64L72 75H26Z')+
   path('#72babc','M0 75 87 76 26 81 0 80Z')+
   path('#1a5e72','M0 79 70 88 100 81V100H0Z')+
   path('#fdf9e9','M29 79 64 78 48 81ZM40 85 60 84 51 87Z');
 const bridge=sky('#f4dcbc')+
   path('#d7ad8a','M0 44 22 52 36 62 67 53 100 36V100H0Z')+
   path('#849299','M0 54 27 66 64 62 100 49V100H0Z')+
   path('#446472','M0 72H100V100H0Z')+
   '<path stroke="#a14630" stroke-width="3" fill="none" d="M-5 56Q16 49 33 22Q55 74 84 39L102 52M19 41V60M48 46V66M61 52V67M73 49V67"/>'+
   path('#a14630','M27 86V17H33V86ZM38 86V22H43V86ZM33 25H39V30H33ZM33 40H39V45H33ZM81 75V34H86V75Z')+
   path('#713738','M33 17 36 20V86H33ZM43 22 45 24V86H43ZM0 55 100 66V70L0 63Z')+
   path('#a6b0a9','M12 78 59 80 15 82ZM56 74 100 75 71 77Z')+
   path('#253e51','M0 71 22 77 48 82 66 97 100 79V100H0Z');
 const lighthouse=sky('#233957')+
   disc('#f9eacf',31,23,2.4)+disc('#e6edf2',14,41,1.4)+disc('#e6edf2',76,18,1.5)+
   path('#476282','M0 59 20 55 40 65 70 59 100 49V100H0Z')+
   path('#f7d186','M60 33 0 28V54L60 39Z')+
   path('#162940','M0 70H100V100H0ZM51 31 61 22 71 31ZM54 32H68V42H54ZM50 40H72V45H50Z')+
   path('#fff2ce','M57 32H65V40H57ZM55 45H67L72 78H50Z')+
   path('#8799aa','M63 45H67L72 78H63Z')+
   path('#132238','M57 53H60V59H57ZM0 96 24 87 33 77 54 71 76 73 85 66 100 64V100H0Z')+
   path('#738ea9','M0 76 43 77 0 80ZM10 83H30L21 85Z');
 return {
   letters:{label:names.initials,art:''},
   bear:{label:names.peaks,art:peaks},
   fox:{label:names.dunes,art:dunes},
   raccoon:{label:names.forest,art:forest},
   owl:{label:names.city,art:city},
   cat:{label:names.sail,art:sail},
   rabbit:{label:names.bridge,art:bridge},
   panda:{label:names.lighthouse,art:lighthouse}
 };
})();
function portraitInitials(data){
 const initials=[data.first,data.last].map(s=>[...s.trim()][0]||'').join('').toLocaleUpperCase(T.lang).slice(0,4);
 const mark=initials?'<text x="50" y="64" text-anchor="middle" fill="#294674" style="font:600 39px var(--font-body)">'+esc(initials)+'</text>':
   '<circle cx="50" cy="36" r="15" fill="#506d94"/><path d="M22 80a28 26 0 0 1 56 0" fill="#506d94"/>';
 return '<circle cx="50" cy="50" r="50" fill="#dfe9f6"/>'+mark;
}
function portraitAvatar(key,data){
 const {art}=Object.hasOwn(avatars,key)?avatars[key]:avatars.letters;
 return '<svg viewBox="0 0 100 100" class="user-avatar" aria-hidden="true">'+(art||portraitInitials(data))+'</svg>';
}

   const hills='<svg class="snow" aria-hidden="true" viewBox="0 0 280 128" preserveAspectRatio="xMaxYMax slice">'+
     '<circle cx="209" cy="50" r="44" fill="#ffeed2" opacity=".6"/><circle cx="209" cy="50" r="33" fill="#ffe2a2"/><circle cx="209" cy="50" r="26" fill="#ffcd69"/>'+
     '<g fill="#fff" opacity=".89"><path d="M194 53q3-6 10-5q9-15 21-4q2-9 13-9q15 0 16 11q12-1 16 7Z"/><path d="M66 51q2-7 12-6q4-11 13-8q5-11 17-8q6 2 7 11q10-2 14 5q13 0 15 6Z"/></g>'+
     '<path d="M3 109 78 66 103 80 159 50 193 71 216 55 255 90 280 58V128H0Z" fill="#a2c3e8"/>'+
     '<path d="M43 120 108 69 121 65 155 26 164 30 180 56 195 62 234 110V128H43Z" fill="#6395d3"/>'+
     '<path d="M155 26 164 30 180 56 195 62 234 110 190 96 165 66 157 61 147 74Z" fill="#3c65a5"/>'+
     '<path d="M109 69 121 65 155 26 164 30 180 56 195 62 183 63 169 56 164 60 155 42 150 57 143 53 130 69 131 62Z" fill="#f3fbff"/>'+
     '<path d="M155 26V9" stroke="#304367" stroke-width="2"/><path d="M156 9Q164 6 169 10T183 11L178 15 182 18Q174 20 168 17T156 17Z" fill="#fa6647"/>'+
     '<path d="M0 128 67 86 98 88 122 73 160 94 204 91 257 66 280 70V128Z" fill="#3f8f94"/>'+
     '<path d="M93 128Q196 118 225 91L280 76V128Z" fill="#256875"/>'+
     Array.from({length:22},(_,i)=>'<path transform="translate('+(98+9*i)+' '+(121-1.6*i)+') scale('+(0.53+(i%5)*.11)+')" d="M0 0 -7 0 -3-9 -6-9 -2-18 -4-18 0-30 4-18 2-18 6-9 3-9 7 0Z" fill="'+(i%3?'#285873':'#234872')+'"/>').join('')+
     '<path d="M0 128 120 107 164 112 202 108 280 88V128Z" fill="#1e4669"/><path d="M204 128Q232 105 280 99V128Z" fill="#18375b"/>'+
     '<path d="M90 18q4-2 8 3q2-5 7-5m-34 11q5-1 8 3q2-5 6-5" fill="none" stroke="#4b7399" stroke-linecap="round" stroke-width="1.7"/></svg>';
// Inside mountPortrait. Keep drafts and names in memory only.
const S=T.settings;
const fullName=s=>s?[s.first,s.last].filter(Boolean).join(' '):'';
const langNames={ru:'Русский',en:'English',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',pl:'Polski',tr:'Türkçe',id:'Bahasa Indonesia',ja:'日本語',zh:'简体中文','zh-hant':'繁體中文',ar:'العربية'};
const originalTitle=document.title;
function focusSettings(){
 const link=root.querySelector('#preferences-title,.open-settings');
 const target=link?.getClientRects().length?link:root.querySelector('.sm-trail')?.shadowRoot?.querySelector('nav [data-a="settings"]');
 target?.focus({preventScroll:true});
}
function settingsEntry(){
 const s=account.preferences;
 const link=document.createElement('a');
 link.href='#settings';link.className='open-settings';
 link.innerHTML=portraitAvatar(s?.avatar||'letters',s||{first:'',last:''})+'<span>'+esc(S.title)+'</span>';
 root.querySelector('#auth-slot').replaceWith(link);
}
function openSettings(){
 const s=account.preferences;
 if(!s){msg(T.offline,true);return}
 viewKind='';
 document.title=S.title+' · Selfmio';
 const mail=['tips','news','offers'];
 const languages=Object.entries(langNames).map(([k,v])=>'<option value="'+k+'" lang="'+k+'"'+(s.language===k?' selected':'')+'>'+v+'</option>').join('');
 const choices=Object.entries(avatars).map(([id,option])=>{
   const label=esc(option.label);
   return '<label class="avatar-choice" title="'+label+'"><input type="radio" name="avatar" value="'+id+'" aria-label="'+label+'"'+(id===s.avatar?' checked':'')+'><span class="crop">'+portraitAvatar(id,s)+'</span><i>'+icon('check',12)+'</i></label>';
 }).join('');
 const fields=['first','last'].map(key=>'<label>'+esc(S[key])+'<input autocomplete="'+(key==='first'?'given-name':'family-name')+'" type="text" name="'+key+'" value="'+esc(s[key])+'" placeholder="'+esc(S.optional)+'" maxlength="60" dir="auto"></label>').join('');
 const priorities=Object.entries(topics).map(([id,[name,,pic]])=>'<button type="button" class="pref-focus" data-choice="'+id+'" aria-pressed="'+(s.focus===id)+'">'+icon(pic,17)+esc(name)+'</button>').join('');
 const toggles=mail.map(k=>'<label class="mail-option"><span class="pref-label"><strong>'+esc(S[k])+'</strong><small>'+esc(S[k+'Hint'])+'</small></span><input type="checkbox" name="'+k+'" role="switch"'+(s[k]?' checked':'')+' aria-label="'+esc(S[k])+'"><span aria-hidden="true" class="knob"></span></label>').join('');
 const opts=(arr,v)=>arr.map(([k,label])=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(label)+'</option>').join('');
 const tests=Object.entries(S.tests);
 const pick=s.kind||account.rows.find(x=>Object.hasOwn(S.tests,x.kind))?.kind||'disc';
 const intervals=[[0,S.none],[3,S.m3],[6,S.m6],[12,S.m12]];
 root.innerHTML=`<header class="pref-header"><a class="profile-back" href="#home">${icon('right',17)}${esc(T.title)}</a><span aria-hidden="true">/</span><h1 id="preferences-title" tabindex="-1">${esc(S.title)}</h1></header>
  <form id="preferences" class="ym-hide-content ym-disable-keys" autocomplete="off">
  <section class="panel identity" aria-label="${esc(S.title)}">
   <div class="id-head">${hills}<div class="badge-art"></div><div class="id-text"><h2 dir="auto"></h2><small>${icon('lock',14)}${address(account.email)}</small></div></div>
   <div class="id-content">
    <fieldset><legend>${esc(S.avatar)}</legend><div class="avatar-list">${choices}</div></fieldset>
    <div class="names">${fields}</div><small class="privacy-note">${esc(S.identity)}</small>
    <div class="pref-interest"><h2 id="my-priority">${esc(S.interests)}</h2><div class="priorities" role="group" aria-labelledby="my-priority">${priorities}</div><p class="recommendation" aria-live="polite"></p></div>
   </div>
  </section>
  <section class="panel emails" aria-labelledby="mail-title"><h2 id="mail-title">${esc(S.mail)}</h2>
   <div class="mail-list">${toggles}</div>
   <div class="mail-bottom"><label class="language-choice">${esc(S.language)}<select name="language" dir="auto">${languages}</select></label>
    <button type="button" class="link unsubscribe"></button>
    <div class="service-info">${icon('info',17)}<small>${esc(S.service)}</small></div>
   </div>
  </section>
  <section class="panel retake"><h2>${esc(S.reminder)}</h2>
   <label class="language-choice">${esc(S.delay)}<select name="months">${opts(intervals,s.months)}</select></label>
   <label class="language-choice" id="retake-test">${esc(S.choose)}<select name="kind">${opts(tests,pick)}</select></label>
   <small id="reminder-date" aria-live="polite"></small>
  </section>
  <section class="panel sessions"><h2>${esc(S.sessions)}</h2><div id="device-list" aria-live="polite"></div>
   <div class="session-actions"><button type="button" class="link" id="end-others" hidden>${esc(S.end)}</button><span id="sign-out"></span></div>
  </section>
  <div class="pref-actions"><small><span id="terms">${esc(S.terms)} </span>${consentLink(T.consentTitle)}</small><a class="cancel-pref" href="#home">${esc(S.cancel)}</a><button type="submit">${esc(S.save)}</button></div>
  </form>`;
 const form=root.querySelector('#preferences'),inputs=form.elements,find=k=>inputs.namedItem(k);
 form.querySelector('#sign-out').append(auth);
 const end=form.querySelector('#end-others'),list=form.querySelector('#device-list');
 function showDevices(r){
   if(!form.isConnected)return;
   list.innerHTML=r.devices.map(d=>'<div class="device"><span>'+esc((d.current?S.current:S.other)+(d.device?' · '+d.device:''))+'</span><small>'+esc(S.since)+' · <bdi>'+esc(new Date(d.since).toLocaleString(T.locale,{dateStyle:'short',timeStyle:'short'}))+'</bdi></small></div>').join('');
   end.hidden=r.devices.length<2;
 }
 api('devices').then(showDevices).catch(e=>{if(form.isConnected)list.textContent=T.offline});
 end.onclick=()=>run(async()=>{
   if(!confirm(S.end+'?'))return;
   const r=await api('signout-others');
   showDevices(r);msg(S.ended);
 });
 let focus=s.focus,undo=null;
 const readForm=()=>({
   first:find('first').value.trim().normalize('NFC'),last:find('last').value.trim().normalize('NFC'),
   avatar:find('avatar').value,focus,language:find('language').value,version:s.version,
   months:Number(find('months').value),kind:find('months').value==='0'?'':find('kind').value,
   ...Object.fromEntries(mail.map(k=>[k,find(k).checked]))
 });
 function preview(){
   const values=readForm();
   form.classList.toggle('has-changes',Object.keys(values).some(key=>s[key]!==values[key]));
   form.querySelector('.badge-art').innerHTML=portraitAvatar(values.avatar,values);
   form.querySelector('.id-text h2').textContent=fullName(values)||T.title;
   form.querySelector('input[value="letters"]+.crop').innerHTML=portraitAvatar('letters',values);
   const active=mail.some(k=>values[k])||!!values.months;
   const master=form.querySelector('.unsubscribe');
   master.disabled=!active&&!undo;
   master.textContent=active?S.stop:undo?S.undo:S.off;
   form.querySelector('#terms').hidden=!active;
   form.querySelector('#retake-test').hidden=!values.months;
   const due=form.querySelector('#reminder-date');
   due.hidden=!values.months;
   if(values.months){
     const dt=new Date(),day=dt.getDate();
     dt.setDate(1);dt.setMonth(dt.getMonth()+values.months+1);dt.setDate(0);dt.setDate(Math.min(day,dt.getDate()));
     due.textContent=date(values.months===s.months&&s.kind===values.kind?s.due:+dt);
   }
   for(const el of form.querySelectorAll('.pref-focus'))el.setAttribute('aria-pressed',el.dataset.choice===focus);
   const recommended=focus&&portraitRoute(M,account.rows,focus).next;
   const hint=form.querySelector('.recommendation');
   hint.hidden=!focus;
   hint.innerHTML=icon('flag',16)+'<span>'+esc(recommended?T.next+' · '+M.titles[recommended]:T.summit)+'</span>';
 }
 form.addEventListener('input',e=>{if(e.target.type==='checkbox'||e.target.name==='months')undo=null;preview()});
 form.addEventListener('change',preview);
 form.querySelector('.unsubscribe').onclick=()=>{
   if(undo){for(const k of mail)find(k).checked=undo[k];find('months').value=undo.months;undo=null}
   else{undo=readForm();for(const k of mail)find(k).checked=false;find('months').value=0}
   preview();
 };
 for(const btn of form.querySelectorAll('.pref-focus'))btn.onclick=()=>{focus=focus===btn.dataset.choice?'':btn.dataset.choice;preview()};
 form.onsubmit=e=>{
   e.preventDefault();
   run(async()=>{
     const preferences=readForm();
     const save=form.querySelector('button[type=submit]');
     msg('');save.disabled=true;
     try{
       const r=await api('settings',{preferences});
       if(!account)return;
       account.preferences=r.preferences;
       topic=r.preferences.focus||'career';
       if(form.isConnected){history.replaceState(null,'',location.pathname);render();window.scrollTo(0,0);msg(S.saved);focusSettings()}
       notifyTabs();
     }finally{save.disabled=false}
   });
 };
 preview();
}

 function render(){
   updateTopic=null;
   changeReport=null;
   viewKind='';
   local=read();
   const saved=account?.rows||[],rows=account?saved:local;
   const initial=portraitRoute(M,rows,topic);
   const {profile:p,next,path,count,left}=initial;
   const available=fresh(),canImport=available.length>0;
   const awaiting=k=>account&&!p[k]&&available.some(x=>x.kind===k);
   const primaryLogin=!canImport&&!account&&!sessionId;
   auth.className=primaryLogin?'':'link';
   auth.textContent=primaryLogin?T.mailLogin:account||sessionId?T.logout:T.login;
   document.title=originalTitle;
   if(account&&location.hash==='#settings'&&account.preferences){openSettings();return}
   const source=account?'':canImport?T.device:T.intro;
   const complete=count===5;
   const saveLabel=available.length===1&&available[0].chartFor?T.discSync:T.importLocal+' ('+available.length+')';
   const saveAction=canImport?button('save',account?saveLabel:T.saveLogin):'';
   const availableLink=k=>awaiting(k)?'#import':testPath(k,p);
   const stepLink=k=>p[k]?'#step-'+k:availableLink(k);
   const minutes=k=>T.minutes.replace('{n}',k==='bf'&&canResume(p)?9:durations[k]);
   const pills=Object.entries(topics).map(([k,[label,,glyph]])=>
     `<button data-do="topic:${k}" aria-pressed="${topic===k}" type="button">${icon(glyph,17)}${label}</button>`).join('');
   function recommendation({route,suggested,next}){
     const resume=suggested==='bf'&&canResume(p);
     const heading=suggested?T.next+' · '+M.titles[suggested]:M.routes[route].slice(1).map(k=>M.titles[k]).join(' + ');
     const pitch=suggested?(awaiting(suggested)?T.found:resume?T.continueTest:suggested===topic?topics[topic][3]:T.combineTests.replace('{test}',M.titles[topic])):M.hint(p,route);
     const action=suggested?(awaiting(suggested)?`<a class="btn" href="#import">${T.importLocal} ${T.arrow}</a>`:
       cta(suggested,p,resume?T.resume:T.free)+`<small class="duration">${icon('clock',16)}${minutes(suggested)}</small>`):
       `<a class="btn" href="#step-${topic}">${M.titles[topic]} ${T.arrow}</a>${reportLink(p[topic])}`;
     const continueRoute=!suggested&&next?
       `<a class="next-link" href="${availableLink(next)}">${awaiting(next)?T.importLocal:T.next} · ${M.titles[next]} ${T.arrow}</a>`:'';
     return `<div class="eyebrow">${icon(suggested?'spark':'check',17)}${heading}</div><h3>${topics[topic][1]}</h3>
       <p>${pitch}</p><div class="controls">${action}</div>${continueRoute}`;
   }
   function stepDetails(x){
     if(x.kind!=='disc')return details(x)+`<a class="again" href="${paths[x.kind]}">${T.again} ${T.arrow}</a>`;
     const counts=savedFor(x)?.discMost||(matchesLocal(x,local)&&local.find(r=>r.kind==='disc').discMost);
     const scores=discChartScores(x.v,counts);
     return portraitDisc(x,scores,M,T,journeyCopy,esc,icon)+
       `<div class="disc-actions"><a class="btn disc-retry" href="${paths.disc}#test">${esc(T.disc.again)}</a>${reportLink(x,true)}</div>`;
   }
   const methods=path.map((k,i)=>{
     const x=p[k],meta=x&&(x.derived?T.derived:date(x.at));
     return `<li class="step ${x?'done':k===next?'current':''} ${k}">
     <span class="node" aria-hidden="true">${x?icon('check',16):i+1}</span><div class="step-body">
     ${x?`<details id="step-${k}"><summary><span><strong>${M.titles[k]}</strong><small>${M.summary(x)}</small><small>${meta}</small></span>${chart(x)}${icon('right',17)}</summary>
       ${stepDetails(x)}</details>${reportLink(x)}`:
       `<a class="step-main" href="${availableLink(k)}"><span><strong>${M.titles[k]}</strong><small>${awaiting(k)?T.found:k==='bf'&&canResume(p)?T.resume:reasons[k]}</small></span><small class="duration">${awaiting(k)?T.importLocal:icon('clock',15)+minutes(k)}</small>${T.arrow}</a>`}
     </div></li>`;
   }).join('');
   const archive=saved.map(x=>records?.extra(x.kind)?records.archive(x,button):`<details id="entry-${esc(x.id)}" class="line"><summary>${M.titles[x.kind]} · ${date(x.at)}</summary>${details(x)}<div class="row">${freeButton(x,'archive:'+x.id)}${button('remove:'+esc(x.id),T.remove,'link danger')}</div></details>`).join('');
   const orders=account?.orders.map(o=>`<div class="line"><strong>${products[o.source]||T.report}</strong><small>${date(o.date)} · ${address(o.num)} · ${o.currency==='RUB'?money(o.amount):esc((o.amount/100)+' '+o.currency)}</small>
     ${o.until&&o.source==='anxiety'?button('workbook:'+esc(o.num),T.anxietyOpen,'link'):''}${o.until?button('file:'+esc(o.num),T.download+' '+date(o.until),'link') :'<small>'+T.checkMail+'</small>'}</div>`).join('');
   const extra={};
   for(const x of rows)if(records?.extra(x.kind)&&(!extra[x.kind]||extra[x.kind].at<x.at))extra[x.kind]=x;
   const combined={...p,...extra};
   const resultName=k=>records?.extra(k)?records.title(k):M.titles[k];
   const freeRows=Object.values(combined).sort((a,b)=>b.at-a.at).map(x=>{
     const k=x.kind,meta=`<strong>${esc(resultName(k))}</strong><small>${date(x.at)}${x.derived?' · '+T.derived:''}</small>`;
     return `<div class="free-row">
       <a class="report-open" href="#result-${k}"><span>${meta}</span><span>${esc(T.j.open)} ${icon('right',16)}</span></a>
       ${p[k]?freeButton(x,'free:'+k):''}</div>`;
   }).join('');
   const freeGroup=`<div class="report-group"><h3>${T.freeReports}</h3>
     ${freeRows||'<p>'+(account&&canImport?T.found:T.freeEmpty)+'</p>'}${account&&canImport?'<a href="#import">'+T.importLocal+' '+T.arrow+'</a>':''}</div>`;
   const paidGroup=`<div class="report-group"><h3>${T.purchases}</h3>
     ${orders||'<p>'+(account?T.emptyReports:T.orderEmail)+'</p>'}
     ${orders?'<small>'+T.retention+'</small>':''}
     ${button(account?'refresh':'login',account?T.refresh:T.findReports,'link')}</div>`;
   const reports=`<section class="panel" id="reports" tabindex="-1"><h2>${T.reports}</h2>
     ${orders?paidGroup+freeGroup:freeGroup+paidGroup}</section>`;
   const leftLabel=T.lang==='ru'?(left===1?'Остался 1 тест':'Осталось '+left+' теста'):T.remaining.replace('{n}',left);
   root.innerHTML=`<div class="page-title row"><h1>${T.journey}</h1>
   <div class="shortcuts"><a href="#reports">${icon('folder',18)}${T.j?.reports||T.reports}</a><span id="auth-slot"></span></div></div>
   ${!account||canImport?`<div id="import" class="row account-info" tabindex="-1"><div class="source">${source}${canImport?'<span>'+T.found+'</span>':''}</div>${saveAction}</div>`:''}
   <div class="route-layout">
   <section class="trip panel"><div class="trip-head"><div class="gauge" style="--pct:${20*count}%"><strong dir="ltr">${count*20}%</strong></div>
   <div><h2>${complete?T.summit:leftLabel}</h2><a class="ring" href="#methods">${T.filled.replace('{n}',count)}${icon('info',16)}</a></div>
   ${count?`<button type="button" class="replay" data-do="replay" title="${esc(T.replay)}" aria-label="${esc(T.replay)}">${icon('replay',20)}</button>`:''}</div>${trail.draw(path,count,stepLink)}</section>
   <section class="panel choose-topic"><h2>${T.interests}</h2><div class="pills" role="group" aria-label="${esc(T.interests)}">${pills}</div>
   <div class="topic-info" aria-live="polite">${recommendation(initial)}</div></section>
   ${premium(complete)}
   <section class="timeline panel" id="methods" tabindex="-1"><div class="row"><h2>${T.myTests}</h2><a href="../tests/">${T.allTests} ${T.arrow}</a></div>
   <ol>${methods}</ol><small>${T.overlap}</small></section></div>
   <div class="library${account?' signed-in':''}">${reports}${account?'<section class="panel" id="history" tabindex="-1"><h2>'+T.history+' · '+saved.length+'</h2><small>'+T.historyInfo+'</small>'+archive+button('erase',T.erase,'link danger')+'</section>':''}</div>
   ${otherTests()}`;
   if(account)settingsEntry();
   else root.querySelector('#auth-slot').append(auth);
   const profile=root.querySelector('#step-disc #resultProfile');
   if(profile){
     bindDiscLines(profile);
     profile.querySelector('#sitGraph').onclick=()=>{
       const note=profile.querySelector('.series.l1')?'':'<p>'+esc(T.discNetOnly)+'</p>';
       inside.innerHTML='<h2 id="modalHeading">'+esc(T.disc.display.how)+'</h2>'+note+'<p>'+T.disc.ui['report.howto']+'</p>';
       dialog.showModal();
     };
   }
   // Keep the tapped controls mounted. Replacing the whole page can scroll
   // mobile Safari when it tries to restore focus on the new button.
   const chooser=root.querySelector('.choose-topic');
   let syncRoute;
   updateTopic=()=>{
     const state=portraitRoute(M,rows,topic);
     for(const btn of chooser.querySelectorAll('.pills button'))btn.setAttribute('aria-pressed',btn.dataset.do==='topic:'+topic);
     chooser.querySelector('.topic-info').innerHTML=recommendation(state);
     if(syncRoute)return syncRoute(state);
     // Keep the basic timeline in sync if the interactive map did not load.
     const list=root.querySelector('.timeline ol');
     state.path.forEach((k,i)=>{
       if(p[k])return;
       const step=list.querySelector('.step.'+k);
       step.classList.toggle('current',k===state.next);
       step.querySelector('.node').textContent=i+1;
       list.append(step);
     });
     root.querySelector('.trip .map').outerHTML=trail.draw(state.path,count,stepLink);
     trail.climb(count,count);
   };
// Runs in mountPortrait.render. Reuse the account's own data, chart bindings,
// import consent, orders and downloads. The original timeline is the fallback.
if(window.smAccount){
 const J=T.j,layout=root.querySelector('.route-layout');
 const methodsPanel=layout.querySelector('#methods'),rec=layout.querySelector('.choose-topic');
 const full=layout.querySelector('#full'),library=root.querySelector('.library');
 let map=document.createElement('div');
 map.className='sm-trail';
 const ordered=k=>account?.orders.some(o=>o.source===({disc:'disc',bf:'bigfive',career:'career',at:'attachment'})[k]);
 const localPath=x=>{
  const target={disc:'../#last',bf:'../big-five/#last',tp:'../temperament/#result',career:'../career-test/#result'}[x.kind];
  return target&&!x.derived&&matchesLocal(x,local)?target:'';
 };
 const reveal=(id,k)=>{
  if(Object.hasOwn(combined,k)){
   location.hash='result-'+k;
   return true;
  }
  if(awaiting(k)){location.hash='import';return true}
  return false;
 };
 const settings=account?.preferences;
 const mapOptions={
  settingsAvatar:settings&&(settings.avatar!=='letters'||fullName(settings))?portraitAvatar(settings.avatar,settings):null,
  onSettings(){
   location.hash='settings';
   if(!account)login();
  },
  preferred:account?.preferences?.focus?next:null,profile:combined,historyRows:rows,openSaved:reveal,
  paidKinds:account?.orders.filter(o=>o.until).map(o=>o.source)||[]};
 let setReports=window.smAccount(map,mapOptions);
 if(map.dataset.ready){
  lastCount=count;
  const title=root.querySelector('.page-title'),info=root.querySelector('#import');
  title.querySelector('h1').textContent=T.title;
  if(account)title.querySelector('.shortcuts').insertAdjacentHTML('afterbegin','<a href="#history">'+icon('history',17)+esc(T.history)+'</a>');
  // Keep the original DISC graph and its bound controls when the timeline becomes a list.
  const graph=document.createElement('div');
  if(p.disc){
   const original=methodsPanel.querySelector('#step-disc');
   graph.id='step-disc';
   original.querySelector('summary').remove();
   graph.append(...original.childNodes);
  }
  function reading(x){
   // Older records may have totals only. Never invent answer pairs, a checkout
   // code or a hidden curve. Encrypted records use their dedicated unlock flow.
   const k=x.kind;
   const panel=document.createElement('section');
   panel.className='sm-current panel';
   panel.innerHTML='<div class="sm-details-head">'+date(x.at)+(x.derived?' · '+esc(T.derived):'')+'</div>';
   if(records.extra(k)){
    const href=window.smTestPaths?.[k];
    panel.insertAdjacentHTML('beforeend',records.show(x)+(href?'<a href="'+esc(href)+'">'+esc(T.again)+' '+T.arrow+'</a>':''));
   }else{
    const report=freeReading(M,T,x,journeyCopy);
    if(k==='disc'){
     panel.append(graph);
     const key=M.discKey(x.v);
     if(key&&!ordered(k)){
      const net=Object.fromEntries([...'DISC'].map((letter,i)=>[letter,x.v[i]]));
      const scores=discChartScores(x.v,savedFor(x)?.discMost);
      panel.insertAdjacentHTML('beforeend','<section class="dp-preview"></section>');
      discPages.attach(panel,{net,...scores},{key,p:key[0],s:key[1]},T.reader,null,false,x.at);
     }
    }else{
     panel.insertAdjacentHTML('beforeend','<h2>'+esc(report.title)+'</h2><p class="sm-lead">'+esc(report.intro)+'</p>'+
      details(x)+'<div class="sm-bar">'+reportLink(x)+'<a href="'+paths[k]+'">'+esc(T.again)+' '+T.arrow+'</a></div>');
    }
    const jump=localPath(x);
    const related=k==='disc'?'<a href="../pair/">'+esc(J.paidPair)+'</a><a href="../business/team/">'+esc(J.team)+'</a>':
     k==='bf'?'<a href="../big-five/duo/">'+esc(J.duo)+'</a><a href="../big-five/development-plan/">'+esc(J.plan)+'</a>':'';
    panel.insertAdjacentHTML('beforeend','<div class="sm-bar">'+freeButton(x,'free:'+k)+
     (jump?'<a data-checkout="'+k+'" href="'+jump+'">'+esc(T.resultPage)+' '+T.arrow+'</a>':'')+'</div>'+
     report.sections.map(([head,...lines])=>'<section class="sm-reading"><h3>'+esc(head)+'</h3>'+lines.map(s=>'<p>'+esc(s)+'</p>').join('')+'</section>').join('')+
     (report.note?'<small>'+esc(report.note)+'</small>':'')+'<div class="sm-links">'+related+'</div>');
   }
   return panel;
  }
  const done=path.filter(k=>p[k]).concat(Object.keys(extra));
  const resultRows=done.map(k=>{
   const x=combined[k],extended=records.extra(k);
   const meta=x.derived?T.derived:date(x.at);
   const lead=extended?'':freeReading(M,T,x,journeyCopy).title;
   const glyph=extended?icon(k==='anxiety'?'lock':'check',21):chart(x);
   return '<a class="sm-result-row" href="#result-'+k+'">'+
    '<span class="sm-glyph">'+glyph+'</span><span class="sm-label"><strong>'+esc(resultName(k))+'</strong> <small>'+esc(meta)+'</small>'+
    (lead?'<span>'+esc(lead)+'</span>':'')+'</span>'+(ordered(k)?icon('file',16):'')+'<b>'+esc(J.open)+'</b>'+icon('right',16)+'</a>';
  }).join('');
  function remaining(order){
   const keys=order.filter(k=>!p[k]);
   if(!count)keys.sort((a,b)=>Number(b==='disc')-Number(a==='disc'));
   return keys;
  }
  const pending=remaining(path);
  const pendingRows=pending.map(k=>{
   const hint=awaiting(k)?T.found:k==='bf'&&canResume(p)?T.resume:reasons[k];
   return '<a class="sm-result-row sm-pending" href="'+availableLink(k)+'"><span class="sm-glyph">'+icon(k==='at'?'heart':k==='career'?'job':k==='disc'?'disc':'flag',20)+'</span>'+
    '<span class="sm-label"><strong>'+esc(resultName(k))+'</strong><span>'+esc(hint)+'</span></span>'+
    '<small class="duration">'+(awaiting(k)?esc(T.importLocal):icon('clock',14)+esc(minutes(k)))+'</small>'+icon('right',16)+'</a>';
  }).join('');
  const progress=count+J.sep+'5';
  const headingText=T.lang==='ru'&&done.length?'Мои результаты':T.myTests;
  methodsPanel.className='panel sm-results';
  methodsPanel.innerHTML='<div class="row"><h2>'+esc(headingText)+'</h2><small title="'+esc(T.full)+'">'+progress+'</small></div><div>'+resultRows+
   (done.length&&pendingRows?'<h3 class="sm-remaining">'+esc(T.lang==='ru'?'Осталось пройти':leftLabel)+'</h3>':'')+pendingRows+'</div>'+
   '<small>'+esc(T.overlap)+'</small>';
  function linkResults(){
   for(const a of rec.querySelectorAll('a[href^="#step-"]')){
    const k=a.hash.slice(6);
    if(combined[k])a.href='#result-'+k;
   }
  }
  linkResults();
  const pendingLinks=new Map(Array.from(methodsPanel.querySelectorAll('.sm-pending'),(a,i)=>[pending[i],a]));
  syncRoute=state=>{
   linkResults();
   const order=remaining(state.path);
   const list=methodsPanel.querySelector('.sm-pending')?.parentElement;
   if(list)list.append(...order.map(k=>pendingLinks.get(k)));
   if(!settings?.focus||state.next===mapOptions.preferred)return;
   const replacement=document.createElement('div');
   replacement.className='sm-trail';
   mapOptions.preferred=state.next;
   const updateMap=window.smAccount(replacement,mapOptions);
   if(replacement.dataset.ready){
    // Let WebKit resolve the reordered rows before swapping the map above them.
    // Otherwise its scroll anchor can jump by the full height of the map.
    void map.offsetHeight;
    map.replaceWith(replacement);
    map=replacement;
    setReports=updateMap;
   }
  };
  full.querySelector('h2').insertAdjacentHTML('afterend','<div class="sm-progress"><small>'+esc(T.filled.replace('{n}',count))+'</small><div aria-hidden="true">'+
   [1,2,3,4,5].map(i=>'<i'+(i<=count?' class="filled"':'')+'></i>').join('')+'</div></div>');
  {
   const todo=pending.filter(k=>k!=='tp'),owned=account?.owned;
   const time=todo.reduce((n,k)=>n+(k==='bf'&&canResume(p)?9:durations[k]),0);
   const labels={"savedAll":"Les quatre résultats sont enregistrés","left":"Encore {n} min environ","catalog":"Découvrez comment votre façon de communiquer influe sur votre travail, vos négociations et vos relations. Avec des exemples de formulations et un programme de quatre semaines.","credit":"Le montant des rapports individuels éligibles réglés en roubles avec la même adresse e-mail est déduit du prix."};
   const hint=owned?T.owned:complete?(account?labels.savedAll:T.saveLogin):
     todo.some(awaiting)?T.found:count?labels.left.replace('{n}',time):labels.catalog;
   const parts={progress:full.querySelector('.sm-progress').outerHTML,hint:esc(hint),
     line:full.querySelector('.line')?.outerHTML||'',
     action:owned?full.querySelector('a[href="#reports"]').outerHTML:full.querySelector('[data-do]')?.outerHTML||'',
     note:esc(owned?T.retention:account?T.creditRule:labels.credit)};
   full.classList.add('pfAccount');
   full.innerHTML="<div class=\"pfLabel\"><svg class=\"ic ic-layers\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5\"/></svg> 4 tests · PDF de 10 pages en russe</div><h2>Profil de personnalité complet</h2>{{progress}}<a class=\"pfPreview\" href=\"../full-portrait/#sample\"><span class=\"pfSmallFan\"><img alt=\"\" loading=\"lazy\" src=\"../full-portrait/preview-08.webp\"><img alt=\"\" loading=\"lazy\" src=\"../full-portrait/preview-10.webp\"><img alt=\"\" loading=\"lazy\" src=\"../full-portrait/preview-04.webp\"></span><span>Feuilleter l’exemple <svg class=\"ic ic-up\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 18 18 6M6 6h12v12\"/></svg></span></a><p>{{hint}}</p>{{line}}<a class=\"pfMain\" href=\"../full-portrait/\">Découvrir le profil <svg class=\"ic ic-go\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 12h16m-7-7 7 7-7 7\"/></svg></a>{{action}}<small>{{note}}</small>".replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]);
  }

  const main=document.createElement('div'),side=document.createElement('div');
  main.className='sm-main';side.className='sm-main sm-summary';
  main.append(methodsPanel);
  if(canImport){
   info.classList.add('sm-import');
   if(account)main.prepend(info);
   else main.append(info);
  }
  main.append(rec);
  side.append(full);
  // Keep history in the summary column so it cannot move the results list.
  if(account)side.append(library.querySelector('#history'));
  const reportList=library.querySelector('#reports');
  reportList.querySelector('h2').remove();
  library.remove();
  layout.before(map);
  layout.classList.add('sm-dashboard');
  layout.replaceChildren(main,side);
  root.querySelector('.more')?.remove();

  // Keep the route mounted so returning also preserves open history entries,
  // the selected topic, and the map position. Only test kinds go in the URL.
  const screen=document.createElement('section');
  screen.className='report-screen';
  let listScroll=0,origin;
  changeReport=(initial=false)=>{
   const hash=location.hash,kind=hash.match(/^#result-([a-z]+)$/)?.[1];
   const item=kind&&Object.hasOwn(combined,kind)?combined[kind]:null;
   const active=hash==='#reports'||!!kind;
   if(!viewKind&&active&&!initial){
    routeScroll=window.scrollY;
    origin=document.activeElement;
    listScroll=0;
   }
   if(viewKind==='reports')listScroll=window.scrollY;
   if(viewKind){
    document.querySelectorAll('.dp-reader').forEach(el=>{el.close();el.remove()});
    if(dialog.open)dialog.close();
   }
   viewKind=active?item?.kind||'reports':'';
   title.hidden=layout.hidden=active;
   if(info&&!canImport)info.hidden=active;
   setReports(active);
   if(!active){
    screen.remove();
    document.title=originalTitle;
    const target=['#history','#methods','#import','#full'].includes(hash)&&root.querySelector(hash);
    if(target)target.scrollIntoView({block:'start'});
    else{
     if(origin?.isConnected)origin.focus({preventScroll:true});
     window.scrollTo({top:routeScroll,behavior:'instant'});
    }
    return;
   }
   const heading=item?resultName(item.kind):T.reports;
   const back=item?'#reports':'#home';
   document.title=heading+' · '+T.title+' · Selfmio';
   screen.innerHTML='<header class="pref-header"><a class="profile-back" href="'+back+'">'+icon('right',17)+
    esc(item?T.allReports:J.route)+'</a><span aria-hidden="true">/</span><h1 tabindex="-1">'+esc(heading)+'</h1>'+
    (item?'<a class="report-route" href="#home">'+icon('flag',17)+esc(J.route)+'</a>':'')+'</header>';
   screen.append(item?reading(item):reportList);
   if(!screen.isConnected)layout.before(screen);
   if(!initial)screen.querySelector('h1').focus({preventScroll:true});
   window.scrollTo({top:item?0:listScroll,behavior:'instant'});
  };
  if(location.hash==='#reports'||/^#result-[a-z]+$/.test(location.hash))changeReport(true);
  return;
 }
}

   // Only animate new progress. Replay from base camp is a separate action.
   // Without the journey script the original timeline is the result viewer.
   for(const link of root.querySelectorAll('.report-open')){
     const k=link.hash.slice(8);
     if(p[k])link.href='#step-'+k;
     else link.closest('.free-row').remove();
   }
   const lastStep=path[count-1],recent=lastStep&&Date.now()-p[lastStep].at<15*60*1000;
   const arrival=recent?(lastStep==='tp'&&p.tp.derived?2:1):0;
   trail.climb(lastCount??Math.max(0,count-arrival),count);
   lastCount=count;
 }

 function premium(complete){
   const price=account?.due??M.price;
   return `<section id="full" class="panel premium"><div class="eyebrow">${icon('flag',17)}${T.goal}</div><h2>${T.full}</h2><small>${T.pages}</small>
   <p>${T.pitchPdf}</p>
   <a href="${T.sampleUrl}" target="_blank" rel="noopener" hreflang="ru">${T.sample} ${T.arrow}</a>
   ${account?.owned?'<a href="#reports">'+T.owned+' '+T.arrow+'</a>':`
   <div class="line"><div class="row"><span>${T.price}</span><b>${money(M.price)}</b></div>
   ${account?'<div class="row"><span>'+T.credited+'</span><b>'+(account.credit?'− ':'')+money(account.credit)+'</b></div><div class="row"><b>'+T.due+'</b><span class="sum">'+money(price)+'</span></div>':''}</div>
   <small>${T.creditRule}</small>
   ${!account?button('login',T.calc):complete?button('purchase',price?T.checkout+' '+money(price):T.noCharge):'<p class="small">'+T.needAll+'</p>'}`}
   </section>`;
 }
 function modal(title,body,ok,action,help=''){
   const submit='<button type="submit">'+ok+'</button>';
   const actions=help?'<div class="login-actions">'+submit+help+'</div>':submit;
   inside.innerHTML='<h2 id="modalHeading">'+title+'</h2><form>'+body+actions+'</form>';
   $('#err').textContent='';
   inside.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;run(()=>action(new FormData(f)))};
   if(!dialog.open)dialog.showModal();
   inside.querySelector('input,button')?.focus();
 }
 async function finishLogin(out,save=false){
   visit('login');
   sessionId=out.sessionId;clearLegacy();dialog.close();
   try{await refresh()}catch(e){
     if(e.code==='login')throw Error(T.cookie);
     throw e;
   }
   notifyTabs();
   if(save&&fresh().length)importPanel();
 }
 async function openEmail(ticket){
   // A passive preview or prerender should not spend a one-time link.
   if(window.top!==window.self)throw Error(errors.link);
   while(document.visibilityState!=='visible'){
     await new Promise(resolve=>document.addEventListener('visibilitychange',resolve,{once:true}));
   }
   let out;
   try{
     if(!/^[a-f0-9]{64}$/.test(ticket))throw Error(errors.link);
     out=await api('link',{ticket});
   }catch(e){
     await refresh();
     if(e.code!=='switchAccount'||!account)throw e;
     return modal(T.switchQ,`<p>${address(account.email)} · ${T.wrongAccount}</p>`,
       T.switchTo,async()=>finishLogin(await api('link',{ticket,switchAccount:true})));
   }
   await finishLogin(out);
 }
 function helpLink(id,title){
   return `<a href="../help/#${id}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>`;
 }
 // A mobile keyboard can shrink and pan the visual viewport without resizing the page.
 const viewport=window.visualViewport;
 function fitLogin(event){
   if(!viewport||!dialog.open)return;
   const fields=inside.querySelector('.login-fields');
   if(!fields)return;
   dialog.style.setProperty('--login-height',viewport.height+'px');
   dialog.style.setProperty('--login-top',viewport.offsetTop+'px');
   fields.classList.toggle('compact',viewport.height<360);
   // On short screens scroll the introduction up to keep the focused field and consent together.
   if(event?.type!=='scroll'&&document.activeElement===fields.querySelector('input')){
     fields.scrollTop=fields.querySelector('label').offsetTop-fields.firstElementChild.offsetTop;
   }
 }
 viewport?.addEventListener('resize',fitLogin);
 viewport?.addEventListener('scroll',fitLogin);
 function login(save=false){
   modal(T.mailLogin,`<div class="login-fields"><p>${T.send}</p>
    <label>${T.email}<input type="email" name="email" dir="ltr" maxlength="64" autocomplete="email" required></label>
    ${check(T.consentLogin.replace(/\[([^\]]+)\]/,(_,text)=>consentLink(text)))}
    </div>`,T.getLink,async f=>{
      const email=f.get('email').trim(),r=await api('request',{email,consent:true});
      if(!dialog.open)return;
      // The previous API omits digits while the site and API roll out separately.
      const digits=r.digits===4?4:8;
      modal(T.inbox,`<p>${address(email)}</p><p>${T.codeHint}</p>
        <label>${T.code}<input dir="ltr" name="code" inputmode="numeric" pattern="[0-9]{${digits}}" maxlength="${digits}" autocomplete="one-time-code" required></label>
        ${button('login',T.resend,'link')}${helpLink('code',T.helpLogin)}`,T.login,async g=>{
        await finishLogin(await api('verify',{id:r.id,code:g.get('code')}),save);
      });
   },helpLink('code',T.codeHelp));
   fitLogin();
 }
 function importPanel(){
   if(!account)return login(true);
   const options=fresh();
   if(!options.length)return msg(T.saved);
   const fields=records?records.options(options,M):options.map((x,i)=>`<label class="check"><input type="checkbox" name="kind" value="${i}"><span>${M.titles[x.kind]} · ${date(x.at)}<br><small>${M.summary(x)}</small></span></label>`).join('');
   modal(T.saveTitle,`<p>${T.choose}</p>
   ${fields}
   ${consent(T.consentSave)}
   <small>${address(account.email)}</small>`,T.save,async f=>{
     const items=f.getAll('kind').map(i=>options[i]);
     if(!items.length)throw Error(T.select);
     const payload=records?await records.prepare(items,f,account.email):{items};
     if(!dialog.open)return;
     account=await api('save',{...payload,consent:true});
     if(records&&items.some(x=>x.kind==='anxiety'))try{sessionStorage.removeItem(records.key('anxiety'))}catch{}
     if(items.some(x=>x.kind==='at'))try{sessionStorage.removeItem(pendingAt)}catch{}
     dialog.close();render();msg(T.saved);
   });
   records?.setup(inside);
 }
 function purchase(){
   const {due,email,credit,snapshot}=account;
   modal(T.full,`<p>${T.pages}. ${T.snapshot}</p>
    <small>${T.delivery} ${address(email)}</small>
    <label>${T.name}<input name="name" value="${esc(fullName(account.preferences))}" dir="auto" maxlength="60" required autocomplete="given-name"></label>
    ${helpLink('payment',T.helpOrder)}<div>${T.price} ${money(M.price)} · ${T.credited} ${money(credit)}<br><b>${T.due} ${money(due)}</b></div>
    ${consent(T.consentBuy)}
    ${check(T.accept+' <a href="../offer/#portrait" target="_blank" rel="noopener">'+T.offer+'</a>')}`,due?T.pay+' '+money(due):T.noCharge,async f=>{
      const r=await api('order',{name:f.get('name'),consent:true,due,snapshot});
      if(r.url&&new URL(r.url).protocol==='https:'){location.assign(r.url);return}
      if(!r.covered)throw Error(T.bank);
      dialog.close();
      history.replaceState(null,'','#reports');
      await refresh();msg(T.preparing);poll(0);
   });
 }
 // This view never assumes a guest session and never reads a cached account.
 // Keep private, password-protected entries out of the preview.
 function previewDevice(){
   const status=root.querySelector('#connecting');
   if(!status||location.hash&&location.hash!=='#home')return;
   const panel=document.createElement('section');
   panel.id='device-preview';
   panel.className='panel';
   const rows=read().filter(x=>x.kind!=='anxiety').map(x=>{
     const extra=records?.extra(x.kind);
     const name=extra?records.title(x.kind):M.titles[x.kind];
     const summary=extra?records.show(x):chart(x)+'<p>'+esc(M.summary(x))+'</p>';
     return '<details class="line"><summary>'+esc(name)+' · '+esc(date(x.at))+'</summary><div>'+summary+'</div></details>';
   }).join('');
   panel.innerHTML=(rows?'<h2>'+esc(T.device)+'</h2>'+rows:'')+
     '<div class="row"><a class="btn" href="../tests/">'+esc(T.allTests)+'</a><small role="status">'+esc(T.loading)+'</small></div>';
   status.replaceWith(panel);
 }
 async function initialSession(){
   // WebKit can reject with AbortError on timeout. Check our own signal.
   const deadline=AbortSignal.timeout(2200);
   try{return await api('me',{},deadline)}
   catch(error){
     if(!deadline.aborted||!root.hasChildNodes())throw error;
     return api('me',{},AbortSignal.timeout(7800));
   }
 }
 async function refresh(initial=false){
   const legacy=!sessionId&&get(session,true);
   // Migrating an old token, following a login link and returning from payment
   // must remain single requests, as must every operation that changes data.
   const result=initial&&!legacy&&!sessionId?await initialSession():await api('me',legacy?{legacy}:{});
   if(initial&&!root.hasChildNodes())return;
   clearLegacy();
   sessionId=result.sessionId||'';
   account=result.guest?null:result;
   if(account){visit('signed');topic=account.preferences?.focus||topic}
   try{if(account)localStorage.setItem('selfmio.resume','1');else localStorage.removeItem('selfmio.resume')}catch{}
   render();
 }
 function poll(i){
   if(i>10||!sessionId||account?.orders.some(x=>x.source==='portrait'&&x.until))return;
   setTimeout(async()=>{
     if(!sessionId||dialog.open)return;
     if(!busy&&!root.querySelector('#preferences'))await run(refresh);
     if(account?.orders.some(x=>x.source==='portrait'&&x.until)){msg(T.readyPdf);return}
     poll(i+1);
   },5000);
 }
 async function run(fn){
   if(busy)return;
   busy=true;auth.disabled=true;
   const submit=inside.querySelector('button[type=submit]');
   if(submit)submit.disabled=true;
   $('#err').textContent='';
   try{await fn()}
   catch(e){
     const reason=e instanceof TypeError||e.name==='TimeoutError'||e.name==='AbortError'?T.offline:e.message;
     if(dialog.open)$('#err').textContent=reason;else msg(reason,true);
   }finally{busy=false;auth.disabled=false;if(submit)submit.disabled=false}
 }
 dialog.addEventListener('close',()=>{if(!dialog.open&&records)inside.replaceChildren()});
 $('#close').onclick=()=>dialog.close();
 auth.onclick=()=>run(async()=>{
   if(!account&&!sessionId)return login();
   await api('logout');history.replaceState(null,'',location.pathname);forget();notifyTabs();render();msg(T.signedOut);
 });
 // Another tab can replace the last test after this page was rendered.
 function verifyCheckout(event){
   const link=event.target.closest('a[data-checkout]');
   if(!link)return;
   const k=link.dataset.checkout,x=local.find(row=>row.kind===k);
   if(x&&matchesLocal(x,read()))return;
   event.preventDefault();
   run(()=>reportInfo(k));
 }
 function openStep(result){
   result.open=true;
   result.querySelector('summary').focus({preventScroll:true});
   result.scrollIntoView({block:result.id==='step-disc'?'start':'nearest'});
 }
 document.addEventListener('click',verifyCheckout);
 document.addEventListener('auxclick',verifyCheckout);
 document.addEventListener('click',event=>{
   const target=event.target.closest('#profile a[href^="#step-"]');
   if(target){
     const result=document.getElementById(target.hash.slice(1));
     if(result){
       event.preventDefault();openStep(result);
     }
     return;
   }
   const ctrl=event.target.closest('[data-do]');if(!ctrl)return;
   const [action,id]=ctrl.dataset.do.split(':');
   run(async()=>{
     if(action==='topic'&&updateTopic&&id!==topic&&Object.hasOwn(topics,id)){
       topic=id;
       try{sessionStorage.setItem(topicKey,JSON.stringify(topic))}catch{}
       updateTopic();
     }
     if(action==='replay')trail.climb(0,lastCount);
     if(action==='unlock'&&records&&account)records.unlock(account.rows.find(r=>r.id===id),account.email,modal,inside);
     if(action==='info')reportInfo(id);
     if(action==='login')login();
     if(action==='save')importPanel();
     if(action==='purchase')purchase();
     if(action==='refresh'){await refresh();msg(T.refreshed)}
     if(action==='workbook'){
       const order=account.orders.find(o=>o.num===id&&o.source==='anxiety'&&o.until);
       if(!order||!/^[a-z]{2}(-hant)?$/.test(order.lang))return;
       sessionStorage.setItem('selfmio.workbook.open',JSON.stringify({sessionId,num:id}));
       location.assign('/'+(order.lang==='en'?'':order.lang+'/')+'anxiety/#workbook');
       return;
     }
     if(action==='free'){
       const latest=M.combine(account?account.rows:local);
       if(Object.hasOwn(latest,id))await downloadFree(latest[id],ctrl);
     }
     if(action==='archive')await downloadFree(account?.rows.find(x=>x.id===id),ctrl);
     if(action==='file')saveFile(await api('file',{num:id}),id+'.pdf');
     if(action==='remove'||action==='erase'){
       const all=action==='erase';
       modal(all?T.eraseQ:T.removeQ,`<p>${all?T.eraseInfo:T.removeInfo} ${T.stays}</p>`,T.delete,async()=>{
         const r=await api(all?'erase':'delete',{id});
         if(all){forget();notifyTabs()}else account=r;
         dialog.close();render();msg(T.deleted);
       });
     }
   });
 });
 // Saved summaries have their own history entry. Keep #reports, #import and browser Back usable.
 window.addEventListener('hashchange',()=>{
   if(account&&(location.hash==='#settings'||root.querySelector('#preferences'))){
     if(dialog.open)dialog.close();
     msg('');render();
     if(viewKind)return;
     const destination=['#history','#reports','#methods','#import'].includes(location.hash)&&root.querySelector(location.hash);
     if(destination)destination.scrollIntoView({block:'start'});
     else{
       window.scrollTo({top:0,behavior:'instant'});
       focusSettings();
     }
     return;
   }
   if(changeReport&&(viewKind||location.hash==='#reports'||/^#result-[a-z]+$/.test(location.hash))){
     changeReport();
   }
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 window.addEventListener('pagehide',()=>{
   document.querySelectorAll('.dp-reader').forEach(el=>{el.close();el.remove()});
   root.replaceChildren();inside.replaceChildren();
 });
 run(async()=>{
   try{
     if(loginTicket!==null){
       const ticket=loginTicket;loginTicket=null;
       return await openEmail(ticket);
     }
     const preview=!order&&(!location.hash||location.hash==='#home')?setTimeout(previewDevice,350):null;
     try{await refresh(!order)}finally{clearTimeout(preview)}
     if(!root.hasChildNodes())return;
     if(!order&&location.hash==='#checkout'){
       history.replaceState(null,'',account?.owned?'#reports':'#full');
       if(!account)login();
       else if(!account.owned&&root.querySelector('#full [data-do=purchase]'))purchase();
     }
     if(records&&!order&&location.hash==='#save'){
       history.replaceState(null,'',location.pathname);
       if(fresh().length)importPanel();
       else msg(account?T.saved:T.j.noNew);
     }
     if(!order&&location.hash==='#settings'&&!account)login();
     if(!order&&!viewKind&&['#reports','#import','#full'].includes(location.hash)){
       const target=document.getElementById(location.hash.slice(1));
       target?.scrollIntoView({block:'start'});
     }
   }catch(e){if(root.hasChildNodes())render();throw e}
   if(order){
     if(failed)msg(T.failed,true);
     else{msg(account?T.verifying:T.orderEmail);poll(0)}
   }
 });
}

mountPortrait("https://api.disc-test.org/pay",['IDCS','CSDI','SCID','DSIC','ICSD','SDCI','CIDS','DCSI','ISDC','CDIS','SICD','DISC','ICDS','CSID','SDCI','DCSI','ISDC','CISD','SCDI','DSIC','IDCS','CSID','SIDC','DCIS'],{"title":"Mon compte","login":"Connexion","logout":"Déconnexion","loading":"Connexion à votre compte…","noscript":"Activez JavaScript pour vous connecter et enregistrer vos résultats.","go":"Accéder à mon compte","intro":"Enregistrez vos résultats, voyez comment ils se complètent et retrouvez les rapports que vous avez achetés.","savedIntro":"Vos résultats enregistrés et rapports personnels.","ready":"Découvrez les liens entre vos cinq tests.","device":"Sur cet appareil","importLocal":"Ajouter les résultats de cet appareil","saveLogin":"Se connecter et enregistrer","mailLogin":"Connexion par e-mail","found":"Choisissez les résultats à ajouter depuis cet appareil.","next":"Prochain test","resume":"Reprendre à la question 41","minutes":"{n} min","ahead":"À faire","derived":"Issu du Big Five","free":"Passer le test gratuitement","myTests":"Mes tests","overlap":"Le Big Five inclut les 40 questions sur le tempérament. Terminez-le pour obtenir les deux résultats.","reports":"Mes rapports","allReports":"Tous les rapports","resultPage":"Voir sur la page du test","freeReports":"Rapports gratuits","purchases":"Achats","freeEmpty":"Passez un test pour voir votre résultat ici.","freeError":"Impossible de créer le PDF. Veuillez réessayer.","emptyReports":"Les rapports personnels que vous avez achetés apparaîtront ici.","orderEmail":"Utilisez l’adresse e-mail de votre commande.","retention":"Téléchargez les PDF dans les 30 jours suivant l’envoi.","refresh":"Vérifier le statut","findReports":"Se connecter pour retrouver les rapports","download":"Télécharger le PDF avant le","checkMail":"Consultez vos e-mails. Les rapports apparaîtront ici dès qu’ils seront prêts.","history":"Historique","historyInfo":"Le premier résultat enregistré pour chaque test détermine votre parcours. Si vous repassez un test, vos scores sont mis à jour. Vos résultats sont conservés pendant 365 jours.","remove":"Supprimer l’entrée","erase":"Supprimer le profil et se déconnecter","removeQ":"Supprimer cette entrée ?","eraseQ":"Supprimer le profil ?","removeInfo":"Cette entrée sera effacée.","eraseInfo":"Vos paramètres et vos résultats enregistrés seront supprimés. Vous ne recevrez plus de newsletters personnalisées ni de rappels. Toutes vos sessions seront fermées.","stays":"Vos commandes et les données de cet appareil seront conservées.","deleted":"Suppression effectuée.","stable":"Stabilité émotionnelle","mixed":"Style mixte sans dominante","below":"sous la moyenne","average":"dans la moyenne","above":"au-dessus de la moyenne","diff":"Écart entre les choix de −24 à +24","percentiles":"Centiles BFAS indicatifs","scales":"Notes sur 20","means":"Moyennes sur 5","negotiation":"Comment je négocie","tasks":"Les tâches qui m’intéressent","intimacy":"Comment je parle d’intimité","pressure":"Ce qui change sous pression","team":"Comment je travaille en équipe","social":"Le style I se démarque dans votre profil et votre score d’enthousiasme dépasse celui d’affirmation de soi. Vous avez peut-être plus de facilité à nouer le contact qu’à annoncer votre tarif. Notez à l’avance les conditions minimales que vous accepteriez.","ask":"Demandez ce qui compte le plus pour l’autre avant de faire une offre.","pause":"Si vous voulez céder pour éviter un conflit, demandez du temps pour vérifier les délais.","terms":"Énoncez une condition importante puis proposez des options.","plan":"Comparez deux tâches du domaine. Un plan clair vous aide-t-il à démarrer ?","trial":"Essayez une tâche courte. Qu’est-ce qui vous aide à démarrer sans plan détaillé ?","anxiety":"Attendre une réponse peut vous inquiéter.","distance":"Une discussion difficile peut vous donner envie de prendre du recul.","support":"Repensez à la façon dont vous avez demandé du soutien.","simple":"Commencez par une demande précise et facile à exprimer.","clarify":"Exprimez votre demande et voyez ce qui convient à l’autre.","rush":"Vous préférez peut-être régler les choses sur-le-champ.","usual":"Pensez à votre manière de trouver un accord.","rethink":"Quand vous êtes sous pression, attendez dix minutes avant de répondre et comparez les deux versions de votre réponse.","urgent":"Vérifiez si un collègue perçoit la même urgence.","pitch":"Présentez une idée à l’équipe puis demandez-vous si le travail lui-même vous a plu.","project":"Choisissez une tâche qui vous intéresse et précisez le résultat attendu.","send":"Nous vous enverrons un lien et un code. Utilisez l’adresse e-mail indiquée lors de votre commande.","consentLogin":"J’accepte le [traitement des données] pour me connecter et retrouver mes commandes.","getLink":"Recevoir le lien et le code","codeHelp":"Code non reçu ?","inbox":"Consultez vos e-mails","codeHint":"Suivez le lien ou saisissez le code. Les deux expirent dans 10 minutes.","code":"Code reçu","resend":"Changer d’adresse ou renvoyer","cookie":"Autorisez les cookies et reconnectez-vous.","switchQ":"Changer de compte ?","switchTo":"Changer de compte","saveTitle":"Enregistrer mes résultats","choose":"Sélectionnez uniquement vos propres résultats. La date et les scores seront enregistrés.","consentSave":"J’accepte la conservation de ces résultats pendant 365 jours pour créer mon profil.","save":"Enregistrer la sélection","select":"Choisissez au moins un résultat.","saved":"Résultats et parcours enregistrés.","consentTitle":"Traitement des données","signedOut":"Session fermée. Les données locales sont conservées.","refreshed":"Rapports actualisés.","full":"Profil de personnalité complet","pages":"PDF personnel en russe · 10 pages","pitchPdf":"Comment négocier un tarif, choisir ses tâches et demander une pause. Le rapport comprend des exemples de phrases et un programme sur quatre semaines.","sample":"Voir un exemple de PDF","price":"Prix","credited":"Achats déduits","due":"Reste à payer","creditRule":"Nous déduisons le montant des rapports personnels éligibles réglés en roubles avec cette adresse e-mail et non remboursés. Vous ne pouvez commander qu’un seul profil par adresse e-mail.","calc":"Se connecter pour calculer le montant à payer","checkout":"Commander pour","noCharge":"Obtenir sans supplément","needAll":"Enregistrez les cinq sections du profil pour commander.","snapshot":"Le PDF est établi à partir des derniers résultats enregistrés lors de la commande. Repasser un test par la suite ne modifiera pas le rapport.","delivery":"Le PDF en russe vous sera envoyé par e-mail sous 24 heures.","name":"Prénom en lettres latines ou cyrilliques","consentBuy":"J’accepte le traitement des données pour préparer et envoyer le rapport.","accept":"J’accepte les conditions de vente.","pay":"Payer","preparing":"Vous n’avez rien à payer. Votre rapport est en cours de préparation.","readyPdf":"Votre rapport est disponible dans « Mes rapports ».","failed":"Paiement incomplet. Réessayez.","verifying":"Nous vérifions votre paiement. Vous recevrez le rapport ici et par e-mail.","transfer":"Ajouter les scores à mon compte","transferNote":"Les deux scores et la date seront transférés dans cet onglet. L’enregistrement en ligne reste facultatif.","storage":"Autorisez le stockage des données du site.","authPolicy":"Le lien et le code à quatre chiffres expirent au bout de 10 minutes. Dès que vous utilisez l’un des deux, les deux deviennent inutilisables. Votre adresse e-mail permet de retrouver vos commandes et les montants à déduire. Un cookie sécurisé maintient votre session ouverte jusqu’à 400 jours après chaque visite. Déconnectez-vous si vous partagez l’appareil.","historyPolicy":"Avec votre accord distinct, nous conservons le type de test, la date et les scores pendant 365 jours pour établir votre historique et vous proposer des conseils. Nous ne conservons pas les réponses individuelles. Vous pouvez supprimer une entrée ou votre profil. Vos commandes et les données de cet appareil sont conservées. Pour toute question sur les données de vos commandes, contactez-nous.","orderPolicy":"Le profil réunit les résultats des tests DISC, Big Five, d’orientation professionnelle et d’attachement. Le tempérament est évalué à partir de deux traits du Big Five. Les rapports individuels sont vendus séparément. Les achats remboursés, les rapports sur l’anxiété, les cadeaux, les lots, les rapports en duo et les commandes des entreprises ne donnent droit à aucune déduction. Le montant déduit ne peut pas dépasser le prix du profil.","deliveryPolicy":"Nous utilisons votre adresse e-mail, votre nom et vos scores pour préparer le rapport. Vous disposez de 30 jours pour le télécharger. Les données utilisées pour sa préparation sont effacées 30 jours après l’envoi ou au bout de 7 jours sans paiement. Les délais de conservation habituels s’appliquent aux données de facturation.","consentPolicy":"Je donne mon accord séparément pour la collecte, la conservation, l’utilisation et l’effacement de mes données afin de gérer la connexion, les résultats et la commande. Je peux retirer mon consentement en contactant l’opérateur.","refundPolicy":"Les conditions de remboursement des rapports personnels s’appliquent au montant versé.","limit":"Trop de tentatives. Patientez.","relogin":"Reconnectez-vous.","emailError":"Vérifiez votre adresse e-mail.","mailError":"Échec de l’envoi. Attendez une minute.","badCode":"Vérifiez le code. Redemandez un e-mail après 10 minutes.","codeLimit":"Vous avez épuisé vos tentatives. Utilisez le lien reçu par e-mail.","badLink":"Ce lien n’est pas valide ou a déjà été utilisé. Demandez un nouvel e-mail.","wrongAccount":"Ce lien mène à un autre compte.","badName":"Utilisez des lettres latines ou cyrilliques et confirmez votre accord.","changed":"Les résultats ou le tarif ont changé. Actualisez la page.","owned":"Vous avez déjà passé commande. Consultez « Mes rapports ».","open":"Une autre commande est en cours. Patientez une heure.","pending":"Lien en préparation. Attendez une minute.","file":"Fichier indisponible. Consultez vos e-mails.","data":"Vérifiez les données du test.","missing":"Enregistrez tous les résultats.","fullHistory":"Vous avez atteint la limite de 200 entrées. Supprimez une ancienne entrée.","disabled":"Les commandes sont momentanément indisponibles. Votre progression a été enregistrée.","bank":"La banque n’a pas pu générer le lien de paiement. Réessayez plus tard.","offline":"Vérifiez votre connexion et réessayez.","whyDisc":"Comment communiquez-vous avec les autres ?","whyBigFive":"Qu’est-ce qui vous aide à tenir bon sous pression ?","whyTemperament":"Comment réagissez-vous au changement ?","whyCareer":"Comparez vos intérêts à votre façon de résoudre les problèmes.","whyAttachment":"Comment demandez-vous du soutien et posez-vous des limites ?","journey":"Mon compte","interests":"Qu’est-ce qui vous intéresse en ce moment ?","topicCareer":"Carrière","topicPair":"Relations","topicTalk":"Communication","careerQuestion":"Quel métier pourrait me plaire ?","pairQuestion":"Comment parler d’intimité ?","talkQuestion":"Comment défendre mes conditions ?","remaining":"Tests restants : {n}","summit":"Vous êtes au sommet !","filled":"{n} sections sur 5 complétées","replay":"Revoir l’ascension","goal":"Votre objectif","report":"Rapport","moreTests":"Autres tests","outside":"Ces tests gratuits ne modifient pas la progression de votre profil.","discSync":"Enregistrer le graphique DISC","discNetOnly":"Seul le profil global a été enregistré pour ce test. Si un autre navigateur contient encore vos réponses, ouvrez votre compte dans ce navigateur et sélectionnez « Enregistrer le graphique DISC ».","again":"Refaire le test","careerBenefit":"Explorez vos centres d’intérêt, découvrez trois pistes professionnelles et essayez l’une d’elles grâce à un exercice.","pairBenefit":"Découvrez comment vous réagissez à la distance dans le couple et comment demander du soutien.","talkBenefit":"Voyez comment votre façon de communiquer influence vos négociations et vos décisions.","matchNeeded":"La commande nécessite vos réponses sur cet appareil. Si elles ne sont plus disponibles, refaites le test.","combineTests":"Croisez votre résultat « {test} » avec le Big Five pour découvrir les liens entre les deux tests et obtenir un conseil pratique.","helpLogin":"Je ne reçois pas mon code de connexion","helpOrder":"Paiements et remboursements","reportPrice":"9,99 €","allTests":"Tous les tests","anxietyTitle":"Sept soirées au calme","anxietyOpen":"Ouvrir le carnet","lang":"fr","locale":"fr-FR","arrow":"→","names":{"disc":["Dominance","Influence","Stabilité","Conformité"],"bf":["Ouverture à l'expérience","Conscienciosité","Extraversion","Agréabilité","Névrosisme","Intellect","Sensibilité esthétique","Assiduité","Sens de l'ordre","Enthousiasme","Affirmation de soi","Compassion","Respect d'autrui","Volatilité émotionnelle","Inquiétude"],"tp":["Extraversion","Stabilité émotionnelle"],"career":["Activités manuelles","Recherche","Créativité","Aide aux autres","Entrepreneuriat","Organisation"],"at":["Anxiété relationnelle","Évitement de l'intimité"]},"titles":{"disc":"DISC","bf":"Big Five","tp":"Tempérament","career":"Orientation","at":"Attachement"},"flat":"Tous les domaines ont obtenu le même score","weak":"Pas d'intérêt clairement défini","reasons":{"disc":"Comment communiquez-vous avec les autres ?","bf":"Qu’est-ce qui vous aide à tenir bon sous pression ?","tp":"Comment réagissez-vous au changement ?","career":"Comparez vos intérêts à votre façon de résoudre les problèmes.","at":"Comment demandez-vous du soutien et posez-vous des limites ?"},"sampleUrl":"../../ru/portrait/example.pdf","take":"Commencer le test","continueTest":"Poursuivre avec le Big Five","email":"E-mail","delete":"Supprimer","offer":"Conditions de vente","freeModule":"free-report.js?v=094dca491dbc","freeDownload":"Télécharger le PDF","freeWait":"Préparation du PDF…","j":{"p1":"Force de caractère","p2":"Nouveaux horizons","p3":"Feu intérieur","p4":"Harmonie","route":"Parcours","tests":"Mes tests","reports":"Rapports","ideas":"Découvertes","awards":"Réussites","optional":"Facultatif","result":"Résultat","open":"Ouvrir","first":"Premier pas","joined":"Nouveau lien","three":"Trois sommets","how":"Comment réussir","won":"Réussite débloquée","nextPrize":"Prochaine réussite","bought":"Rapport acheté","one":"Passez un test sur l’un des trois sommets principaux.","pair":"Passez les deux tests d’une des paires ci-dessous.","all":"Complétez toutes les sections de ce sommet.","summit":"Complétez les dix sections principales. Le sommet Harmonie est facultatif.","complete":"Vous avez atteint les trois sommets principaux.","c1":"Quand votre style de communication vous aide-t-il à prendre la parole en groupe ?","c2":"Face à un collègue inquiet, donnez-vous des conseils ou écoutez-vous d’abord ?","c3":"Comment conciliez-vous logique et émotions dans une discussion difficile ?","c4":"Qu’est-ce qui vous pousse à choisir une tâche plutôt qu’une autre ?","start":"Choisissez votre premier test sur la carte","prev":"Sommet précédent","next":"Sommet suivant","jump":"Passer","reached":"Sommet atteint","two":"1 test, 2 sections","firstStop":"Première étape","nextStop":"Étape suivante","save":"Enregistrer dans mon compte","here":"Continuez sur un autre appareil.","savePrivate":"Transférez le score dans cet onglet et créez un mot de passe pour l’enregistrer.","resume":"Vous pouvez enregistrer les 11 résultats. Connectez-vous avec la même adresse e-mail pour retrouver votre parcours et vos réussites.","choose":"Choisir un test","plan":"Plan de développement","scales":"Scores par échelle","pickReport":"Choisir un rapport","from":"à partir de","socMid":"Point médian","or":"ou","noType":"Aucun type dominant","max20":"20 points maximum par échelle.","openScore":"Voir le résultat","selectAll":"Tout sélectionner","selectOther":"Tout sélectionner sauf l’anxiété","clear":"Désélectionner","privateConsent":"J’accepte que la date, la confirmation que j’ai terminé le test et mon score chiffré au GAD-7 soient enregistrés.","password":"Créez un mot de passe pour ce résultat","length":"Au moins 10 caractères. Conservez-le pour vos autres appareils. Impossible de le réinitialiser par e-mail.","repeat":"Répétez le mot de passe","decrypt":"Mot de passe de ce résultat","unsupported":"Votre navigateur doit prendre en charge Web Crypto.","mismatch":"Vérifiez que le mot de passe est assez long et que les deux saisies sont identiques.","wrong":"Impossible d’ouvrir le résultat. Vérifiez le mot de passe.","history":"Le premier résultat enregistré pour chaque test détermine votre parcours. Si vous repassez un test, vos scores sont mis à jour. Vos résultats sont conservés pendant 365 jours.","privacy":"Les réponses et les notes restent dans le navigateur. Les statistiques enregistrent uniquement le début et la fin du test. Vous pouvez choisir d’enregistrer la date et le score chiffré du GAD-7 dans votre compte. Vous seul connaissez le mot de passe.","noNew":"Aucun nouveau résultat dans cet onglet. Revenez au test pour enregistrer le résultat.","need":"Enregistrez les cinq sections du profil pour commander.","saveOk":"Résultats et parcours enregistrés.","account":"Mon compte","settings":"Paramètres","portrait":"Mon compte","pdf":"Télécharger le PDF","myRoute":"Parcours","lang":"fr","close":"Fermer","derived":"Issu du Big Five","nextTest":"Prochain test","overlap":"Le Big Five inclut les 40 questions sur le tempérament. Terminez-le pour obtenir les deux résultats.","transferNote":"Les deux scores et la date seront transférés dans cet onglet. L’enregistrement en ligne reste facultatif.","testsTitle":"Mes tests","storage":"Autorisez le stockage des données du site.","credit":"Nous déduisons le montant des rapports personnels éligibles réglés en roubles avec cette adresse e-mail et non remboursés. Vous ne pouvez commander qu’un seul profil par adresse e-mail.","full":"Profil de personnalité complet","report":"Rapport","quick":"9 min","paidPair":"DISC à deux","team":"DISC en équipe","duo":"Big Five à deux","eqName":"Intelligence émotionnelle","eqCount":"Pour chaque thème, la barre indique le nombre de réponses « Souvent » ou « Toujours » sur quatre affirmations.","iqLabels":["Suites de figures","Raisonnement spatial","Raisonnement numérique","Raisonnement verbal"],"iqPoints":"Points d’entraînement","iqRight":"Bonnes réponses","iqSkip":"Sans réponse","iqInfo":"Le score de 40 à 160 dépend du nombre de bonnes réponses. Ce test n’a pas de normes par tranche d’âge et ne mesure pas le QI.","sep":" / "},"settings":{"title":"Paramètres","first":"Prénom","last":"Nom","optional":"Facultatif","avatar":"Avatar","avatarNames":{"initials":"Initiales","peaks":"Montagnes","dunes":"Dunes","forest":"Forêt","city":"Ville","sail":"Voilier","bridge":"Pont","lighthouse":"Phare"},"identity":"Ces champs sont facultatifs. Votre nom sera prérempli lors de la commande d’un rapport personnel. Vous pourrez le modifier avant de payer.","interests":"Qu’est-ce qui vous intéresse en ce moment ?","mail":"Abonnements","tips":"Conseils selon vos résultats","tipsHint":"Des exercices pratiques adaptés à vos tests.","news":"Nouveaux tests et rapports","newsHint":"Les nouveautés et les analyses de Selfmio.","offers":"Réductions et offres","offersHint":"Tarifs spéciaux sur les rapports et les lots.","language":"Langue des e-mails","stop":"Me désabonner de tout","undo":"Rétablir mes choix","off":"Tous les abonnements sont désactivés","service":"Vous recevrez toujours les codes de connexion, les reçus et les rapports demandés.","reminder":"Rappel pour refaire le test","delay":"Un seul e-mail après enregistrement","choose":"Test","none":"Aucun rappel","m3":"Dans 3 mois","m6":"Dans 6 mois","m12":"Dans 12 mois","again":"Vous avez demandé un rappel pour ce test. Vous pouvez le refaire quand vous voulez.","take":"Refaire le test","sessions":"Appareils et connexion","current":"Cet appareil","other":"Autre session","since":"Connexion","end":"Déconnecter tous les autres appareils","ended":"Les autres sessions sont fermées.","cancel":"Annuler","save":"Enregistrer","saved":"Paramètres enregistrés.","saveFailed":"Impossible d’enregistrer vos paramètres. Réessayez dans une minute.","stale":"Les paramètres ont changé. Rechargez la page et refaites votre choix.","invalid":"Utilisez des lettres, espaces, traits d’union et apostrophes. Maximum de 60 caractères pour le nom complet.","terms":"En enregistrant, j’accepte de recevoir les newsletters choisies et le rappel s’il est activé.","policy":"Si vous indiquez votre nom, choisissez un avatar ou sélectionnez un thème, nous conservons ces informations jusqu’à ce que vous les modifiiez ou les supprimiez. Vous pouvez modifier votre nom avant de payer. Nous enregistrons aussi la langue, les abonnements, le test choisi et la date du rappel unique. Vous pouvez vous désabonner dans les paramètres ou depuis un e-mail. Nous conservons l’historique de vos choix pendant trois ans. Les paramètres vous permettent aussi de fermer les autres sessions.","erase":"Vos paramètres et vos résultats enregistrés seront supprimés. Vous ne recevrez plus de newsletters personnalisées ni de rappels. Toutes vos sessions seront fermées.","tests":{"disc":"DISC","bf":"Big Five","tp":"Tempérament","career":"Orientation","at":"Attachement","iq":"IQ","eq":"EQ","types":"16 types de personnalité","socionics":"Socionique","enneagram":"Ennéagramme","anxiety":"Test d’anxiété"}},"reader":{"standard":"Détaillé","premium":"Premium","close":"Fermer","prev":"Retour","next":"Suivant"},"disc":{"intro":{"D":"Vous décidez vite par où commencer et prenez les choses en main. Vous aimez voir les résultats et garder la liberté de changer de cap.","I":"Vous allez facilement vers les autres et savez leur donner envie de vous suivre. Les échanges vous stimulent, la routine vous lasse vite.","S":"Vous tenez parole, allez au bout des choses et aidez les gens à s’entendre. Vous aimez pouvoir compter sur les autres et prévoir la suite.","C":"Avant de décider, vous vérifiez les faits et précisez ce qu’on attend de vous. Vous aimez connaître les critères d’évaluation.","DI":"Vous donnez rapidement le cap et entraînez les autres avec vous. Dans l’élan, vous risquez de promettre plus que ce que l’équipe pourra réaliser.","DC":"Vous décomposez les problèmes complexes et examinez les hypothèses de départ. Vos questions peuvent paraître plus sèches que vous ne le souhaitez.","DS":"Vous aimez choisir la façon d’atteindre l’objectif. Une fois les priorités claires, vous avancez d’un pas régulier jusqu’au bout.","ID":"Vous savez intéresser les autres à un projet et vous proposez souvent de le piloter. Il vous reste parfois peu de temps pour les détails.","IS":"Vous voyez qui a besoin d’un coup de main. Dire à quelqu’un qu’il faut reprendre son travail peut être plus délicat pour vous.","IC":"Vous savez marquer les esprits et étayer vos propos par des faits. Vous hésitez parfois à prendre la parole avant une dernière vérification.","SI":"Vous écoutez les deux points de vue et trouvez un terrain d’entente. Il vous arrive de garder vos propres réserves pour vous.","SC":"Vous aimez suivre une méthode claire et vérifier les détails au fur et à mesure. Les changements de dernière minute peuvent vous déstabiliser.","SD":"Vous avez la patience de mener à bien un travail de longue haleine. Une fois le cap choisi, il en faut beaucoup pour vous faire changer d’avis.","CD":"Vous repérez vite les erreurs et les signalez franchement. Vos collègues accueillent mieux vos remarques quand vous en expliquez les enjeux.","CS":"Vous vérifiez les détails avec soin et privilégiez les méthodes éprouvées. Vous démarrez plus facilement quand le résultat attendu est clair.","CI":"Vous savez démêler un sujet complexe et l’expliquer simplement. Il vous arrive d’attendre d’avoir tout vérifié avant d’en parler."},"display":{"how":"Lire le graphique","net":"Bilan"},"keys":{"D":"Dominance","I":"Influence","S":"Stabilité","C":"Conformité"},"again":"Refaire le test","buy":"Acheter le rapport pour {price}","ui":{"report.graphTitle":"Profil DISC","report.graphAria":"Graphique du profil DISC","report.legendNet":"Profil global","report.legendMost":"Style adapté","report.legendLeast":"Style naturel","report.statsTitle":"Intensité des styles","report.traits":"Traits clés","report.howto":"\u003cb>Comment lire ce graphique.\u003c/b> Le profil global correspond à la différence entre vos réponses « le plus » et « le moins ». Le style adapté décrit la façon dont vous cherchez à agir au travail. Le style naturel reflète votre comportement spontané. Un score supérieur à 50 % indique un style marqué."}},"records":{"tests":{"iq":["IQ",5,6],"eq":["EQ",5,4],"types":["16 types de personnalité",4,5],"socionics":["Socionique",4,32],"enneagram":["Ennéagramme",9,20],"anxiety":["Test d’anxiété",1,21]},"labels":["Échanges","Temps pour soi","Faits","Possibilités","Logique","Valeurs","Planification","Souplesse"],"names":["Sens de l’organisation","Exploration sur le terrain","Cohésion du groupe","Sens de la convivialité","Conception de stratégies","Créativité et initiative","Accompagnement des équipes","Art de relier les idées","Sens de l’ordre","Goût de l’expérimentation","Soutien fidèle","Sens du détail","Conception de systèmes","Recherche autonome","Accompagnement du changement","Quête de sens"],"types":["Perfectionniste","Altruiste","Battant","Individualiste","Observateur","Loyaliste","Épicurien","Protecteur","Médiateur"],"socio":["ESI (Dreiser) · Introverti éthique sensoriel","SEI (Dumas) · Introverti sensoriel éthique","LSI (Maxime Gorki) · Introverti logique sensoriel","SLI (Gabin) · Introverti sensoriel logique","EII (Dostoïevski) · Introverti éthique intuitif","IEI (Essénine) · Introverti intuitif éthique","LII (Robespierre) · Introverti logique intuitif","ILI (Balzac) · Introverti intuitif logique","ESE (Hugo) · Extraverti éthique sensoriel","SEE (Napoléon) · Extraverti sensoriel éthique","LSE (Stierlitz) · Extraverti logique sensoriel","SLE (Joukov) · Extraverti sensoriel logique","EIE (Hamlet) · Extraverti éthique intuitif","IEE (Huxley) · Extraverti intuitif éthique","LIE (Jack London) · Extraverti logique intuitif","ILE (Don Quichotte) · Extraverti intuitif logique"],"axes":[["Introversion","Extraversion"],["Sensation","Intuition"],["Éthique","Logique"],["Structure","Souplesse"]],"topics":["Conscience de soi","Pause avant de répondre","Vérifier ses impressions","Apporter du soutien","Parler de ses émotions"],"levels":["Symptômes minimes d’anxiété","Symptômes légers d’anxiété","Symptômes modérés d’anxiété","Symptômes sévères d’anxiété"],"note":["Vos réponses et vos notes restent dans votre navigateur. Pour nos statistiques, nous enregistrons uniquement le début et la fin du test. Vous pouvez choisir d’enregistrer dans votre compte la date du test et votre score au GAD-7. Ce score est enregistré sous forme chiffrée. Vous êtes la seule personne à connaître le mot de passe.","Votre score indique à quelle fréquence vous avez ressenti ces symptômes au cours des deux dernières semaines. Il ne constitue pas un diagnostic et ne définit pas votre personnalité.","Si l’anxiété persiste ou perturbe votre quotidien, consultez un médecin ou un psychologue clinicien. En cas de danger immédiat, appelez les services d’urgence de votre région.","Parlez de votre résultat à un professionnel de santé. Vous pouvez décrire une situation récente et expliquer ce que vous avez plus de mal à faire au quotidien."]}});})();