'use strict';
function mountPortrait(endpoint,blocks,T){
 const $=s=>document.querySelector(s),root=$('#profile'),dialog=$('#modal'),inside=$('#inside');
 const M=portraitModel(T),bf=bfScoring(),career=careerModel();
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const money=n=>'<bdi>'+new Intl.NumberFormat(T.locale,{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100)+'</bdi>';
 const date=n=>new Date(n).toLocaleDateString(T.locale);
 const records=T.records?journeyRecords(T,esc,date):null;
 const address=value=>'<bdi dir="ltr">'+esc(value)+'</bdi>';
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
 /*__READ_LOCAL__*/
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
