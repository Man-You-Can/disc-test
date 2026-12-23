(()=>{
'use strict';
// Only scale totals. No names, item responses, result links or free text in a profile.
function portraitModel(){
  const price=299000;
  const titles={disc:'DISC',bf:'Большая пятёрка',tp:'Темперамент',career:'Профориентация',at:'Тип привязанности'};
  const names={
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
  const level=n=>n<=35?'ниже среднего':n>=65?'выше среднего':'в среднем диапазоне';
  const band=n=>n<250?'низкий':n>350?'высокий':'средний';
  function summary(x){
    const v=x.v,n=names[x.kind],[i,j]=rank(v);
    if(x.kind==='disc'){
      if(v[i]<=2||v[i]===v[j])return 'Смешанный стиль без явного лидера';
      return 'DISC'[i]+(v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'')+' · '+n[i];
    }
    if(x.kind==='bf')return n[i<5?i:rank(v.slice(0,5))[0]]+' · '+level(Math.max(...v.slice(0,5)));
    if(x.kind==='career')return Math.min(...v)===v[i]?'Интересы выражены одинаково':v[i]<=10?'Пока нет ярко выраженного интереса':n.filter((_,k)=>v[k]===v[i]).join(' и ');
    if(x.kind==='at')return 'Тревога и избегание · '+v.map(z=>(z/100).toFixed(2).replace('.',',')).join(' и ')+' из 5';
    return 'Общительность '+level(v[0])+', устойчивость '+level(v[1]);
  }
  const routes=[
    ['Как я веду переговоры','disc','bf'],['Какие задачи меня увлекают','career','bf'],
    ['Как я говорю о близости','at','bf'],['Что меняется под нагрузкой','disc','tp'],
    ['Как я работаю в команде','disc','career']
  ];
  function hint(p,i){
    if(!routes[i].slice(1).every(k=>p[k]))return '';
    const b=p.bf?.v,d=p.disc?.v,a=p.at?.v;
    if(i===0){
      const sociable=d[1]>2&&b[9]>=65;
      if(sociable&&b[10]<=35)return 'В DISC заметен стиль I, а энтузиазм выражен сильнее напористости. Вам может быть легче установить контакт, чем назвать цену. Запишите минимально приемлемые условия до встречи.';
      const lead=summary(p.disc);
      return lead+'. Напористость '+level(b[10])+'. '+(b[10]>=65?'Перед тем как предложить свой вариант, спросите, что для собеседника важнее всего.':d[2]>2?'Если хочется согласиться ради спокойствия, попросите время сверить сроки.':'Сначала назовите одно важное для вас условие, затем предложите варианты.');
    }
    if(i===1)return summary(p.career)+'. '+(b[8]>=65?'Сравните две задачи из интересующей области по чёткости требований. Как меняется ваше желание начать, когда есть план?':'Выберите короткую пробу в этой области. Отметьте, что помогло начать работу без подробного плана.');
    if(i===2)return (a[0]>350?'Ожидание ответа может вызывать тревогу. ':a[1]>350?'В непростом разговоре может понадобиться дистанция. ':'Вспомните, как вы просили о поддержке. ')+(b[10]<=35?'Начните с одной конкретной просьбы, которую легко произнести.':'Сформулируйте просьбу и уточните, что сейчас удобно другому человеку.');
    if(i===3)return (d[0]>2?'Привычное стремление решить вопрос сразу':'Ваш привычный способ договариваться')+(p.tp.v[1]<=35?' под нагрузкой стоит проверить паузой. Отложите ответ на десять минут и сравните обе версии.':' можно проверить на срочной задаче. Уточните у коллеги, совпадает ли ваше ощущение срочности.');
    return summary(p.career)+'. '+(d[1]>2?'Попробуйте представить идею команде и отдельно оцените, понравилась ли сама работа.':'Возьмите в проекте одну задачу из близкой вам области. Уточните, какой результат от вас ждут.');
  }
  return {price,titles,keys,names,clean,combine,summary,level,band,routes,hint,rank};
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

'use strict';
function mountPortrait(endpoint,blocks){
 const $=s=>document.querySelector(s),root=$('#profile'),dialog=$('#modal'),inside=$('#inside');
 const M=portraitModel(),bf=bfScoring(),career=careerModel();
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const money=n=>(n/100).toLocaleString('ru-RU')+' ₽';
 const date=n=>new Date(n).toLocaleDateString('ru-RU');
 const paths={disc:'../',bf:'../big-five/',tp:'../temperament/',career:'../career-test/',at:'../attachment/'};
 const durations={disc:10,bf:15,tp:6,career:5,at:5};
 const tests=['disc','bf','career','at'];
 const reasons={disc:'Узнайте, как вы ведёте себя в разговоре.',bf:'Узнайте, что помогает вам отстаивать свои условия и как вы реагируете на давление.',career:'Сравните свои интересы с привычным способом решать задачи.',at:'Посмотрите, как вы говорите о поддержке и личных границах.',tp:'Узнайте, как вы реагируете на перемены.'};
 const products={disc:'DISC',bigfive:'Большая пятёрка',career:'Мой карьерный профиль',attachment:'Близость и дистанция',portrait:'Полный портрет личности'};
 const errors={limit:'Слишком много попыток. Попробуйте позже.',login:'Войдите заново, чтобы увидеть сохранённые результаты.',email:'Проверьте адрес электронной почты.',mail:'Не удалось отправить письмо. Повторите через минуту.',code:'Проверьте код. Если прошло 10 минут, запросите новое письмо.',codeLimit:'Попытки ввода кода закончились. Войдите по ссылке из письма.',link:'Ссылка недействительна или уже использована. Если вы ещё не вошли, запросите новое письмо.',switchAccount:'Ссылка ведёт в другой кабинет.',consent:'Укажите имя кириллицей или латиницей и проверьте согласие.',changed:'Результаты или сумма изменились. Обновите страницу перед заказом.',owned:'Портрет уже оформлен. Проверьте раздел отчётов.',open:'Есть незавершённый заказ с другими условиями. Дождитесь окончания срока оплаты в течение часа.',pending:'Платёжная ссылка готовится. Повторите через минуту.',file:'Файл больше не доступен. Проверьте письмо с отчётом.',data:'Не удалось добавить результат. Проверьте данные теста.',missing:'Сохраните все результаты в кабинете.',full:'В истории 200 записей. Удалите старую запись.',disabled:'Сейчас оформление недоступно. Ваш прогресс сохранён.',bank:'Банк не создал ссылку. Повторите позже.'};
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
   const r=await fetch(endpoint+'/portrait/'+op,{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,sessionMode:'cookie',sessionId}),signal:AbortSignal.timeout(30000)});
   if(op==='file'&&r.ok&&r.headers.get('content-type')?.startsWith('application/pdf'))return r.blob();
   const x=await r.json();
   if(!x.ok){
     if(x.error==='login'){forget();dialog.close();render()}
     throw Object.assign(new Error(errors[x.error]||'Сервис временно недоступен. Повторите позже.'),{code:x.error});
   }
   return x;
 }
 function forget(){
   sessionId='';clearLegacy();account=null;
   try{sessionStorage.removeItem(pendingAt)}catch{}
 }
 const fresh=()=>local.filter(x=>!account?.rows.some(y=>y.kind===x.kind&&y.at===x.at));
 const button=(act,txt,cls='')=>`<button type="button" class="${cls}" data-do="${act}">${txt}</button>`;
 const cta=(k,p,label)=>`<a class="btn" href="${paths[k]+(k==='bf'&&p.tp&&!p.bf&&local.some(x=>x.kind==='tp')?'#temperament':'')}">${label||'Пройти тест'}</a>`;
 const check=text=>`<label class="check"><input type="checkbox" required name="consent"><span>${text}</span></label>`;
 const privacy='<a target="_blank" rel="noopener" href="../consent/#portrait">согласие на обработку данных</a>';
 function details(x){
   const k=x.kind,unit={disc:'Разница выборов от −24 до +24',bf:'Ориентировочные процентили BFAS',career:'Баллы из 20',tp:'Ориентировочные процентили BFAS',at:'Средние оценки из 5'}[k];
   return `<div class="table"><small>${unit}</small>`+M.names[k].map((n,i)=>`<div class="row"><span>${n}</span><b>${k==='at'?(x.v[i]/100).toFixed(2).replace('.',','):x.v[i]}</b></div>`).join('')+'</div>';
 }
 function render(){
   local=read();
   const saved=account?.rows||[],p=M.combine(account?saved:local),todo=M.keys.filter(k=>!p[k]);
   const count=5-todo.length;
   const next=tests.find(k=>!p[k]),available=fresh();
   const canImport=available.length>0;
   const why=next==='bf'&&p.disc?(p.disc.v[1]>2?'Вы легко начинаете разговор. А что происходит, когда собеседник просит уступить? Сравните энтузиазм и напористость.':'Что происходит с вашим стилем общения под давлением? Сопоставьте DISC с чертами характера.'):reasons[next];
   $('#auth').textContent=account||sessionId?'Выйти':'Войти';
   const unlocked=M.routes.filter((_,i)=>M.hint(p,i)).length;
   const source=account?esc(account.email):'На этом устройстве';
   const complete=count===5;
   const headline=complete?'Все разделы открыты':next==='bf'&&p.tp?'Продолжите «Большую пятёрку»':next?'Следующий тест · '+M.titles[next]:'';
   const actions=canImport?button('save',account?'Добавить результаты с устройства ('+available.length+')':'Войти и сохранить результаты'):!account?button('login','Войти по почте'):'';
   const nextCard=(!complete&&(!account||!canImport||!available.some(x=>x.kind===next)))?`<section class="panel"><h2>${headline}</h2><p>${why}</p>
   <div class="controls">${cta(next,p,next==='bf'&&p.tp&&local.some(x=>x.kind==='tp')?'Продолжить с 41-го вопроса':'Пройти тест')}<small>Бесплатно · ${next==='bf'&&p.tp&&local.some(x=>x.kind==='tp')?9:durations[next]} мин</small></div></section>`:'';
   const methods=M.keys.map(k=>{
     const x=p[k],data=x?`<details><summary>${M.summary(x)}</summary>${details(x)}</details>`:'';
     return `<article class="line"><div class="row"><h3>${M.titles[k]}</h3><span class="pill ${x?'ok':''}">${x?x.derived?'Из «Большой пятёрки»':date(x.at):'Впереди'}</span></div>
       ${data||'<p class="small">'+reasons[k]+'</p>'}<a href="${paths[k]}">${x?'К тесту':'Пройти бесплатно'} →</a></article>`;
   }).join('');
   const routes=M.routes.map(([title,...ks],i)=>{
     const hint=M.hint(p,i),missing=ks.filter(k=>!p[k]);
     return `<article class="line"><h3>${title}</h3><small>${ks.map(k=>M.titles[k]).join(' + ')}</small>
       ${hint?'<p>'+hint+'</p>':'<a href="'+paths[missing[0]]+'">'+(missing.length>1?'Начать с теста «':'Открыть после теста «')+M.titles[missing[0]]+'» →</a>'}</article>`;
   }).join('');
   const archive=saved.map(x=>`<details class="line"><summary>${M.titles[x.kind]} · ${date(x.at)}</summary>${details(x)}${button('remove:'+x.id,'Удалить запись','link danger')}</details>`).join('');
   const orders=account?.orders.map(o=>`<div class="line"><strong>${products[o.source]}</strong><small>${date(o.date)} · ${esc(o.num)} · ${o.currency==='RUB'?money(o.amount):esc((o.amount/100)+' '+o.currency)}</small>
     ${o.until?button('file:'+esc(o.num),'Скачать PDF до '+date(o.until),'link'):'<small>Проверьте письмо с отчётом. Новые файлы появляются после сборки.</small>'}</div>`).join('');
   const reports=`<section class="panel" id="reports"><h2>Мои отчёты</h2>${orders||'<p>'+(account?'Здесь появятся оплаченные личные отчёты.':'Войдите с почтой, которую указали при покупке.')+'</p>'}
     <small>Готовые PDF доступны для скачивания 30 дней. Сохраните нужные файлы.</small>${button(account?'refresh':'login',account?'Проверить готовность':'Войти и найти отчёты','link')}</section>`;
   root.innerHTML=`<div class="hero"><div class="stack"><div class="small">${source}</div><h1>Мой портрет</h1>
   <p>${complete?'Пять методик в одном профиле. Посмотрите, как связаны ваши результаты.':account?'Ваши сохранённые результаты и личные отчёты.':'Открывайте новые выводы о себе с каждым тестом. Войдите, чтобы сохранить прогресс и открыть отчёты на другом устройстве.'}</p>
   <div class="controls">${actions}${account?'<a href="#reports">Мои отчёты ↓</a>':''}</div>
   ${canImport?'<small>На устройстве есть результаты. Вы сами выбираете, какие добавить.</small>':''}</div>
   <div class="ring" style="--p:${count*20}%"><b>${count} из 5 <small>методик</small></b></div></div>
   <div class="columns"><div class="column">${nextCard}${complete?premium(true):''}
   <section class="panel"><div class="row"><h2>Что говорят результаты</h2><span class="pill ok">Открыто ${unlocked} из 5</span></div>${routes}<small>Сверяйте предположения с личным опытом. Методики не дают диагноза или оценки профпригодности.</small></section>
   ${!complete?premium(false):''}</div><div class="column">
   <section class="panel"><h2>Мои тесты</h2>${methods}<small>40 вопросов темперамента входят в «Большую пятёрку». Полный тест открывает обе методики.</small></section>
   ${reports}${account?'<section class="panel"><h2>История · '+saved.length+'</h2><small>Портрет использует последние сохранённые результаты. Записи хранятся 365 дней.</small>'+archive+button('erase','Удалить профиль и выйти','link danger')+'</section>':''}
   </div></div>`;
 }
 function premium(complete){
   const price=account?.due??M.price;
   return `<section class="panel premium"><span class="pill">Персональный PDF · 10 страниц</span><h2>Полный портрет личности</h2>
   <p>Как обсудить цену, подобрать рабочие задачи и договориться о паузе в споре. С примерами фраз и планом на четыре недели.</p>
   <a href="example.pdf" target="_blank" rel="noopener">Посмотреть пример PDF →</a>
   ${account?.owned?'<a href="#reports">Уже оформлен · к отчётам ↓</a>':`
   <div class="line"><div class="row"><span>Цена</span><b>${money(M.price)}</b></div>
   ${account?'<div class="row"><span>Зачтено покупок</span><b>'+(account.credit?'− ':'')+money(account.credit)+'</b></div><div class="row"><b>К доплате</b><span class="sum">'+money(price)+'</span></div>':''}</div>
   <small>Учитываем оплаченные личные отчёты в рублях на эту почту без возвратов. Один полный портрет на адрес. Разовая покупка.</small>
   ${!account?button('login','Войти и узнать доплату'):complete?button('purchase',price?'Оформить за '+money(price):'Получить без доплаты'):'<p class="small">Для заказа сохраните результаты всех методик.</p>'}`}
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
     if(e.code==='login')throw Error('Не удалось сохранить вход. Проверьте, разрешены ли cookie для сайта, и войдите ещё раз.');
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
     return modal('Сменить кабинет?',`<p>Сейчас вы вошли как ${esc(account.email)}. Ссылка из письма ведёт в другой кабинет.</p>`,
       'Перейти в другой кабинет',async()=>finishLogin(await api('link',{ticket,switchAccount:true})));
   }
   await finishLogin(out);
 }
 function login(save=false){
   modal('Войти по почте',`<p>Пришлём ссылку для входа и код. Для доступа к покупкам используйте адрес из заказа.</p>
    <label>Электронная почта<input type="email" name="email" maxlength="64" autocomplete="email" required></label>
    ${check('Даю '+privacy+' для входа в кабинет и поиска моих заказов.')}`,'Получить ссылку и код',async f=>{
      const email=f.get('email').trim(),r=await api('request',{email,consent:true});
      if(!dialog.open)return;
      // The previous API omits digits while the site and API roll out separately.
      const digits=r.digits===4?4:8;
      const hint=digits===4?'Нажмите «Войти в кабинет» в письме или введите код здесь. Ссылка и код действуют 10 минут.':'Код действует 10 минут.';
      modal('Проверьте почту',`<p>Письмо отправлено на <b>${esc(email)}</b>.</p><p>${hint}</p>
        <label>Код из письма · ${digits} ${digits===4?'цифры':'цифр'}<input name="code" inputmode="numeric" pattern="[0-9]{${digits}}" maxlength="${digits}" autocomplete="one-time-code" required></label>
        ${button('login','Другой адрес или новое письмо','link')}`,'Войти',async g=>{
        await finishLogin(await api('verify',{id:r.id,code:g.get('code')}),save);
      });
   });
 }
 function importPanel(){
   if(!account)return login(true);
   const options=fresh();
   modal('Сохранить мои результаты',`<p>Выберите только свои прохождения на этом устройстве. В кабинет попадут дата и баллы по шкалам.</p>
   ${options.map((x,i)=>`<label class="check"><input type="checkbox" name="kind" value="${i}"><span>${M.titles[x.kind]} · ${date(x.at)}<br><small>${M.summary(x)}</small></span></label>`).join('')}
   ${check('Даю '+privacy+' для хранения выбранных результатов в течение 365 дней и составления портрета.')}
   <small>Адрес кабинета · ${esc(account.email)}</small>`,'Сохранить выбранные',async f=>{
     const items=f.getAll('kind').map(i=>options[i]);
     if(!items.length)throw Error('Выберите хотя бы один результат.');
     const before=M.combine(account.rows);
     account=await api('save',{items,consent:true});
     const after=M.combine(account.rows);
     const unlocked=M.routes.filter((_,i)=>!M.hint(before,i)&&M.hint(after,i)).map(x=>'«'+x[0]+'»');
     if(items.some(x=>x.kind==='at'))try{sessionStorage.removeItem(pendingAt)}catch{}
     dialog.close();render();msg(unlocked.length?'Открыто новое в портрете — '+unlocked.join(', ')+'.':'Результаты сохранены. Портрет обновлён.');
   });
 }
 function purchase(){
   const {due,email,credit,snapshot}=account;
   modal('Полный портрет личности',`<p>Один PDF по последним сохранённым результатам. Повторное прохождение не изменит купленный отчёт.</p>
    <small>Отправим на ${esc(email)} после оформления, в течение 24 часов.</small>
    <label>Имя для обложки<input name="name" maxlength="60" required autocomplete="given-name"></label>
    <div>Цена ${money(M.price)} · зачтено ${money(credit)}<br><b>К доплате ${money(due)}</b></div>
    ${check('Даю '+privacy+' для подготовки и получения отчёта.')}
    ${check('Принимаю <a href="../offer/#portrait" target="_blank" rel="noopener">условия оферты</a>.')}`,due?'Оплатить '+money(due):'Получить без доплаты',async f=>{
      const r=await api('order',{name:f.get('name'),consent:true,due,snapshot});
      if(r.url&&new URL(r.url).protocol==='https:'){location.assign(r.url);return}
      if(!r.covered)throw Error('Не удалось получить ссылку на оплату.');
      dialog.close();await refresh();msg('Доплата не требуется. Готовим ваш отчёт.');poll(0);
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
     if(account?.orders.some(x=>x.source==='portrait'&&x.until)){msg('Отчёт готов. Скачать его можно в разделе «Мои отчёты».');return}
     poll(i+1);
   },5000);
 }
 async function run(fn){
   if(busy)return;
   busy=true;$('#auth').disabled=true;
   const submit=inside.querySelector('button[type=submit]');
   if(submit)submit.disabled=true;
   $('#err').textContent='';
   try{await fn()}
   catch(e){
     const reason=e instanceof TypeError||e.name==='TimeoutError'?'Нет связи с сервером. Проверьте подключение и повторите.':e.message;
     if(dialog.open)$('#err').textContent=reason;else msg(reason,true);
   }finally{busy=false;$('#auth').disabled=false;if(submit)submit.disabled=false}
 }
 $('#close').onclick=()=>dialog.close();
 $('#auth').onclick=()=>run(async()=>{
   if(!account&&!sessionId)return login();
   await api('logout');forget();notifyTabs();render();msg('Вы вышли. Результаты тестов в этом браузере остаются на устройстве.');
 });
 document.addEventListener('click',event=>{
   const ctrl=event.target.closest('[data-do]');if(!ctrl)return;
   const [action,id]=ctrl.dataset.do.split(':');
   run(async()=>{
     if(action==='login')login();
     if(action==='save')importPanel();
     if(action==='purchase')purchase();
     if(action==='refresh'){await refresh();msg('Список отчётов обновлён.')}
     if(action==='file'){
       const blob=await api('file',{num:id});
       const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=id+'.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
     }
     if(action==='remove'||action==='erase'){
       const all=action==='erase';
       modal(all?'Удалить профиль?':'Удалить запись?',`<p>${all?'Удалятся все сохранённые результаты, вход на других устройствах завершится.':'Запись исчезнет из истории.'} Заказы и данные тестов на устройстве сохранятся.</p>`,'Удалить',async()=>{
         const r=await api(all?'erase':'delete',{id});
         if(all){forget();notifyTabs()}else account=r;
         dialog.close();render();msg('Удалено.');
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
     if(failed)msg('Платёж не завершён. Можно повторить оформление.',true);
     else{msg(account?'Проверяем оплату. Готовый отчёт появится в кабинете и придёт на почту.':'Войдите с почтой из заказа, чтобы проверить готовность отчёта.');poll(0)}
   }
 });
}

mountPortrait("https://api.disc-test.org/pay",['IDCS','CSDI','SCID','DSIC','ICSD','SDCI','CIDS','DCSI','ISDC','CDIS','SICD','DISC','ICDS','CSID','SDCI','DCSI','ISDC','CISD','SCDI','DSIC','IDCS','CSID','SIDC','DCIS']);})();