'use strict';
function mountPortrait(endpoint,blocks,T){
 const $=s=>document.querySelector(s),root=$('#profile'),dialog=$('#modal'),inside=$('#inside');
 const M=portraitModel(T),bf=bfScoring(),career=careerModel();
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const money=n=>'<bdi>'+new Intl.NumberFormat(T.locale,{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100)+'</bdi>';
 const date=n=>new Date(n).toLocaleDateString(T.locale);
 const address=value=>'<bdi dir="ltr">'+esc(value)+'</bdi>';
 const countOf=n=>T.lang==='ru'?n+' из 5':T.lang==='ar'?n+' من 5':n+' / 5';
 const picker=$('#language'),trigger=picker.querySelector('summary'),languages=[...picker.querySelectorAll('a[data-lang]')];
 for(const link of languages)link.addEventListener('click',e=>{
   try{localStorage.setItem('disc.lang',JSON.stringify(link.dataset.lang))}catch{}
   if(link.dataset.lang===T.lang&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
     e.preventDefault();picker.open=false;trigger.focus();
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
   const i=languages.indexOf(document.activeElement),n=languages.length;
   if(e.key==='Home')languages[0].focus();
   else if(e.key==='End')languages[n-1].focus();
   else if(i<0)picker.querySelector('[aria-current]').focus();
   else languages[(i+(e.key==='ArrowDown'?1:n-1))%n].focus();
 });
 const paths={disc:'../',bf:'../big-five/',tp:'../temperament/',career:'../career-test/',at:'../attachment/'};
 const durations={disc:10,bf:15,tp:6,career:5,at:5};
 const tests=['disc','bf','career','at'];
 const reasons=T.reasons;
 const products={disc:'DISC',bigfive:M.titles.bf,career:M.titles.career,attachment:M.titles.at,portrait:T.full};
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
   $('#auth').textContent=account||sessionId?T.logout:T.login;
   const unlocked=M.routes.filter((_,i)=>M.hint(p,i)).length;
   const source=account?address(account.email):T.device;
   const complete=count===5;
   const headline=resume?T.continueTest:next?T.next+' · '+M.titles[next]:'';
   const actions=canImport?button('save',account?T.importLocal+' ('+available.length+')':T.saveLogin):!account?button('login',T.mailLogin):'';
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
     ${o.until?button('file:'+esc(o.num),T.download+' '+date(o.until),'link') :'<small>'+T.checkMail+'</small>'}</div>`).join('');
   const reports=`<section class="panel" id="reports"><h2>${T.reports}</h2>${orders||'<p>'+(account?T.emptyReports:T.orderEmail)+'</p>'}
     <small>${T.retention}</small>${button(account?'refresh':'login',account?T.refresh:T.findReports,'link')}</section>`;
   root.innerHTML=`<div class="hero"><div class="stack"><div class="small">${source}</div><h1>${T.title}</h1>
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
   busy=true;$('#auth').disabled=true;
   const submit=inside.querySelector('button[type=submit]');
   if(submit)submit.disabled=true;
   $('#err').textContent='';
   try{await fn()}
   catch(e){
     const reason=e instanceof TypeError||e.name==='TimeoutError'?T.offline:e.message;
     if(dialog.open)$('#err').textContent=reason;else msg(reason,true);
   }finally{busy=false;$('#auth').disabled=false;if(submit)submit.disabled=false}
 }
 $('#close').onclick=()=>dialog.close();
 $('#auth').onclick=()=>run(async()=>{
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
