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

const journeyCopy={"profiles":{"D":{"name":"成就者","summary":"你直奔目标、行动迅速：主动出击，不经冗长讨论就做决定，也不畏惧阻力。掌控局面、看到可衡量的成果对你很重要。"},"I":{"name":"鼓舞者","summary":"你很容易和人聊起来，能把想法讲得生动，让大家也愿意一起做。你看重别人的认可，喜欢热烈的交流。繁琐的手续和重复的工作很快就会让你感到厌倦。"},"S":{"name":"守护者","summary":"你说到做到，做事有始有终，也愿意支持别人、化解矛盾，让身边的人感到踏实。你看重彼此间的信任，希望提前知道接下来的安排，有时间适应变化。"},"C":{"name":"分析家","summary":"你做事有依据，习惯先核实情况、分析事实，再按标准制定计划。你不喜欢仓促做决定。比起速度和表面效果，你更在意做得对不对、质量好不好。"},"DI":{"name":"开拓者","summary":"你行动迅速，善于带动大家朝目标前进，也能用魄力和热情说服别人。匆忙做决定时，你可能会忽略细节，低估风险。"},"DC":{"name":"战略家","summary":"你靠高标准做出好成绩，对自己和别人要求都高。你考虑问题有条理，做决定前会先确认依据是否充分。你擅长处理复杂任务，有时却会给人冷淡或过于挑剔的印象。"},"DS":{"name":"实干家","summary":"你认准目标就会默默坚持，把事情做到底。你希望能自己拿主意，也看重稳定的工作环境。"},"ID":{"name":"激励者","summary":"你有冲劲，愿意带头行动，也善于用热情感染别人，让大家认同你的想法和目标。有时你可能会高估自己的能力，忽略细节。"},"IS":{"name":"引路人","summary":"你让人觉得亲切，善于支持别人，让大家团结起来。你很在意彼此的关系和团队气氛，遇到冲突或需要对人提出严格要求时，可能会觉得为难。"},"IC":{"name":"演说家","summary":"你善于跟人打交道，也重视事实。经过深思熟虑的观点，你能讲得既准确又有说服力。有时你会犹豫，是顺着当下的思路说下去，还是谨慎些，想清楚再开口。"},"SI":{"name":"外交家","summary":"你待人平和友善，能让大家彼此信任。遇到摩擦时，你善于从中调解，给团队提供支持。不过，要开口拒绝别人，或是在大家反对时坚持自己的决定，对你来说并不容易。"},"SC":{"name":"匠人","summary":"你做事有条理，遵守规则，能不慌不忙地把事情做完。你喜欢稳定的环境，希望清楚知道别人对你的期望。突然的变化或催促可能让你无所适从。"},"SD":{"name":"执行者","summary":"你有耐心，认准目标就会沉下心来把事情做完，很少在不必要的讨论上耗费精力。跟你长期共事的人知道你靠得住，不过有时你也会显得固执。"},"CD":{"name":"把关人","summary":"你坚持高标准，要求自己和别人都把事情做准确。你能很快发现错误，也敢于指出来。你擅长处理专业性强的复杂任务，但有时会显得过于严厉，让人不太敢接近。"},"CS":{"name":"专家","summary":"你做事一向仔细，会逐一核对细节，优先采用经过验证的方法。你的专业能力让人放心，但情况不明朗或变化太快时，你可能会感到吃力。"},"CI":{"name":"顾问","summary":"你能深入分析复杂的问题，也能用通俗的话给别人讲明白。你下结论很慎重，跟人交流却很自然。有时你会犹豫，是再核实一遍，还是先把发现告诉大家。"}},"styles":{"D":{"strengths":["你决策迅速，并勇于为决定负责","你在危机中不慌乱，在他人犹豫时果断行动","你设定远大目标并全力达成","你说话直截了当，毫不含糊"],"growth":["对节奏较慢或较谨慎的人缺乏耐心","倾向于强行推动决定，不愿听取其他方案","言辞生硬，容易让人感到压力"],"traits":["直率","果断","结果导向","独立自主","要求高"]},"I":{"strengths":["你很容易与人建立联系并赢得好感","你能鼓舞和激励团队","你点子多，也能从别人眼中的难题里发现机会","你在困境中依然保持乐观"],"growth":["一时兴起许下的承诺，事后难以兑现","对细节和期限关注不足","倾向于说得多、听得少"],"traits":["善于交际","乐观","热情奔放","有说服力","随性"]},"S":{"strengths":["你做事始终如一，长期合作也让人放心","你善于倾听和支持他人","你工作耐心、有条不紊","你能凝聚团队、化解冲突"],"growth":["抗拒变化，即使是有益的变化","很难开口拒绝别人，也不容易坚持自己的立场","为了维持和气而隐藏不同意见"],"traits":["有耐心","可靠","沉稳","关心他人","始终如一"]},"C":{"strengths":["你注重细节，能把好质量关","你判断问题时客观、讲逻辑","你善于预判风险，提前做好计划","你自律，能遵守约定"],"growth":["为了追求完美反复修改，容易耽误交付","对自己和他人过于苛刻","在分析上花太多时间，迟迟没有行动"],"traits":["精确","善于分析","谨慎","有条理","内敛"]}},"flat":"你的风格较为均衡：没有哪一种风格特别突出。这通常意味着行为方式灵活，但有时也说明作答时不太确定。主导风格按最高分确定。","strengths":"优势","growth":"成长空间","bf":{"kind":"traits","name":"大五人格","labels":["开放性","尽责性","外向性","宜人性","神经质"],"min":1,"max":99,"percentile":true,"note":"每项特质的分数都在 1 到 99 之间，50 是中点。分数表示 100 人中有多少人得分比你低。分数高低没有好坏之分，两端各有各的优势和风险。","readings":[{"L":"你做事很务实，偏爱简单明了、经得起检验又能派上用场的方法。看得出实际用途时，你也会对抽象的讨论和新的尝试感兴趣。遇到需要凭常识判断、稳妥处理的事，大家很愿意交给你。","M":"你乐于接受有意义的新事物，但不会一味求新。你可能会沉浸在一个想法或一本书里，也能根据实际情况，踏踏实实地按成熟的办法做事。","H":"新想法、新书、没去过的地方和独特的观点都能引起你的兴趣。你善于发现事物之间的联系，喜欢弄清事情的来龙去脉，也懂得欣赏美。工作一成不变，或是总听到“向来如此”这样的回答，你很快就会觉得乏味。你希望在工作中有机会尝试新方法。"},{"L":"你做事灵活，常跟着当下的感觉走，愿意随时调整计划，不喜欢太多条条框框。你善于随机应变，但要按时完成任务、坚持做例行工作、兼顾细节，可能得多花些心思。设置提醒、给自己定几条简单的规则会有帮助。","M":"重要的事你会认真对待，其他事则可以灵活处理。你习惯做计划，也会根据实际需要调整安排。","H":"你信守承诺，习惯提前计划，做事有始有终。你很自然地就能把事情安排得井井有条，大家也信得过你。不过，你有时很难放松下来，也不放心把事交给别人做。遇到别人马虎大意，你可能会很恼火。"},{"L":"你会留意怎么分配自己的精力，更喜欢和少数人深入交谈，也喜欢独处。你不刻意引人注意，也不急着发言，通常会想清楚再开口。","M":"热闹的场合和独处的时光你都能享受。你可以主导谈话，也可以安静倾听，看场合和对象而定。","H":"和人交流、参加活动会让你充满活力。你很容易结识新朋友，喜欢聊天，也常常主动带头。一个人安静地待久了，你容易觉得闷。聊天时，记得也给平时话不多的人留些发言的机会。"},{"L":"你有主见，说话直率，不怕争论。处理问题时，你会优先考虑事情本身，其次才是别人的感受。这在谈判或做艰难决定时很有用，但有时也会让人觉得你说话太冲。","M":"你在意别人，但也能坚持自己的主张。你乐于助人，但不会委屈自己。","H":"你看重人际关系，能体谅别人的感受，也乐于帮忙。你会尽量把话说得委婉，寻找彼此都能接受的办法。和你共事很轻松，不过有时你会在该坚持立场的时候让步。"},{"L":"你情绪稳定，能从容应对压力，很少焦虑，遇到挫折也能很快缓过来。不过，你有时会低估实际风险，或是忽略别人的担忧。","M":"你对压力的反应和大多数人一样：会担心、会生气，但通常很快就能恢复平静。","H":"你对压力很敏感，容易担心、怀疑自己，遇到不顺心的事可能要很久才能缓过来。这份敏感能帮你及早发现风险，但也很耗精力。留意哪些事能帮你恢复状态，别把焦虑都憋在心里。"}]},"career":{"kind":"interest","name":"职业兴趣测试","labels":["动手实践","研究探索","创意表达","帮助他人","创业经营","组织管理"],"max":20,"note":"六个兴趣方向各包含五项活动，每项计 0 到 4 分。各方向分别计算总分，得分越高，说明你对这类活动越感兴趣。测试不评估能力。","readings":["你喜欢看到自己亲手做出的成果。可以留意那些能让你动手组装、测试和改进物品的工作。","你喜欢探究还没有明确答案的问题。需要比对事实、检验不同解释的工作，也许会让你感兴趣。","你喜欢用自己的方式表达想法。可以留意那些能让你提出多种方案，再把最满意的方案做成作品的工作。","看到别人因为你的帮助弄懂了一个问题，或是学会了一项新技能，你会觉得很有成就感。可以留意那些能直接看到对方反应的工作。","你喜欢说服别人，也喜欢做决定。可以留意那些经常需要和合作伙伴沟通、争取他们支持自己想法的工作。","你喜欢把零散的信息整理得井井有条。可以留意那些需要合理安排步骤、准确操作并留心细节的工作。"]},"tp":{"kind":"pair","name":"气质类型测试","labels":["外向性","情绪稳定性"],"min":1,"max":99,"percentile":true,"note":"这个数字表示，在参照群体中，每100人大约有多少人的得分比你低。","profiles":{"HH":["多血质","你容易带动谈话气氛，计划改变时通常也能很快适应。"],"HL":["胆汁质","你常主动带头，遇到阻碍时反应可能比较强烈。"],"LH":["黏液质","你通常先听后说，即使日常安排被打乱也比较沉稳。"],"LL":["抑郁质","你可能更喜欢和少数几个人相处。经历一场气氛紧张的谈话后，你可能还会反复回想当时的情景。"],"MH":["多血质 / 黏液质","计划改变时，你通常能保持冷静。跟不同的人相处时，你有时会主动开启话题，有时更愿意先听一听。"],"ML":["胆汁质 / 抑郁质","气氛一紧张，你很快就能察觉。有时你想找人聊一聊，有时更想自己静一静。"],"HM":["多血质 / 胆汁质","你很容易和别人聊起来。遇到意外时，反应有多强往往取决于这件事对你有多重要。"],"LM":["黏液质 / 抑郁质","你习惯先听别人说。有些变化你很快就能接受，有些则需要多花点时间来适应。"],"MM":["没有主导类型","你的两项分数都在中间范围。想想自己在哪些场合喜欢主动带头，什么时候更愿意先看看情况。"]}},"at":{"kind":"pair","attachment":true,"name":"依恋类型测试","labels":["关系焦虑","回避亲密"],"max":100,"note":"这张图反映的是你针对一段关系所作的回答。换个时期，你的回答可能会不同。不能据此判断伴侣的感受，也不能判断你们是否合适。","profiles":{"LL":["更接近安全型","在这段关系里，即使两人各有安排，你通常也能感到彼此很亲近。从你的回答看，向伴侣寻求支持和接受对方的支持，对你来说都不太难。"],"LM":["焦虑较低，回避程度中等","你很少把交流中的停顿视为对关系的威胁。至于你有多容易分享个人感受，这可以从单独的回答中看出。"],"LH":["更接近回避型","你很少怀疑这段关系是否稳定。不过，一想到要让伴侣知道自己有多需要支持，你可能就会有些不自在。"],"ML":["焦虑程度中等，容易亲近他人","从你的回答看，你比较容易谈起自己的心事，也愿意接受支持。至于你有多确信伴侣在乎你，从这些回答中还看不太出来。"],"MM":["两项得分均处于中等范围","从你的回答看，两种倾向都不太突出。两项得分都落在中间范围，可能是因为你经常选“有点像我”，也可能是因为你在不同情境下的反应差别很大。"],"MH":["焦虑程度中等，回避较高","从回答看，你倾向于把心事留在心里。至于你有多担心伴侣疏远你，可以再看看自己在不同情境下的反应。"],"HL":["更接近焦虑型","你通常很容易亲近并接受支持。当熟悉的交流模式改变时，你可能会很快产生怀疑，伴侣是否还像以前那样重视你。"],"HM":["焦虑较高，回避程度中等","从回答看，你常常担心自己在伴侣心里有多重要。你向对方表达内心感受的意愿处于中等水平。"],"HH":["更接近恐惧回避型","从你的回答看，有两种倾向同时存在。你可能很担心伴侣会疏远你，却又很难让对方知道，彼此的亲近对你有多重要。"]}},"today":"今天尝试什么","temperament":{"HH":["自我主张","AS","答应接手新项目前，先说清楚要完成手头的哪件事。"],"HL":["自我主张","AS","结束讨论前，问问大家有没有不同的看法。"],"LH":["自我主张","AS","会前把提议发给大家，方便开会时一起讨论。"],"LL":["自我主张","AS","提前要一份会议议程，想好一个准备在会上提出的要点。"],"MH":["自我主张","AS","下次开会后，记下自己何时发言、原本想说什么，以及听过别人意见后想法有何变化。"],"ML":["自我主张","AS","下次开会后，记下自己何时发言、原本想说什么，以及听过别人意见后想法有何变化。"],"HM":["自我主张","AS","结束讨论前，问问大家有没有不同的看法。"],"LM":["自我主张","AS","会前把提议发给大家，方便开会时一起讨论。"],"MM":["自我主张","AS","下次开会后，记下自己何时发言、原本想说什么，以及听过别人意见后想法有何变化。"]},"attachment":{"LL":{"example":"争吵之后，你仍然可能生气，但同时也会觉得你们依然在一起。也许这就是为什么你更容易让谈话停下来。","practice":"回想一下，上次你们是如何和解的。请告诉伴侣一个具体的行为，你希望下次能重复一次。"},"LM":{"example":"你或许喜欢伴侣在你经历困难的一天后陪在身边，尽管你暂时不想讲述发生的事。在这种时刻，你最喜欢什么——交谈、安静的陪伴，还是独自一人的时间？","practice":"在下一个艰难的夜晚，试着说出哪种支持现在最适合你。"},"LH":{"example":"当亲密的人问你好不好时，第一个回答可能是“一切都好”。观察一下，之后你是否真的想独自面对情绪。","practice":"如果你希望得到伴侣的关心，可以先提一个小请求，不必一下子把所有事情都说出来。"},"ML":{"example":"平时伴侣的消息总是很暖心，这次却只回了个“好”。你可能会想，我们之间是不是出了什么问题？这时，你愿意主动聊一聊，可能就能帮上忙。","practice":"试着从你注意到的变化开始，然后问一个开放性问题。这样伴侣就有机会讲述正在发生的事。"},"MM":{"example":"比较一下，你在谈论“二人世界”和“争吵后的沉默”时是如何回答的。在平静时刻和在激烈分歧时，你谈论私事的难易程度一样吗？","practice":"回想一次你感到容易敞开心扉的谈话。是什么帮助了你——时间、地点还是伴侣的话语？试着重现其中一个条件。"},"MH":{"example":"说出心里话后，你可能想自己待一会儿。不妨问问自己，你是只想歇一歇，还是也想知道伴侣听完后有什么感受？","practice":"如果你需要暂停，试着说明你什么时候能自己回到谈话中来。选择一个真正适合你的时间。"},"HL":{"example":"吵架后，等待往往比谈话本身更难熬。在不知道何时能和解时，这段空白期可能会让人觉得关系岌岌可危。","practice":"如果等待让你难受，可以先约好什么时候再聊。即使你们都还没准备好谈这次争吵，也可以先把时间定下来。"},"HM":{"example":"在聚会上，你可能会感到缺乏伴侣的关注。在这种时刻，很容易陷入猜测，而忽略了更直接的问题——此刻你真正想要的是什么？","practice":"问问自己现在想做什么。如果你愿意说出来，可以向伴侣提个具体的建议，比如两个人一起走走。"},"HH":{"example":"在坦诚交谈后，有时既想听到温暖的回应，又想独处。这两种需求都值得被重视。它们会在不同的时刻出现。","practice":"当你感到安全时，试着说出你想保持联系的愿望，以及此刻对你重要的界限。细节可以留到以后再说。"}}};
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
})({"ui":{"title":"你的报告节选","hint":"选择一页，免费阅读。","meaning":"你在 {k} 维度的 {n}% 代表什么","page":"第 {n} 页","text":"文字","pdf":"PDF 视图","note":"最终 PDF 的排版和页码可能有所不同。","retry":"页面加载失败，点击重试","choose":"完整报告","stress":"如何应对压力"},"meta":{"D":{"name":"成就者","titles":["把沉默当同意","练习“先问后定”"],"loc":[[18,3,6,9],[25,3,6,9,18]],"scenario":"争论变成了比赛"},"I":{"name":"鼓舞者","titles":["用承诺表达好感","练习“隔天答复”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"当众被批评"},"S":{"name":"守护者","titles":["沉默被当成同意","练习“当天说”"],"loc":[[18,3,6,10],[24,3,6,10,18]],"scenario":"变化事先没打招呼就宣布了"},"C":{"name":"分析家","titles":["查了又查","练习“完成标准”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"你的工作被批评了"},"DI":{"name":"开拓者","titles":["替别人定的期限","练习“先问执行人”"],"loc":[[18,3,6,9],[25,3,6,9,18]],"scenario":"当着别人的面输了一场争论"},"DC":{"name":"战略家","titles":["目标和做法一起给","练习“任务分两半”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"对方反对，却拿不出论据"},"DS":{"name":"实干家","titles":["计划只在你脑子里","练习“计划说出口”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"别人要你换个做法"},"ID":{"name":"激励者","titles":["台上加码的目标","练习“两个数字”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"有人当众反驳你"},"IS":{"name":"引路人","titles":["两头答应","练习“一个答复”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"需要你对一个人做出严厉的决定"},"IC":{"name":"演说家","titles":["改到最后一刻","练习“数据截止日”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"你的幻灯片被当众批评"},"SI":{"name":"外交家","titles":["为求太平说“好”","练习“收到还是定了”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"当众被要求选边站"},"SC":{"name":"匠人","titles":["拿规定挡回去","练习“合规路径”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"新流程下周一实行"},"SD":{"name":"执行者","titles":["收不回的“不”","练习“改口条件”"],"loc":[[18,3,6,9],[25,3,6,9,18]],"scenario":"一周里第三次被催"},"CD":{"name":"把关人","titles":["事后才说的标准","练习“验收清单”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"你的意见没被采纳"},"CS":{"name":"专家","titles":["事后才到的反对意见","练习“留一天再定”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"决定和你认为对的不一样"},"CI":{"name":"顾问","titles":["迟来的答复","练习“两步答复”"],"loc":[[18,3,6,9],[24,3,6,9,18]],"scenario":"别人等你给结论，核实还没做完"}},"url":"../../disc-pages-zh-64efa513bc0f.json","briefUrl":"../../disc-brief-zh-ad50c827d192.json","hint":"选择一页，阅读简短节选。","from":1798546800000});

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
   const labels={"savedAll":"四项结果均已保存","left":"还需约 {n} 分钟","catalog":"了解你的沟通风格怎样影响工作、谈判和亲密关系。报告包含对话示例和四周练习计划。","credit":"使用同一邮箱购买且符合条件的个人报告，可按实际支付的卢布金额抵扣。"};
   const hint=owned?T.owned:complete?(account?labels.savedAll:T.saveLogin):
     todo.some(awaiting)?T.found:count?labels.left.replace('{n}',time):labels.catalog;
   const parts={progress:full.querySelector('.sm-progress').outerHTML,hint:esc(hint),
     line:full.querySelector('.line')?.outerHTML||'',
     action:owned?full.querySelector('a[href="#reports"]').outerHTML:full.querySelector('[data-do]')?.outerHTML||'',
     note:esc(owned?T.retention:account?T.creditRule:labels.credit)};
   full.classList.add('pfAccount');
   full.innerHTML="<div class=\"pfLabel\"><svg class=\"ic ic-layers\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5\"/></svg> 4 项测试 · 10 页俄文 PDF</div><h2>完整人格画像</h2>{{progress}}<a class=\"pfPreview\" href=\"../full-portrait/#sample\"><span class=\"pfSmallFan\"><img alt=\"\" loading=\"lazy\" src=\"../full-portrait/preview-08.webp\"><img alt=\"\" loading=\"lazy\" src=\"../full-portrait/preview-10.webp\"><img alt=\"\" loading=\"lazy\" src=\"../full-portrait/preview-04.webp\"></span><span>翻看样例 <svg class=\"ic ic-up\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 18 18 6M6 6h12v12\"/></svg></span></a><p>{{hint}}</p>{{line}}<a class=\"pfMain\" href=\"../full-portrait/\">了解完整人格画像 <svg class=\"ic ic-go\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 12h16m-7-7 7 7-7 7\"/></svg></a>{{action}}<small>{{note}}</small>".replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]);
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

mountPortrait("https://api.disc-test.org/pay",['IDCS','CSDI','SCID','DSIC','ICSD','SDCI','CIDS','DCSI','ISDC','CDIS','SICD','DISC','ICDS','CSID','SDCI','DCSI','ISDC','CISD','SCDI','DSIC','IDCS','CSID','SIDC','DCIS'],{"title":"个人账户","login":"登录","logout":"退出登录","loading":"正在加载个人账户…","noscript":"请启用 JavaScript 以登录和保存结果。","go":"进入个人账户","intro":"保存测试结果，了解各项结果之间的联系，查看已购报告。","savedIntro":"已保存的结果和个人报告。","ready":"看看五项测试结果之间有什么联系。","device":"本机结果","importLocal":"添加本机结果","saveLogin":"登录并保存结果","mailLogin":"通过邮箱登录","found":"你可以选择将本机上的哪些测试结果添加到账户。","next":"下一项测试","resume":"从第 41 题继续","minutes":"{n} 分钟","ahead":"待完成","derived":"根据大五人格测试结果得出","free":"免费测试","myTests":"我的测试","overlap":"大五人格测试包含气质测试的全部 40 道题，完成后可获得两项结果。","reports":"我的报告","allReports":"全部报告","resultPage":"在测试页面查看结果","freeReports":"免费报告","purchases":"已购报告","freeEmpty":"完成测试后，即可在这里查看结果。","freeError":"无法生成 PDF，请重试。","emptyReports":"购买的个人报告将显示在这里。","orderEmail":"请用购买时的邮箱登录。","retention":"请在收到报告后 30 天内下载 PDF。","refresh":"查看进度","findReports":"登录查找报告","download":"PDF 下载截止日期","checkMail":"请查看邮箱。报告生成后会显示在这里。","history":"历史记录","historyInfo":"每项测试首次保存的结果决定你的登山路线。重测后，分数会更新。历史记录保留 365 天。","remove":"删除记录","erase":"删除人格画像并退出登录","removeQ":"删除这条记录？","eraseQ":"确定要删除人格画像吗？","removeInfo":"这条记录将从测试历史中删除。","eraseInfo":"将删除设置和已保存的结果，停止个人订阅和提醒，并结束所有会话。","stays":"订单和本机测试数据会保留。","deleted":"已删除。","stable":"情绪稳定性","mixed":"混合风格，无明显主导类型","below":"低于平均水平","average":"处于平均水平","above":"高于平均水平","diff":"选择次数之差（−24 至 +24）","percentiles":"BFAS 估算百分位","scales":"满分 20 分","means":"平均分，满分 5 分","negotiation":"我如何谈判","tasks":"哪些任务让我感兴趣","intimacy":"我如何谈论亲密关系","pressure":"压力下的变化","team":"我如何参与团队合作","social":"你的 DISC 结果偏向 I 型，热情得分高于自我主张得分。比起和对方拉近距离，你可能更难开口谈价格。见面前先写下自己的底线。","ask":"提出方案前，问问对方最在意什么。","pause":"如果你为了避免冲突而想让步，不妨先请对方给你一点时间核实期限。","terms":"先说出一个重要条件，再提出几种选择。","plan":"对比这个领域的两项任务。有计划时更容易开始吗？","trial":"试试一项小任务。没有详细计划时，什么能帮你开始？","anxiety":"等待回复可能让你焦虑。","distance":"沟通困难时你可能需要一些空间。","support":"回想你如何寻求支持。","simple":"先提出一个容易说出口的具体请求。","clarify":"说出你的请求，问问对方现在是否方便。","rush":"你可能想马上解决问题。","usual":"想想你通常如何达成共识。","rethink":"感到压力时，先等十分钟，想两种回复方式，比一比再答复。","urgent":"和同事确认一下，你们对紧急程度的看法是否一致。","pitch":"向团队介绍想法，再想想你是否喜欢工作本身。","project":"选择一项感兴趣的任务，确认预期成果。","send":"我们会发送登录链接和验证码。请使用下单时的邮箱。","consentLogin":"我同意为登录和查找订单而[处理个人数据]。","getLink":"发送链接和验证码","codeHelp":"收不到验证码？","inbox":"请查看邮箱","codeHint":"点击邮件中的链接或输入验证码。两者均在 10 分钟内有效。","code":"邮件验证码","resend":"更换邮箱或重新发送","cookie":"请允许本站使用 Cookie 后重新登录。","switchQ":"切换账户？","switchTo":"切换账户","saveTitle":"保存我的结果","choose":"请只选择你自己的测试结果。我们会保存测试日期和各项得分。","consentSave":"我同意保存所选结果 365 天并用于生成我的画像。","save":"保存所选结果","select":"请至少选择一项结果。","saved":"结果和路线已保存。","consentTitle":"数据处理说明","signedOut":"已退出，本机测试数据仍保留。","refreshed":"报告已更新。","full":"完整人格画像","pages":"个人报告（俄语 PDF）· 10 页","pitchPdf":"了解如何谈价格、选择任务、在争论时提出暂停。含表达示例和四周练习计划。","sample":"查看 PDF 样本","price":"价格","credited":"已抵扣","due":"应付金额","creditRule":"用同一邮箱以卢布购买的个人报告，符合条件且未退款的，可按实付金额抵扣。每个邮箱限购一次，无需订阅。","calc":"登录查看应付金额","checkout":"购买","noCharge":"无需补款即可领取","needAll":"下单前，请先保存生成人格画像所需的全部五项测试结果。","snapshot":"PDF 根据最近保存的结果生成。重新测试不会改变已购报告。","delivery":"俄语 PDF 将在 24 小时内发至邮箱。","name":"封面上的姓名（拉丁字母或西里尔字母）","consentBuy":"我同意为制作和发送报告而处理个人数据。","accept":"我接受销售条款。","pay":"支付","preparing":"无需补款，正在生成报告。","readyPdf":"报告已生成，请在“我的报告”中下载。","failed":"支付未完成，请重试。","verifying":"正在确认付款。报告会显示在这里并发送至邮箱。","transfer":"将得分添加到个人账户","transferNote":"两项得分和日期会在当前标签页中传入账户。你可以另行选择是否保存到服务器。","storage":"请允许网站存储数据。","authPolicy":"邮件中的链接和四位验证码在 10 分钟内有效。使用其中一个后，两者都会失效。我们用邮箱地址查找订单并计算抵扣金额。每次访问账户后，我们会通过安全 Cookie 保持登录状态，最长 400 天。如果使用的是共用设备，请在用完后退出登录。","historyPolicy":"经你单独同意后，我们会将测试类型、日期和得分保存 365 天，用于显示历史记录和提供建议，不保存每道题的答案。你可以删除历史记录或人格画像，订单和本机数据仍会保留。如需删除订单数据，请联系运营方。","orderPolicy":"报告涵盖 DISC、大五人格、职业兴趣和依恋类型，并根据大五人格中的两个维度分析气质。不含单项报告。焦虑测试报告、已退款的订单、礼品、套装、双人报告和企业订单均不参与抵扣。抵扣金额不能超过报告售价。","deliveryPolicy":"我们使用邮箱地址、封面姓名和测试得分制作并发送报告。下载期限为 30 天。制作报告所需的数据在报告发出 30 天后删除。未付款的订单在 7 天后删除相关制作数据。支付记录按常规期限保留。","consentPolicy":"我分别同意为登录、保存结果和下单而收集、存储、使用及删除数据。可联系运营方撤回同意。","refundPolicy":"按个人报告退款规则，以实际支付金额计算退款。","limit":"尝试次数过多，请稍后再试。","relogin":"请重新登录。","emailError":"请检查邮箱地址。","mailError":"发送失败，一分钟后重试。","badCode":"请核对验证码，超过 10 分钟请重新申请。","codeLimit":"次数已用完，请点击邮件链接。","badLink":"链接无效或已使用，请重新申请。","wrongAccount":"链接指向另一个账户。","badName":"请用拉丁字母或西里尔字母填写姓名，并勾选同意条款。","changed":"结果或金额有变，请刷新页面。","owned":"你已下单，请查看“我的报告”。","open":"另有待付款订单，一小时后重试。","pending":"正在生成付款链接，一分钟后重试。","file":"文件不可用，请查看邮件。","data":"请核对测试数据。","missing":"请保存所有结果。","fullHistory":"已有 200 条记录，请删除旧记录。","disabled":"暂时无法下单，进度已保存。","bank":"银行未生成链接，请稍后再试。","offline":"请检查网络连接后重试。","whyDisc":"你通常怎样与人沟通？","whyBigFive":"压力之下，什么能帮你坚持自己的立场？","whyTemperament":"你如何应对变化？","whyCareer":"看看你的兴趣和解决问题的方式有何关联。","whyAttachment":"你如何寻求支持并表达个人界限？","journey":"个人账户","interests":"你现在对什么感兴趣？","topicCareer":"职业","topicPair":"亲密关系","topicTalk":"沟通","careerQuestion":"什么样的工作会吸引我？","pairQuestion":"如何谈论亲密关系？","talkQuestion":"怎样坚持自己的立场？","remaining":"还剩 {n} 项测试","summit":"你已登顶！","filled":"已完成 {n} / 5 个部分","replay":"回顾登山过程","goal":"你的目标","report":"报告","moreTests":"更多测试","outside":"这些免费测试不计入个人画像的完成进度。","discSync":"保存 DISC 图表","discNetOnly":"这次测试仅保存了综合风格。如果你在其他浏览器中保留了本次答题记录，请在该浏览器中打开个人账户，选择“保存 DISC 图表”。","again":"重新测试","careerBenefit":"了解自己的兴趣，获取三种职业建议，并通过实践任务体验其中一种。","pairBenefit":"了解自己如何应对伴侣的疏远，以及如何寻求支持。","talkBenefit":"看看你的沟通风格如何影响协商和决策。","matchNeeded":"订购报告需要本设备上的答题记录。如果没有记录，请重新测试。","combineTests":"将「{test}」的结果与大五人格相结合，了解两者的联系，获得一条可以尝试的实用建议。","helpLogin":"收不到登录验证码","helpOrder":"付款和退款","reportPrice":"4.99 美元","allTests":"全部测试","anxietyTitle":"七个安静的夜晚","anxietyOpen":"打开练习册","lang":"zh","locale":"zh-CN","arrow":"→","names":{"disc":["支配型","影响型","稳健型","谨慎型"],"bf":["开放性","尽责性","外向性","宜人性","神经质","智识","感受力","勤奋","条理性","热情","自我主张","同情心","礼貌","情绪易变","退缩"],"tp":["外向性","情绪稳定性"],"career":["动手实践","研究探索","创意表达","帮助他人","创业经营","组织管理"],"at":["关系焦虑","回避亲密"]},"titles":{"disc":"DISC","bf":"大五人格","tp":"气质","career":"职业测评","at":"依恋"},"flat":"所有方向得分相同","weak":"目前尚无明显的兴趣倾向","reasons":{"disc":"你通常怎样与人沟通？","bf":"压力之下，什么能帮你坚持自己的立场？","tp":"你如何应对变化？","career":"看看你的兴趣和解决问题的方式有何关联。","at":"你如何寻求支持并表达个人界限？"},"sampleUrl":"../../ru/portrait/example.pdf","take":"开始测试","continueTest":"继续大五人格测试","email":"邮箱","delete":"删除","offer":"付费服务协议","freeModule":"free-report.js?v=95ee1f100c64","freeDownload":"下载 PDF","freeWait":"正在生成 PDF…","j":{"p1":"性格的力量","p2":"新视野","p3":"内心的火焰","p4":"和谐","route":"路线","tests":"我的测试","reports":"报告","ideas":"发现","awards":"成就","optional":"可选","result":"结果","open":"查看","first":"第一步","joined":"新的联系","three":"三座高峰","how":"如何获得","won":"已获得","nextPrize":"下一项成就","bought":"已购买报告","one":"完成三座主峰上的任意一项测试。","pair":"选择下列任意一组，完成其中的两项测试。","all":"完成这座山峰的所有项目。","summit":"完成十个主要项目。“和谐”为可选项目。","complete":"你已经登上了全部三座主峰。","c1":"在群体中发言时，你的沟通风格如何帮助你？","c2":"同事感到不安时，你会先给建议还是先倾听？","c3":"面对棘手的谈话，你如何平衡逻辑和情绪？","c4":"在几项任务之间做选择时，什么最能激励你？","start":"在地图上选择第一项测试","prev":"上一座山峰","next":"下一座山峰","jump":"跳过","reached":"已登顶","two":"做一项测试，完成两个项目","firstStop":"第一站","nextStop":"下一站","save":"保存到我的账户","here":"可换用其他设备继续。","savePrivate":"将分数转到此标签页，然后设置密码进行保存。","resume":"全部 11 项测试的结果都可以保存。用同一邮箱登录，即可恢复登山路线和成就。","choose":"选择测试","plan":"成长计划","scales":"各维度得分","pickReport":"选择报告","from":"起价","socMid":"中间值","or":"或","noType":"无明确类型","max20":"每个维度满分为20分。","openScore":"查看结果","selectAll":"全选","selectOther":"全选（焦虑测试除外）","clear":"取消选择","privateConsent":"我同意保存日期、测试完成状态和加密的GAD-7分数。","password":"为此结果设置密码","length":"至少10个字符。请妥善保存，以便在其他设备上使用。无法通过邮箱重置密码。","repeat":"再次输入密码","decrypt":"此结果的密码","unsupported":"浏览器需支持 Web Crypto。","mismatch":"请检查密码长度并确保两次输入一致。","wrong":"无法打开结果，请检查密码。","history":"每项测试首次保存的结果决定你的登山路线。重测后，分数会更新。历史记录保留 365 天。","privacy":"答案和笔记保留在浏览器中。统计仅记录测试的开始和完成。你可以另行选择将日期和加密的GAD-7分数保存到账户中。密码不会上传。","noNew":"此标签页没有新结果。请返回测试页面保存结果。","need":"下单前，请先保存生成人格画像所需的全部五项测试结果。","saveOk":"结果和路线已保存。","account":"个人账户","settings":"设置","portrait":"个人账户","pdf":"下载 PDF","myRoute":"路线","lang":"zh","close":"关闭","derived":"根据大五人格测试结果得出","nextTest":"下一项测试","overlap":"大五人格测试包含气质测试的全部 40 道题，完成后可获得两项结果。","transferNote":"两项得分和日期会在当前标签页中传入账户。你可以另行选择是否保存到服务器。","testsTitle":"我的测试","storage":"请允许网站存储数据。","credit":"用同一邮箱以卢布购买的个人报告，符合条件且未退款的，可按实付金额抵扣。每个邮箱限购一次，无需订阅。","full":"完整人格画像","report":"报告","quick":"9 分钟","paidPair":"DISC 双人报告","team":"DISC 团队应用","duo":"双人大五人格报告","eqName":"情绪智力","eqCount":"每个主题有四道题。数字表示你选择“经常”或“总是”的次数。","iqLabels":["图形规律","空间推理","数字推理","言语推理"],"iqPoints":"换算分数","iqRight":"答对","iqSkip":"跳过","iqInfo":"分数由答对的题数换算而来，范围为 40 至 160 分。这套题没有按年龄划分的常模，不能用来测量智商。","sep":" / "},"settings":{"title":"设置","first":"名","last":"姓","optional":"选填","avatar":"头像","avatarNames":{"initials":"姓名首字母","peaks":"山峰","dunes":"沙丘","forest":"森林","city":"城市","sail":"帆船","bridge":"大桥","lighthouse":"灯塔"},"identity":"姓名选填。购买个人报告时会自动填入，付款前可以修改。","interests":"你现在对什么感兴趣？","mail":"邮件订阅","tips":"根据结果提供建议","tipsHint":"根据你的测试结果推荐实用练习。","news":"新测试和报告","newsHint":"了解 Selfmio 最新推出的测试和报告。","offers":"优惠活动","offersHint":"报告和套装的优惠信息。","language":"邮件语言","stop":"取消所有订阅","undo":"恢复之前的选择","off":"已关闭所有订阅","service":"登录验证码、收据和你申请的报告仍会正常发送。","reminder":"重新测试提醒","delay":"从保存之日算起，在你选择的时间发送一次邮件提醒。","choose":"测试","none":"不提醒","m3":"3 个月后","m6":"6 个月后","m12":"12 个月后","again":"这是你设置的测试提醒。方便时可以再测一次。","take":"重新测试","sessions":"设备和登录","current":"当前设备","other":"其他会话","since":"登录时间","end":"退出所有其他设备","ended":"其他会话已结束。","cancel":"取消","save":"保存更改","saved":"设置已保存。","saveFailed":"未能保存设置。请稍等一分钟后重试。","stale":"设置已更改，请刷新页面并重新选择。","invalid":"姓名合计不超过 60 个字符，可使用文字、空格、连字符和撇号。","terms":"保存即表示我同意接收所选邮件以及已开启的提醒。","policy":"我们会保存你选填的姓名、头像和兴趣主题，直到你修改或删除。付款前可修改姓名。我们还会保存邮件语言、订阅选择以及一次性提醒的测试和日期。可在设置中或通过邮件链接取消。选择记录保留三年。可在设置中结束其他会话。","erase":"将删除设置和已保存的结果，停止个人订阅和提醒，并结束所有会话。","tests":{"disc":"DISC","bf":"大五人格","tp":"气质","career":"职业测评","at":"依恋","iq":"IQ","eq":"EQ","types":"16种人格类型","socionics":"社会人格学","enneagram":"九型人格","anxiety":"焦虑自测"}},"reader":{"standard":"详细版","premium":"高级版","close":"关闭","prev":"上一组","next":"下一组"},"disc":{"intro":{"D":"你很快就能决定从哪儿入手，也愿意带头去做。你希望看到实际成效，必要时能自己调整计划。","I":"你很容易跟陌生人聊起来，也能让大家对一个点子产生兴趣。跟人交流让你有干劲，重复的工作容易让你厌倦。","S":"你说到做到，做事有始有终，也常帮意见不同的人找到共同点。你看重彼此信任，喜欢做事心里有数。","C":"做决定前，你会核实情况、问清要求。你希望事先知道，怎样才算把工作做好了。","DI":"你很快就能定下方向，带动大家一起干。兴头上，你有时会答应一些团队来不及做完的事。","DC":"你习惯把复杂的问题拆开，逐一核实计划的依据。有时别人听到你的提问，会觉得语气比你本意更严厉。","DS":"你喜欢自己决定用什么方法达成目标。只要分清轻重缓急，就能稳稳当当地把事做完。","ID":"你擅长引起大家的兴趣，也常主动提出带项目。有时留给细节的时间就不够了。","IS":"你能看出团队里谁需要帮忙。可要是得告诉对方这份工作需要重做，你可能会有些为难。","IC":"你能把想法讲得让人印象深刻，也会拿出事实来支持观点。有时发言前还想再核实一遍。","SI":"你愿意听双方把话说完，帮大家找到能达成一致的地方。有时自己的不同意见反倒没说出口。","SC":"你喜欢按清楚的步骤做事，边做边检查细节。临时改计划可能会打乱你的节奏。","SD":"你有耐心花很长时间做好一件事。一旦认准了一个方案，别人就很难说服你改变主意。","CD":"你很快就能发现问题，也会直接指出来。说清楚错误会影响什么，同事更容易听进去。","CS":"你会仔细核对细节，喜欢用经过验证的方法。事先知道要做到什么程度，你就更容易上手。","CI":"你能把复杂的问题研究透，再用几句大白话讲清楚。有时想把每个细节都核实好，迟迟没把发现告诉大家。"},"display":{"how":"如何读图","net":"综合"},"keys":{"D":"支配型","I":"影响型","S":"稳健型","C":"谨慎型"},"again":"重新测试","buy":"购买报告 · {price}","ui":{"report.graphTitle":"DISC 风格图","report.graphAria":"DISC 风格图表","report.legendNet":"综合风格","report.legendMost":"外在形象","report.legendLeast":"本真自我","report.statsTitle":"风格强度","report.traits":"关键特质","report.howto":"\u003cb>读图方法\u003c/b>　计算每种风格的综合得分时，用选择“最像”的次数减去选择“最不像”的次数。外在形象是你在工作中希望展现的样子，本真自我是你不刻意调整时的自然表现。高于中线（50%）的风格较为明显。"}},"records":{"tests":{"iq":["IQ",5,6],"eq":["EQ",5,4],"types":["16种人格类型",4,5],"socionics":["社会人格学",4,32],"enneagram":["九型人格",9,20],"anxiety":["焦虑自测",1,21]},"labels":["交流","独处","事实","可能性","逻辑","价值观","事先计划","灵活应变"],"names":["务实的组织者","行动派探索者","团队协调者","气氛营造者","策略规划师","创意发起人","团队导师","善于发现联系的人","秩序维护者","动手实践者","可靠的支持者","细节观察者","系统设计者","独立研究者","变革引导者","意义探索者"],"types":["完美型","助人型","成就型","自我型","观察型","忠诚型","活跃型","领袖型","和平型"],"socio":["ESI (德莱塞) · 伦理感觉内向型","SEI (大仲马) · 感觉伦理内向型","LSI (高尔基) · 逻辑感觉内向型","SLI (加宾) · 感觉逻辑内向型","EII (陀思妥耶夫斯基) · 伦理直觉内向型","IEI (叶赛宁) · 直觉伦理内向型","LII (罗伯斯庇尔) · 逻辑直觉内向型","ILI (巴尔扎克) · 直觉逻辑内向型","ESE (雨果) · 伦理感觉外向型","SEE (拿破仑) · 感觉伦理外向型","LSE (施季里茨) · 逻辑感觉外向型","SLE (朱可夫) · 感觉逻辑外向型","EIE (哈姆雷特) · 伦理直觉外向型","IEE (赫胥黎) · 直觉伦理外向型","LIE (杰克·伦敦) · 逻辑直觉外向型","ILE (堂吉诃德) · 直觉逻辑外向型"],"axes":[["内向","外向"],["感觉","直觉"],["伦理","逻辑"],["有序","灵活"]],"topics":["自我觉察","回应前的停顿","核实猜测","给予支持","表达感受"],"levels":["焦虑症状极轻微","轻度焦虑症状","中度焦虑症状","重度焦虑症状"],"note":["你的回答和笔记会保留在浏览器中。我们只统计测试的开始和完成情况。你也可以选择将测试日期和加密后的 GAD-7 分数保存到账户中。密码不会上传。","分数反映的是过去两周内症状出现的频率。不能据此作出诊断，也不能用它来判断你的性格。","如果焦虑一直没有缓解，或已影响日常生活，请咨询医生或临床心理专业人员。如果你正面临紧急危险，请拨打当地的紧急求助电话。","建议你和专业人员谈谈测试结果。可以举个最近的例子，说说哪些日常事务做起来比以前困难了。"]}});})();