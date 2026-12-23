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
