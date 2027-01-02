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
(()=>{
const languages=Object.entries(CABINET.languages);
const root=document.documentElement;
const account=l=>(l==='en'?'':'/'+l)+'/business/account/';
let lang=root.dataset.locale,dict=CABINET.data[lang],T=dict.t;
async function loadLocale(l,logic=false){
  if(!Object.hasOwn(CABINET.languages,l))fail('invalid');
  const current=epoch;
  for(const file of ['locale',...(logic?['thinking']:[])]){
    const ready=()=>file==='locale'?CABINET.data[l]:CABINET.data[l]?.questions.thinking;
    if(ready())continue;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.onload=()=>ready()?resolve():reject(Error('locale'));
      script.onerror=reject;script.src='/cabinet/'+file+'-'+l+'.js?v='+CABINET.version;document.head.append(script);
    });
    if(current!==epoch)throw new DOMException('','AbortError');
  }
}
const testsPath=()=>screen==='mine'||(!session&&location.pathname.endsWith('/tests/'))?'tests/':'';
async function switchLanguage(next){
  const mode=screen;
  const inquiry=mode==='consult'&&requestedSurvey&&main.querySelector('form[data-op="consult"]');
  const contactDraft=inquiry&&Object.fromEntries(new FormData(inquiry));
  const planDraft=mode==='training'&&tmp.training?training.capture():null;
  await loadLocale(next);
  const checkout=mode==='payments'&&owner()&&$('[data-op=quote]');
  const cart=checkout?cartValues():null,quote=tmp.quote;
  const draft=mode==='create'&&Object.fromEntries(new FormData($('[data-op=company]')));
  lang=next;dict=CABINET.data[next];T=dict.t;base=account(next);
  root.lang=lang==='pt'?'pt-BR':lang;root.dataset.locale=lang;root.dir=lang==='ar'?'rtl':'ltr';
  document.title=(mode==='mine'?T.mine:dict.companyName)+' · DISC';
  history.replaceState(null,'',base+testsPath());
  if(!session&&mode!=='consult'){
    const planning=!!$('#training');
    const f=main.querySelector('.auth form');
    const name=f?.elements.namedItem('name')?.value;
    auth(mode,f?.elements.email?.value,!!f?.querySelector('[data-confirmed]'));
    if(name)main.querySelector('.auth [name=name]').value=name;
    if(planning)training.openGuest();
    return;
  }
  if(test){
    const inputs=[...main.querySelectorAll('input,select')].map(x=>({name:x.name,value:x.value,checked:x.checked}));
    const offset=scrollY;
    header();
    if(type(test.sku)==='DISC')question();else exercise();
    for(const x of main.querySelectorAll('input,select')){
      const prev=inputs.find(y=>y.name===x.name&&(x.type!=='radio'||y.value===x.value));
      if(!prev)continue;
      if(x.type==='radio'||x.type==='checkbox')x.checked=prev.checked;
      else if(x.name==='answer'&&+prev.value)$('#logic').shadowRoot.querySelector('[data-option="'+(+prev.value-1)+'"]')?.click();
      else x.value=prev.value;
    }
    window.scrollTo(0,offset);
    return;
  }
  if(planDraft)filters=planDraft;
  await navigate(mode,filters);
  if(contactDraft){
    const inquiry=main.querySelector('form[data-op="consult"]');
    if(inquiry){
      for(const field of ['name','company','email','channel','phone','volume','frequency','time','question']){
        if(Object.hasOwn(contactDraft,field))inquiry.elements[field].value=contactDraft[field];
      }
      inquiry.elements.channel.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  if(draft){
    const f=$('[data-op=company]');
    for(const [key,value] of Object.entries(draft))if(key!=='authorized')f.elements[key].value=value;
    updateRegistration(f);
  }
  if(cart&&$('[data-op=quote]')){
    for(const sku of paid)$('[name='+skuField(sku)+']').value=cart.find(x=>x.sku===sku)?.qty||0;
    // Languages sharing a currency can have different price tiers.
    if(quote)await showQuote();
  }
}
const $=s=>document.querySelector(s),main=$('main'),head=$('#company-controls'),modal=$('dialog'),notice=$('#notice');
let base=account(lang);
const tabs=typeof BroadcastChannel==='function'?new BroadcastChannel('disc-business-session'):null;
if(tabs)tabs.onmessage=()=>{workspace.reset();training.discard();forget();auth('login');};
// Only signal that this browser received a confirmation cookie. No address,
// token or form values travel between tabs.
const verifiedTabs=typeof BroadcastChannel==='function'?new BroadcastChannel('disc-company-confirmation'):null;
if(verifiedTabs)verifiedTabs.onmessage=async({data})=>{
  const f=main.querySelector('form[data-op=register],form[data-op=reset]');
  if(!f?.elements.pin)return;
  try{
    const info=await api('confirm');
    if(!f.isConnected||info.purpose!==f.dataset.op||info.email!==f.elements.email.value.trim().toLowerCase())return;
    f.elements.email.readOnly=true;
    f.elements.pin.closest('label').remove();
    const note=document.createElement('div');
    note.className='verified-email';note.dataset.confirmed='';
    note.textContent='✓ '+dict.confirmation.verified;
    f.querySelector('[data-a=pin]').replaceWith(note);
    if(data?.reply)training.shareDraft(data.reply);
  }catch{/* The code remains available if this tab has no valid proof. */}
};
let initial=location.hash.slice(1);
 const requestedSurvey=initial==='consult'?new URLSearchParams(location.search).get('survey'):null;
 let surveyTopic=['customer','employee'].includes(requestedSurvey)?requestedSurvey:null;
 const loyaltyEntry='disc.loyalty.entry';
 if(/^loyalty(-customer|-employee)?$/.test(initial))try{
   sessionStorage.setItem(loyaltyEntry,JSON.stringify({kind:initial.split('-')[1],until:Date.now()+1800000}));
 }catch{}
let token=initial.startsWith('invite=')?initial.slice(7):'';
history.replaceState(null,'',location.pathname);
const visit=trackCabinet('company',lang);
let session,org,screen,filters={},epoch=0,controller=new AbortController(),tmp={},test,objectUrl,toastTimer,poll;
const E=v=>String(v??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[k]));
const tr=k=>T[k]||k;
const fmt=(v,zone=org?.zone)=>v?new Intl.DateTimeFormat(root.lang,{timeZone:zone,dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(new Date(v)):'—';
const number=(v,cur)=>{
  const digits=cur==='RUB'&&v%100===0?0:2;
  return (v/100).toLocaleString(dict.display.locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
};
const money=(v,cur=dict.display.currency)=>cur===dict.display.currency
  ?dict.display.price.replace('{price}',number(v,cur))
  :new Intl.NumberFormat(dict.display.locale,{style:'currency',currency:cur}).format(v/100);
const btn=(a,label=a,v='',cls='')=>`<button type="button" class="${cls}" data-a="${a}" data-v="${E(v)}">${E(tr(label))}</button>`;
const go=(k,label=k,cls='')=>btn('go',label,k,cls);
const submit=(label,cls='primary')=>`<button class="${cls}" type="submit">${E(tr(label))}</button>`;
const input=(k,type='text',v='',extra='required',label=k)=>`<label>${E(tr(label))}<input name="${k}" type="${type}" value="${E(v)}" ${extra}></label>`;
const select=(k,options,v='',label=k)=>`<label>${E(tr(label))}<select name="${k}">${options.map(a=>{
  const [id,l]=Array.isArray(a)?a:[a,tr(a)];return `<option value="${E(id)}" ${v===id?'selected':''}>${E(l)}</option>`;
}).join('')}</select></label>`;
const check=(k,label=k,on=false,extra='')=>`<label class="check"><input type="checkbox" name="${k}" ${on?'checked':''} ${extra}><span>${E(tr(label))}</span></label>`;
const form=(op,html,label,extra='')=>`<form data-op="${op}" ${extra}>${html}${label?submit(label):''}</form>`;
const badge=k=>`<span class="badge ${E(k)}">${E(tr(k))}</span>`;
const title=(k,actions='')=>`<div class="title"><h1>${E(tr(k))}</h1><div class="actions">${actions}</div></div>`;
const section=(label,html)=>`<section>${label?'<h2>'+E(tr(label))+'</h2>':''}${html}</section>`;
const item=(a,b='',c='')=>`<div class="row"><div>${a}</div><div>${b}</div><div class="actions">${c}</div></div>`;
const small=v=>`<small>${E(v)}</small>`;
const list=(rows,render,paging=true)=>rows.length?rows.slice(0,50).map(render).join('')+(paging?'<div class="actions pager">'+
  (filters.page?btn('page','back',-1):'')+(rows.length>50?btn('page','next',1):'')+'</div>':''):'<p class="empty">'+T.empty+'</p>';
const bar=(keys)=>'<div class="tabs">'+keys.map(k=>btn('tab',k,k,(filters.tab||keys[0])===k?'selected':'')).join('')+'</div>';
const owner=()=>org?.role==='owner',hr=()=>org?.status==='active'&&org.role!=='member'&&!!org;
const terms=()=>`<details><summary>${T.terms}</summary><p>${T.notice}</p><p>${T.privacy}</p><p>${T.limits}</p>${!session||hr()?'<p>'+T.package+'</p><p>'+T.fx+'</p>':''}</details>`;
const textArea=(k,label=k,attrs='')=>`<label>${tr(label)}<textarea name="${k}" ${attrs}></textarea></label>`;
function toast(message,error=false){
  clearTimeout(toastTimer);
  const el=modal.open?$('#msg'):notice;
  el.textContent=message;el.className=error?'error':'';
  toastTimer=setTimeout(()=>{el.textContent='';},7000);
}
function close(){
  modal.close();modal.innerHTML='';
  if(objectUrl)URL.revokeObjectURL(objectUrl);
  objectUrl=null;
}
modal.addEventListener('cancel',e=>{e.preventDefault();close();});
function popup(k,body){
  close();
  modal.innerHTML=`<div class="title"><h2 id="dialog-title">${E(tr(k))}</h2>${btn('close','close','','quiet')}</div><div id="msg" role="status"></div>${body}`;
  modal.showModal();
}
function clear(){
  main.removeAttribute('lang');main.removeAttribute('dir');
  controller.abort();controller=new AbortController();epoch++;
  clearInterval(poll);close();main.innerHTML='';head.innerHTML='';notice.textContent='';tmp={};test=null;
}
function forget(){clear();training.clear();session=null;org=null;token='';filters={};}
const fail=k=>{throw Object.assign(new Error(k),{api:k});};
async function api(op,b={}){
  const turn=epoch;
  const args={org:org?.id,lang,key:crypto.randomUUID(),...b};
  const r=await fetch(CABINET.endpoint+op,{method:'POST',signal:controller.signal,credentials:'include',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-DISC-Account':'1'},body:JSON.stringify(args)});
  const data=r.headers.get('content-type')?.match(/application\/pdf|text\/csv/)?await r.blob():await r.json();
  if(epoch!==turn)throw new DOMException('','AbortError');
  if(!r.ok||data.error)fail(data.error||'unavailable');
  return data;
}
function error(e) {
  if(e.name==='AbortError')return;
  const k=e.api||'unavailable';
  if(k==='session'){forget();auth('login');}
  const msg=tr(({identity:'contactIdentity',deadline:'badDue',pin:'invalidPin',qty:'range',changed:'conflict',balance:'deficit',key:'invalid'})[k]||k);
  if(['missing','forbidden','pending'].includes(k)&&!modal.open){
    main.innerHTML=section('',E(msg)+btn('refresh','retry'));
    main.removeAttribute('aria-busy');
  }
  if(!main.children.length||main.getAttribute('aria-busy')==='true'){
    main.removeAttribute('aria-busy');main.innerHTML=section('',`<p>${E(msg)}</p>${btn('refresh','retry')}`);
  }
  toast(msg,true);
}
const localePicker=$('#language'),topbar=$('.topbar');
initAccountHeader();
initAccountLanguage(localePicker,code=>run(localePicker,()=>switchLanguage(code)));
renderLanguage();
function renderLanguage(){
  if(topbar.dataset.lang!==lang){
    topbar.querySelector('.brand')?.remove();
    topbar.querySelector('.sitenav')?.remove();
    topbar.insertAdjacentHTML('afterbegin',dict.navigation);
    topbar.dataset.lang=lang;
  }
  topbar.querySelectorAll('.company-link').forEach(a=>a.setAttribute('aria-current','page'));
  localePicker.open=false;
  for(const link of localePicker.querySelectorAll('a[data-lang]')){
    const code=link.dataset.lang;
    link.href=account(code)+testsPath();
    if(code!==lang){link.removeAttribute('aria-current');continue;}
    link.setAttribute('aria-current','page');
    const trigger=localePicker.querySelector('summary');
    trigger.querySelector('use').setAttribute('href','#flag-'+code);
    trigger.querySelector('.langcode').textContent=code==='zh-hant'?'繁中':code.toUpperCase();
    trigger.setAttribute('aria-label',T.locale+' · '+link.textContent);
  }
}
function header(){
  renderLanguage();
  if(!session){head.replaceChildren();return;}
  const pages=hr()?['home','people','tasks','results','loyalty','payments',...(owner()?['details']:[]),'mine']:owner()?['details','mine']:['mine'];
  if(hr()||owner()||!org&&!session.invites.length)pages.splice(1,0,'training');
  head.innerHTML=`<div class="wrap header">
    <div class="switch">${session.orgs.length?select('org',session.orgs.map(x=>[x.id,x.brand||x.legal]),org?.id,'company'):''}${org?badge(org.role):''}</div>
    <details class="user" name="account-menu"><summary>${E(session.user.name)}</summary><div>${small(session.user.email)}${go('create')}${go('support')}${btn('logout')}${btn('logoutAll')}</div></details></div>
    <nav class="wrap company-nav">${pages.map(k=>go(k,k==='training'?dict.training.nav:k,k===screen?'current':'')).join('')}</nav>`;
  const active=head.querySelector('.company-nav .current');
  if(active){
    active.setAttribute('aria-current','page');
    const nav=active.parentNode;
    if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=active.offsetLeft+(active.clientWidth-nav.clientWidth)/2;
  }
}
// Shared by the public configurator and the company overview.
const workspace=(()=>{
const inks=['#d65346','#e59c1b','#30936a','#3b6fb6','#9572c6'];
const icons={right:'M5 12h14m-6-6 6 6-6 6',back:'M19 12H5m6-6-6 6 6 6',check:'m5 12 4 4L19 6',down:'m6 9 6 6 6-6',plus:'M4 12h16M12 4v16',minus:'M4 12h16',menu:'M4 6h16M4 12h16M4 18h16',up:'M5 19 19 5M6 5h13v13',user:'M4 20a8 7 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',file:'M14 3H5v18h14V8l-5-5v5h5M9 12h6M9 16h4',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3'};
const icon=(key,s=16)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
Object.assign(icons,{
 chart:'M3 3v18h18M8 16v-4m5 4V5m5 11V9',
 case:'M4 7h16a2 2 0 0 1 2 2v10H2V9a2 2 0 0 1 2-2ZM8 7V4h8v3M2 12q10 3 20 0M12 12v3',
 people:'M2 20a7 6 0 0 1 14 0M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M17 5a3.1 3.1 0 0 1 0 6M18 15q4 .6 4 5',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 resend:'M4 12a8 8 0 1 1 2.5 5.8M4 12V6m0 6h6',
 arrow:'M9 6l6 6-6 6', mail:'M3 5h18v14H3ZM3 6l9 7 9-7',wallet:'M21 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h16V8m0 4h-5v4h5',
 edit:'M16 4l4 4L8 20H4v-4zM13 7l4 4'
});
const art=i=>'<svg class="sm-illustration" viewBox="0 0 100 74" aria-hidden="true">'+[
 '<g transform="rotate(-6 32 30)"><path fill="#3b6fb6" d="M5 28A23 23 0 0 1 28 5h17a22 22 0 0 1 0 44H26L9 60l3-16Q5 38 5 28"/><g fill="#fff"><circle cx="21" cy="26" r="3.3"/><circle cx="34" cy="26" r="3.3"/><circle cx="47" cy="26" r="3.3"/></g></g><path fill="#efa92c" d="M42 43c0-11 9-20 20-20h11c13 0 22 9 22 20q0 9-8 15l4 14-17-9H62c-12 0-20-10-20-20"/><path d="M58 43q10 13 21-1" fill="none" stroke="#542e15" stroke-width="3.7" stroke-linecap="round"/><path fill="#194e68" d="M42 43q0-17 20-20l4 0Q67 44 43 48Z"/>',
 '<path fill="#2d946a" d="M48 69C20 69 5 55 5 28h10c21 0 33 12 33 34Z"/><path fill="#336ab5" d="M52 69c0-27 14-40 42-40 0 24-16 40-42 40"/><path fill="#ecaa25" d="M50 4q26 24 0 49Q24 28 50 4Z"/><circle fill="#d65346" cx="20" cy="14" r="8"/><path d="M83 2q2 11 12 12-10 1-12 12-1-11-12-12Q82 12 83 2" fill="#30936a"/><path stroke="#fff9" stroke-width="2.8" stroke-linecap="round" d="m22 44 18 17m19 0 18-17"/>',
 '<path fill="#3b6fb6" d="M5 69V52q0-4 4-4h19v21Z"/><path fill="#30936a" d="M32 69V37q0-4 4-4h19v36Z"/><path fill="#e59c1b" d="M59 69V22q0-4 4-4h19v51Z"/><path d="M9 33Q38 26 46 6m-15 3 16-4 4 15" fill="none" stroke="#d65346" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/><path d="M73 7v25" stroke="#283c54" stroke-width="3.4" stroke-linecap="round"/><path d="M74 4h21l-5 7 5 7H74Z" fill="#d65346"/>'
][i]+'</svg>';
function bars(values,labels){
 return '<div class="sm-barplot">'+values.map((n,i)=>'<div class="sm-score'+(values.length===5?' sm-trait':'')+'"><span class="sm-dim">'+E(labels[i])+'</span><div class="sm-track"><div style="width:'+n+'%;background:'+inks[i]+'"></div></div><b>'+n+'%</b></div>').join('')+'</div>';
}
const preview=(function estimate(tariffs,kind,people,lang,stock={}){
  const products=[['DISC'],['BF'],['BF','CAREER']][kind];
  if(!products||!Number.isInteger(people)||people<1||people*products.length>1000)return null;
  const rates=tariffs[lang];
  const items=products.map(sku=>({sku,qty:Math.max(0,people-(stock[sku]?.available||0))})).filter(x=>x.qty);
  const missing=items.reduce((sum,x)=>sum+x.qty,0);
  const extra=missing?Math.max(0,3-missing):0;
  if(extra)items[0].qty+=extra;
  const qty=missing+extra;
  const base=rates.standard[qty>=100?2:qty>=50?1:0];
  const cart=items.map(x=>({...x,unit:x.sku==='BF'&&x.qty>=10?Math.min(base,rates.bfTen):base}));
  return {cart,qty,extra,amount:cart.reduce((sum,x)=>sum+x.unit*x.qty,0),currency:rates.currency,products,used:people*products.length-missing};
}).bind(null,{"en":{"currency":"USD","standard":[749,599,499],"plus":[1399,1149,949],"iq":[949,799,649],"bfTen":699},"es":{"currency":"USD","standard":[599,499,399],"plus":[1099,899,749],"iq":[749,599,499],"bfTen":499},"zh":{"currency":"USD","standard":[349,299,249],"plus":[649,549,449],"iq":[449,399,349],"bfTen":299},"zh-hant":{"currency":"USD","standard":[749,599,499],"plus":[1399,1149,949],"iq":[949,799,649],"bfTen":699},"ru":{"currency":"RUB","standard":[59000,49000,39000],"plus":[99000,89000,79000],"iq":[79000,69000,59000],"bfTen":49000},"ar":{"currency":"USD","standard":[749,599,499],"plus":[1399,1149,949],"iq":[949,799,649],"bfTen":699},"pt":{"currency":"USD","standard":[349,299,249],"plus":[649,549,449],"iq":[449,399,349],"bfTen":299},"fr":{"currency":"EUR","standard":[749,599,499],"plus":[1399,1149,949],"iq":[949,799,649],"bfTen":699},"de":{"currency":"EUR","standard":[749,599,499],"plus":[1399,1149,949],"iq":[949,799,649],"bfTen":699},"ja":{"currency":"USD","standard":[749,599,499],"plus":[1399,1149,949],"iq":[949,799,649],"bfTen":699},"id":{"currency":"USD","standard":[299,249,199],"plus":[549,449,349],"iq":[349,299,249],"bfTen":249},"tr":{"currency":"USD","standard":[349,299,249],"plus":[649,549,449],"iq":[449,399,349],"bfTen":299},"pl":{"currency":"USD","standard":[599,499,399],"plus":[1099,899,749],"iq":[749,599,499],"bfTen":499}});
const label=(v)=>'<small class="sm-tiny">'+E(v)+'</small>';
const line='<div class="sm-rule"></div>';
const note=(type,t)=>'<div class="sm-note">'+icon(type,15)+'<span>'+E(t)+'</span></div>';
const button=(a,text,v='',cls='sm-button',symbol='',attrs='')=>
  `<button type="button" class="${cls}" data-a="${a}" data-v="${E(v)}" ${attrs}>${symbol?icon(symbol,17):''}${E(text)}</button>`;
const press=selected=>'aria-pressed="'+selected+'"';
const link=(a,text,v,symbol)=>button(a,text,v,'sm-link',symbol);
const primary='sm-button sm-cta';
const box=body=>'<div class="sm-work"><div class="sm-content">'+body+'</div></div>';
const key='selfmio.company.choice';
const defaults=()=>({kind:0,count:10,tab:0});
let choice=defaults(),pending=false,bound=null;
const max=()=>choice.kind===2?500:1000;
const calc=(count=choice.count)=>preview(choice.kind,count,lang,tmp.workspaceStock);
function save(){
  pending=true;
  try{sessionStorage.setItem(key,JSON.stringify({...choice,until:Date.now()+1800000}));}catch{}
}
function reset(){
  choice=defaults();pending=false;bound=null;
  try{sessionStorage.removeItem(key);}catch{}
}
function restore(){
  try{
    const c=JSON.parse(sessionStorage.getItem(key));
    if(c?.until>Date.now()&&[0,1,2].includes(c.kind)&&preview(c.kind,c.count,lang)){
      choice={kind:c.kind,count:c.count,tab:0};pending=true;
    }
  }catch{}
}
function returning(){
  try{return JSON.parse(sessionStorage.getItem('f360.returnAfterLogin'))?.until>Date.now();}catch{return false;}
}
if(!token&&!location.pathname.endsWith('/tests/')&&(!initial||initial.startsWith('confirm=register.')))restore();
function saved(){
  if(!pending||token||session&&(!owner()&&org||session.invites.length))return '';
  const q=calc();
  if(!q||(bound&&bound!==org?.id))return '';
  return `<div class="sm-saved sm-distribute"><div><b>${E(namesOf(q.products))}</b>${label(T.participants+' · '+choice.count)}
    ${q.used?label(dict.workspace.fromStock+' · '+q.used):''}
    ${q.qty?label(T.total+' · '+money(q.amount,q.currency)):''}</div>
    ${org&&hr()?button('ws-buy',q.qty?T.quote:dict.workspace.enough,'',primary):''}${link('ws-dismiss',T.close)}</div>`;
}
const teamSample=(()=>{function assess(t,ratings){
  const score=Math.round(ratings.reduce((a,b)=>a+b)/ratings.length);
  const low=Math.min(...ratings),weak=ratings.indexOf(low);
  const level=t.levels[score>=90?3:score>=75?2:score>=50?1:0];
  const detail=low>=75?t.steady:weak===ratings.lastIndexOf(low)?t.factors[weak]:t.tied;
  return {score,summary:level+' '+detail};
}
function listen(root){
  root.addEventListener('click',event=>{
    const button=event.target.closest('.team-demo button');
    if(!button)return;
    const id=button.getAttribute('aria-controls');
    if(id){
      const panel=button.closest('.team-demo').querySelector('#'+id);
      panel.hidden=!panel.hidden;
      button.setAttribute('aria-expanded',String(!panel.hidden));
    }else if(button.dataset.talk){
      const detail=button.closest('.sm-detail');
      for(const option of detail.querySelectorAll('[data-talk]'))option.setAttribute('aria-pressed',String(option===button));
      detail.querySelector('blockquote').textContent=button.dataset.quote;
    }
  });
  root.addEventListener('input',event=>{
    const slider=event.target;
    if(!slider.matches('.team-demo input[type=range]'))return;
    slider.previousElementSibling.textContent=slider.value;
    const team=slider.closest('.sm-team'),meter=team.querySelector('.sm-meter');
    const ratings=Array.from(team.querySelectorAll('input'),input=>input.valueAsNumber);
    const {score,summary}=assess(JSON.parse(team.dataset.feedback),ratings);
    meter.querySelector('strong').textContent=score;
    meter.setAttribute('aria-valuenow',String(score));
    meter.style.setProperty('--filled',score+'%');
    const focus=team.querySelector('.sm-focus');
    if(focus.textContent!==summary)focus.textContent=summary;
  });
}
function render(t,discNames,E){
  const letters=[...'DISC'],defaults=[90,84,58,80];
  const {score,summary}=assess(t,defaults);
  const {levels,factors,steady,tied}=t;
  const svg=path=>`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const chevron=()=>svg('m6 9 6 6 6-6');
  const toggle=(id,text)=>`<button type="button" class="sm-link" aria-expanded="false" aria-controls="td-${id}">${E(text)}${chevron()}</button>`;
  const letter=k=>`<b class="sm-letter" data-disc="${k}" dir="ltr">${k}</b>`;
  function member(p,i,t){
    const values=p.scores,max=Math.max(...values),key=letters[values.indexOf(max)];
    const measures=values.map((n,j)=>`<span class="sm-measure${n===max?' sm-peak':''}" data-disc="${letters[j]}" dir="ltr">
      ${letter(letters[j])}<span>${n}%</span><span class="sm-rail"><i style="--value:${n}%"></i></span></span>`).join('');
    const description=values.map((n,j)=>letters[j]+' '+n+'%').join(', ');
    return `<div class="sm-person">
      <button type="button" class="sm-open sm-grid" aria-controls="td-person-${i}" aria-expanded="false" aria-label="${E(p.name+' · '+key+' · '+p.role+' · '+description)}">
        <span class="sm-person-info"><span class="sm-avatar" data-disc="${key}" dir="ltr">${key}</span>
        <span><span class="sm-name">${E(p.name)}</span><span class="sm-role">${E(p.role)}</span></span></span>
        <span class="sm-values">${measures}</span>${chevron()}
      </button>
      <div class="sm-detail" id="td-person-${i}" hidden>
        <p>${E(p.style)}</p>
        <div class="sm-dialog"><b>${E(t.say)}</b><div class="sm-talk" role="group" aria-label="${E(t.say)}">
          <button type="button" data-talk="brief" data-quote="${E(p.brief)}" aria-pressed="true">${E(t.brief)}</button>
          <button type="button" data-talk="dispute" data-quote="${E(p.dispute)}" aria-pressed="false">${E(t.dispute)}</button>
        </div></div>
        <blockquote class="sm-quote" aria-live="polite">${E(p.brief)}</blockquote>
      </div>
    </div>`;
  }
  return `<div class="team-demo" role="region" aria-label="${E(t.title)}">
    <div class="sm-roster">
      <p class="sm-meta">${E(t.meta)}</p>
      ${t.files||''}<div class="sm-team" data-feedback="${E(JSON.stringify({levels,factors,steady,tied}))}">
        <div class="sm-team-head">
          <div class="sm-meter" role="meter" aria-label="${E(t.cohesion)}" aria-valuemin="1" aria-valuemax="100" aria-valuenow="${score}" style="--filled:${score}%">
            <div class="sm-result"><strong>${score}</strong><span dir="auto">${E(t.outOf)}</span></div>
          </div>
          <div><h3>${E(t.cohesion)}</h3><p class="sm-focus" aria-live="polite">${E(summary)}</p></div>
          <p class="sm-suggestion">${E(t.suggestion).replace('{CD}','<b><bdi>CD</bdi></b>')}</p>
          ${toggle('criteria',t.breakdown)}
        </div>
        <div class="sm-criteria" id="td-criteria" hidden>
          <p>${E(t.formula)}</p>
          ${defaults.map((n,i)=>`<label><span>${E(t.criteria[i])}</span><b aria-hidden="true">${n}</b><input type="range" min="1" max="100" step="1" value="${n}"></label>`).join('')}
        </div>
      </div>
      <figure>
        <figcaption class="sm-caption"><h3>${E(t.profiles)}</h3>${toggle('guide',t.about)}</figcaption>
        <div class="sm-guide" id="td-guide" hidden><div>${E(t.guide)}</div>
          ${letters.map((k,i)=>`<p>${letter(k)}<span><b>${E(discNames[i])}.</b> ${E(t.scales[i])}</span></p>`).join('')}
        </div>
        <div class="sm-colheads sm-grid" aria-hidden="true"><span>${E(t.person)}</span><div class="sm-values">${letters.map(letter).join('')}</div></div>
        ${t.people.map((p,i)=>member(p,i,t)).join('')}
      </figure>
    </div>
    <div class="sm-analysis">
      <div class="sm-friction"><h3>${E(t.conflictTitle)}</h3><p>${E(t.conflict)}</p></div>
      <div class="sm-plan">
        <h3>${E(t.planTitle)}</h3><p><b>${E(t.beforeTitle)}</b> ${E(t.before)}</p>
        <p><b>${E(t.duringTitle)}</b> ${E(t.during)}</p>
        ${toggle('separate',t.separateTitle)}<p id="td-separate" hidden>${E(t.separate)}</p>
      </div>
      ${t.extra||''}<div class="sm-note">${svg('M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3')}<span>${E(t.consent)}</span></div>
    </div>
  </div>`;
}
listen(main);return ()=>render(dict.teamSample,dict.discNames,E);})();
function example(){
  const w=dict.workspace,{kind,tab}=choice,disc=kind===0,career=kind===2&&!tab;
  const tabs=disc?[T.team,T.report]:kind===1?[T.summary,T.report]:[T.CAREER,'Big Five'];
  const names=dict.discNames;
  const heading=`<div class="sm-distribute"><h2>${E(w.example)}</h2><span class="sm-chip">${E(disc?'DISC':career?T.CAREER:'Big Five')}</span></div>
    <div class="sm-report-nav sm-example-tabs">${tabs.map((t,i)=>button('ws-tab',t,i,'','',press(i===tab))).join('')}</div>`;
  if(disc&&!tab)return heading+teamSample();
  const insight=disc?w.risk:career?w.project:tab?w.plan:w.question;
  const chart=disc?bars([33,54,83,67],names):career?bars([37,87,61,76,48,44],'RIASEC'.split('').map(k=>dict.questions.cr.names[k])):
      bars([68,82,42,71,35],'OCEAN'.split('').map(k=>dict.questions.bf.names[k]));
  return `${heading}${chart}
    <div class="sm-highlight"><b>${E(w.tip)}</b><br>${E(insight)}</div>
    ${note('lock',kind===1&&!tab?w.sharing:w.personal)}`;
}
function costRows(q){
  return q.cart.map(x=>`<div class="sm-distribute"><span>${E(tr(x.sku))}</span><bdi>${x.qty+' × '+money(x.unit,q.currency)}</bdi></div>`).join('')+
    (q.extra?label(T.added+' · '+q.extra+' × '+tr(q.cart[0].sku)):'');
}
function totals(){
  const w=dict.workspace,q=calc();
  if(!q)return label(T.participants+' · 1–'+max());
  const better=[10,25,50,100].filter(n=>n>choice.count).map(n=>({n,quote:calc(n)}))
    .filter(x=>x.quote.amount<q.amount).sort((a,b)=>a.quote.amount-b.quote.amount)[0];
  return (q.used?label(w.fromStock+' · '+q.used):'')+
    (q.cart.length>1||q.extra||q.used?costRows(q):'')+
    (better?link('ws-count',T.offer+' · '+T.participants+' '+better.n+' · '+money(better.quote.amount,q.currency),better.n):'')+
    `<div class="sm-distribute sm-price-row"><div><b>${E(T.total)}</b>${q.cart.length===1&&!q.extra&&!q.used?label(q.qty+' × '+money(q.cart[0].unit,q.currency)):''}</div>
    <bdi class="sm-price">${money(q.amount,q.currency)}</bdi></div>`+
    button('ws-buy',session?q.qty?T.buy:w.enough:w.checkout,'',primary+' sm-stretch')+note('time',w.valid);
}
function orderShortcut(){
  const q=calc();
  return `<span>${E(T.participants)} · ${q?choice.count:'1–'+max()}</span>`+
    (q?'<bdi>'+E(money(q.amount,q.currency))+'</bdi>':'')+icon('down');
}
function orderBox(){
  const w=dict.workspace,{kind,count}=choice;
  const title=[T.DISC,T.BF,'Big Five + '+T.CAREER][kind];
  const step=(v,s)=>button('ws-step','',v,'',s,'aria-label="'+E(T.participants+(v>0?' +1':' −1'))+'"'+
    ((v<0?count<=1:count>=max())?' disabled':''));
  return `<div class="sm-box sm-order-box" tabindex="-1">
    <div class="sm-col" style="gap:6px"><div class="sm-distribute"><h2>${E(title)}</h2>${link('ws-rates',w.rates)}</div>
      ${label([w.pdf,w.five,w.two][kind])}</div>
    <div class="sm-distribute"><b>${E(T.participants)}</b><div class="sm-count">${step(-1,'minus')}
      <input type="number" aria-label="${E(T.participants)}" inputmode="numeric" name="ws-count" min="1" max="${max()}" value="${Number.isFinite(count)?count:''}">${step(1,'plus')}</div></div>
    <div class="sm-presets">${[5,10,25,50,100].map(n=>button('ws-count',n,n,'','',press(n===count))).join('')}</div>
    ${line}<div class="sm-total" aria-live="polite">${totals()}</div>
    ${kind===0?note('people',w.consent):''}</div>`;
}
function configurator(){
  const w=dict.workspace;
  return `<div class="sm-intents">${[w.team,w.strength,w.career].map((t,i)=>{
    const selected=i===choice.kind;
    return `<button type="button" class="sm-intent" data-a="ws-kind" data-v="${i}" ${press(selected)}>
    ${art(i)}<span class="sm-tick">${selected?icon('check',14):''}</span><b>${E(t)}</b><span class="sm-intent-copy">${E([w.agree,w.develop,w.grow][i])}</span></button>`;
  }).join('')}</div>
  <div class="sm-package${choice.kind===0?' sm-disc':''}" tabindex="-1">
    ${choice.kind===0?'<button type="button" class="sm-order-shortcut" data-a="ws-price">'+orderShortcut()+'</button>':''}
    <div class="sm-box sm-example sm-col">${example()}</div>${orderBox()}</div>`;
}
function materials(){
  const controls=['papers','kits'].filter(k=>dict.materials?.[k].length).map(k=>
    button('ws-materials',dict.workspace[k],k,'sm-button',k==='kits'?'case':'file','aria-haspopup="dialog"'));
  return controls.length?'<div class="sm-materials">'+controls.join('')+'</div>':'';
}
function materialList(k){
  const w=dict.workspace,m=dict.materials;
  const rows=m[k].map(({name,info,price,href})=>
    `<a href="${E(href)}" target="_blank" rel="noopener noreferrer">
      <span><b>${E(name)}</b>${info?'<small>'+E(info)+'</small>':''}</span>
      ${price?'<bdi>'+E(price)+'</bdi>':''}${icon('up',18)}</a>`).join('');
  popup(w[k],`<div class="sm-material-list"><p>${E(k==='kits'?w.kitHint:m.paperHint)}</p>${rows}</div>`);
}
function welcomeArt(){
  return `<svg class="sign-art" viewBox="0 0 196 88" aria-hidden="true">
    <g fill="#3b6fb6"><circle cx="31" cy="39" r="13"/><path d="M3 83a28 28 0 0 1 56 0"/></g>
    <g fill="#e2a025"><circle cx="110" cy="39" r="13"/><path d="M82 83a28 28 0 0 1 56 0"/></g>
    <g fill="#29936d"><circle cx="70" cy="25" r="17"/><path d="M32 83a38 38 0 0 1 76 0"/></g>
    <path d="M32 83a38 38 0 0 1 9-24 28 28 0 0 1 18 24Z" fill="#215969"/>
    <path d="M108 83a38 38 0 0 0-9-24 28 28 0 0 0-17 24Z" fill="#798a42"/>
    <path d="M141 4h35a16 16 0 0 1 16 16v8a16 16 0 0 1-16 16h-21l-15 12 2-12a16 16 0 0 1-16-16v-8a16 16 0 0 1 15-16Z" fill="#d85348"/>
    <path d="M144 31v-6m10 6V16m10 15V21m10 10V12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}
function guest(){
  const w=dict.workspace,u=dict.entry,l=dict.loyalty;
  const anchor=(url,title)=>`<a class="sm-link" href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(title)}${icon('up',14)}</a>`;
  const benefit=(symbol,title,body,actions)=>`<article class="sm-box sm-benefit">
    <h3>${icon(symbol,21)}${E(title)}</h3>${body}<div class="sm-benefit-actions">${actions}</div></article>`;
  const printed=benefit('file',u.print,'<p>'+E(u.printHint)+'</p>',materials());
  const team=benefit('people',u.team,`<p>${E(u.teamHint)}</p>
    <div class="sm-mini"><div class="sm-distribute"><span>${E(u.demo)} · ${E(T.completed)}</span><bdi>24 / 30</bdi></div>
      <div class="sm-track" aria-hidden="true"><div style="width:80%;background:var(--action)"></div></div></div>`,
    link('ws-sample',w.example,'','down')+(T.F360?anchor('../../360-feedback/start/#business',T.F360):''));
  const customers=l?benefit('chart',l.customer.title,`<p>${E(u.customers)}</p>
    <div class="sm-mini"><div class="sm-distribute"><span>${E(u.demo)} · ${E(u.sampleSize)}</span><bdi>+45</bdi></div>
      <div class="sm-splits" aria-hidden="true"><i></i><i></i><i></i></div></div>
    <details><summary>${E(l.how)}</summary><p>${E(l.meaning)}</p>
      <ul>${[[l.supporters,'9–10',.6],[l.neutral,'7–8',.25],[l.critics,'0–6',.15]].map(([label,score,n])=>
        `<li>${E(label)} <bdi dir="ltr">(${score})</bdi> · <bdi>${n.toLocaleString(lang,{style:'percent'})}</bdi></li>`).join('')}</ul><bdi dir="ltr">60 − 15 = +45</bdi>
      <p>${anchor('/loyalty-ui/'+lang+'-customer.pdf',l.context.sampleTitle+' (PDF)')}</p></details>`,
    anchor('../../loyalty/respond/#demo=customer',l.demo)+anchor('../loyalty/customers/',dict.entry.details)):'';
  return box(`<div class="sm-advantages"><h2>${E(u.benefits)}</h2>
    <div class="sm-benefits">${printed}${team}${customers}</div>
    ${training.entry()}
    <div class="sm-storage">${icon('lock',20)}<div><h3>${E(u.archive)}</h3><p>${E(u.archiveHint)}</p></div></div>
    </div>
    <div class="sm-heading"><h2>${E(w.title)}</h2><p class="sm-sub">${E(w.lead)}</p></div>
    <div class="sm-choice">${configurator()}</div><div class="sm-foot">${anchor('../#buy',w.codes)}
    ${l?anchor('../loyalty/employees/',l.employee.title):''}
    ${link('go',T.consult,'consult')}${button('ws-entry',tr(screen),'',primary)}</div>`);
}
function tariffs(){
  const unit=(k,n)=>money(preview(k,n,lang).cart[0].unit);
  popup('allPrices',`<p>${E(T.package)}</p><div class="rates"><table><thead><tr><th>${E(T.sku)}</th><th>3–49</th><th>50–99</th><th>100+</th></tr></thead>
    <tbody>${['DISC','BF','CAREER'].map(sku=>`<tr><td>${E(tr(sku))}</td>${[3,50,100].map(n=>'<td>'+unit(0,n)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
    <p>${E(T.tierHint.replace('{bf}',unit(1,10)))}</p>`);
}
// Extra panels are optional. A failed auxiliary read must not hide the overview.
async function optional(op,args){
  try{return await api(op,args);}
  catch(e){if(e.name==='AbortError'||e.api==='session')throw e;return null;}
}
function draft(g,quote,b){
  const w=dict.workspace,q=quote?.offer;
  const feedback=g.products.includes('F360');
  const ready=quote&&quote.offer===null;
  const stock=g.products.filter(k=>k!=='TEMPERAMENT').map(k=>(g.products.length>1?tr(k)+' · ':'')+(b.products[k]?.available||0));
  const edit=button('assign',ready?w.enough:w.edit,g.id,q?.cart?'sm-link':primary,'edit');
  return `<div class="sm-draft sm-box">
    <div class="sm-col"><div class="sm-micro">${E(T.draft)}</div><h2>${E(g.title)}</h2>
      <div class="sm-path"><span>${E(namesOf(g.products))} · ${E(T.participants)} · ${g.draft.length}</span></div>
      ${stock.length?label(T.available+' · '+stock.join(' / ')):''}
      ${q?.cart?`<b>${E(T.shortage)} · ${q.count}</b><div class="sm-cash">${q.cart.length===1&&!q.extra?
        '<bdi>'+q.qty+' × '+money(q.cart[0].unit,q.currency)+' = '+money(q.amount,q.currency)+'</bdi>':costRows(q)}</div>`:''}</div>
    <div class="sm-col sm-draft-act">${feedback?button('project360',T.F360||'360°','',primary):
      (q?.cart?button('ws-refill',w.refill.replace('{n}',q.qty).replace('{price}',money(q.amount,q.currency)),g.id,primary):'')+edit}</div>
    </div>`;
}
function project(g,tasks,doc){
  const w=dict.workspace;
  let html='';
  if(g){
    const feedback=g.products.includes('F360');
    html=`<div class="sm-distribute"><h2>${E(g.title)}</h2>${feedback?link('project360',T.F360||'360°'):link('group',T.tasks,g.id)}</div>${label(namesOf(g.products))}`;
    // The list has a 51st sentinel row. Never present a partial page as group totals.
    if(tasks?.length&&tasks.length<=50){
      const done=tasks.filter(x=>x.state==='completed').length;
      const pct=Math.round(100*done/tasks.length);
      html+=`<div><div class="sm-distribute"><b>${E(T.tasks)} · ${E(T.completed)} ${done} / ${tasks.length}</b>${label(pct+'%')}</div>
        <div class="sm-track" role="progressbar" aria-label="${E(T.completed)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div style="width:${pct}%;background:var(--action)"></div></div></div>`;
    }else html+=label(T.participants+' · '+g.total);
    if(g.products.some(k=>type(k)==='DISC')){
      html+=label(T.shared+' · '+g.shared);
      if(g.shared>=3&&(!g.report||g.report==='revoked'))html+=link('team',T.request,g.id,'file');
      else if(g.report)html+=link('ws-archive',g.report==='ready'?T.archive:T.team+' · '+tr(g.report),g.report,'file');
    }
  }else html='<h2>'+E(T.groups)+'</h2>'+label(T.guide)+link('go',T.tasks,'tasks');
  if(doc)html+=line+`<div class="sm-col" style="gap:4px"><b>${E(w.latest)}</b>${label(doc.title+' · v'+doc.revision+' · '+fmt(doc.created))}
    <div class="sm-line">${link('open',T.open,doc.id,'file')}${link('download',T.download,doc.id)}</div></div>`;
  if(g&&!g.products.includes('F360'))html+=button('ws-copy',w.another,g.id,'sm-button sm-stretch','resend');
  else html+=button('go',T.results,'results','sm-button sm-stretch','file');
  return '<div class="sm-box sm-col sm-project">'+html+'</div>';
}
function reserve(b,history){
  const w=dict.workspace;
  const amounts=['available','reserved','used'].map(k=>`<div><b>${b[k]}</b>${label(T[k])}</div>`).join('');
  let last='';
  const r=history?.items?.[0];
  if(r){
    const cart=r.account_cart||[{sku:'DISC',qty:r.biz_qty}];
    const valid=Array.isArray(cart)&&cart.length&&cart.every(x=>Number.isInteger(x.qty)&&x.qty>0&&x.sku!=='ATTACHMENT'&&
      (x.sku==='F360'?T.F360&&history.rates?.F360:paid.includes(x.sku)))&&cart.reduce((sum,x)=>sum+x.qty,0)<=1000;
    if(valid&&r.status==='paid')tmp.repeat=cart;
    last=line+`<div><b>${E(w.last)}</b>${label(tr(r.status)+' · '+money(r.amount,r.currency))}
      ${Array.isArray(cart)?label(cart.map(x=>x.qty+' × '+tr(x.sku)).join(' / ')):''}
      ${tmp.repeat?link('ws-repeat',w.repeat):link('go',T.orders,'payments')}</div>`;
  }
  return `<div class="sm-box sm-col sm-reserve"><h2>${E(T.stock)}</h2><div class="sm-amounts">${amounts}</div>
    ${b.expires?label(T.expires+' · '+fmt(b.expires)+' · '+org.zone):''}${b.frozen?label(T.frozen+' · '+b.frozen):''}${last}
    ${history?.requests?.length?link('go',T.topup+' · '+history.requests.length,'payments'):''}
    ${button('go',owner()?w.more:T.topup,'payments','sm-button sm-stretch','wallet')}</div>`;
}
function standaloneSample(){
  return box(`<div class="sm-box sm-col sm-sample" tabindex="-1"><h2>${E(dict.teamSample.title)}</h2>${teamSample()}</div>`);
}
async function overview(b,counts,ledger){
  const [groups,history,archive]=await Promise.all([optional('groups'),owner()?optional('payments'):null,
    counts.completed?optional('archive',{state:'ready'}):null]);
  const list=groups?.items||[],active=list.find(x=>!x.draft&&x.total),unfinished=list.find(x=>x.draft?.length);
  const [price,tasks]=await Promise.all([
    unfinished&&owner()&&!unfinished.products.includes('F360')?optional('reprice',{group:unfinished.id}):null,
    active&&active.total<=50&&!active.products.includes('F360')?optional('tasks',{group:active.id}):null]);
  tmp.groups=list;tmp.workspaceStock=b.products;
  const fresh=owner()&&groups&&history&&!list.length&&!history.items.length&&!Object.values(counts).some(Boolean)&&!b.available&&!b.reserved&&!b.used&&!b.frozen;
  const feedback=T.F360?`<a class="sm-link" href="../../360-feedback/start/#business">${E(T.F360)}</a>`:'';
  const heading=`<div class="sm-home"><div><h1>${E(org.brand||org.legal)}</h1>${label(T.home)}</div>
    <div class="sm-line">${feedback}${button('invite',T.invite,'','sm-button','people')}${button('assign',T.assign,'',primary,'plus')}</div></div>`+materials()+training.entry();
  if(fresh)return box(heading+'<div><h2>'+E(dict.workspace.title)+'</h2>'+label(T.guide)+'</div><div class="sm-choice">'+configurator()+'</div>'+link('go',T.payments,'payments'))+ledger;
  return box(heading+saved()+(unfinished?draft(unfinished,price,b):'')+
    '<div class="sm-owner-panels">'+project(active,tasks?.items,archive?.items?.[0])+reserve(b,history)+'</div>')+ledger+standaloneSample();
}
function discardEstimate(){
  if(!pending||session)return;
  // A changed estimate is not a request to order the previous selection.
  pending=false;
  try{sessionStorage.removeItem(key);}catch{}
  const order=main.querySelector('.sign-order');
  if(order)order.replaceChildren();
}
function setCount(n){
  if(n!==choice.count)discardEstimate();
  choice.count=n;
  const field=$('[name=ws-count]');
  if(field.valueAsNumber!==n&&Number.isFinite(n))field.value=n;
  for(const el of main.querySelectorAll('.sm-presets button'))el.setAttribute('aria-pressed',String(+el.dataset.v===n));
  for(const el of main.querySelectorAll('[data-a=ws-step]'))el.disabled=+el.dataset.v<0?n<=1:n>=max();
  $('.sm-total').innerHTML=totals();
  const shortcut=$('.sm-order-shortcut');
  if(shortcut)shortcut.innerHTML=orderShortcut();
}
function jumpTo(el){
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'start'});
}
async function action(a,v){
  switch(a){
    case 'ws-entry':
      window.scrollTo(0,0);
      return main.querySelector('.sign-switch [aria-pressed=true]')?.focus({preventScroll:true});
    case 'ws-invite':auth('login',$('.auth [name=email]')?.value);return $('.auth [name=email]').focus();
    case 'ws-dismiss':reset();$('.sm-saved')?.remove();return;
    case 'ws-kind':
      if(choice.kind!==+v)discardEstimate();
      choice.kind=+v;choice.tab=0;
      $('.sm-choice').innerHTML=configurator();setCount(choice.count);
      return $('[data-a=ws-kind][data-v="'+v+'"]').focus({preventScroll:true});
    case 'ws-tab':
      choice.tab=+v;$('.sm-example').innerHTML=example();
      return $('[data-a=ws-tab][data-v="'+v+'"]').focus({preventScroll:true});
    case 'ws-price':return jumpTo($('.sm-order-box'));
    case 'ws-sample':{
      if($('.sm-choice')&&(choice.kind!==0||choice.tab!==0)){
        if(choice.kind!==0)discardEstimate();
        choice.kind=0;choice.tab=0;
        $('.sm-choice').innerHTML=configurator();
      }
      if(!main.querySelector('.team-demo'))main.insertAdjacentHTML('beforeend',standaloneSample());
      const demo=main.querySelector('.team-demo');
      // Wait for translated headings above the target to finish wrapping.
      await new Promise(resolve=>requestAnimationFrame(resolve));
      await document.fonts.ready;
      if(demo.isConnected&&!modal.open)jumpTo(demo.closest('.sm-package,.sm-sample'));
      return;
    }
    case 'ws-materials':return materialList(v);
    case 'ws-rates':return tariffs();
    case 'ws-step':return setCount(Math.min(max(),Math.max(1,Math.round(choice.count||0)+Number(v))));
    case 'ws-count':return setCount(+v);
    case 'ws-buy':{
      const q=calc();
      if(!q)return $('[name=ws-count]')?.reportValidity();
      if(!session){
        save();
        // Keep any credentials or code already entered in the form above.
        $('.sign-order').innerHTML=reminder();
        return action('ws-entry');
      }
      if(!owner()||!hr())return;
      if(!q.qty){reset();return assign(null,{products:q.products,draft:[]});}
      await refill(q.cart,q.extra);
      reset();
      return;
    }
    case 'ws-archive':return navigate('results',{tab:'archive',state:v==='ready'?'ready':''});
    case 'ws-repeat':if(owner()&&tmp.repeat)return refill(tmp.repeat);return;
    case 'ws-copy':{
      const g=tmp.groups.find(item=>item.id===v);
      return assign(null,{products:g.products,draft:[],language:g.language});
    }
    case 'ws-refill':{
      if(!owner())return;
      const {offer}=await api('reprice',{group:v});
      if(!offer?.cart){await navigate('home');return toast(T.shortageUpdated);}
      return refill(offer.cart,offer.extra);
    }
  }
}
function bind(){
  if(!pending)return;
  if(token||session.invites.length||org&&!owner()||bound&&bound!==org?.id)return reset();
  bound=org?.id;
  // A stored selection can cross the auth redirect, never an organisation change.
  if(bound)try{sessionStorage.removeItem(key);}catch{}
}
function reminder(){
  const html=saved();
  return html?box(html):'';
}
return {guest,welcomeArt,action,overview,setCount,reset,bind,reminder,returning,preview,icon,teamSample};
})();

// Training plans belong to the author. All test access continues through the cabinet.
const training=(()=>{
const key='selfmio.training.pending';
const iso=d=>d.toISOString().slice(0,10);
function shift(day,delta){
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+delta);
  return iso(d);
}
const today=()=>org?.zone?localDate(new Date()).slice(0,10):iso(new Date(Date.now()-new Date().getTimezoneOffset()*60000));
const dateText=day=>new Intl.DateTimeFormat(root.lang,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const fresh=()=>({topic:0,count:10,remote:false,duration:60,paper:false,kit:false,date:shift(today(),7)});
const topics=['tasks','give','solve'];
const steps=['program','prep','meet','outcome'];
const actionButton=(a,label,v='',cls='')=>btn('tr-'+a,label,v,cls);
const press=(a,label,v,on,disabled=false)=>`<button type="button" data-a="tr-${a}" data-v="${v}" aria-pressed="${on}" ${disabled?'disabled':''}>${label}</button>`;
const href=(url,copy)=>`<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(copy)} ${workspace.icon('up',14)}</a>`;
const kit=()=>dict.materials?.kits.find(k=>k.href===base.replace('business/account/','kit/'));
const paper=()=>dict.materials?.papers.find(k=>k.href===base.replace('business/account/','pdf/#paper-request'));
const minutes=n=>n+' '+dict.training.min;
const amount=n=>'<bdi>'+E(money(n))+'</bdi>';
const line=(what,value)=>`<div class="tr-row"><span>${E(what)}</span><strong>${value}</strong></div>`;
const art=[
  '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M7 25C7 12 18 5 33 5s27 7 27 20-12 21-27 21h-6l-12 9 2-13C11 38 7 33 7 25Z" fill="var(--c)"/> <path d="M94 41c0-13-11-21-26-21S41 28 41 41s12 21 27 21h6l12 6-2-10c6-4 10-9 10-17Z" fill="var(--i)"/> <path d="M41 41c0-9 7-16 18-20 1 2 1 4 1 5 0 10-8 17-18 19Z" fill="color-mix(in srgb,var(--c) 56%,var(--i))"/> <path d="M21 25h19m-19 6h11" stroke="var(--surface)" stroke-width="3.5" stroke-linecap="round"/> <path d="m59 41 6 6 12-13" fill="none" stroke="var(--surface)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 100 70" aria-hidden="true"><circle cx="26" cy="27" r="11" fill="var(--i)"/><path d="M4 63a22 22 0 0 1 44 0" fill="var(--s)"/> <circle cx="73" cy="35" r="10" fill="var(--c)"/><path d="M53 63a20 18 0 0 1 40 0" fill="var(--c)"/> <path d="M49 4h16a11 11 0 0 1 0 22H54l-9 7v-8a11 11 0 0 1 4-21" fill="var(--d)"/> <path d="M49 15h.1m7.9 0h.1m7.9 0h.1" stroke="var(--surface)" stroke-width="4" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M5 61 34 8l29 53Z" fill="var(--d)"/><circle cx="67" cy="38" r="25" fill="var(--c)"/> <path d="M42 38q0-9 5-15l16 38q-21-4-21-23" fill="color-mix(in srgb,var(--d) 58%,var(--c))"/> <path d="M12 61C22 45 38 42 49 42s30 3 39 19Z" fill="var(--s)"/> <path d="m45 17 10 5 7-12" fill="none" stroke="var(--i)" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"/></svg>'
];
const call=(op,args={})=>api('training'+op,{org:hr()?org.id:null,...args});
let draft,intent,guestTab=0;
function reset(){
  draft=intent=null;guestTab=0;
}
function discard(){
  intent=null;
  try{sessionStorage.removeItem(key);}catch{}
  $('.tr-reminder')?.remove();
}
// Only preset IDs and quantities may cross the sign-in flow, never a roster, notes or credentials.
function publicPlan(d){
  return {topic:d.topic,count:d.count,remote:d.remote,duration:d.duration,paper:d.paper,kit:d.kit,date:d.date};
}
function valid(d){
  return d&&Number.isInteger(d.count)&&d.count>=4&&d.count<=30&&[0,1,2].includes(d.topic)&&
    [60,90].includes(d.duration)&&['paper','kit','remote'].every(k=>typeof d[k]==='boolean')&&/^20\d\d-\d\d-\d\d$/.test(d.date)&&
    Number.isFinite(Date.parse(d.date))&&iso(new Date(d.date))===d.date;
}
function restore(){
  if(token||location.pathname.endsWith('/tests/')||initial&&!['training','login','register'].includes(initial)&&!initial.startsWith('confirm='))return;
  try{
    const x=JSON.parse(sessionStorage.getItem(key));
    if(x?.until>Date.now()&&valid(x.data)&&/^[a-f0-9-]{36}$/.test(x.key)){
      draft=publicPlan(x.data);intent=x;
    }else sessionStorage.removeItem(key);
  }catch{}
}
restore();
const pending=()=>!!intent&&intent.until>Date.now()&&!token&&!testsPath();
function remember(d){
  intent={data:publicPlan(d),key:crypto.randomUUID(),until:Date.now()+1800000};
  try{sessionStorage.setItem(key,JSON.stringify(intent));}catch{}
}
// A confirmation link can open a second tab. The first tab checks the
// confirmation cookie and email before forwarding the anonymous selections.
const reply=crypto.randomUUID();
const bridge=typeof BroadcastChannel==='function'?new BroadcastChannel(key):null;
function shareDraft(target){
  if(pending())bridge?.postMessage({target,plan:publicPlan(intent.data)});
}
if(bridge)bridge.onmessage=({data})=>{
  if(data?.target!==reply||session||pending()||!valid(data.plan)||!$('.auth [data-confirmed]'))return;
  draft=publicPlan(data.plan);remember(draft);
  $('.sign-order')?.insertAdjacentHTML('afterend',reminder());
};
function reminder(){
  if(!pending())return '';
  const w=dict.training;
  return `<div class="tr-reminder"><b>${E(w[topics[intent.data.topic]])}</b> · ${minutes(intent.data.duration)}
    ${small(w.auth)}${actionButton('discard',T.cancel,'','quiet')}</div>`;
}
async function resume(){
  if(!pending())return boot();
  let r;
  try{
    r=await call('Save',{key:intent.key,data:intent.data});
  }catch(e){
    if(e.api==='session'||e.name==='AbortError')throw e;
    const data=intent.data;discard();
    await navigate('training',{draft:data});throw e;
  }
  discard();draft=null;
  return navigate('training',{id:r.id,tab:1});
}
function entry(){
  const w=dict.training,r=session&&tmp.trainingReview;
  const review=r?actionButton('review',w.last+' · '+w[topics[r.topic]]+' · '+dateText(shift(r.day,14)),r.id,
    today()>=shift(r.day,14)?'primary':'sm-link'):'';
  return `<div class="tr-entry"><div><h3>${E(w.title)}</h3><p>${E(session?w.goal:w.lead)}</p>${review}</div>
    <div>${session?actionButton('saved',w.saved,'','sm-link'):''}${actionButton('open',w.launch,'','sm-button sm-cta')}</div></div>`;
}
function openGuest(){
  if(session)return navigate('training');
  if(!main.querySelector('.auth'))return;
  draft??=fresh();
  $('#training')?.remove();
  main.insertAdjacentHTML('afterbegin',view(draft,guestTab));
  updateCount();
  main.focus({preventScroll:true});window.scrollTo(0,0);
}
function agenda(d){
  const w=dict.training,n=d.topic,times=d.duration===60?[10,15,20,15]:[10,20,40,20];
  return [
    [w.intro,w['q'+n],d.remote?w.video:w.inPerson],
    [d.paper?w.styles:w.map,w.compare,d.paper?w.manual:w.noData],
    [w.practice,w['case'+n],w.pair+(d.duration===90?' '+w.extra:'')],
    [w.rule,w['deal'+n],w.end]
  ].map(([label,prompt,tip],i)=>({label,prompt,tip,time:minutes(times[i])}));
}
const estimate=d=>workspace.preview(0,d.count,lang,tmp.trainingStock);
function total(d){
  const q=estimate(d),w=dict.training,m=kit();
  const charge=d.paper?0:q.amount;
  const price=d.kit&&m?dict.materials.discKitMinor:0;
  return `<div class="tr-bill">
    ${d.paper?line(w.paper,E(T.free)):(q.used?line(dict.workspace.fromStock,q.used):'')+
      (q.qty?line(T.shortDISC+' · '+q.qty+' × '+money(q.cart[0].unit),amount(q.amount)):'')+
      (q.extra?small(T.added+' · '+q.extra):'')}
    ${price?line(m.name,amount(price)):''}
    <div class="tr-row tr-total">${E(T.total)}<strong>${amount(charge+price)}</strong></div></div>`;
}
function config(d){
  const w=dict.training,m=kit(),locked=!!tmp.training?.gid;
  return `<div class="tr-grid">
    <section><h2>${E(w.goal)}</h2>
    <div class="tr-topics">${topics.map((k,i)=>press('topic',art[i]+'<span>'+E(w[k])+'</span>',i,i===d.topic)).join('')}</div>
    <div class="tr-fields">
     <div><label for="tr-count">${E(T.participants)}</label>
     <div class="tr-counter">${actionButton('less','−')}<input id="tr-count" type="number" min="4" max="30" step="1" inputmode="numeric" value="${d.count}" required ${locked?'readonly':''}>${actionButton('more','+')}</div></div>
     <div><b>${E(w.format)}</b><div class="tr-set">${[w.room,w.online].map((s,i)=>press('remote',E(s),i,+d.remote===i)).join('')}</div></div>
     <div><b>${E(w.duration)}</b><div class="tr-set">${[60,90].map(n=>press('duration',E(minutes(n)),n,d.duration===n)).join('')}</div></div>
    </div>
    <hr><h3>${E(w.mode)}</h3>
    ${[false,true].map((p,i)=>`<label class="tr-option"><input type="radio" name="tr-paper" value="${i}" ${d.paper===p?'checked':''} ${locked?'disabled':''}>
     <span><b>${E(p?w.paper:w.link)}</b>${small(p?w.manual:dict.workspace.pdf)}</span>${p?'<b>'+E(T.free)+'</b>':'<b class="tr-online">'+amount(estimate(d).amount)+'</b>'}</label>`).join('')}
    ${m?`<hr><label class="tr-option"><input type="checkbox" name="tr-kit" ${d.kit?'checked':''}><span><b>${E(m.name)}</b>${small(m.info+' · '+w.separate)}</span><bdi>+${E(m.price)}</bdi></label>`:''}
    </section>
    <section><div class="tr-row"><h2>${E(w.program)} · ${E(minutes(d.duration))}</h2><strong>DISC</strong></div>
    <div class="tr-info">${workspace.icon('people',20)}<span>${E(w['g'+d.topic])}</span></div>
    <div class="tr-timeline">${agenda(d).map(a=>`<details><summary><span>${E(a.time)}</span>${E(a.label)}${workspace.icon('down',14)}</summary><p>${E(a.prompt)}</p>${small(a.tip)}</details>`).join('')}</div>
    <div class="tr-footer"><div class="tr-price" aria-live="polite">${total(d)}</div>
     ${actionButton('save',w.save,'','primary')}${small(session?w.free:w.auth)}</div></section>
  </div>`;
}
function materials(d){
  const m=kit(),p=paper(),w=dict.training;
  return `<div class="tr-stack">
    ${d.paper&&p?href(p.href,dict.workspace.papers)+small(w.manual):''}
    ${d.kit&&m?href(m.href,m.name+' · '+m.price)+small(w.separate):''}</div>`;
}
function prep(d){
  const w=dict.training,g=tmp.training?.group;
  let task='';
  if(!d.paper){
    if(!hr())task=small(w.company)+(owner()?go('details'):go('create'));
    else if(!g||g.draft){
      task=`${total({...d,kit:false})}${small(w.pick)}<div class="actions">${btn('invite') }${actionButton('assign',T.assign,'','primary')}</div>`;
    }else{
      task=`<h3>${E(g.title)}</h3>${line(T.completed,g.done+' / '+d.count)}
        <progress value="${g.done}" max="${d.count}" aria-label="${E(T.completed)}"></progress>
        ${line(T.shared,g.shared)}${small(dict.workspace.consent)}
        <div class="actions">${actionButton('tasks',T.tasks)}${g.shared>=3?btn('team','request',g.id):''}${actionButton('archive',T.archive)}</div>`;
    }
  }
  return `<div class="tr-grid"><section>
    <h2>${E(w[topics[d.topic]])}</h2><p>${E(w['g'+d.topic])}</p>
    ${line(T.participants,d.count)}${line(w.format,E((d.remote?w.online:w.room)+' · '+minutes(d.duration)))}
    ${input('tr-date','date',d.date,'required min="2000-01-01" max="2099-12-31"',w.date)}
    <div class="actions">${actionButton('date',T.save)}${actionButton('step',T.edit,0,'quiet')}</div>
    ${materials(d)}</section>
    <section><h2>${E(d.paper?w.paper:T.tasks)}</h2>${d.paper?small(w.manual):task}
    <div class="tr-footer">${actionButton('step',w.open,2,'primary')}</div></section></div>`;
}
function meet(d){
  const w=dict.training,i=filters.stage||0,items=agenda(d),a=items[i],group=tmp.training?.group;
  return `<div class="tr-grid"><section>
    <h2>${E(w[topics[d.topic]])}</h2>
    <div class="tr-list">${items.map((v,j)=>press('stage','<span>'+E(v.time)+'</span>'+E(v.label),j,i===j)).join('')}</div>
    ${materials(d)}
    </section><section>
    <div class="tr-row"><h2>${E(a.label)}</h2><bdi>${E(a.time)}</bdi></div>
    <blockquote>${E(a.prompt)}</blockquote><p>${E(a.tip)}</p>
    ${i===1?(group?.shared>=3?'<div class="actions">'+btn('team','request',group.id)+actionButton('archive',T.archive)+'</div>':
        `<details><summary>${E(dict.teamSample.title)}</summary><div class="sm-work">${workspace.teamSample()}</div></details>`):''}
    <div class="tr-footer">${i===3?actionButton('step',w.outcome,3,'primary'):actionButton('stage',T.next,i+1,'primary')}</div></section></div>`;
}
function follow(d){
  const w=dict.training,due=shift(d.date,14);
  return `<div class="tr-grid"><section>
    <h2>${E(w.agreement)}</h2>
    <label>${E(w.rule)}<textarea name="tr-agreement" rows="4" maxlength="500" required>${E(d.agreement||w['deal'+d.topic])}</textarea></label>
    ${input('tr-lead','text',d.lead||'','required maxlength="80"',w.person)}
    ${actionButton('agreement',T.save,'','primary')}
    </section><section><h2>${E(w.review)}</h2>
    <div class="tr-info">${workspace.icon('time',19)}<b>${E(dateText(due))}</b></div>
    <p>${E(w['follow'+d.topic])}</p>
    ${d.agreement?`${input('tr-score','number',d.score??'','required min="0" max="10" step="1"',w.score)}
      ${actionButton('score',w.check,'','primary')}`:small(w.end)}
    </section></div>`;
}

function view(d,tab){
  const w=dict.training;
  const control=session?actionButton('saved',w.saved,'','quiet'):actionButton('back',T.back,'','quiet');
  const nav=steps.map((key,i)=>`<button type="button" data-a="tr-step" data-v="${i}" ${tab===i?'aria-current="step"':''}><span>${i+1}</span>${E(w[key])}</button>`).join('');
  return `<div id="training">${title(w.title,control)}<div class="tr-steps">${nav}</div>
    ${[config,prep,meet,follow][tab](d)}</div>`;
}
const current=()=>session?tmp.training.data:draft;
const show=(id,tab=1)=>navigate('training',{id,tab});
function library(items){
  const w=dict.training;
  return title(w.saved,actionButton('new',w.newPlan,'','primary'))+section('',list(items,p=>{
    const d=p.data,review=d.agreement&&d.score==null,checkDay=shift(d.date,14);
    return item(`<b>${E(w[topics[d.topic]])}</b>`+small(dateText(d.date)+' · '+T.participants+' · '+d.count+' · '+minutes(d.duration))+
      (review?small(w.review+' · '+dateText(checkDay)):d.score!=null?small(w.score+' · '+d.score):''),
      actionButton('load',review?w.last:w.program,p.id,review&&today()>=checkDay?'primary':''),
      actionButton('copy',w.copy,p.id,'quiet')+actionButton('remove',w.remove,p.id,'danger'));
  }));
}
async function render(){
  if(filters.list){
    const {items}=await call('List',{page:filters.page||0});tmp.plans=items;
    return library(items);
  }
  const plan=filters.id?await call('Get',{id:filters.id}):{data:filters.draft||fresh()};
  const balance=hr()?(await api('overview')).balance:null;
  tmp.training=plan;tmp.original=JSON.stringify(plan.data);tmp.trainingStock=balance?.products||{};
  if(filters.edits&&filters.revision===plan.revision)Object.assign(plan.data,filters.edits);
  delete filters.edits;
  return view(plan.data,filters.tab||0);
}
function picker(){
  const {count}=tmp.training.data;
  return `<input type="checkbox" name="product" value="DISC" hidden checked><b>${E(T.DISC)} · ${count}</b>${small(dict.training.pick)}`;
}
function updateCount(){
  const f=$('#tr-count');if(!f)return;
  const d=current(),locked=!!tmp.training?.gid;
  const ok=f.validity.valid&&Number.isInteger(f.valueAsNumber);
  if(ok)d.count=f.valueAsNumber;
  $('#training [data-a=tr-less]').disabled=locked||d.count<=4;
  $('#training [data-a=tr-more]').disabled=locked||d.count>=30;
  $('#training .tr-online').innerHTML=ok?amount(estimate(d).amount):'—';
  $('#training .tr-price').innerHTML=ok?total(d):small(T.participants+' · 4–30');
}
function redraw(tab=0,focus){
  if(session)filters.tab=tab;else guestTab=tab;
  $('#training').outerHTML=view(current(),tab);
  updateCount();
  if(focus)$('#training '+focus)?.focus({preventScroll:true});
  else{main.focus({preventScroll:true});window.scrollTo(0,0);}
}
function back(){
  $('#training')?.remove();
  $('.tr-reminder')?.remove();
  $('.sign-order')?.insertAdjacentHTML('afterend',reminder());
  window.scrollTo(0,0);
  main.querySelector('.auth input:not([type=hidden])')?.focus({preventScroll:true});
}
async function save(data,tab){
  if(!session){
    remember(data);back();return;
  }
  const p=tmp.training;
  const r=await call('Save',{id:p.id,revision:p.revision,data});
  await show(r.id,tab);toast(T.success);
}
function field(name){
  const el=main.querySelector('[name="tr-'+name+'"]');
  if(!el.reportValidity())return null;
  return el.value.trim().replace(/\s+/g,' ');
}
async function action(a,v,el){
  if(a==='discard'){discard();return}
  if(a==='open')return openGuest();
  if(a==='back')return back();
  if(a==='saved')return navigate('training',{list:true});
  if(a==='review')return show(v,3);
  if(a==='new')return navigate('training');
  if(['load','copy','remove'].includes(a)){
    const p=tmp.plans.find(x=>x.id===v);
    if(a==='load')return show(v,p.data.agreement?3:1);
    if(a==='copy')return navigate('training',{draft:{...publicPlan(p.data),date:fresh().date}});
    if(!window.confirm(dict.training.removeHint))return;
    await call('Delete',{id:v,revision:p.revision});
    return navigate('training',{list:true});
  }
  const d=current();
  if(a==='more'||a==='less'){
    const n=Math.max(4,Math.min(30,d.count+(a==='more'?1:-1)));
    if(!tmp.training?.gid)$('#tr-count').value=n;
    updateCount();return;
  }
  if($('#tr-count')&&!$('#tr-count').reportValidity())return;
  if(['remote','duration','topic'].includes(a)){
    if(a==='topic'&&d.topic!==+v&&d.agreement){
      // A new topic is a new plan. Never overwrite the original agreement.
      return navigate('training',{draft:{...publicPlan(d),topic:+v}});
    }
    d[a]=a==='remote'?v==='1':Number(v);
    return redraw(0,`[data-a=tr-${a}][data-v="${v}"]`);
  }
  if(a==='save')return save(d,1);
  if(a==='step'){
    if(+v===0)return redraw();
    if(!session||!tmp.training.id)return save(d,+v);
    if(filters.tab===0&&JSON.stringify(d)!==tmp.original)return save(d,+v);
    filters.stage=0;return redraw(+v);
  }
  if(a==='stage'){filters.stage=+v;return redraw(2)}
  if(a==='date'){
    const date=field('date');if(date)return save({...d,date},1);return;
  }
  if(a==='agreement'||a==='score'){
    const agreement=field('agreement'),lead=field('lead');
    if(!agreement||!lead)return toast(T.invalid,true);
    const next={...d,agreement,lead};
    if(a==='score'){
      const score=field('score');if(score===null)return;
      next.score=Number(score);
    }
    return save(next,3);
  }
  if(a==='tasks')return navigate('tasks',{tab:'tasks',group:tmp.training.gid});
  if(a==='archive')return navigate('results',{tab:'archive'});
  if(a==='assign'){
    if(!hr()||d.paper||tmp.training.gid&&!tmp.training.group?.draft)return;
    const g=tmp.training.group;
    tmp.trainingAssignment=true;
    return assign(null,{id:g?.id,draft:g?.draft,products:['DISC'],language:g?.language||lang,
      title:g?.title||dict.training[topics[d.topic]]+' · '+dateText(d.date),purpose:g?.purpose||dict.training['g'+d.topic],
      due:g?.due?localDate(g.due):d.date>today()?d.date+'T09:00':''});
  }
}
main.addEventListener('input',e=>{if(e.target.id==='tr-count')updateCount()});
main.addEventListener('change',e=>{
  if(e.target.name==='tr-paper'){
    current().paper=e.target.value==='1';redraw(0,'[name=tr-paper]:checked');
  }
  if(e.target.name==='tr-kit'){current().kit=e.target.checked;updateCount()}
});
function capture(){
  return {...filters,edits:publicPlan(tmp.training.data),revision:tmp.training.revision};
}
return {entry,reminder,openGuest,action,render,pending,resume,picker,clear:reset,updateCount,capture,discard,reply,shareDraft};
})();

function helpLinks(topic){
  const prefix=lang==='en'?'/':'/'+lang+'/';
  return `<a target="_blank" rel="noopener noreferrer" href="${prefix}help/#${topic}">${E(dict.help)}</a> · <a target="_blank" rel="noopener noreferrer" href="${prefix}contact/">${E(dict.contact)}</a>`;
}
function auth(mode='login',addr='',confirmed=false){
  main.removeAttribute('aria-busy');main.className='';
  screen=mode;
  header();
  const pin=mode!=='login'&&!confirmed,register=mode==='register';
  const landing=!token&&!testsPath()&&!confirmed&&!workspace.returning()&&mode!=='reset';
  const code=pin?'<div class="sign-code">'+input('pin','text','','required pattern="[0-9]{4}" maxlength="4" inputmode="numeric" autocomplete="one-time-code"')+btn('pin','code',mode)+'</div>':'';
  const fields=(register?input('name','text','','required maxlength="80" autocomplete="name"'):'')+
    (confirmed?`<div class="verified-email" data-confirmed>✓ ${E(dict.confirmation.verified)}<br><bdi dir="ltr">${E(addr)}</bdi></div>`+
      `<input type="hidden" name="email" value="${E(addr)}">` :input('email','email',addr,'required autocomplete="email"'))+
    input('password','password','',`required minlength="10" maxlength="200" autocomplete="${mode==='login'?'current':'new'}-password"`)+code;
  const consent=register?terms()+check('terms','accountTerms',false,'required'):'';
  const modes=['register','login'].map(k=>`<button type="button" data-a="auth" data-v="${k}" aria-pressed="${mode===k}">${E(tr(k))}</button>`).join('');
  const panel=`<section class="sign-panel" aria-label="${E(tr(mode))}">
    ${mode==='reset'?'<h2>'+E(T.reset)+'</h2>':'<div class="sign-switch">'+modes+'</div>'}
    ${form(mode,'<div class="sign-fields">'+fields+'</div>'+consent,mode)}
    ${mode==='login'?btn('auth','reset','reset','quiet'):mode==='reset'?btn('auth','login','login','quiet'):''}
    </section>`;
  const u=dict.entry;
  main.innerHTML=`<div class="auth sign-in"><div class="sign-copy">
    ${landing?workspace.welcomeArt():''}
    <h1>${E(dict.companyName)}</h1>
    ${landing&&register?`<p class="sign-time">${E(u.minute)}</p><p class="sign-next">${E(u.setup)}</p>`:
      `<p class="sign-next">${E(mode==='reset'?T.pinHint:token||testsPath()||mode==='login'?T.introHint:T.intro)}</p>`}
    <div class="sign-order">${workspace.reminder()}</div>${landing||confirmed?training.reminder():''}
    <div class="sign-links">${landing&&register?btn('ws-invite',dict.workspace.invited,'','quiet'):''}
      ${helpLinks(token?'invited':register?'company':'password')}</div>
    </div>${panel}</div>`+(landing?workspace.guest():'');
}
function consultation(){
  const u=session?.user||{};
  main.innerHTML=title('consult',btn('refresh','back'))+section('',form('consult',`<div class="grid">
    ${input('name','text',u.name)}${input('company','text',org?.legal)}${input('email','email',u.email)}${select('channel',['email','phone'])}
    <div id="phone" hidden>${input('phone','tel','','minlength="7"')}</div>${input('volume','text','','')}${input('frequency','text','','')}${input('time','text','','')}</div>
    ${textArea('question','comment','required maxlength="1500"')}${org?.country==='BR'?check('brl'):''}${check('terms','termsCheck',false,'required')}
    <input type="hidden" name="website">`,'send'));
}
const countryName=code=>new Intl.DisplayNames([root.lang],{type:'region'}).of(code)||code;
const idLabel=code=>code==='BR'?'CNPJ':code==='RU'?(lang==='ru'?'ИНН':'INN'):T.registration;
function updateRegistration(f){
  const code=f.elements.country.value,number=f.elements.cnpj;
  number.parentNode.firstChild.textContent=idLabel(code);
  number.inputMode=code==='RU'?'numeric':'text';
  f.querySelector('[data-currency]').textContent=code?dict.display.currency:'';
}
function company(o={}){
  const zone=o.zone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  const zones=[...new Set([zone,'UTC',...Intl.supportedValuesOf('timeZone')])];
  const names=new Intl.DisplayNames([root.lang],{type:'region'}),collator=new Intl.Collator(root.lang);
  const options=markets.countries.map(k=>[k,names.of(k)||k]).sort((a,b)=>collator.compare(a[1],b[1]));
  const country=o.country_fixed?`<label>${E(T.country)}<strong>${E(countryName(o.country))}</strong><input type="hidden" name="country" value="${E(o.country)}"></label>`:
    select('country',[['',T.market],...options],o.country).replace('<select ','<select required ');
  const lock=o.country_fixed?' readonly':'';
  return form(o.id?'edit':'company',`<p>${o.country_fixed?'':T.reviewNote+' '}${T.countryFixed}</p>
    <p>${T.fx} <b data-currency aria-live="polite">${o.country?dict.display.currency:''}</b></p>
    <div class="grid">${country}${input('cnpj','text',o.cnpj,'required autocomplete="off" maxlength="96"'+lock+(o.country==='RU'?' inputmode="numeric"':''),idLabel(o.country))}
    ${input('legal','text',o.legal,'required maxlength="150"'+lock)}${input('brand','text',o.brand,'')}${input('representative','text',o.representative||session.user.name)}
    ${input('position','text',o.position)}${select('language',languages,o.lang||lang)}
    ${select('zone',zones,zone)}</div>${terms()}${check('authorized','authorized',false,'required')}`,'save');
}
function banners(){
  return (org?.transfer?section('transfer',btn('take')):'')+
    session.invites.map(i=>section('',item('<b>'+E(i.legal)+'</b>'+small(T.owner+' · '+i.owner_email),badge(i.role),btn('accept','accept',i.id,'primary')))).join('')+
    (token&&!session.invites.length?section('',E(T.missing)):'');
}
const paid=['DISC','DISC_PLUS','BF','BF_PLUS','CAREER','THINKING','ATTACHMENT'];
const named=[...paid.filter(sku=>sku!=='ATTACHMENT'),'TEMPERAMENT'];
const kits={workKit:['DISC','BF'],careerKit:['BF','CAREER'],leadKit:['DISC_PLUS','BF_PLUS','THINKING'],fullKit:['DISC','BF','CAREER','THINKING']};
const type=sku=>sku.split('_')[0];
const caption=sku=>'<span class="product '+type(sku)+'">'+E(tr(sku))+'</span>';
const skuField=sku=>sku==='DISC'?'qty':'qty_'+sku;
const cartValues=()=>paid.map(sku=>({sku,qty:Number($('[name='+skuField(sku)+']').value)})).filter(x=>x.qty!==0);
const namesOf=products=>products.map(tr).join(' · ');
function stockView(b){
  const cell=(key,value)=>`<div><small>${tr(key)}</small><b>${value}</b></div>`;
  return section('stock',`<div class="ledger"><div class="headings"><b>${T.sku}</b><b>${T.available}</b><b>${T.reserved}</b><b>${T.used}</b><b>${T.expires}</b></div>`+
    Object.entries(b.products).map(([sku,x])=>`<div>${caption(sku)}${cell('available',x.available)}${cell('reserved',x.reserved)}${cell('used',x.used)}${cell('expires',fmt(x.expires))}</div>`).join('')+
    `</div>${small(T.stockHint)}<div class="extras"><div>${caption('TEMPERAMENT')}${small(T.free+' · '+T.noPdf)}</div><div>${caption('ATTACHMENT')}${small(T.poolInactive)}</div></div>`);
}
function enter360(next,organization=org.id){
  sessionStorage.setItem('f360.cabinet',JSON.stringify({...next,org:organization,until:Date.now()+600000}));
  location.assign((lang==='en'?'':'/'+lang)+'/360-feedback/start/#cabinet');
}
function picker(products){
  return `<p><b>${T.chooseKit}</b></p><div class="kits">${Object.entries(kits).map(([k,arr])=>
    `<button type="button" data-a="kit" data-v="${k}">${T[k]}<small>${E(arr.map(p=>tr(p).split(' · ')[0]+(p.endsWith('_PLUS')?' '+T.premium:'')).join(' / '))}</small></button>`).join('')}</div>
    <p><b>${T.catalog}</b></p>${['DISC','BF','CAREER','THINKING','TEMPERAMENT',...(T.F360?['F360']:[])].map(k=>{
      const plus=products.includes(k+'_PLUS');
      return '<div class="method">'+check('product',k==='BF'?tr(k).split(' · ')[0]:k==='DISC'?'shortDISC':tr(k),products.includes(k)||plus,'value="'+k+'"')+
        (['BF','DISC'].includes(k)?select(k+'Edition',[[k,T.standard],[k+'_PLUS',T.premium]],plus?k+'_PLUS':k,''):small(k==='TEMPERAMENT'?T.free:k==='THINKING'?T.pilotTag:''))+'</div>';
    }).join('')}${small(T.poolHint)}`;
}
function lines(cart,cur){
  return cart.map(x=>`<div class="line">${caption(x.sku)}<span>${x.qty}${x.unit?' × '+money(x.unit,cur):''}</span><b>${x.unit?money(x.qty*x.unit,cur):''}</b></div>`).join('');
}
function quoteBox(q){
  return lines(q.cart,q.currency)+`<div class="bill"><div>${T.total} · ${q.qty}<h2>${money(q.amount,q.currency)}</h2>${small(T.fixed)}</div>${btn('order','pay','','primary')}</div>`+
    (q.better?`<div class="saving"><b>${T.offer}</b>${lines(q.better.cart,q.currency)}<div class="title">${money(q.better.amount,q.currency)}${btn('better','apply')}</div></div>`:'');
}
function needBox(plan){
  return plan.needs.map(x=>item(caption(x.sku),x.sku==='TEMPERAMENT'?T.free:T.available+' · '+x.available+small(x.expires?T.expires+' · '+fmt(x.expires):''),
    x.missing?'<strong>'+T.shortage+' · '+x.missing+'</strong>':'✓')).join('')+
    (!plan.deficit?'':`<div class="saving"><b>${T.shortage} · ${plan.deficit}</b>${plan.offer.extra?small(T.added+' · '+plan.offer.extra+' × '+tr(plan.offer.cart[0].sku)):''}
      ${lines(plan.offer.cart,plan.offer.currency)}<h2>${money(plan.offer.amount,plan.offer.currency)}</h2>${small(T.afterPay)}</div>`);
}
async function refill(cart,extra=0){
  if(!owner()||!hr())return;
  const companyId=org.id;
  if(screen!=='payments')await navigate('payments');
  if(screen!=='payments'||org?.id!==companyId||!$('[data-op=quote]'))return;
  if(!cart.every(x=>paid.includes(x.sku)))return toast(T.unavailable,true);
  for(const sku of paid)$('[name='+skuField(sku)+']').value=cart.find(x=>x.sku===sku)?.qty||0;
  await showQuote(extra);
  $('#price').scrollIntoView({block:'center'});
}
async function showQuote(extra=0){
  const cart=cartValues();
  const r=await api('price',{cart});
  if(JSON.stringify(cartValues())!==JSON.stringify(cart))return;
  if(r.currency!==dict.display.currency)fail('price');
  tmp.quote={...r,key:crypto.randomUUID()};
  $('#price').innerHTML=(extra?small(T.added+' · '+extra+' × '+tr(r.cart[0].sku)):'')+quoteBox(r);
}
function metrics(b){
  return `<div class="metrics">${['available','reserved','used',...(b.frozen?['frozen']:[])].map(k=>`<section class="${k}"><span>${T[k]}</span><strong>${b[k]}</strong></section>`).join('')}</div>
    ${b.expires?small(T.expires+' · '+fmt(b.expires)+' · '+org.zone):''}`;
}
async function home(){
  const {balance:b,counts:c,people,trainingReview}=await api('overview');
  tmp.trainingReview=trainingReview;
  const total=Object.values(c).reduce((a,v)=>a+v,0),done=c.completed||0;
  const ledger=
    `<details class="sm-ledger"><summary>${E(T.stock)} · ${E(T.tasks)} · ${E(T.people)} (${people})</summary>`+metrics(b)+stockView(b)+
    (!total?section('',`<p>${T.guide}</p>${go('payments',owner()?'buy':'topup','primary')}`):'')+
    `<div class="grid">${section('tasks',`<div class="chart" style="--pct:${100*done/(total||1)}%"><strong>${done} / ${total}</strong>${T.completed}</div>
    ${['assigned','started','completed','cancelled','expired'].map(k=>c[k]?item(T[k],'<b>'+c[k]+'</b>'):'').join('')}`)}
    ${section('people',`<p class="big">${people}</p>${go('people')}<hr><h2>${T.team}</h2><p>${T.teamHint}</p>${go('results')}`)}</div></details>`;
  return workspace.overview(b,c,ledger);
}
const filtered=(keys)=>form('filter',keys.map(k=>Array.isArray(k)?select(k[0],[['',T.all],...k.slice(1)],filters[k[0]]):
  input(k,['from','to'].includes(k)?'date':'search',filters[k]||'','')).join(''),'filter','class="filters"');
async function people(){
  const {items}=await api('people',filters);tmp.people=items;
  return title('people',(owner()?btn('inviteHR'):'')+btn('invite','invite','','primary'))+
    filtered(['search',['role','member','hr','owner'],'dept',['state','active','invited','disabled','expired','cancelled']])+
    section('',list(items,p=>{
      const can=owner()||p.role==='member',active=p.state==='active';
      return item('<b>'+E(p.name||p.email)+'</b>'+small([p.name&&p.email,p.dept].filter(Boolean).join(' · ')),
        badge(p.role)+badge(p.state),can&&(active||p.state==='invited')?
          `<details><summary>${T.edit}</summary>${btn('department','department',p.id)}${!active?btn('resend','resend',p.id):''}
          ${owner()&&active&&p.role!=='owner'?btn('role',p.role==='hr'?'demote':'promote',p.id)+(p.role==='hr'?btn('transfer','transfer',p.id):''):''}
          ${p.role!=='owner'?btn('disable',active?'disable':'cancel',p.id,'danger'):''}</details>`:'');
    }));
}
function importRows(raw){
  const seen=new Set(),rows=[];
  for(const [i,line] of raw.split(/\r?\n/).entries()){
    if(!line.trim())continue;
    const cols=line.split(/[,;\t](?=(?:[^"]*"[^"]*")*[^"]*$)/).map(s=>s.trim().replace(/^"|"$/g,'').replaceAll('""','"'));
    const [addr,name,dept]=cols,email=addr.toLowerCase();
    const error=cols.length>3||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>120||name?.length>80||dept?.length>80?'invalid':seen.has(email)?'again':'';
    rows.push({email,name,dept,error,i:i+1});seen.add(email);
  }
  return rows;
}
async function groups(results=false){
  const {items}=await api('groups',filters);tmp.groups=items;
  return section('groups',list(items,g=>item('<b>'+E(g.title)+'</b>'+small(namesOf(g.products)+(g.language?' · '+CABINET.languages[g.language]:''))+small(fmt(g.created)+' · '+T.participants+' · '+(g.draft?.length||g.total)),
    g.draft?badge('draft'):results?small(T.shared+' · '+g.shared)+(g.report?badge(g.report):''):small(g.purpose),
    (g.products.includes('F360')?btn('project360','F360'):'')+(g.draft?(g.products.includes('F360')?'':btn('assign','edit',g.id)):btn('group','tasks',g.id)+(results&&g.shared>=3&&(!g.report||['ready','revoked'].includes(g.report))?btn('team','request',g.id,'primary'):'')))));
}
async function evaluations(results){
  let html=title(results?'results':'tasks',(T.F360?btn('project360','F360'):'')+(results?'':btn('assign','assign','','primary')))+
    bar(results?['tasks','team','archive']:['groups','tasks']);
  if(filters.tab==='archive'){
    const {items}=await api('archive',filters);
    if(items.some(d=>['queued','building'].includes(d.state)))poll=setInterval(async()=>{
      if(document.hidden||modal.open||document.activeElement?.matches('input,textarea,select'))return;
      try{
        const latest=await api('archive',filters);
        if(latest.items.length!==items.length||latest.items.some((x,i)=>items[i]?.state!==x.state||items[i]?.id!==x.id))await navigate('results',filters);
      }catch(e){error(e);}
    },5000);
    return html+filtered([['state','queued','building','writing','review','ready','failed','revoked']])+section('archive',list(items,d=>item('<b>'+E(d.title)+'</b> · v'+d.revision+small((CABINET.languages[d.language]?CABINET.languages[d.language]+' · ':'')+fmt(d.created)),badge(d.state),d.state==='ready'?pdfButtons(d.id)+(d.language==='ru'&&lang==='ru'?'<a href="/ru/business/meeting.pdf" target="_blank" rel="noopener">Лист для встречи · PDF</a>':''):'')));
  }
  if(filters.tab==='team'||(!results&&filters.tab!=='tasks'))return html+(results?'<p>'+T.teamHint+'</p>':'')+filtered(['search'])+await groups(results);
  const {items}=await api('tasks',filters);
  return html+(filters.group?btn('tab','all','tasks'):'')+
    filtered(['search',['sku',...named],['state','waiting','assigned','started','completed','cancelled','expired'],'from','to'])+
    section('',list(items,t=>item('<b>'+E(t.name||t.email)+'</b>'+caption(t.sku)+small(t.title+' · '+CABINET.languages[t.lang]+' · '+fmt(t.finished||t.created)),
      badge(t.state)+(!t.finished?small(T.deadline+' · '+fmt(t.due)):''),
      t.sku==='F360'?btn('project360','F360'):t.state==='completed'?(t.accessible?btn('summary','summary',t.id):small(T.private)):
        ['waiting','assigned','started'].includes(t.state)?btn('remind','remind',t.id)+btn('cancel','cancel',t.id,'danger'):'')));
}
async function assign(group,previous){
  const g=previous||tmp.groups?.find(x=>x.id===group)||{};
  tmp.group=g.id;
  tmp.selected=new Set(g.draft||[]);
  tmp.pickPage=0;tmp.choices=new Map();
  popup('assign',form('plan',`${input('group','text',g.title)}${input('purpose','text',g.purpose)}${input('due','datetime-local',previous?previous.due:g.due?localDate(g.due):'','')}
    ${select('language',languages,g.language||org.lang)}${tmp.trainingAssignment?training.picker():picker(g.products||['DISC'])}${small(org.zone+' · '+T.size)}<div id="pick"></div>${check('notify','notify',!!g.notify)}`,'plan'));
  await pick();
}
function localDate(date){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:org.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(date)).map(p=>[p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
}
async function pick(){
  const {items}=await api('people',{page:tmp.pickPage});
  if(!$('#pick'))return;
  tmp.current=items.slice(0,50).filter(m=>['active','invited'].includes(m.state));
  for(const person of tmp.current)tmp.choices.set(person.id,person);
  tmp.hasNext=items.length>50;
  drawPick();
}
const selectedTests=()=>Array.from(modal.querySelectorAll('[name=product]:checked'),x=>x.value);
function blocked(m){
  return m?.pending_tests?.some(sku=>selectedTests().includes(type(sku)));
}
function drawPick(){
  if(!tmp.current||!$('#pick'))return;
  const bad=[...tmp.selected].some(id=>blocked(tmp.choices.get(id)));
  $('#pick').innerHTML=`<b>${T.participants} · <span id="amount">${tmp.selected.size}</span></b>
    <div class="actions">${btn('pickAvailable','checkAvailable','','quiet')}${btn('resetSelection','clearSelection','','quiet')}</div>
    ${bad?small(T.warnPlan):''}<div class="scroll">`+
    tmp.current.map(m=>{
      const active=tmp.selected.has(m.id);
      const note=m.pending_tests.length?' · '+T.inProgress+' — '+m.pending_tests.map(tr).join(', '):'';
      return check('person',(m.name||m.email)+' · '+tr(m.state)+note,active,'value="'+m.id+'" '+(blocked(m)&&!active?'disabled':''));
    }).join('')+'</div>'+(tmp.pickPage?btn('pick','back',-1):'')+(tmp.hasNext?btn('pick','next',1):'');
}
async function payments(){
  const {balance:b,items,requests,rates,currency}=await api('payments',filters);
  if(items?.some(r=>r.status==='new')&&!filters.tab) {
    poll=setInterval(async()=>{
      if(modal.open||tmp.quote||document.activeElement?.matches('input,textarea,select'))return;
      try{
        const latest=await api('payments',filters);
        if(latest.items?.some((x,i)=>items[i]?.status!==x.status))await navigate('payments',filters);
      }catch(e){error(e);}
    },8000);
  }
  if(T.F360&&rates?.F360&&!paid.includes('F360'))paid.push('F360');
  tmp.requests=requests;
  const intro=title('payments',btn('refresh'))+metrics(b);
  if(!owner())return intro+section('',btn('topup','topup','','primary'))+stockView(b);
  return intro+(requests.length?section('topup',list(requests,r=>item(E(r.name)+small(r.details?.title||fmt(r.created)),r.details?lines(r.details.missing):'',(r.details?btn('fill','fill',r.id,'primary'):'')+btn('ack','ack',r.id)),false)):'')+
    section('buy',`<p>${T.package}</p><details class="rates"><summary>${T.allPrices} · ${currency}</summary>
      <table><thead><tr><th>${T.sku}</th><th>3–49</th><th>50–99</th><th>100+</th></tr></thead><tbody>
      ${paid.filter(k=>k!=='F360').map(k=>'<tr><td>'+tr(k)+'</td>'+rates[k].filter((_,i)=>i!==1).map(p=>'<td>'+number(p,currency)+'</td>').join('')+'</tr>').join('')}</tbody></table>${T.F360&&rates?.F360?small(T.F360+' · '+['1–9','10–49','50–1000'].map((n,i)=>n+' × '+money(rates.F360[i],currency)).join(' / ')):''}${small(T.tierHint.replace('{bf}',money(rates.BF[1],currency)))}</details>
      ${form('quote','<div class="basket">'+paid.map(k=>input(skuField(k),'number',k==='DISC'?10:0,'min="0" max="1000" step="1" inputmode="numeric"',tr(k))).join('')+'</div>'+small(T.poolHint)+small(T.free+' · '+T.TEMPERAMENT),'quote')}
      <div id="price"></div><p>${T.fx}</p>`)+stockView(b)+bar(['orders','lots','moves'])+
    section('history',list(items,r=>filters.tab==='moves'?item(caption(r.sku)+E(tr(r.reason))+small(fmt(r.at)+' · '+r.lot.slice(0,8)),
      r.units+' × '+E(tr(r.previous||'—'))+' → '+E(tr(r.state)),(r.delta>0?'+':'')+r.delta+' · '+T.available+' '+r.remaining):
      filters.tab==='lots'?item('<b>'+r.qty+' × '+tr(r.sku)+'</b>'+small(r.id.slice(0,8)+' · '+fmt(r.created)),small(T.valid+' · '+fmt(r.expires)),T.available+' · '+r.available):
      item('<b>'+E(r.order_no)+'</b>'+small(fmt(r.paid_at||r.created_at)),(r.account_cart?lines(r.account_cart,r.currency):r.biz_qty+' × DISC · '+money(r.account_unit,r.currency))+'<b>'+money(r.amount,r.currency)+'</b>'+small(T.valid+' · '+fmt(r.pay_until)),
        badge(r.status)+(r.payment_url?`<a class="button" rel="noreferrer" href="${E(r.payment_url)}">${T.pay}</a>`:''))));
}
function pdfButtons(id){return btn('open','open',id,'primary')+btn('download','download',id);}
function scales(r,l=lang){
  if(type(r.sku)!=='DISC')return extraScales(r,l);
  const profile=CABINET.data[l].profiles[r.profile];
  return `<div class="profile"><div><div class="code">${E(r.profile)}</div><h2>${E(profile.name)}</h2>${r.document?'<p>'+E(profile.summary)+'</p>':''}</div>
    <div>${[...'DISC'].map(k=>`<div class="scale"><b>${k}</b><span><i class="${k}" style="width:${r.scales[k]}%"></i></span><b>${r.scales[k]}%</b></div>`).join('')}</div></div>`;
}
function extraScales(r,l){
  const k=type(r.sku),Q=CABINET.data[l].questions,labels=CABINET.data[l].t;
  let name=tr(r.sku),summary='',max=100,names=Q.bf.names;
  if(k==='TEMPERAMENT'){
    [name,summary]=Q.tp[r.profile];
    names={...names,stability:labels.stability};
  }else if(k==='ATTACHMENT'){
    ({title:name,summary}=Q.at.profiles[r.profile]);
    names=Q.at.names;
  }else if(k==='THINKING'){
    max=24;names={correct:labels.correctScore};summary=labels.pilotThinking;
  }else if(k==='CAREER'){
    max=20;names=Q.cr.names;name=Array.from(r.profile,id=>names[id]).join(' · ');
  }else summary=labels.percentile;
  return `<div class="profile"><div><h2>${E(name)}</h2><p>${E(summary)}</p></div><div>${
    Object.entries(r.scales).map(([field,value])=>`<div class="trait"><b>${E(names[field])}</b> ${value} / ${max}<progress max="${max}" value="${value}"></progress></div>`).join('')}</div></div>`;
}
function result(r){
  const k=type(r.sku),share=['DISC','BF','CAREER'].includes(k);
  const pdf=k==='TEMPERAMENT'?small(T.noPdf):`<div class="report"><b>${T.report}</b>${badge(r.pdf)}${r.pdf==='ready'?pdfButtons(r.document):r.pdf==='failed'?btn('retry','retry',r.id):btn('refresh')}</div>`;
  const remove=btn('delete','delete',r.id,'quiet');
  const privacy=share?`<hr><h2>${T.share}</h2><p>${T.recipient} <b>${E(r.legal)}</b></p>
    ${form('share',check('summary','shareOne',r.summary)+(k==='DISC'?check('team','shareTeam',r.team):'')+small(T.warning)+
    `<div class="actions">${submit('save')}${btn('keep','keep',r.id)}${remove}</div>`,null,'data-id="'+r.id+'"')}`:small(T.methodOnly)+remove;
  return section('',`<div class="title"><h2>${E(tr(r.sku))}</h2>${badge(r.state)}</div>
    ${small((k==='ATTACHMENT'?T.privateOnly:r.title+' · '+r.legal)+' · '+fmt(r.finished,r.zone))}${scales(r,lang)}
    ${pdf}${small(CABINET.languages[r.lang]+' · '+T.valid+' · '+fmt(r.expires,r.zone))}${privacy}`);
}
function exercise(){
  const {sku,lang:l,answers:a,index:i,size,step}=test,k=type(sku),Q=CABINET.data[l].questions;
  main.lang=l;main.dir=l==='ar'?'rtl':'ltr';
  const last=i===size,back=i?btn('stepBack','back'):'',end=Math.min(size,i+step);
  const label=last?'finish':end===size?'reviewAnswers':'next';
  let html='';
  if(last){
    html='<p>'+T.readyToFinish+'</p>';
    if(k==='CAREER'){
      const model=careerModel(),[first,second]=model.directions(model.profile(Array.from(a,Number)));
      const opts=arr=>arr.map(x=>[x,Q.cr.names[x]]);
      html+=`<p>${T.rankHint}</p>${select('rank1',opts(first))}${select('rank2',opts(second),second.find(x=>x!==first[0]))}`;
    }
    if(test.reuse)html+=check('reuse');
    if(test.draft?.source)html+=small(T.prefill)+btn('resetCopy','declineReuse','','quiet');
    html+=btn('first','restartCheck','','quiet');
  }else if(k==='THINKING'){
    const item=Q.thinking.items[i];
    html+=small(item.title+(item.practice?' · '+T.practice:''))+'<div id="logic"></div>';
    html+=inputHidden('answer',a[i]||'0')+(item.practice?'':check('flag','otherSolution',test.flags[i]==='1')+btn('skip','skip'));
    html+='<div id="feedback" aria-live="polite"></div>';
  }else{
    const mode=k==='CAREER'?Q.cr:k==='ATTACHMENT'?Q.at:Q.bf;
    if(k==='CAREER')html+='<p>'+E(Q.cr.prompt)+'</p>';
    if(k==='ATTACHMENT'){
      const scene=mode.items[i/2];
      html+=`<p>${E(scene.title)}</p><b>${E(scene.scene)}</b>`;
    }
    if(test.draft?.source)html+=small(T.prefill);
    for(let n=i;n<end;n++){
      const oldItem=k==='CAREER'&&test.formVersion==='cr-1'&&mode.order[n][0]==='R';
      const text=k==='ATTACHMENT'?mode.items[i/2].items[n-i]:oldItem?mode.v1[mode.order[n][1]]:mode.items[n];
      html+=`<fieldset><legend>${n+1}. ${E(text)}</legend><div class="rating">${mode.scale.map((option,j)=>{
        const value=k==='CAREER'?j:(j+1)%6;
        return `<label><input required type="radio" name="q${n}" value="${value}" ${a[n]===String(value)?'checked':''}>${E(option)}</label>`;
      }).join('')}</div></fieldset>`;
    }
  }
  main.className='quiz'+(k==='THINKING'?' logic':'');
  main.innerHTML=section('',`<div class="title"><h2>${E(tr(sku))}</h2><b>${end} / ${size}</b></div><progress value="${i}" max="${size}"></progress>`+
    form('exercise',html+`<div class="actions">${back}${submit(label)}${go('mine','close','quiet')}</div>`));
  if(!last&&k==='THINKING')logic(Q.thinking,i);
  main.focus();window.scrollTo(0,0);
}
function inputHidden(k,value){return '<input type="hidden" name="'+k+'" value="'+E(value)+'">';}
function logic(data,i){
  const root=$('#logic').attachShadow({mode:'open'}),item=data.items[i];
  root.innerHTML=`<style>${data.css}</style><div id="${data.root}" class="b${Math.floor(i/8)}"><div class="stage">
    <div class="play${item.wide?' wide':''}"><div class="matrix">${item.board}</div><div class="answers"><h3>${E(item.prompt)}</h3>
    ${item.hint?'<p class="brief">'+E(item.hint)+'</p>':''}${item.choices}</div></div></div></div>`;
  const choose=v=>{
    $('[name=answer]').value=v;
    for(const option of root.querySelectorAll('[data-option]')){
      const on=+option.dataset.option+1===v;
      option.classList.toggle('current',on);option.setAttribute('aria-pressed',String(on));
      option.querySelector('.tick').textContent=on?'✓':'';
    }
    $('#feedback').textContent=item.practice&&v?T.solution+' · '+item.practice.letter+'. '+item.practice.why:'';
  };
  choose(+test.answers[i]||0);
  root.addEventListener('click',e=>{
    const button=e.target.closest('[data-option]');
    if(button)choose(+button.dataset.option+1);
  });
}
async function advance(b){
  const {index:i,sku,version,task,size,step}=test,k=type(sku);
  let {answers,flags}=test;
  if(i===size){
    if(k==='CAREER'&&b.rank1===b.rank2)fail('choice');
    await api('finish',{task,version,answers,flags,choice:k==='CAREER'?b.rank1+b.rank2:undefined,reuse:b.reuse===true});
    return navigate('mine',{state:'completed'});
  }
  const append=(s,v)=>s.slice(0,i)+v+s.slice(i+v.length);
  if(k==='THINKING'){
    if(!+b.answer&&!b.skipped)fail('incomplete');
    answers=append(answers,b.answer);flags=append(flags,b.flag?'1':'0');
  }else answers=append(answers,Array.from({length:step},(_,j)=>b['q'+(i+j)]).join(''));
  const r=await api('save',{task,version,answers,flags});
  Object.assign(test,{answers,flags,version:r.version,index:i+step});
  return exercise();
}
async function mine(){
  const {items,pools}=await api('mine',{...filters,org:null});
  tmp.mine=items;tmp.pools=pools;
  let feedback='';
  if(T.F360&&org?.status==='active'){
    try{
      const data=await api('feedbackTasks');
      const block=(label,rows)=>rows.length?section(label,small(org.legal)+rows.map(x=>
        item(E(x.name)+small(fmt(x.due||x.created)),E(x.role?T['F360_'+x.role]:T.F360),btn('open360',x.closed?'results':'open',x.id))).join('')):'';
      feedback=block('F360',data.items)+block('F360_review',data.tasks);
    }catch(err){
      if(err.name==='AbortError'||err.api==='session')throw err;
      feedback=section('F360',small(T.unavailable)+btn('refresh'));
    }
  }
  if(items.some(r=>['building','queued'].includes(r.pdf)))poll=setInterval(async()=>{
    if(modal.open||document.activeElement?.matches('input,textarea,select')||tmp.edited)return;
    try{
      const latest=await api('mine',{...filters,org:null});
      if(latest.items.some((x,i)=>items[i]?.pdf!==x.pdf)&&!tmp.edited)await navigate('mine',filters);
    }catch(e){error(e);}
  },7000);
  return title('mine',btn('refresh'))+'<div id="lo-mine"></div>'+feedback+`<p>${T.privacy}</p>${small(T.limits)}`+
    filtered([['state','assigned','started','completed','cancelled','expired']])+
    pools.map(o=>section('ATTACHMENT',small(o.legal)+'<p>'+T.poolOffer+'</p>'+btn('volunteer','volunteer',o.id))).join('')+
    list(items,r=>r.profile?result(r):section('',`<div class="title"><h2>${E(tr(r.sku))}</h2>${badge(r.state)}</div>
      ${r.sku==='ATTACHMENT'?small(T.privateOnly)+'<p>'+E(dict.questions.at.intro)+'</p>':small(r.title+' · '+r.legal+' · '+r.author)+'<p>'+E(r.purpose)+'</p>'}${r.sku==='THINKING'?small(T.pilotThinking):''}${small(CABINET.languages[r.lang]+' · '+T.deadline+' · '+fmt(r.due,r.zone)+' · '+r.zone)}
      ${['assigned','started'].includes(r.state)?btn('start',r.state==='started'?'continueTest':'start',r.id,'primary')+(r.sku==='ATTACHMENT'?btn('abandon','abandon',r.id,'quiet'):''):''}`));
}
function question(){
  main.lang=test.lang;main.dir=test.lang==='ar'?'rtl':'ltr';
  const {m,l,lang:lcode,index:i}=test,L=CABINET.data[lcode],done=i===23;
  main.innerHTML=section('',`<div class="title"><h2>DISC</h2><b>${i+1} / 24</b></div><progress value="${i+1}" max="24"></progress>
    <p>${L.t.question}</p>${form('answer',`<div class="qrow"><b>${L.most}</b><div></div><b>${L.least}</b></div>`+
      L.blocks[i].map((s,j)=>{
        const radio=(k,v,caption)=>`<label class="choice"><input required type="radio" name="${k}" value="${j}" ${v[i]===String(j)?'checked':''} aria-label="${E(caption+' · '+s)}"></label>`;
        return `<div class="qrow">${radio('m',m,L.most)}<strong>${E(s)}</strong>${radio('l',l,L.least)}</div>`;
      }).join('')+`<div class="actions">${i?btn('previous','back'):''}${submit(done?'finish':'next')}${go('mine','close','quiet')}</div>`)}`);
  main.className='quiz';main.focus();
}
async function details(){
  const {company:o,items}=await api('details',filters);tmp.company=o;
  return title('details',badge(o.status))+
    section(o.legal,`<p>${E(countryName(o.country))} · ${dict.display.currency}<br>${E(idLabel(o.country))} · ${E(o.cnpj)}<br>${E(o.representative)} · ${E(o.position)}<br>${E(o.zone)} · ${E(CABINET.languages[o.lang])}</p>
      ${o.decision?'<p>'+E(o.decision)+'</p>':''}${['active','pending'].includes(o.status)?btn('edit'):''} ${btn('refresh')}`)+
    (o.status==='active'?section('hr',go('people')+btn('inviteHR')):'')+
    section('history',list(items,r=>item(E(tr(r.action==='pilot'?'pilotOn':r.action==='mail'?'mailFailed':r.action)),E(tr(r.actor)),small(fmt(r.at)))));
}
const screens={loyalty:()=>'<div id="loyalty"></div>',home,training:training.render,people,tasks:()=>evaluations(false),results:()=>evaluations(true),payments,details,mine,
  create:()=>title('create')+section('',company()),
  support:()=>title('support')+section('',terms()+form('support',select('kind',[['copy',T.copyData],'correct','identity','dispute'],'','support')+
    textArea('message','comment','maxlength="600"'),'send'))};
async function navigate(k,f={}){
  clear();filters=k==='results'&&!f.tab&&f.state===undefined?{...f,state:'completed'}:f;screen=k;header();
  main.className='';main.setAttribute('aria-busy','true');main.innerHTML='<p>'+T.loading+'</p>';
  history.replaceState(null,'',base+(k==='mine'?'tests/':''));
  if(k==='consult'){
   main.removeAttribute('aria-busy');consultation();
   if(surveyTopic){main.querySelector('[name=question]').value=dict.loyalty[surveyTopic].title;surveyTopic=null;}
   return;
 }
  const turn=epoch;
  const html=await screens[k]();
  if(turn!==epoch)return;
  main.innerHTML=banners()+(['create','details'].includes(k)?workspace.reminder():'')+html+
    `<footer>${helpLinks(k==='payments'?'payment':'company')}${go('consult','consult','quiet')}${go('support','support','quiet')}${btn('logout','logout','quiet')}</footer>`;
  if(k==='training')training.updateCount();
  main.removeAttribute('aria-busy');main.focus({preventScroll:true});window.scrollTo(0,0);
 if(true&&hr()&&['home','payments','results'].includes(k))
   main.querySelector('.sm-ledger + .sm-work,footer')?.insertAdjacentHTML('beforebegin',go('loyalty'));
 if(org?.status==='active'&&(k==='mine'||k==='loyalty'&&hr())){
   const target=main.querySelector(k==='mine'?'#lo-mine':'#loyalty');
   try{
    if(!window.DiscLoyalty)await new Promise((ok,no)=>{
     const script=document.createElement('script');script.onload=ok;script.onerror=no;
     script.src='/loyalty-ui/company.js?v='+CABINET.version;document.head.append(script);
    });
    if(turn===epoch)await window.DiscLoyalty({target,api,lang,t:dict.loyalty,org,user:session.user,languages,money,error,filters,signal:controller.signal,mine:k==='mine'});
   }catch(e){if(k!=='mine'||e.api==='session')throw e;}
 }
}
async function boot(want='',choose){
  try{session=await api('session');visit('signed');}catch(e){
    if(e.api!=='session')throw e;
    if(want==='consult')return navigate('consult');
    if(want==='training'){auth('register');return training.openGuest();}
    if(!want&&!token&&!workspace.returning()&&!location.pathname.endsWith('/tests/'))return auth('register');
    return auth(want==='register'||token?'register':'login');
  }
  // Return only to our local 360 start page. The fragment grants no access.
  if(!token&&session.orgs.length){
    try{
      const k='f360.returnAfterLogin',dest=JSON.parse(sessionStorage.getItem(k)||'null');
      if(dest){
        sessionStorage.removeItem(k);
        if(dest.until>Date.now()&&/^[\w-]{43}$/.test(dest.token)){
          location.replace((lang==='en'?'':'/'+lang)+'/360-feedback/start/#business-'+dest.token);return;
        }
      }
    }catch{}
  }
  org=session.orgs.find(o=>o.id===(choose||org?.id||session.current))||session.orgs[0];
  workspace.bind();
  if(!token&&want==='resumeTraining')return training.resume();
  if(!token&&want==='training')return navigate('training');
  if(hr()&&!token&&!['mine','consult','payments'].includes(want)){
   let entry;
   try{entry=JSON.parse(sessionStorage.getItem(loyaltyEntry));sessionStorage.removeItem(loyaltyEntry);}catch{}
   if(entry?.until>Date.now())return navigate('loyalty',{kind:entry.kind});
 }
 const start=hr()?'home':owner()?'details':org||session.invites.length||token||session.hasArchive?'mine':'create';
  await navigate(want==='mine'||want==='consult'||(want==='payments'&&hr())?want:start);
}
async function refresh(){return boot(screen==='mine'||screen==='payments'?screen:'');}
async function click(a,v,el){
  if(a.startsWith('tr-'))return training.action(a.slice(3),v,el);
  if(a.startsWith('ws-'))return workspace.action(a,v);
  const p=tmp.people?.find(x=>x.id===v);
  switch(a){
    case 'go':return navigate(v);
    case 'auth':{
      if(screen===v)return;
      auth(v,main.querySelector('.auth [name=email]')?.value);
      main.querySelector('.sign-switch [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    case 'close':return close();
    case 'refresh':return screen==='consult'||!session||screen==='details'?boot():navigate(screen,filters);
    case 'logout':case 'logoutAll':{
      workspace.reset();training.discard();forget();tabs?.postMessage('clear');history.replaceState(null,'',base);
      await api(a);auth();return;
    }
    case 'pin':{
      const addr=$('input[name=email]');
      if(!addr.reportValidity())return;
      await api('pin',{email:addr.value,purpose:v});return toast(dict.confirmation.linkHint);
    }
    case 'accept':{
      const joined=await api('accept',{invite:v});token='';
      if(T.F360){
        try{
          const data=await api('feedbackTasks',{org:joined.id});
          const open=data.items.filter(x=>!x.closed);
          if(open.length===1)return enter360({task:open[0].id},joined.id);
          if(open.length>1)return boot('mine',joined.id);
        }catch(e){if(e.name==='AbortError')throw e;}
      }
      return boot('',joined.id);
    }
    case 'edit':return popup('edit',company(tmp.company));
    case 'page':return navigate(screen,{...filters,page:(filters.page||0)+Number(v)});
    case 'tab':return navigate(screen,{tab:v});
    case 'group':return navigate('tasks',{tab:'tasks',group:v});
    case 'inviteHR':case 'invite':
      tmp.inviteHR=a==='inviteHR';
      return popup(a,form('preview',(tmp.inviteHR?input('email','email'):small(T.csv)+textArea('csv','people','required rows="7" placeholder="email, '+T.name+', '+T.dept+'"'))+check('notify'),'preview')+'<div id="preview"></div>');
    case 'confirmInvite':case 'resend':{
      const body=a==='resend'?{people:[p],notify:false}:tmp.import;
      const r=await api(a==='resend'?'resend':'invite',body);
      if(screen==='training')await navigate('training',filters);else await navigate('people');
      popup('invite',small(T.links)+(r.links||[]).map(x=>item(E(x.email),`<input aria-label="Link" readonly value="${E(x.link)}">`,btn('copy','copy',x.link))).join(''));
      if(r.mailFailed)toast(T.mailFailed,true);
      return;
    }
    case 'copy':await navigator.clipboard.writeText(v);return toast('✓');
    case 'department':return popup('department',form('department',input('dept','text',p.dept,'maxlength="80"'),'save','data-id="'+v+'"'));
    case 'transfer':return popup('transfer',form('transfer',E(p.email)+input('password','password'),'confirm','data-id="'+v+'"'));
    case 'role':case 'disable':case 'cancel':case 'delete':case 'take':{
      if(!window.confirm(tr(a)+' · '+(p?.email||org?.legal||'DISC')+'?'))return;
      if(a==='delete')await api('support',{task:v,kind:'delete'});
      else await api(a,{member:p?.id,role:p?.role==='hr'?'member':'hr',task:a==='cancel'?v:undefined});
      if(a==='take')return boot();
      await navigate(screen,filters);return toast(a==='delete'?T.sent:T.success);
    }
    case 'topup':case 'ack':case 'remind':case 'team':case 'retry':case 'keep':{
      const receipt=await api(a==='keep'?'share':a,{task:v||undefined,group:v||undefined,request:v||undefined,summary:false,team:false});
      if(a==='team')return navigate('results',{tab:'archive'});
      await navigate(screen,filters);return toast(receipt.mailFailed?T.mailFailed:T.success,!!receipt.mailFailed);
    }
    case 'summary':{
      const r=await api('summary',{task:v});return popup(r.name,scales(r)+small(fmt(r.finished)));
    }
    case 'kit':{
      const set=kits[v];
      for(const field of modal.querySelectorAll('[name=product]')){
        const sku=set.find(k=>type(k)===field.value);
        field.checked=!!sku;
        const edition=$('[name='+field.value+'Edition]');
        if(edition)edition.value=sku||field.value;
      }
      return drawPick();
    }
    case 'resetSelection':tmp.selected.clear();return drawPick();
    case 'pickAvailable':
      for(const m of tmp.current)if(!blocked(m)&&tmp.selected.size<200)tmp.selected.add(m.id);
      return drawPick();
    case 'editPlan':return assign(null,{...tmp.plan,draft:tmp.plan.people,id:tmp.group});
    case 'better':return refill(tmp.quote.better.cart);
    case 'fill':{
      const details=tmp.requests.find(r=>r.id===v).details;
      const draft=await api('reprice',{group:details.group});
      if(!draft.offer)return toast(T.shortageUpdated);
      return refill(draft.offer.cart,draft.offer.extra);
    }
    case 'project360':return enter360({projects:true});
    case 'open360':return enter360({task:v});
    case 'assign':return assign(v);
    case 'pick':tmp.pickPage+=Number(v);return pick();
    case 'confirmAssign':{
      const r=await api('assign',tmp.plan);
      if(r.deficit&&owner()&&tmp.offer)return refill(tmp.offer.cart,tmp.offer.extra);
      if(tmp.plan.training)await navigate('training',{id:tmp.plan.training,tab:1});else await navigate('tasks');
      return toast(r.deficit?T.sentOwner:r.mailFailed?T.mailFailed:T.success,!!r.mailFailed);
    }
    case 'order':{
      const quote=tmp.quote;
      let r;
      try {r=await api('order',quote);}catch(e){
        if(e.api!=='price')throw e;
        await showQuote();
        toast(T.price,true);return;
      }
      await navigate('payments');
      if(r.payment_url)popup('pay',lines(quote.cart,quote.currency)+'<h2>'+money(quote.amount,quote.currency)+'</h2>'+
        small(T.valid+' · '+fmt(r.pay_until)+' · '+org.zone)+'<p>'+T.fx+'</p><a class="button primary" href="'+E(r.payment_url)+'" rel="noreferrer">'+T.pay+'</a>');
      return;
    }
    case 'open':case 'download':{
      const blob=await api('pdf',{document:v});
      if(a==='open'){
        popup('report','<iframe title="PDF"></iframe>');
        objectUrl=URL.createObjectURL(blob);modal.querySelector('iframe').src=objectUrl;
      }else{
        const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='DISC.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
      }return;
    }
    case 'volunteer':
      if(window.confirm(T.poolOffer)){await api('volunteer',{org:v,consent:true});return navigate('mine');}
      return;
    case 'abandon':
      if(window.confirm(T.abandon+'?')){await api('abandon',{task:v});return navigate('mine');}
      return;
    case 'resetCopy':{
      if(!window.confirm(T.declineReuse+'?'))return;
      const r=await api('clearCopy',{task:test.task,version:test.version});
      Object.assign(test,{draft:null,answers:'',index:0,version:r.version});
      return exercise();
    }
    case 'stepBack':test.index-=test.step;return exercise();
    case 'first':test.index=0;return exercise();
    case 'skip':return advance({answer:'0',skipped:true,flag:$('[name=flag]')?.checked});
    case 'start':{
      const r=await api('start',{task:v});
      clearInterval(poll);
      await loadLocale(r.lang,r.sku==='THINKING');
      if(r.sku==='THINKING'&&r.formVersion!==CABINET.data[r.lang].questions.thinking.version+'/TH1/pdf-1')fail('conflict');
      if(type(r.sku)!=='DISC'){
        const [size,step]={BF:[100,5],TEMPERAMENT:[40,5],CAREER:[30,6],THINKING:[32,1],ATTACHMENT:[24,2]}[type(r.sku)];
        const answers=r.draft?.answers||'';
        test={...r,task:v,answers,flags:r.draft?.flags||'',size,step,index:Math.floor(answers.length/step)*step};
        return exercise();
      }
      test={...r,task:v,m:r.draft?.m||'',l:r.draft?.l||'',index:Math.min(23,r.draft?.m.length||0)};
      return question();
    }
    case 'previous':test.index--;return question();
  }
}
async function submitForm(f){
  const op=f.dataset.op,b=Object.fromEntries(new FormData(f));
  for(const field of f.querySelectorAll('input[type=checkbox]'))b[field.name]=field.checked;
  if(['login','register','reset'].includes(op)){
    if(f.querySelector('[data-confirmed]'))b.confirmed=true;
    try{await api(op,b)}catch(e){
      if(e.api!=='link')throw e;
      auth(op,b.email);return toast(dict.confirmation.link,true);
    }
    visit(op==='register'?'register':'login');
    tabs?.postMessage('clear');return boot(location.pathname.includes('/tests/')?'mine':training.pending()?'resumeTraining':'');
  }
  if(op==='filter')return navigate(screen,{tab:filters.tab,group:filters.group,...b});
  if(op==='company'||op==='edit'){
    if(!markets.countries.includes(b.country))fail('market');
    if(!markets.registration(b.country,b.cnpj))fail(b.country==='BR'?'cnpj':b.country==='RU'?'invalidInn':'invalidRegistration');
    b.key=f.dataset.key ||= crypto.randomUUID();
    const r=await api(op,b);return boot('',r.id);
  }
  if(op==='consult'||op==='support'){
    b.key=f.dataset.key ||= crypto.randomUUID();
    await api(op,b);main.innerHTML=section('sent',btn('refresh','back'));return;
  }
  if(op==='preview'){
    const rows=importRows(b.csv||b.email);
    let good=rows.filter(x=>!x.error);
    if(T.F360&&good.length&&good.length<=200){
      const nonce=f.dataset.preview=crypto.randomUUID();
      $('#preview').replaceChildren();
      const {existing}=await api('previewMembers',{emails:good.map(x=>x.email)});
      if(!f.isConnected||nonce!==f.dataset.preview)return;
      for(const row of good)if(existing.includes(row.email))row.error='again';
      good=good.filter(x=>!x.error);
    }
    tmp.import={people:good.map(x=>({...x,role:tmp.inviteHR?'hr':'member'})),notify:b.notify,key:crypto.randomUUID()};
    $('#preview').innerHTML=`<div class="scroll">${rows.map(x=>item(E(x.i+' · '+x.email),E(x.name),x.error?badge(x.error):'✓')).join('')}</div>`+
      (good.length&&good.length<=200&&!rows.some(x=>x.error==='invalid')?btn('confirmInvite',T.invite+' · '+good.length,'','primary'):T.invalid);
    return;
  }
  if(op==='transfer'||op==='department'){await api(op,{...b,member:f.dataset.id});return navigate(screen,filters);}
  if(op==='plan'){
    if(tmp.trainingAssignment&&tmp.selected.size!==tmp.training.data.count)return toast(dict.training.pick,true);
    if(!tmp.selected.size||tmp.selected.size>200)fail('size');
    const products=[...f.querySelectorAll('[name=product]:checked')].map(x=>b[x.value+'Edition']||x.value);
    if(!products.length)fail('oneTest');
    if([...tmp.selected].some(id=>blocked(tmp.choices.get(id))))fail('warnPlan');
    const spec={products,language:b.language,request:!owner(),title:b.group,purpose:b.purpose,due:b.due,people:[...tmp.selected],group:tmp.group,notify:b.notify};
    if(tmp.trainingAssignment)Object.assign(spec,{training:tmp.training.id,trainingRevision:tmp.training.revision});
    if(products.includes('F360'))return enter360({plan:spec});
    const r=await api('plan',spec);
    tmp.plan={...spec,signature:r.signature,key:crypto.randomUUID()};
    tmp.offer=r.offer;
    popup('plan',`<b>${T.participants} · ${tmp.selected.size}</b>${needBox(r)}<p>${T.checkDue} ${E(org.zone)}</p><div class="scroll">${
      r.rows.map(m=>item(E(m.email)+small(tr(m.sku)),badge(m.state),m.sku==='TEMPERAMENT'&&!m.due?T.freeDue:fmt(m.due))).join('')}</div>`+
      btn('editPlan','back')+btn('confirmAssign',r.deficit?(owner()?'savePay':'sendOwner'):'confirm','','primary'));
    return;
  }
  if(op==='quote')return showQuote();
  if(op==='exercise')return advance(b);
  if(op==='share'){await api(op,{team:false,...b,task:f.dataset.id});await navigate('mine',filters);return toast(T.success);}
  if(op==='answer'){
    const {index:i,version,task}=test;
    if(b.m===b.l)fail('invalid');
    const m=test.m.slice(0,i)+b.m+test.m.slice(i+1),l=test.l.slice(0,i)+b.l+test.l.slice(i+1);
    if(i===23){await api('finish',{m,l,version,task});return navigate('mine',{state:'completed'});}
    const saved=await api('save',{m,l,version,task});
    Object.assign(test,{m,l,index:i+1,version:saved.version});return question();
  }
}
async function run(el,fn){
  if(el?.disabled)return;
  if(el)el.disabled=true;
  try{await fn();}catch(e){error(e);}finally{if(el)el.disabled=false;}
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button[data-a]');
  if(el)run(['ws-step','ws-materials','auth','tr-more','tr-less'].includes(el.dataset.a)?null:el,()=>click(el.dataset.a,el.dataset.v,el));
});
document.addEventListener('submit',e=>{e.preventDefault();run(e.submitter,()=>submitForm(e.target));});
document.addEventListener('input',e=>{
  if(e.target.name==='ws-count')workspace.setCount(e.target.valueAsNumber);
  const f=e.target.form?.dataset.op;
  if(f==='share')tmp.edited=true;
  if(f==='quote'){tmp.quote=null;$('#price').innerHTML='';}
  if(f==='preview'){delete e.target.form.dataset.preview;$('#preview').innerHTML='';}
  if(['consult','company','edit','support'].includes(f))delete e.target.form.dataset.key;
});
document.addEventListener('change',e=>{
  const x=e.target;
  if(x.name==='org'){const selected=x.value;clear();run(null,async()=>{await api('select',{org:selected});await boot('',selected);});}
  if(x.name==='product')drawPick();
  if(x.name==='person'){tmp.selected[x.checked?'add':'delete'](x.value);$('#amount').textContent=tmp.selected.size;}
  if(x.name==='channel'){$('#phone').hidden=x.value!=='phone';$('#phone input').required=x.value==='phone';}
  if(x.name==='country'){x.form.elements.cnpj.value='';updateRegistration(x.form);}
  if(x.type==='radio'&&['m','l'].includes(x.name)){
    const opposite=$('input[name="'+(x.name==='m'?'l':'m')+'"]:checked');
    if(opposite?.value===x.value)opposite.checked=false;
  }
});
window.addEventListener('hashchange',()=>{
  if(/^#(training|consult|payments|login|register|invite=[\w-]+|confirm=[\w.-]+)$/.test(location.hash))location.reload();
});
window.addEventListener('pagehide',forget);
window.addEventListener('pageshow',e=>{if(e.persisted)run(null,()=>boot());});
async function openConfirmation(ticket){
  try{
    const result=await api('confirm',{ticket:ticket.replace(/^(register|reset)\./,'')});
    verifiedTabs?.postMessage(result.checkout?'confirmed':{reply:training.reply});
    if(result.checkout)return location.replace(base.replace('business/account/','services/#mail-confirmed'));
    auth(result.purpose,result.email,true);
  }catch(e){
    if(e.name==='AbortError')return;
    auth(ticket.startsWith('reset.')?'reset':'register');
    toast(e.api==='link'?dict.confirmation.link:T.unavailable,true);
  }
}
// A sample contains only fictional data and never requests a group's report.
window.addEventListener('hashchange',()=>{
  if(location.hash!=='#team-sample'||testsPath())return;
  history.replaceState(null,'',location.pathname);
  if(!modal.open)run(null,()=>workspace.action('ws-sample'));
});
if(initial==='team-sample'&&!testsPath()){
  run(null,async()=>{await boot();if(!modal.open)await workspace.action('ws-sample');});
}else run(null,()=>initial.startsWith('confirm=')?openConfirmation(initial.slice(8)):boot(location.pathname.includes('/tests/')?'mine':initial));
initial='';
})();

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

// loyalty e0cdcbf22590793d42cd47af7f4eaa4927f27dfb818b0e4d9f5da4d4ce0f29bc
