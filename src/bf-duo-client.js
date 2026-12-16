function bfDuo({names,contexts,price,endpoint,currency,cost,lang,locale,rtl,s,c}){
 const storage='bf.duo.'+lang+'.';
 const el=id=>document.getElementById('dd'+id),panel=el('Panel'),home=el('Home');
 const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const track=g=>{try{window.discTrack?.('bf-duo-'+g)}catch{}};
 const get=(k,session=false)=>{try{return JSON.parse((session?sessionStorage:localStorage).getItem(storage+k))}catch{return null}};
 function set(k,v,session=false){
  try{const store=session?sessionStorage:localStorage;
   if(v==null)store.removeItem(storage+k);else store.setItem(storage+k,JSON.stringify(v));
  }catch{throw Error('storage')}
 }
 const expiry=t=>new Date(t).toLocaleString(locale,{dateStyle:'long',timeStyle:'short'});
 const hash=(typeof pageHash==='function'?pageHash():location.hash),incoming=/^#i=([\w-]{32})$/.exec(hash)?.[1];
 window.addEventListener('hashchange',event=>{
  const id=/^#i=([\w-]{32})$/.exec(new URL(event.newURL).hash)?.[1];
  if(id){set('invite',id,true);set('joining',null,true);location.reload()}
 });
 // За время отсутствия гостя оплата может продлить доступ с 7 до 37 дней. Срок проверяется сервером.
 const list=()=> (get('records')||[]).filter(r=>(r.keep||r.until)>Date.now());
 let current=get('active',true)||list()[0]?.key,invite=incoming||get('invite',true),rel=get('rel',true)||'pair',poll,info,link;
 const remember=(key,until,invite,order,paid=false)=>{
  const old=list().find(r=>r.key===key)||{};
  set('records',[{key,until:+new Date(until),keep:+new Date(until)+(paid?0:30*86400000),invite,order:order||old.order},...list().filter(r=>r.key!==key)]);
  set('active',key,true);current=key;
 };
 const clear=()=>{set('invite',null,true);set('joining',null,true);invite=null;try{dropHash()}catch{}};
 const messages={closed:c[0],storage:c[1],invalid:c[2],pending:c[3],price:c[4],email:c[5],unavailable:c[6],'too many':c[7]};
 const msg=e=>messages[e.message]||c[8];
 const btn=(action,text,kind='btn')=>`<button type="button" class="${kind}" data-do="${action}">${text}</button>`;
 const back=()=>btn('home',c[9],'dd-link'),retry=()=>btn('refresh',c[10],'dd-link');
 const box=(ey,title,body)=>`<div class="dd-narrow dd-box"><div class="dd-ey">${ey}</div><h1 class="dd-head">${title}</h1>${body}</div>`;
 const err='<p class="dd-warn" id="ddError" role="alert"></p>';
 function display(html,move=true){
  clearTimeout(poll);
  home.hidden=true;panel.hidden=false;panel.innerHTML=rtl?html.replaceAll('→','←'):html;
  if(move){panel.focus({preventScroll:true});if(window.scrollY>100)panel.scrollIntoView({block:'start'})}
 }
 async function api(op,body){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),30000);
  try{
   const payload={lang,...body};
   const r=await fetch(endpoint+'/bf-duo/'+op,{method:'POST',body:JSON.stringify(op==='order'?(window.discOrderAttribution?.(payload)||payload):payload),cache:'no-store',signal:c.signal,referrerPolicy:'no-referrer'});
   if(op==='file'&&r.ok&&r.headers.get('content-type')?.includes('application/pdf'))return r.blob();
   const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'offline');return j;
  }finally{clearTimeout(timer)}
 }
 function tabs(){
  return '<div class="dd-tabs">'+Object.entries(contexts).map(([k,a])=>`<button type="button" data-rel="${k}" aria-pressed="${rel===k}">${a[0]}</button>`).join('')+'</div>';
 }
 function choose(k){
  if(!Object.hasOwn(contexts,k))return;
  rel=k;
  document.querySelectorAll('.dd-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rel===rel)));
  ['Question','Case','Try'].forEach((id,i)=>el(id).textContent=contexts[rel][i+1]);
 }
 function start(pre){
  const guest=!!pre,last=lsGet('disc.bfLast'),ready=last?.code?.match(/^BF1\.\d{20}\.\d{12}$/);
  if(guest)rel=pre.rel;
  set('rel',rel,true);set('starting',true,true);
  const title=guest?c[11]+' '+escape(pre.name):c[12];
  const date=last?.d?new Date(last.d).toLocaleDateString(locale):'';
  const intro=guest?`<p>${contexts[rel][0]} ${c[13]} ${expiry(pre.until)}.</p><p>${c[14]}</p>`:`<p>${c[15]}</p>${tabs()}`;
  const consent=`<form id="ddShare" method="post" class="ym-disable-keys"><label>${c[16]}<input name="nickname" autocomplete="off" required maxlength="18" placeholder="${c[17]} ${guest?c[18]:c[19]}"></label>
  <label class="dd-check"><input type="checkbox" required name="consent"><span>${c[20]} <a href="../../privacy/" target="_blank" rel="noopener">${c[21]}</a>. ${guest?c[22]:c[23]} ${c[24]}</span></label>
  <button class="btn" type="submit">${guest?c[25]:c[26]} →</button></form>`;
  display(box(c[27],title,intro+
   (ready?`<div class="dd-good"><strong>${c[28]}${date?' '+c[29]+' '+date:''}</strong><br><a href="../#duo" data-test>${c[30]}</a></div>`+consent:
   `<p>${c[31]}</p><a class="btn" href="../#duo" data-test>${c[32]}</a>`)+
   err+`<p class="dd-note">${guest?c[33]:c[35]} <bdi>${cost}</bdi>. ${c[36]}</p>`+(guest?btn('decline',c[37],'dd-link'):back())));
  const form=el('Share');
  if(form)form.onsubmit=e=>{
   e.preventDefault();run(form.querySelector('button'),async()=>{
    set('check',true);set('check',null);
    const data={name:form.elements.nickname.value.trim(),consent:form.elements.consent.checked,code:last.code};
    if(!/^\p{L}[\p{L}\p{M} .’'-]{0,17}$/u.test(data.name))throw Error('invalid');
    if(guest){
     const key=get('joining',true)||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
     set('joining',key,true);
     try{await api('join',{invite,guest:key,...data})}catch(e){if(e.message!=='closed')throw e;await api('state',{key})}
     remember(key,pre.until);clear();track('join');
    }else{
     const j=await api('create',{rel,...data});remember(j.key,j.until,j.invite);track('create');
    }
    set('starting',null,true);await refresh();
   })
  };
 }
 function wait(r){
  const id=list().find(s=>s.key===current)?.invite;
  link=id?location.origin+location.pathname+'#i='+id:'';
  display(box(c[39]+' '+contexts[r.rel][0],c[40],`<p>${c[41]} ${expiry(r.until)}. ${c[42]}</p>
   <label>${c[43]}<input readonly dir="ltr" id="ddInvite" value="${escape(link)}"></label>${btn('copy',c[44])+err}
   <div class="dd-good" role="status">${c[45]}</div>
   <p class="dd-note">${c[46]}</p>${retry()+btn('cancel',c[47],'dd-link')+back()}`));
 }
 function compare(r){
  const [a,b]=r.people,keys=Object.keys(names),gap=k=>Math.abs(a.tr[k]-b.tr[k]);
  keys.sort((x,y)=>gap(y)-gap(x));
  const top=keys[0],near=keys[4],ctx=contexts[r.rel];
  const topics={C:c[48],O:c[49],A:c[50],E:c[51],N:c[52]};
  const ask={C:ctx[1],O:c[53],A:c[54],E:c[55],N:c[56]};
  const examples={C:c[57],O:c[58],E:c[59],A:c[60],N:c[61]};
  const intro=gap(top)?`<div class="dd-good"><strong>${gap(near)<10?c[62]:c[63]} · ${topics[near]}</strong><p>${examples[near]}</p></div>`:'<div class="dd-good">'+c[64]+'</div>';
  const pay=r.paid?`<h2>${c[65]}</h2><p>${c[66]} ${expiry(r.until)}. ${r.host?(r.sent?c[67]:c[68]):c[69]}</p>${btn('file',c[70])}`:
   !r.host?'<h2>'+c[71]+' '+cost+'</h2><p>'+c[72]+'</p>'+retry():
   r.status==='new'?'<h2>'+c[73]+'</h2><p>'+c[74]+'</p>'+retry()+(r.url?btn('resume',c[75]+' '+cost):''):
   `<div class="dd-ey">${c[76]}</div><h2>${c[77]}</h2>
   <p>${c[78]}</p><a class="dd-example" href="example.pdf" target="_blank" rel="noopener">${c[79]}</a>
   ${r.status==='failed'?'<p class="dd-warn">'+c[80]+'</p>':''}
   <form id="ddOrder" class="ym-disable-keys" method="post"><label>${c[81]}<input name="email" dir="ltr" type="email" required maxlength="64" autocomplete="email" placeholder="name@example.com"></label>
   <button class="btn" type="submit">${c[82]} <bdi>${cost}</bdi> →</button><p class="dd-note">${c[84]} <a href="../../offer/" target="_blank">${c[85]}</a> · <a href="../../refund/" target="_blank">${c[86]}</a></p></form>`;
  display(`<div class="dd-ey">${c[39]} ${ctx[0]}</div><h1 class="dd-head">${escape(a.name)} ${c[87]} ${escape(b.name)}</h1>
   <div class="dd-grid"><div><div class="dd-frame">${duoGraph(r.people,names,escape,s)}</div>
   <p class="dd-note">${r.paid?c[88]:c[89]} ${c[90]} ${expiry(r.until)}</p>
   ${r.host&&r.order?'<p class="dd-note">'+c[91]+' '+escape(r.order)+'</p>':''}</div>
   <div>${r.paid?'<div class="dd-box">'+pay+err+'</div>':''}${intro}
   <div class="dd-sum"><strong>${c[92]} ${topics[top]}</strong><p>${ask[top]}</p></div>
   ${r.paid?'':'<div class="dd-box dd-pay">'+pay+err+'</div>'}
   ${!r.locked?btn('cancel',c[93],'dd-link'):''}${back()}</div></div>`);
  const form=el('Order');
  if(form)form.onsubmit=e=>{
   e.preventDefault();run(form.querySelector('button'),async()=>{
    const j=await api('order',{key:current,price,currency,email:form.elements.email.value.trim()});
    remember(current,r.until,null,j.order);track('order');location.assign(j.url);
   })
  };
 }
 function later(r){
  clearTimeout(poll);
  poll=setTimeout(async()=>{
   if(!panel.hidden&&!document.hidden)try{await refresh(true);return}catch(e){
    if(e.message==='closed'){await run(null,async()=>{throw e});return}
   }
   if(!panel.hidden)later(r);
  },r.status==='new'?15000:30000);
 }
 async function refresh(silent=false){
  const key=current,r=await api('state',{key});
  if(key!==current||silent&&(panel.hidden||!panel.querySelector('#ddInvite,.dd-grid')))return;
  if(!silent||!info||info.paid!==r.paid||!!info.people!==!!r.people||info.sent!==r.sent||info.status!==r.status){
   info=r;
   if(!r.people)wait(r);
   else{remember(key,r.until,null,r.order,r.paid);compare(r)}
  }
  if(!r.paid&&(!r.host||!r.people||r.status==='new')||r.paid&&r.host&&!r.sent)later(r);
 }
 function showHome(){
  clearTimeout(poll);set('starting',null,true);clear();home.hidden=false;panel.hidden=true;
  const records=list();el('Saved')?.remove();
  if(records.length){
   const links=document.createElement('div');links.id='ddSaved';
   links.innerHTML=records.map((r,i)=>btn('open'+i,c[94]+(r.order?' · '+escape(r.order):records.length>1?' № '+(i+1):''),'dd-link')).join('');
   home.prepend(links);
  }
  choose(rel);window.scrollTo(0,0);
 }
 async function run(button,fn){
  if(button?.disabled)return;
  if(button)button.disabled=true;
  if(el('Error'))el('Error').textContent='';
  try{await fn()}catch(e){
   if(e.message==='closed'){
    if(!invite){
     set('records',list().filter(r=>r.key!==current));set('active',null,true);
    }
    clear();set('starting',null,true);
    display(box(c[95],c[96],'<p>'+msg(e)+'</p>'+back()));
   }else if(!panel.hidden&&el('Error'))el('Error').textContent=msg(e);
   else display(box(c[95],c[97],'<p>'+msg(e)+'</p>'+btn('reload',c[98])+back()));
  }finally{if(button)button.disabled=false}
 }
 document.querySelector('.dd').addEventListener('click',e=>{
  const b=e.target.closest('button,a');if(!b)return;
  if(b.hasAttribute('data-test')){try{set('rel',rel,true)}catch{}return}
  if(b.dataset.rel){choose(b.dataset.rel);return}
  const op=b.dataset.do;if(!op)return;
  run(b,async()=>{
   if(op==='start'){clear();start()}
   if(op==='home')showHome();
   if(op==='reload')location.reload();
   if(op==='refresh')await refresh();
   if(op.startsWith('open')){current=list()[Number(op.slice(4))].key;await refresh()}
   if(op==='resume'&&info?.url)location.assign(info.url);
   if(op==='copy'){
    try{await navigator.clipboard.writeText(link);b.textContent=c[99]}catch{el('Invite').select();b.textContent=c[100]}
   }
   if(op==='decline'||op==='cancel'){
    const decline=op==='decline';
    if(!window.confirm(decline?c[101]:c[102]))return;
    await api(op,decline?{invite}:{key:current});
    if(!decline)set('records',list().filter(r=>r.key!==current));
    clear();set('starting',null,true);display(box(c[95],decline?c[103]:c[104],'<p>'+c[105]+'</p>'+back()));
   }
   if(op==='file'){
    const blob=await api('file',{key:current}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='Big-Five-duo.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);track('download');
   }
  });
 });
 run(null,async()=>{
  choose(rel);set('records',list());
  const order=new URLSearchParams(location.search).get('order');
  if(order){
   try{history.replaceState(null,'',location.pathname)}catch{}
   const record=list().find(r=>r.order===order);
   if(!record){display(box(c[95],c[106],'<p>'+c[107]+'</p>'+back()));return}
   current=record.key;await refresh();return;
  }
  if(invite){
   if(list().some(r=>r.invite===invite)){
    clear();display(box(c[95],c[108],'<p>'+c[109]+'</p>'+back()));return
   }
   if(incoming&&incoming!==get('invite',true))set('joining',null,true);
   set('invite',invite,true);try{dropHash()}catch{}
   const pending=get('joining',true);
   if(pending){
    try{const r=await api('state',{key:pending});remember(pending,r.until);clear();set('starting',null,true);await refresh();return}catch(e){if(e.message!=='closed')throw e}
   }
   start(await api('preview',{invite}));return;
  }
  if(get('starting',true)){start();return}
  if(list().some(r=>r.key===current))await refresh();
 });
}
