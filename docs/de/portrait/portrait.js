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
  function summary(x){
    const v=x.v,n=names[x.kind],[i,j]=rank(v);
    if(x.kind==='disc'){
      if(v[i]<=2||v[i]===v[j])return T.mixed;
      return 'DISC'[i]+(v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'')+' · '+n[i];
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
  return {price,titles,keys,names,clean,combine,summary,level,mean,routes,hint,rank};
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
'use strict';
function mountPortrait(endpoint,blocks,T){
 const $=s=>document.querySelector(s),root=$('#profile'),dialog=$('#modal'),inside=$('#inside');
 const M=portraitModel(T),bf=bfScoring(),career=careerModel();
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const money=n=>'<bdi>'+new Intl.NumberFormat(T.locale,{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100)+'</bdi>';
 const date=n=>new Date(n).toLocaleDateString(T.locale);
 const address=value=>'<bdi dir="ltr">'+esc(value)+'</bdi>';
 const countOf=n=>T.lang==='ru'?n+' из 5':T.lang==='ar'?n+' من 5':n+' / 5';
 initAccountHeader();
 document.querySelectorAll('.topbar .personal-link').forEach(a=>a.setAttribute('aria-current','page'));
 initAccountLanguage($('#language'));
 const auth=document.createElement('button');
 auth.type='button';auth.id='auth';
 const paths={disc:'../',bf:'../big-five/',tp:'../temperament/',career:'../career-test/',at:'../attachment/'};
 const durations={disc:10,bf:15,tp:6,career:5,at:5};
 const tests=['disc','bf','career','at'];
 const reasons=T.reasons;
 const products={anxiety:T.anxietyTitle,disc:'DISC',bigfive:M.titles.bf,career:M.titles.career,attachment:M.titles.at,portrait:T.full};
 const errors={limit:T.limit,login:T.relogin,email:T.emailError,mail:T.mailError,code:T.badCode,codeLimit:T.codeLimit,link:T.badLink,
   switchAccount:T.wrongAccount,consent:T.badName,changed:T.changed,owned:T.owned,open:T.open,pending:T.pending,file:T.file,
   data:T.data,missing:T.missing,full:T.fullHistory,disabled:T.disabled,bank:T.bank};
 const session='disc.portrait.session',pendingAt='disc.portrait.at';
 const get=(key,temporary=false)=>{try{return JSON.parse((temporary?sessionStorage:localStorage).getItem(key))}catch{return null}};
 let sessionId='',account=null,local=[],busy=false;
 let order=new URLSearchParams(location.search).get('order');
 if(!/^MP-\d{6}-[A-Z0-9]{6}$/.test(order))order=null;
 const failed=new URLSearchParams(location.search).has('failed');
 // Remove the credential from the address bar before any network request.
 let loginTicket=location.hash.startsWith('#login=')?location.hash.slice(7):null;
 if(location.search||loginTicket!==null)history.replaceState(null,'',location.pathname);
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
   const r=get('disc.last');
   if(r&&Array.isArray(r.m)&&Array.isArray(r.l)&&r.m.length===24&&r.l.length===24){
     const score={D:0,I:0,S:0,C:0};
     if(blocks.every((set,i)=>set[r.m[i]]&&set[r.l[i]]&&r.m[i]!==r.l[i])){
       blocks.forEach((s,i)=>{score[s[r.m[i]]]++;score[s[r.l[i]]]--});
       add('disc',Date.parse(r.t),Object.values(score));
     }
   }
   const b=get('disc.bfLast'),tp=get('disc.temperament.v1')||get('disc.temperament.v1',true);
   if(b&&(/^[1-5]{100}$/.test(b.a)||bf.validSums(b.s))){
     const s=bf.score(bf.validSums(b.s)?{s:b.s}:{a:b.a});
     add('bf',Number(b.d),['O','C','E','A','N'].map(k=>s.tr[k]).concat(['IT','OP','IN','OR','EN','AS','CO','PO','VO','WI'].map(k=>s.asp[k])));
   }else if(tp?.done&&/^[0-5]{100}$/.test(tp.a)&&bf.ORDER.every((item,i)=>!['EN','AS','VO','WI'].includes(item.slice(0,2))||tp.a[i]!=='0')){
     const t=bf.score({a:tp.a}).tr;
     let stamp=tp.portraitAt||tp.completed||get('disc.portrait.tp.time',true);
     if(!stamp){stamp=Date.now();try{sessionStorage.setItem('disc.portrait.tp.time',String(stamp))}catch{}}
     add('tp',stamp,[t.E,100-t.N]);
   }
   const key='disc.career.interests.v1',v=get(key);
   if(career.valid(v)&&v.length===30)add('career',Number(get(key+'.completed')),Object.values(career.profile(v).scores));
   const a=M.clean(get(pendingAt,true));
   if(a?.kind==='at')data.push(a);
   return data;
 }
 function msg(s,alert=false){
   const el=$('#msg');el.textContent=s;el.hidden=!s;el.classList.toggle('alert',alert);
   if(s)el.scrollIntoView({block:'nearest'});
 }
 async function api(op,body={}){
   const r=await fetch(endpoint+'/portrait/'+op,{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,lang:T.lang,sessionMode:'cookie',sessionId}),signal:AbortSignal.timeout(30000)});
   if(op==='file'&&r.ok&&r.headers.get('content-type')?.startsWith('application/pdf'))return r.blob();
   const x=await r.json();
   if(!x.ok){
     if(x.error==='login'){forget();dialog.close();render()}
     throw Object.assign(new Error(errors[x.error]||T.offline),{code:x.error});
   }
   return x;
 }
 function forget(){
   sessionId='';clearLegacy();account=null;
   try{sessionStorage.removeItem(pendingAt)}catch{}
 }
 const fresh=()=>local.filter(x=>!account?.rows.some(y=>y.kind===x.kind&&y.at===x.at));
 const button=(act,txt,cls='')=>`<button type="button" class="${cls}" data-do="${act}">${txt}</button>`;
 const cta=(k,p,label)=>`<a class="btn" href="${paths[k]+(k==='bf'&&p.tp&&!p.bf&&local.some(x=>x.kind==='tp')?'#temperament':'')}">${label||T.take}</a>`;
 const check=text=>`<label class="check"><input type="checkbox" required name="consent"><span>${text}</span></label>`;
 const consent=text=>check(text+' <a target="_blank" rel="noopener" href="../consent/#portrait">'+T.consentTitle+'</a>');
 function details(x){
   const k=x.kind,unit={disc:T.diff,bf:T.percentiles,career:T.scales,tp:T.percentiles,at:T.means}[k];
   return `<div class="table"><small>${unit}</small>`+M.names[k].map((n,i)=>`<div class="row"><span>${n}</span><b>${k==='at'?M.mean(x.v[i]):x.v[i]}</b></div>`).join('')+'</div>';
 }
 function render(){
   local=read();
   const saved=account?.rows||[],p=M.combine(account?saved:local),todo=M.keys.filter(k=>!p[k]);
   const count=5-todo.length;
   const next=tests.find(k=>!p[k]),available=fresh();
   const canImport=available.length>0;
   const resume=next==='bf'&&p.tp&&local.some(x=>x.kind==='tp');
   const primaryLogin=!canImport&&!account&&!sessionId;
   auth.className=primaryLogin?'':'link';
   auth.textContent=primaryLogin?T.mailLogin:account||sessionId?T.logout:T.login;
   const unlocked=M.routes.filter((_,i)=>M.hint(p,i)).length;
   const source=account?address(account.email):T.device;
   const complete=count===5;
   const headline=resume?T.continueTest:next?T.next+' · '+M.titles[next]:'';
   const actions=canImport?button('save',account?T.importLocal+' ('+available.length+')':T.saveLogin):'';
   const nextCard=(!complete&&(!account||!canImport||!available.some(x=>x.kind===next)))?`<section class="panel"><h2>${headline}</h2><p>${reasons[next]}</p>
   <div class="controls">${cta(next,p,resume?T.resume:T.take)}<small>${T.minutes.replace('{n}',resume?9:durations[next])}</small></div></section>`:'';
   const methods=M.keys.map(k=>{
     const x=p[k],data=x?`<details><summary>${M.summary(x)}</summary>${details(x)}</details>`:'';
     return `<article class="line"><div class="row"><h3>${M.titles[k]}</h3><span class="pill ${x?'ok':''}">${x?x.derived?T.derived:date(x.at):T.ahead}</span></div>
       ${data||'<p class="small">'+reasons[k]+'</p>'}<a href="${paths[k]}">${x?T.take:T.free} ${T.arrow}</a></article>`;
   }).join('');
   const routes=M.routes.map(([title,...ks],i)=>{
     const hint=M.hint(p,i),missing=ks.filter(k=>!p[k]);
     return `<article class="line"><h3>${title}</h3><small>${ks.map(k=>M.titles[k]).join(' + ')}</small>
       ${hint?'<p>'+hint+'</p>':'<a href="'+paths[missing[0]]+'">'+(missing.length>1?T.start:T.unlock)+' · '+M.titles[missing[0]]+' '+T.arrow+'</a>'}</article>`;
   }).join('');
   const archive=saved.map(x=>`<details class="line"><summary>${M.titles[x.kind]} · ${date(x.at)}</summary>${details(x)}${button('remove:'+x.id,T.remove,'link danger')}</details>`).join('');
   const orders=account?.orders.map(o=>`<div class="line"><strong>${products[o.source]}</strong><small>${date(o.date)} · ${address(o.num)} · ${o.currency==='RUB'?money(o.amount):esc((o.amount/100)+' '+o.currency)}</small>
     ${o.until&&o.source==='anxiety'?button('workbook:'+esc(o.num),T.anxietyOpen,'link')+' · ':''}${o.until?button('file:'+esc(o.num),T.download+' '+date(o.until),'link') :'<small>'+T.checkMail+'</small>'}</div>`).join('');
   const reports=`<section class="panel" id="reports"><h2>${T.reports}</h2>${orders||'<p>'+(account?T.emptyReports:T.orderEmail)+'</p>'}
     <small>${T.retention}</small>${button(account?'refresh':'login',account?T.refresh:T.findReports,'link')}</section>`;
   root.innerHTML=`<div class="hero"><div class="stack"><div class="small source">${source}</div><h1>${T.title}</h1>
   <p>${complete?T.ready:account?T.savedIntro:T.intro}</p>
   <div class="controls">${actions}${account?'<a href="#reports">'+T.reports+' ↓</a>':''}</div>
   ${canImport?'<small>'+T.found+'</small>':''}</div>
   <div class="ring" style="--p:${count*20}%"><b>${countOf(count)} <small>${T.myTests}</small></b></div></div>
   <div class="columns"><div class="column">${nextCard}${complete?premium(true):''}
   <section class="panel"><div class="row"><h2>${T.insights}</h2><span class="pill ok">${T.unlocked} ${countOf(unlocked)}</span></div>${routes}<small>${T.caution}</small></section>
   ${!complete?premium(false):''}</div><div class="column">
   <section class="panel"><h2>${T.myTests}</h2>${methods}<small>${T.overlap}</small></section>
   ${reports}${account?'<section class="panel"><h2>'+T.history+' · '+saved.length+'</h2><small>'+T.historyInfo+'</small>'+archive+button('erase',T.erase,'link danger')+'</section>':''}
   </div></div>`;
   root.querySelector(primaryLogin?'.hero .controls':'.hero .source').append(auth);
 }
 function premium(complete){
   const price=account?.due??M.price;
   return `<section class="panel premium"><span class="pill">${T.pages}</span><h2>${T.full}</h2>
   <p>${T.pitchPdf}</p>
   <a href="${T.sampleUrl}" target="_blank" rel="noopener" hreflang="ru">${T.sample} ${T.arrow}</a>
   ${account?.owned?'<a href="#reports">'+T.owned+' ↓</a>':`
   <div class="line"><div class="row"><span>${T.price}</span><b>${money(M.price)}</b></div>
   ${account?'<div class="row"><span>'+T.credited+'</span><b>'+(account.credit?'− ':'')+money(account.credit)+'</b></div><div class="row"><b>'+T.due+'</b><span class="sum">'+money(price)+'</span></div>':''}</div>
   <small>${T.creditRule}</small>
   ${!account?button('login',T.calc):complete?button('purchase',price?T.checkout+' '+money(price):T.noCharge):'<p class="small">'+T.needAll+'</p>'}`}
   </section>`;
 }
 function modal(title,body,ok,action){
   inside.innerHTML='<h2 id="modalHeading">'+title+'</h2><form>'+body+'<button type="submit">'+ok+'</button></form>';
   $('#err').textContent='';
   inside.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;run(()=>action(new FormData(f)))};
   if(!dialog.open)dialog.showModal();
   inside.querySelector('input,button')?.focus();
 }
 async function finishLogin(out,save=false){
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
 function login(save=false){
   modal(T.mailLogin,`<p>${T.send}</p>
    <label>${T.email}<input type="email" name="email" dir="ltr" maxlength="64" autocomplete="email" required></label>
    ${consent(T.consentLogin)}`,T.getLink,async f=>{
      const email=f.get('email').trim(),r=await api('request',{email,consent:true});
      if(!dialog.open)return;
      // The previous API omits digits while the site and API roll out separately.
      const digits=r.digits===4?4:8;
      modal(T.inbox,`<p>${address(email)}</p><p>${T.codeHint}</p>
        <label>${T.code}<input dir="ltr" name="code" inputmode="numeric" pattern="[0-9]{${digits}}" maxlength="${digits}" autocomplete="one-time-code" required></label>
        ${button('login',T.resend,'link')}`,T.login,async g=>{
        await finishLogin(await api('verify',{id:r.id,code:g.get('code')}),save);
      });
   });
 }
 function importPanel(){
   if(!account)return login(true);
   const options=fresh();
   modal(T.saveTitle,`<p>${T.choose}</p>
   ${options.map((x,i)=>`<label class="check"><input type="checkbox" name="kind" value="${i}"><span>${M.titles[x.kind]} · ${date(x.at)}<br><small>${M.summary(x)}</small></span></label>`).join('')}
   ${consent(T.consentSave)}
   <small>${address(account.email)}</small>`,T.save,async f=>{
     const items=f.getAll('kind').map(i=>options[i]);
     if(!items.length)throw Error(T.select);
     const before=M.combine(account.rows);
     account=await api('save',{items,consent:true});
     const after=M.combine(account.rows);
     const unlocked=M.routes.filter((_,i)=>!M.hint(before,i)&&M.hint(after,i)).map(x=>x[0]);
     if(items.some(x=>x.kind==='at'))try{sessionStorage.removeItem(pendingAt)}catch{}
     dialog.close();render();msg(unlocked.length?T.newHint+' — '+unlocked.join(' · '):T.saved);
   });
 }
 function purchase(){
   const {due,email,credit,snapshot}=account;
   modal(T.full,`<p>${T.pages}. ${T.snapshot}</p>
    <small>${T.delivery} ${address(email)}</small>
    <label>${T.name}<input name="name" dir="auto" maxlength="60" required autocomplete="given-name"></label>
    <div>${T.price} ${money(M.price)} · ${T.credited} ${money(credit)}<br><b>${T.due} ${money(due)}</b></div>
    ${consent(T.consentBuy)}
    ${check(T.accept+' <a href="../offer/#portrait" target="_blank" rel="noopener">'+T.offer+'</a>')}`,due?T.pay+' '+money(due):T.noCharge,async f=>{
      const r=await api('order',{name:f.get('name'),consent:true,due,snapshot});
      if(r.url&&new URL(r.url).protocol==='https:'){location.assign(r.url);return}
      if(!r.covered)throw Error(T.bank);
      dialog.close();await refresh();msg(T.preparing);poll(0);
   });
 }
 async function refresh(){
   const legacy=!sessionId&&get(session,true);
   const result=await api('me',legacy?{legacy}:{});
   clearLegacy();
   sessionId=result.sessionId||'';
   account=result.guest?null:result;
   render();
 }
 function poll(i){
   if(i>10||!sessionId||account?.orders.some(x=>x.source==='portrait'&&x.until))return;
   setTimeout(async()=>{
     if(!sessionId||dialog.open)return;
     if(!busy)await run(refresh);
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
     const reason=e instanceof TypeError||e.name==='TimeoutError'?T.offline:e.message;
     if(dialog.open)$('#err').textContent=reason;else msg(reason,true);
   }finally{busy=false;auth.disabled=false;if(submit)submit.disabled=false}
 }
 $('#close').onclick=()=>dialog.close();
 auth.onclick=()=>run(async()=>{
   if(!account&&!sessionId)return login();
   await api('logout');forget();notifyTabs();render();msg(T.signedOut);
 });
 document.addEventListener('click',event=>{
   const ctrl=event.target.closest('[data-do]');if(!ctrl)return;
   const [action,id]=ctrl.dataset.do.split(':');
   run(async()=>{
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
     if(action==='file'){
       const blob=await api('file',{num:id});
       const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=id+'.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
     }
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
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 window.addEventListener('pagehide',()=>{root.replaceChildren();inside.replaceChildren()});
 run(async()=>{
   try{
     if(loginTicket!==null){
       const ticket=loginTicket;loginTicket=null;
       return await openEmail(ticket);
     }
     await refresh();
   }catch(e){render();throw e}
   if(order){
     if(failed)msg(T.failed,true);
     else{msg(account?T.verifying:T.orderEmail);poll(0)}
   }
 });
}

mountPortrait("https://api.disc-test.org/pay",['IDCS','CSDI','SCID','DSIC','ICSD','SDCI','CIDS','DCSI','ISDC','CDIS','SICD','DISC','ICDS','CSID','SDCI','DCSI','ISDC','CISD','SCDI','DSIC','IDCS','CSID','SIDC','DCIS'],{"title":"Mein Profil","login":"Anmelden","logout":"Abmelden","loading":"Ergebnisse werden geladen…","noscript":"Aktivieren Sie JavaScript zum Anmelden und Speichern.","go":"Zum Konto","intro":"Speichern Sie Ergebnisse, entdecken Sie Zusammenhänge und finden Sie Ihre gekauften Berichte.","savedIntro":"Ihre gespeicherten Ergebnisse und persönlichen Berichte.","ready":"So hängen Ihre fünf Testergebnisse zusammen.","device":"Auf diesem Gerät","importLocal":"Ergebnisse vom Gerät hinzufügen","saveLogin":"Anmelden und speichern","mailLogin":"Per E-Mail anmelden","found":"Sie entscheiden, welche Ergebnisse Sie übernehmen.","next":"Nächster Test","resume":"Ab Frage 41 fortsetzen","minutes":"Kostenlos · {n} Min.","ahead":"Offen","derived":"Aus dem Big-Five-Test","free":"Kostenlos starten","myTests":"Meine Tests","overlap":"Der Big-Five-Test enthält alle 40 Temperamentfragen und liefert beide Ergebnisse.","reports":"Meine Berichte","emptyReports":"Hier erscheinen Ihre bezahlten Einzelberichte.","orderEmail":"Melden Sie sich mit der E-Mail-Adresse Ihrer Bestellung an.","retention":"Laden Sie PDFs innerhalb von 30 Tagen nach Versand herunter.","refresh":"Status prüfen","findReports":"Anmelden und Berichte finden","download":"PDF herunterladen bis","checkMail":"Prüfen Sie Ihr Postfach. Fertige Berichte erscheinen hier.","insights":"Was Ihre Ergebnisse nahelegen","unlocked":"Freigeschaltet","caution":"Vergleichen Sie die Hinweise mit Ihren Erfahrungen. Die Tests erlauben keine Diagnose oder Beurteilung der Berufseignung.","start":"Beginnen mit","unlock":"Freischalten mit","history":"Verlauf","historyInfo":"Ihr Profil nutzt die neuesten Ergebnisse. Einträge bleiben 365 Tage gespeichert.","remove":"Eintrag löschen","erase":"Profil löschen und abmelden","removeQ":"Eintrag löschen?","eraseQ":"Profil löschen?","removeInfo":"Dieser Eintrag wird entfernt.","eraseInfo":"Alle gespeicherten Ergebnisse werden gelöscht und alle Sitzungen beendet.","stays":"Bestellungen und lokale Testdaten bleiben erhalten.","deleted":"Gelöscht.","stable":"Emotionale Stabilität","mixed":"Mischstil ohne klare Dominanz","below":"unterdurchschnittlich","average":"durchschnittlich","above":"überdurchschnittlich","diff":"Auswahldifferenz von −24 bis +24","percentiles":"Geschätzte BFAS-Perzentile","scales":"Punkte von 20","means":"Mittelwerte von 5","negotiation":"Wie ich verhandle","tasks":"Welche Aufgaben mich interessieren","intimacy":"Wie ich über Nähe spreche","pressure":"Was sich unter Druck ändert","team":"Wie ich im Team arbeite","social":"Stil I fällt auf. Ihre Begeisterung überwiegt Ihre Durchsetzungskraft. Vielleicht fällt Ihnen der Kontakt leichter als die Preisnennung. Notieren Sie vorher Ihre Mindestbedingungen.","ask":"Fragen Sie vor Ihrem Angebot, was Ihrem Gegenüber am wichtigsten ist.","pause":"Wenn Sie um des Friedens willen nachgeben möchten, bitten Sie um Zeit zur Terminprüfung.","terms":"Nennen Sie eine wichtige Bedingung und bieten Sie Optionen an.","plan":"Vergleichen Sie zwei Aufgaben. Hilft ein klarer Plan beim Einstieg?","trial":"Probieren Sie eine kleine Aufgabe aus. Was hilft Ihnen, ohne genauen Plan zu starten?","anxiety":"Auf eine Antwort zu warten kann Sie verunsichern.","distance":"In schwierigen Gesprächen brauchen Sie vielleicht Abstand.","support":"Erinnern Sie sich, wie Sie um Unterstützung gebeten haben.","simple":"Beginnen Sie mit einer konkreten, einfachen Bitte.","clarify":"Äußern Sie Ihre Bitte und fragen Sie, was dem anderen gerade passt.","rush":"Vielleicht möchten Sie Dinge sofort klären.","usual":"Denken Sie daran, wie Sie sonst Vereinbarungen treffen.","rethink":"Warten Sie unter Druck zehn Minuten und vergleichen Sie beide Antwortentwürfe.","urgent":"Fragen Sie im Team, ob andere die gleiche Dringlichkeit sehen.","pitch":"Stellen Sie dem Team eine Idee vor und prüfen Sie, ob Ihnen die Arbeit selbst gefallen hat.","project":"Wählen Sie eine interessante Aufgabe und klären Sie das erwartete Ergebnis.","send":"Wir senden Link und Code. Nutzen Sie die E-Mail-Adresse der Bestellung.","consentLogin":"Ich willige in die Datenverarbeitung für Anmeldung und Bestellsuche ein.","getLink":"Link und Code anfordern","inbox":"Postfach prüfen","codeHint":"Nutzen Sie den Link oder geben Sie den Code ein. Beides gilt 10 Minuten.","code":"Code aus der E-Mail","resend":"Adresse ändern oder erneut senden","cookie":"Erlauben Sie Cookies und melden Sie sich erneut an.","switchQ":"Konto wechseln?","switchTo":"Konto wechseln","saveTitle":"Meine Ergebnisse speichern","choose":"Wählen Sie nur eigene Tests. Datum und Skalenwerte werden gespeichert.","consentSave":"Ich stimme der Speicherung für 365 Tage und der Erstellung meines Profils zu.","save":"Auswahl speichern","select":"Wählen Sie mindestens ein Ergebnis.","saved":"Ergebnisse gespeichert. Profil aktualisiert.","newHint":"Neue Erkenntnisse","consentTitle":"Datenverarbeitung","signedOut":"Abgemeldet. Lokale Daten bleiben erhalten.","refreshed":"Berichte aktualisiert.","full":"Vollständiges Persönlichkeitsprofil","pages":"Persönliches PDF auf Russisch · 10 Seiten","pitchPdf":"Preise verhandeln, Aufgaben wählen und Gesprächspausen vereinbaren. Mit Beispielsätzen und Vierwochenplan.","sample":"PDF-Beispiel ansehen","price":"Preis","credited":"Angerechnet","due":"Restbetrag","creditRule":"In Rubel bezahlte persönliche Berichte dieser Adresse ohne Erstattung werden angerechnet. Einmalkauf pro Adresse.","calc":"Anmelden und Restbetrag prüfen","checkout":"Bestellen für","noCharge":"Ohne Aufpreis erhalten","needAll":"Speichern Sie zuerst alle Ergebnisse.","snapshot":"Das PDF basiert auf den letzten gespeicherten Ergebnissen. Neue Tests ändern es nicht.","delivery":"Wir senden das russische PDF innerhalb von 24 Stunden per E-Mail.","name":"Name in lateinischen oder kyrillischen Buchstaben","consentBuy":"Ich willige in die Datenverarbeitung für Erstellung und Versand ein.","accept":"Ich akzeptiere die AGB.","pay":"Zahlen","preparing":"Kein Aufpreis. Bericht wird erstellt.","readyPdf":"Unter Meine Berichte verfügbar.","failed":"Zahlung unvollständig. Bitte erneut versuchen.","verifying":"Zahlung wird geprüft. Der Bericht kommt hier und per E-Mail.","transfer":"Werte ins Profil übernehmen","transferNote":"Beide Werte und das Datum werden in diesem Tab übertragen. Die Speicherung auf dem Server ist freiwillig.","storage":"Erlauben Sie die Speicherung von Websitedaten.","authPolicy":"Link und vierstelliger Code gelten 10 Minuten. Die Verwendung eines der beiden entwertet beide. Die E-Mail-Adresse dient der Bestellsuche und Anrechnung. Ein sicheres Cookie hält Sie bis zu 400 Tage ab jedem Besuch angemeldet. Melden Sie sich auf gemeinsam genutzten Geräten ab.","historyPolicy":"Mit gesonderter Zustimmung speichern wir Testart, Datum und Werte für Verlauf und Tipps 365 Tage, ohne Einzelantworten. Einträge oder Profil sind löschbar. Bestellungen und lokale Daten bleiben. Kontaktieren Sie uns zu Bestelldaten.","orderPolicy":"Enthält DISC, Big Five, Berufswahl und Bindung. Temperament folgt aus zwei Big-Five-Merkmalen. Keine Einzelberichte enthalten. Geschenke, Pakete, Paar- und Firmenkäufe sind von der Anrechnung bis zum Kaufpreis ausgeschlossen.","deliveryPolicy":"Wir nutzen E-Mail, Namen und Werte. Download für 30 Tage. Erstellungsdaten werden 30 Tage nach Versand oder ohne Zahlung nach 7 Tagen gelöscht. Für Rechnungen gelten die üblichen Fristen.","consentPolicy":"Ich willige getrennt für Anmeldung, Ergebnisse und Bestellung in Erhebung, Speicherung, Nutzung und Löschung ein. Widerruf beim Betreiber möglich.","refundPolicy":"Für Erstattungen gelten die Regeln für Einzelberichte bezogen auf den gezahlten Betrag.","limit":"Zu viele Versuche. Bitte warten.","relogin":"Bitte erneut anmelden.","emailError":"E-Mail-Adresse prüfen.","mailError":"Versand fehlgeschlagen. Eine Minute warten.","badCode":"Code prüfen. Nach 10 Minuten neue E-Mail anfordern.","codeLimit":"Versuche aufgebraucht. Link benutzen.","badLink":"Link ungültig oder benutzt. Neue E-Mail anfordern.","wrongAccount":"Dieser Link öffnet ein anderes Konto.","badName":"Lateinische oder kyrillische Buchstaben verwenden und Zustimmung prüfen.","changed":"Ergebnisse oder Preis geändert. Seite neu laden.","owned":"Schon bestellt. Meine Berichte prüfen.","open":"Andere Bestellung offen. Eine Stunde warten.","pending":"Link wird erstellt. Eine Minute warten.","file":"Datei nicht verfügbar. Postfach prüfen.","data":"Testdaten prüfen.","missing":"Alle Ergebnisse speichern.","fullHistory":"200 Einträge. Einen alten Eintrag löschen.","disabled":"Bestellung nicht möglich. Fortschritt gespeichert.","bank":"Kein Link von der Bank. Später erneut versuchen.","offline":"Verbindung prüfen und erneut versuchen.","whyDisc":"Wie kommunizieren Sie mit anderen?","whyBigFive":"Was hilft Ihnen, unter Druck Ihre Position zu vertreten?","whyTemperament":"Wie reagieren Sie auf Veränderungen?","whyCareer":"Vergleichen Sie Ihre Interessen mit Ihrer Art, Probleme zu lösen.","whyAttachment":"Wie bitten Sie um Unterstützung und setzen Grenzen?","anxietyTitle":"Sieben ruhige Abende","anxietyOpen":"Arbeitsheft öffnen","lang":"de","locale":"de-DE","arrow":"→","names":{"disc":["Dominanz","Initiative","Stetigkeit","Gewissenhaftigkeit"],"bf":["Offenheit für Erfahrungen","Gewissenhaftigkeit","Extraversion","Verträglichkeit","Neurotizismus","Intellekt","Ästhetische Offenheit","Fleiß","Ordentlichkeit","Enthusiasmus","Durchsetzungsvermögen","Mitgefühl","Höflichkeit","Reizbarkeit","Ängstlichkeit"],"tp":["Extraversion","Emotionale Stabilität"],"career":["Praktisches Arbeiten","Forschung","Kreativität","Anderen helfen","Unternehmertum","Organisation"],"at":["Verlustangst in der Beziehung","Vermeidung von Nähe"]},"titles":{"disc":"DISC","bf":"Big Five","tp":"Temperament","career":"Berufswahl","at":"Bindung"},"flat":"Alle Bereiche haben gleich viele Punkte","weak":"Noch kein deutliches Interesse","reasons":{"disc":"Wie kommunizieren Sie mit anderen?","bf":"Was hilft Ihnen, unter Druck Ihre Position zu vertreten?","tp":"Wie reagieren Sie auf Veränderungen?","career":"Vergleichen Sie Ihre Interessen mit Ihrer Art, Probleme zu lösen.","at":"Wie bitten Sie um Unterstützung und setzen Grenzen?"},"sampleUrl":"../../ru/portrait/example.pdf","take":"Test starten","continueTest":"Big-Five-Test fortsetzen","email":"E-Mail","delete":"Löschen","offer":"AGB"});})();