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
// A single report view for the browser, public samples and print.
function feedbackReport(t,s,meta={}){
 const esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
 const num=n=>n==null?'—':new Intl.NumberFormat(t.locale,{minimumFractionDigits:1,maximumFractionDigits:1}).format(Math.sign(n)*Math.floor(Math.abs(n)*10+.500000000001)/10||0);
 const date=d=>d?new Intl.DateTimeFormat(t.locale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(d)):'';
 const team=s.form==='team',rows=s.rows;
 const title=team?t.ui.team:t.ui.report;
 const focus=({leadership:['leadership','delegate','development','decision'],communication:['communication','conflict','composure'],teamwork:['teamwork','communication','ownership'],development:['initiative','adaptability','problem','development']})[meta.goal]||[];
 const priorities=rows.filter(r=>r.external!=null).sort((a,b)=>focus.includes(b.id)-focus.includes(a.id)||
   (b.kind==='context')-(a.kind==='context')||Math.abs(b.delta)-Math.abs(a.delta)||a.id.localeCompare(b.id));
 const selected=priorities.slice(0,2);
 const roles=Object.keys(t.roles).filter(k=>rows.some(r=>r.groups[k]!=null));
 const sources=[t.self,...roles.map(k=>t.roles[k])].join(' · ');
 const groupLegend=roles.map((r,i)=>'<span><b class="g'+i+'">'+(i+1)+'</b> '+t.roles[r]+'</span>').join('　');
 const groupMarkers=r=>roles.map((k,i)=>r.groups[k]==null?'':`<small class="g${i}" style="inset-inline-start:${(r.groups[k]-1)*25}%;top:${i*13+13}px">${i+1}</small>`).join('');
 const actions=r=>t.items.filter(x=>x.skill===r.id&&r.items.includes(+x.id.slice(-1)));
 const question=r=>t.questions[r.id];
 const label=r=>t[r.id];
 const marker=(n,k)=>n==null?'':`<i class="${k}" style="inset-inline-start:${(n-1)*25}%"></i>`;
 const value=n=>`<bdi dir="ltr">${num(n)}</bdi>`;
 const axis=`<div class="axis"><span></span><div class="ticks">${[1,2,3,4,5].map(x=>' <span>'+x+'</span>').join('')}</div><span>Δ</span></div>`;
 const bar=r=>`<div class="axis"><strong>${label(r)}</strong><div class="line">${marker(r.self,'me')}${marker(r.external,'them')}${groupMarkers(r)}</div>${value(r.delta)}</div>`;
 const page=(heading,body,n)=>`<section class="sheet"><header><b>DISC</b> / ${t.title}${meta.brand?` · <bdi>${esc(String(meta.brand).slice(0,44))}</bdi>`:""}<span>${String(n).padStart(2,'0')}</span></header><h2>${heading}</h2>${body}</section>`;
 const cover=page(title,`<div class="cover"><div class="caption">${team?t.business:t[s.form]} · ${t.locale}</div>
   <h1><bdi>${esc(meta.name)}</bdi></h1><div>${date(meta.from)} — ${date(meta.to)}</div>
   <p>${esc(meta.purpose)}</p><p>${sources}</p><p>${t.ui.audience} · ${team?t.ui.hr+" / "+t.ui.owner:t.ui.recipient}</p><div class="caption">${t.ui.completed} · ${date(meta.closed)} · ${s.version}</div></div>
   <h3>${t.overview}</h3>${selected.map(r=>`<article><b>${label(r)} · Δ ${value(r.delta)}</b><p>${t[r.kind]} ${question(r)}</p></article>`).join('')}
   ${selected[0]?`<p><b>${t.choose}</b> · ${actions(selected[0])[0].action}</p>`:""}<p>${t.pilot}</p>`,1);
 let n=2,out=cover;
 const findings=['context','strength','more','less','practice','close','missing'].flatMap(k=>{
   const ids=rows.filter(x=>x.kind===k);
   if(!ids.length)return [];
   return [`<article><b>${t[k]}</b><div>${ids.map(r=>label(r)).join(' · ')}</div></article>`];
 });
 out+=page(t.reading,`<p>${t.signs}</p><p>${t.method} ${team?t.weight:t.rule}</p>
   <div class="finding-list">${findings.join('')}</div>
   <p>${t.composition}</p><p>${t.pilot}</p>`,n++);
 for(let j=0;j<rows.length;j+=5){
   const part=rows.slice(j,j+5);
   out+=page(t.overview,`<p class="legend"><i class="me"></i> ${t.self}　<i class="them"></i> ${t.external}</p><p class="note">${groupLegend}</p>${axis}<div style="--groups:${roles.length}">${part.map(bar).join('')}</div>
   <table><thead><tr><th>${t.ui.skill}</th><th>${t.self}</th><th>${t.external}</th>${roles.map((k,i)=>`<th>${i+1}</th>`).join("")}<th>Δ</th></tr></thead><tbody>${part.map(r=>`<tr><th>${label(r)}</th><td>${value(r.self)}</td><td>${value(r.external)}</td>${roles.map(k=>`<td>${value(r.groups[k])}</td>`).join("")}<td>${value(r.delta)}</td></tr>`).join('')}</tbody></table>
   <p class="note">${t.method} ${t.composition}</p>`,n++);
 }
 for(let j=0;j<rows.length;j+=3){
   out+=page(title,rows.slice(j,j+3).map(r=>`<article><div class="caption"><bdi dir="ltr">${r.items.length} / 3</bdi> · Δ ${value(r.delta)}</div><h3>${label(r)}</h3>
   <div class="metrics">${[[t.self,r.self],[t.external,r.external],...Object.entries(r.groups).map(([k,v])=>[t.roles[k],v])].map(([k,v])=>`<span>${k} <b>${value(v)}</b></span>`).join('')}</div>
   <p><strong>${t[r.kind]}</strong> ${t.contexts[r.kind]} ${Object.keys(r.groups).length===1?t.oneGroup:''}</p><p>${r.external==null?'':question(r)}</p>
   <ul>${actions(r).map(x=>'<li>'+x.action+'</li>').join('')}</ul></article>`).join(''),n++);
 }
 if(selected.length)out+=page(t.choose,selected.map(r=>`<article><h3>${label(r)}</h3><p>${question(r)}</p>
   <b>${actions(r)[0].action}</b><ol>${[t.first,t.second,t.third,t.fourth].map((x,i)=>`<li>${team?['1–15','16–45','46–75','76–90'][i]:t.ui.weekLabel.replace('{n}',i+1)} · ${x}${i===1?' — '+actions(r)[1].action:''}</li>`).join('')}</ol></article>`).join('')+
   `<p><b>${team?t.checkIn:t.discussion}</b></p><p>${t.outcome}</p><p>${team?t.ui.team:t.choose} · <bdi>disc-test.org/${t.lang==='en'?'':t.lang+'/'}360-feedback/start/</bdi></p><p class="note">${t.pilot} · ${s.version}</p>`,n++);
 return `<div class="report360">${out}</div>`;
}
if(typeof module!=='undefined')module.exports=feedbackReport;

'use strict';
(()=>{
const $=s=>document.querySelector(s),cfg=JSON.parse($('#config').textContent);
const {t,spec,root,kind,lang,names,endpoint}=cfg,u=t.ui,base=root+'360-feedback/';
const fragment=location.hash.slice(1);
if(fragment)history.replaceState(null,'',location.pathname);
if(typeof initAccountHeader==='function'){initAccountHeader();initAccountLanguage($('#language'))}
const publicPage=!kind||['example','questions','method','companies'].includes(kind);
function permitted(){
 if(!cfg.stats||kind==='respond'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return false;
 try{
  const consent=JSON.parse(localStorage.getItem('disc.consent'));
  return consent!=='essential'&&(localStorage.getItem('f360.allow')??(consent==='analytics'?'yes':'no'))==='yes';
 }catch{return false}
}
function originGroup(){
 if(fragment==='after-disc')return 'after-disc';
 const ref=document.referrer?new URL(document.referrer):null;
 if(ref?.origin===location.origin)return ref.pathname.match(/\/(tests|services|business|portrait|extended-report)\/$/)?.[1]||'internal';
 const host=(ref?.hostname||'').replace(/^www\./,'');
 const tags=new URLSearchParams(location.search);
 if(['cpc','paid','ppc','display'].includes(tags.get('utm_medium')))return 'ads';
 if(host==='chatgpt.com'||host==='chat.openai.com'||tags.get('utm_source')==='chatgpt.com')return 'chatgpt';
 if(['perplexity.ai','claude.ai','gemini.google.com','copilot.microsoft.com','chat.deepseek.com','grok.com','alice.yandex.ru'].includes(host))return 'ai';
 if(/^google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host))return 'google';
 if(/^yandex\.(ru|by|kz|uz|com|com.tr)$/.test(host)||host==='ya.ru')return 'yandex';
 if(['bing.com','baidu.com','duckduckgo.com','search.yahoo.com','search.brave.com','ecosia.org'].includes(host))return 'search';
 return ref?'referral':'direct';
}
function source(){
 if(!permitted())return null;
 try{
  const now=Date.now();
  if(!sessionStorage.getItem('f360.entry')||now-Number(sessionStorage.getItem('f360.touch'))>1800000){
   sessionStorage.setItem('f360.entry',originGroup());
   sessionStorage.setItem('f360.visit',crypto.randomUUID());
  }
  sessionStorage.setItem('f360.touch',String(now));
  return sessionStorage.getItem('f360.entry');
 }catch{return null}
}
function measure(action){
 const entry=source();if(!entry)return;
 try{
   const scope=sessionStorage.getItem('f360.visit');
   const data={scope,action,lang};
   if(entry!=='direct')data.origin=entry;
   fetch(endpoint+'/feedback360/v1/measure',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store',
     headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).catch(()=>{});
 }catch{}
}
if(publicPage){
 const view=kind||'landing';
 const opt=$('#allow360');
 try{
  if(opt&&cfg.stats&&navigator.doNotTrack!=='1'&&navigator.globalPrivacyControl!==true&&JSON.parse(localStorage.getItem('disc.consent'))!=='essential'){
   opt.parentElement.hidden=false;opt.checked=permitted();
   opt.onchange=()=>{
    localStorage.setItem('f360.allow',opt.checked?'yes':'no');
    if(opt.checked)measure(view);
    else for(const suffix of ['touch','entry','visit'])sessionStorage.removeItem('f360.'+suffix);
   };
  }
 }catch{}
 measure(view);
 document.addEventListener('click',ev=>{
   const a=ev.target.closest('a');if(!a)return;
   if(a.hasAttribute('download'))measure(a.pathname.endsWith('/team.pdf')?'sample_team':'sample_personal');
   else if(a.pathname===base+'start/'&&['','#business'].includes(a.hash))measure(a.hash?'company_click':'start_click');
 });
 if(kind==='companies'&&fragment==='prices')$('#prices')?.scrollIntoView();
 if(kind==='example'){
   if(['team','personal'].includes(fragment))$('#'+fragment).scrollIntoView();
   document.querySelectorAll('[data-print]').forEach(x=>x.onclick=()=>{document.body.dataset.print=x.dataset.print;print()});
 }
 const switches=document.querySelectorAll('#audience button');
 switches.forEach(btn=>btn.onclick=()=>switches.forEach(x=>{
   x.classList.toggle('primary',x===btn);x.setAttribute('aria-pressed',String(x===btn));
   document.getElementById(x.getAttribute('aria-controls')).hidden=x!==btn;
 }));
 return;
}
const get=k=>JSON.parse(sessionStorage.getItem('f360.'+k)||'null');
const put=(k,v)=>v==null?sessionStorage.removeItem('f360.'+k):sessionStorage.setItem('f360.'+k,JSON.stringify(v));
const view=$('#view'),notice=$('#alert');
const e=v=>String(v??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[k]));
const button=(id,label,p=false)=>`<button type="button" data-action="${id}" class="${p?'primary':''}">${e(label)}</button>`;
const box=body=>`<section class="tile">${body}</section>`;
const actions=(...a)=>`<div class="actions">${a.join('')}</div>`;
const input=(id,label,value='',type='text')=>`<label>${e(label)}<input id="${id}" type="${type}" value="${e(value)}"></label>`;
const check=(id,label,value=false)=>`<label class="check"><input type="checkbox" id="${id}" ${value?'checked':''}>${e(label)}</label>`;
const options=(values,current)=>Object.entries(values).map(([v,k])=>`<option value="${e(v)}" ${v===current?'selected':''}>${e(k)}</option>`).join('');
const select=(id,label,values,current)=>`<label>${e(label)}<select id="${id}">${options(values,current)}</select></label>`;
const val=k=>$('#'+k)?.value.trim(),yes=k=>!!$('#'+k)?.checked;
const date=d=>d?new Intl.DateTimeFormat(t.locale,{dateStyle:'medium',timeStyle:'short'}).format(new Date(d)):'—';
const money=x=>new Intl.NumberFormat(t.locale,{style:'currency',currency:x.currency}).format(x.amount/100);
const fmt=x=>x==null?'—':new Intl.NumberFormat(t.locale,{maximumFractionDigits:1}).format(x);
const windowDates=()=>{
 const to=new Date(),from=new Date(to.getFullYear(),to.getMonth()-3,1);
 from.setDate(Math.min(to.getDate(),new Date(from.getFullYear(),from.getMonth()+1,0).getDate()));
 return [from,to].map(v=>v.toLocaleDateString(t.locale)).join(' — ');
};
const forms={specialist:t.specialist,manager:t.manager};
const consent=()=>`<details><summary>${t.terms}</summary><p>${t.accessNote}</p><p>${t.revokeNote}</p><p>${t.storage}</p></details>`+check('processing',t.processing)+check('participation',t.voluntary);
const permissions=()=>({processing:yes('processing'),participation:yes('participation'),recognized:yes('recognized'),team:yes('team'),named:yes('named'),version:spec.version,confirm:true});
const disclosure=v=>`<p><bdi>${e(v.title)}</bdi> · <bdi>${e(v.purpose)}</bdi></p>`+((v.expanded||v.extended)?check('named',t.named+' '+v.viewer):'');
const namedRows=rows=>rows.map(x=>`<p>${t[x.id]} · <bdi>${fmt(x.external)}</bdi></p>`).join('');
let lastIncident=0;
function incident(action){
 if(Date.now()-lastIncident<5000)return;
 lastIncident=Date.now();
 const scope=crypto.randomUUID();
 notice.textContent=t.help+' '+t.incident+' · '+scope+' ';
 const contact=document.createElement('a');contact.href=root+'contact/';contact.target='_blank';contact.rel='noopener noreferrer';
 contact.textContent=u.support;notice.append(contact);notice.scrollIntoView({block:'nearest'});
 const submit=()=>fetch(endpoint+'/feedback360/v1/incident',{method:'POST',credentials:'omit',cache:'no-store',keepalive:true,
   referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({scope,lang,action})})
   .catch(()=>{if(!navigator.onLine)addEventListener('online',submit,{once:true})});
 submit();
}
addEventListener('error',ev=>{if(ev.error)incident('client_error')});
addEventListener('unhandledrejection',()=>incident('client_error'));
const problem=err=>{if(!err?.code)return incident('request_error');notice.textContent=u[err.code]||({login:u.session,closed:u.expired,consent_required:t.processing,insufficient:t.minimum,changed:u.refresh,invalid_answer:u.invalid,document_pending:u.queued})[err.code]||t.unsaved;notice.scrollIntoView({block:'nearest'})};
let dirty=false,multiple=false;
const mayLeave=()=>!dirty||confirm(t.discard);
function show(body,handlers={}){
 dirty=false;view.oninput=null;
 const editor=business&&org&&(body.includes('id="projectLanguage"')||body.includes('data-action="omit"')||body.includes('id="roster"'));
 if(editor)view.oninput=()=>{dirty=true};
 if(editor&&multiple){
   body+=actions(button('switch',u.company));
   handlers.switch=()=>companyStart(true);
 }
 notice.textContent='';view.innerHTML=body;
 view.querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{
   if(b.disabled)return;
   if(['switch','back','edit'].includes(b.dataset.action)){
     if(view.querySelector('button[data-action]:disabled')||!mayLeave())return;
   }
   b.disabled=true;notice.textContent='';
   try{await handlers[b.dataset.action](b)}catch(err){problem(err)}finally{b.disabled=false}
 });
 scrollTo(0,0);
}
let org=null,sessionId='',account,company,role,zone;
const resume=!fragment&&kind==='start'?get('switch'):null;
let locationState=null;
const destination=/^(business|account)-([\w-]{43})$/.exec(fragment);
let business=destination?.[1]==='business'||['business','bundle','cabinet'].includes(fragment)||!!resume?.business;
put('switch',null);
document.addEventListener('click',ev=>{
 if(ev.target.closest('#language a')){
   if(!mayLeave()){ev.preventDefault();return}
   put('switch',{business,org,view:locationState});changingLanguage=true;
   setTimeout(()=>{changingLanguage=false},3000);
 }
},true);
let changingLanguage=false;
if(kind==='start')addEventListener('beforeunload',event=>{
 if(!changingLanguage&&(dirty||!business&&get('guest')?.answers?.length)){event.preventDefault();event.returnValue=true}
});
async function request(channel,op,data={}){
 const cab=channel==='business/v1',personal=channel==='portrait';
 const body={lang,key:crypto.randomUUID(),...(cab?{org}:personal?{sessionMode:'cookie',sessionId}:{}),...data};
 const send=()=>fetch(endpoint+'/'+channel+'/'+op,{method:'POST',credentials:cab||personal?'include':'omit',cache:'no-store',
  headers:{'Content-Type':'application/json',...(cab?{'X-DISC-Account':'1'}:{})},body:JSON.stringify(body),referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
 // An uncertain write is retried only with its original receipt and via the same trusted API host.
 let r;
 try{r=await send()}catch(err){
   if(!['save','submit','feedbackSaveSelf','feedbackSubmitSelf','feedbackRespond','feedbackClose','feedbackCreate','feedbackOrder','assign','order'].includes(op))throw err;
   notice.textContent=t.unsaved;
   await new Promise(resolve=>setTimeout(resolve,450));r=await send();
 }
 if(r.status===429)throw {code:'rate_limited'};
 if(r.ok&&r.headers.get('content-type')?.includes('application/pdf'))return r.blob();
 const out=await r.json();if(!out.ok||out.error)throw Object.assign(Error(),{code:out.error});
 if(personal&&out.sessionId)sessionId=out.sessionId;
 if(out.repeated&&op==='feedbackOrder')return request(channel,'feedbackStatus',{id:body.id});
 if(out.repeated&&op==='order'&&!out.payment_url)throw {code:'refresh'};
 return out;
}
const personal=(op,data)=>request('portrait',op,data);
const corp=(op,data)=>request('business/v1',op,data);
const api=(op,data)=>(business?corp:personal)('feedback'+op,data);
const review=(action,data)=>business?corp('feedbackRespond',{action,...data}):request('feedback360/v1',action,data);
const download=async(args)=>{
 const file=await api('Download',args);
 savePdf(file,args.pdfLang);
};
function savePdf(file,pdfLang){
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=t.title+'-'+pdfLang+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
const title=()=>`<div class="eyebrow">${e(business?company:account?.email||t.personal)}</div><h1>${t.title}</h1>`;
const ownSummary=(form,answers)=>spec.skills.slice(0,spec.forms[form]).map(id=>{
 const nums=answers.filter(x=>x.id.startsWith(id+'.')&&x.value!=='NA');
 return {id,self:nums.length>=2?nums.reduce((v,a)=>v+a.value,0)/nums.length:null};
});
function brief(rows){
 return rows.map(r=>box(`<h3>${t[r.id]}</h3><div>${t.self}　<b>${fmt(r.self)}</b></div>`+
   (r.external==null?'':`<div>${t.external}　<b>${fmt(r.external)}</b>　Δ <bdi>${fmt(r.delta)}</bdi></div><p>${t[r.kind]}</p>${Object.entries(r.groups).map(([k,v])=>e(t.roles[k])+' '+fmt(v)).join(' · ')}`))).join('');
}
function start(){
 locationState=null;
 business=false;
 const goals=Object.fromEntries(spec.goals.map((k,i)=>[k,t.goals[i]]));
 show(title()+box(`<p>${t.duration}</p><p>${t.minimum}</p><p>${windowDates()}</p>${check('managed',t.managed)}<div class="fields">${select('goal',u.purpose,goals,'overview')}${select('form',t.self,forms,'specialist')}</div><p id="skills"></p><p>${Object.values(t.roles).join(' · ')}</p><p class="muted">${t.pilot}</p>`+
  actions(button('begin',t.freeStart,true),button('account',u.history),`<a href="${base}example/">${t.example} · ${cfg.price}</a>`)),{
  begin:()=>{measure('self_start');quiz({form:val('form'),goal:val('goal'),answers:[],step:0})},account:list
 });
 $('#managed').onchange=()=>{$('#form').value=yes('managed')?'manager':'specialist';$('#form').onchange()};
 ($('#form').onchange=()=>{$('#skills').textContent=spec.skills.slice(0,spec.forms[val('form')]).map(k=>t[k]).join(' · ')})();
}
function quiz(d){
 const other=!!d.session,guest=!other&&!d.id,store=guest?'guest':other?'response':'self.'+d.id;
 const items=t.items.slice(0,spec.forms[d.form]*3);
 const step=d.step||0,item=items[step],persist=()=>put(store,guest?d:{session:d.session,step:d.step,revision:d.revision,...(business?{org}:{})});
 locationState=other?{screen:'other'}:guest?null:{screen:'quiz',id:d.id};
 persist();
 const label=`<div class="eyebrow">${business?'<bdi>'+e(company)+'</bdi> · ':''}<bdi>${e(d.name)}</bdi> · ${other?t.roles[d.role]:t.self} · ${t[d.form]}</div>`;
 if(!item){
   const missing=items.findIndex(i=>!d.answers.some(a=>a.id===i.id));
   if(missing>=0){d.step=missing;return quiz(d)}
   if(guest)measure('self_complete');
   const uniform=new Set(d.answers.map(x=>x.value)).size===1;
   show(`<div class="compact">${label}${box(`<h2>${other?t.feedback:t.self}</h2>${guest?'<p>'+t.onlySelf+'</p>':''}${uniform?'<p>'+u.uniform+'</p>':''}${!other?`<p>${t.minimum}</p>`:''}`+
     (other?`<details><summary>${t.reviewAnswers}</summary>${items.map((it,j)=>{
       const v=d.answers.find(a=>a.id===it.id).value;
       return '<p>'+(j+1)+' · '+e(it.other)+' <b>'+e(v==='NA'?t.unseen:[t.never,t.rarely,t.sometimes,t.often,t.always][v-1])+'</b></p>';
     }).join('')}</details>`:guest?'':consent()+select('pdfLang',u.reportLanguage,names,lang))+
     actions(button('back',u.back),button('finish',guest?t.invitePeople:u.confirm,true),guest?button('mine',t.saveMine):'',guest?button('remove',u.delete):''))}
     ${other?'':brief(ownSummary(d.form,d.answers))}</div>`,{
     back:()=>{d.step--;quiz(d)},mine:()=>saveGuest(d),remove:()=>{put(store,null);start()},
     finish:async()=>{
       if(guest)return saveGuest(d,false,true);
       if(other){
         d.withdrawal??=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
         const r=await review('submit',{token:d.session,answers:d.answers,revision:d.revision,withdrawal:d.withdrawal,version:spec.version,confirm:true,key:d.finalKey||(d.finalKey=crypto.randomUUID())});
         put(store,null);put('invite',null);return accepted(r.withdrawal||d.withdrawal,!!d.org);
       }
       await api('SubmitSelf',{id:d.id,revision:d.revision,answers:d.answers,pdfLang:val('pdfLang'),...permissions()});
       put(store,null);return detail(d.id);
     }
   });return;
 }
 const current=d.answers.find(x=>x.id===item.id);
 const labels=[t.never,t.rarely,t.sometimes,t.often,t.always,other?t.unseen:t.absent];
 const values=[1,2,3,4,5,'NA'];
 const choices=labels.map((v,i)=>`<button type="button" aria-pressed="${current?.value===values[i]}" data-action="a${i}"><b>${i===5?'—':i+1}</b>${e(v)}</button>`).join('');
 const move=n=>{d.step=n;quiz(d)};
 show(`<div class="quiz">${label}<section class="tile"><div class="stat"><strong>${t[item.skill]}</strong><bdi>${step+1} / ${items.length}</bdi></div><div class="meter"><div style="width:${(step+1)/items.length*100}%"></div></div>
 <h2 tabindex="-1">${e(other?item.other:item.self)}</h2><div class="choices">${choices}</div>
 ${actions(step?button('back',u.back):'',button('next',u.next,true),guest?button('later',u.save):'')}${guest?'<small>'+t.guestWarning+'</small>':''}</section></div>`,{
   back:()=>move(step-1),next:()=>{if(current)move(step+1);else problem({code:'invalid'})},later:()=>saveGuest(d,true),
   ...Object.fromEntries(values.map((value,i)=>['a'+i,async()=>{
     const answers=[...d.answers.filter(x=>x.id!==item.id),{id:item.id,value}];
     if(!guest){
       const args={revision:d.revision,answers,version:spec.version};
       const r=other?await review('save',{...args,token:d.session}):await api('SaveSelf',{...args,id:d.id});
       d.revision=r.revision;
     }
     d.answers=answers;delete d.finalKey;move(step+1);
   }]))
 });
 view.querySelector('h2').focus({preventScroll:true});
}
async function auth(next){
 account=await personal('me');
 if(!account.guest)return next();
 show(title()+box(input('email',u.email,'','email')+check('processing',t.processing)+actions(button('login',u.login,true))),{
   login:async()=>{
     const email=val('email'),r=await personal('request',{email,consent:yes('processing')});
     show(box(`<p>${e(email)}</p>`+input('pin',u.pin)+actions(button('verify',u.confirm,true))),{
       verify:async()=>{await personal('verify',{id:r.id,code:val('pin')});await auth(next)}
     });
   }
 });
}
async function saveGuest(d,draft=false,inviteNext=false){
 return auth(async()=>{
 const open=(await api('List')).items.find(c=>c.form===d.form&&!c.closed);
 const change=async()=>{await personal('logout');sessionId='';await saveGuest(d,draft,inviteNext)};
 if(open)return show(title()+box(`<h2>${t.unfinished}</h2><p>${e(open.name)} · ${date(open.created)}</p>`+
    actions(button('resume',u.next,true),button('change',u.logout),button('back',u.back))),{
   resume:()=>detail(open.id),change,back:()=>quiz(d)
 });
 return show(title()+box(input('name',u.name)+select('pdfLang',u.reportLanguage,names,lang)+consent()+
   actions(button('save',u.save,true),button('change',u.logout),button('back',u.back))),{
   change,back:()=>quiz(d),
   save:async()=>{
     const params=permissions();if(!params.processing||!params.participation)return problem({code:'consent_required'});
     const created=await api('Create',{entry:source(),form:d.form,goal:d.goal,name:val('name'),pdfLang:val('pdfLang'),answers:d.answers,draft,...params});
     put('guest',null);if(inviteNext)return invite(await api('Get',{id:created.id}));await detail(created.id);
   }
 });
 });
}
const rosterHtml=(list=[])=>`<div id="roster">${list.map((x,i)=>slot(x,i)).join('')}</div>`+button('add','+ '+u.invite);
function slot(x={},i=0){
 return `<div class="fields slot">${input('addr'+i,u.email,x.email||'','email')}${select('role'+i,u.role,t.roles,x.role||'peers')}${select('lang'+i,u.language,names,x.lang||lang)}</div>`;
}
const add=()=>$('#roster').insertAdjacentHTML('beforeend',slot({},document.querySelectorAll('.slot').length));
const contacts=()=>Array.from(document.querySelectorAll('.slot'),(_,i)=>({email:val('addr'+i),role:val('role'+i),lang:val('lang'+i)}));
function invite(c,items=[{}],replace){
 show(title()+box(`<h2>${u.invite}</h2><p>${t.minimum}</p><p>${t.five}</p><p>${t.linkLimit}</p>`+rosterHtml(items)+actions(button('preview',u.preview,true),button('back',u.back))),{
   add,back:()=>detail(c.id),preview:()=>{
     const list=contacts(),used=new Set((c.links||[]).filter(x=>x.id!==replace).flatMap(x=>[x.email,x.role==='manager'?'manager':null]));
     for(const [i,x] of list.entries()){
       const addr=x.email.toLowerCase(),field=$('#addr'+i);
       if((addr&&(addr===account.email.toLowerCase()||used.has(addr)))||(x.role==='manager'&&used.has('manager'))||!field.checkValidity()||(c.roles&&!c.roles.includes(x.role))){
         field.setAttribute('aria-invalid','true');field.after(document.createTextNode(u.conflict));field.focus();return;
       }
       if(addr)used.add(addr);if(x.role==='manager')used.add('manager');
     }
     show(box(`<h2>${u.confirm}</h2>`+list.map(x=>{
       const m=cfg.mail[x.lang],preview=['DISC · '+m.title,m.feedback,e(c.name),m.roles[x.role],x.role==='manager'?m.identifiable:m.minimum,
         new Intl.DateTimeFormat(m.locale,{dateStyle:'long',timeStyle:'short',timeZone:'UTC'}).format(c.due?new Date(c.due):new Date(Date.now()+604800000))+' UTC',
         m.voluntary,'[…]',m.decline+' / '+m.mute,m.support];
       return `<details><summary>${e(x.email||u.copy)} · ${t.roles[x.role]} · ${names[x.lang]}</summary><p dir="${m.dir}" lang="${m.locale}">${preview.join('<br>')}</p></details>`;
     }).join('')+
       actions(button('confirm',u.send,true),button('edit',u.edit))),{
       edit:()=>invite(c,list,replace),confirm:async()=>{
         const r=await api(replace?'Reissue':'Invite',{id:c.id,revision:c.revision,list,invite:replace,confirm:true});
         if(!r.links?.length)return detail(c.id);
         const handlers={back:()=>detail(c.id)};
         const lines=r.links.map((x,i)=>{
           const link=location.origin+(x.lang==='en'?'':'/'+x.lang)+'/360-feedback/respond/#'+x.token;
           handlers['copy'+i]=()=>navigator.clipboard.writeText(link);
           handlers['share'+i]=async()=>{
             try{await navigator.share({url:link,title:t.title,text:cfg.mail[x.lang].feedback+' · '+c.name+' · '+cfg.mail[x.lang].roles[x.role]})}
             catch(err){if(err?.name!=='AbortError')throw err}
           };
           return `<p>${t.roles[x.role]} · ${names[x.lang]}</p>`+actions(button('copy'+i,u.copy),navigator.share?button('share'+i,u.send):'');
         });
         show(box(lines.join('')+button('back',u.back)),handlers);
       }
     });
   }
 });
}
async function list(target){
 locationState={screen:'list'};
 if(!business&&!account?.email)return auth(list);
 const {items,tasks}=await api(business?'Tasks':'List');
 const handlers={start,projects,cart,library,refresh:list};
 let body=title()+actions(business?(role==='member'?'':button('projects',u.tasks,true)+button('cart',u.payments)):button('start',t.freeStart,true),button('refresh',u.refresh));
 if(business){handlers.switch=()=>companyStart(true);body+=actions(button('library',u.history+' · PDF'),button('switch',u.company))}
 for(const c of items){
   handlers[c.id]=()=>detail(c.id);
   body+=box(`<h2>${e(c.name)} · ${t[c.form]}</h2><p>${t[c.state]||u[c.state]||u.results} · ${date(c.closed||c.due||c.created)}</p>`+button(c.id,c.closed?u.results:u.next,true));
 }
 if(tasks?.length){
   body+=' <h2>'+t.feedback+'</h2>';
   for(const r of tasks){
     handlers[r.id]=async()=>{const {token,session}=await api('Review',{invite:r.id});if(session){const v=await review('resume',{token:session});return quiz({...v,session,step:v.answers.length})}await openReview(token)};
     body+=box(`<h3>${e(r.name)} · ${t.roles[r.role]}</h3><p>${date(r.due)}</p>`+button(r.id,t.feedback));
   }
 }
 if(typeof target==='string'&&handlers[target])return handlers[target]();
 show(body,handlers);
}
async function detail(id){
 const c=await api('Get',{id});
 locationState={screen:'detail',id};
 const mutate=async(op,more={})=>{await api(op,{id,revision:c.revision,confirm:true,...more});return detail(id)};
 const h={back:list,refresh:()=>detail(id),cancel:async()=>{if(confirm(u.cancel+'?')){await api('Cancel',{id,revision:c.revision,confirm:true});await list()}},
   erase:async()=>{if(confirm(t.deleteNote)){await api('Erase',{id,confirm:true});await list()}}};
 let body=title()+box(`<h2>${e(c.name)} · ${t[c.form]}</h2><p>${date(c.from_date)} — ${date(c.to_date)}</p>
   <p>${t[c.state]||u[c.state]||u.results} · ${date(c.closed||c.due||c.created)}</p>`+actions(button('back',u.back),button('refresh',u.refresh)));
 if(!c.closed){
   if(business&&!c.accepted){
     body+=box(`<p>${t.minimum}</p>`+c.roster.map(x=>`<p>${e(x.email)} · ${t.roles[x.role]}</p>`).join('')+consent()+check('team',t.include)+disclosure(c)+(c.clarification?u.waiting:actions(button('accept',u.accept,true),button('clarify',t.clarify))));
     h.clarify=()=>mutate('Clarify');
     h.accept=()=>mutate('Accept',permissions());
   }else if(['self','draft'].includes(c.state)){
     h.quiz=()=>quiz({...c,answers:c.answers||[],step:Math.min(c.answers?.length||0,spec.forms[c.form]*3-1)});
     body+=box(button('quiz',u.start,true));
   }else if(business&&c.state==='nominations'){
     if(c.changes)body+=box(t.returnList);
     body+=c.mode==='hr'?box(u.review||u.waiting||u.queued):box(rosterHtml(c.roster)+actions(button('nominate',u.save),c.mode==='self'?button('launch',u.confirm):''));
     h.add=add;h.nominate=()=>mutate('Nominate',{list:contacts()});h.launch=()=>mutate('Launch');
   }else if(!business){
     h.invite=()=>invite(c);h.extend=()=>mutate('Extend');h.remind=()=>mutate('Remind');
     h.close=()=>confirm(t.finalNote)&&mutate('Close');
     if(c.due&&!c.extended&&!c.enough&&+new Date(c.due)<Date.now()+86400000)body+=box(t.lastDay);
     if(c.links?.length)body+=box('<p>'+e(c.enough?t.enough:t.moreNeeded)+'</p>'+c.links.map((x,i)=>{
       h['replace'+i]=()=>invite(c,[{role:x.role,lang:x.lang}],x.id);
       return `<p>${t.roles[x.role]} · ${e(x.email||i+1)} · ${names[x.lang]} ${!x.email||x.failed?button('replace'+i,u.resend):''}</p>`;
     }).join(''));
     body+=box(`<p>${t.minimum}</p>`+actions(button('invite',u.invite,true),c.due&&!c.extended?button('extend',t.extend):'',c.due?button('remind',u.remind):'',c.enough||!c.due?button('close',u.close):''));
   }
   body+=actions(button('cancel',u.cancel));
 }else if(c.state==='revoked'){body+=box(u.revoked+' · '+u.support)}else if(c.state!=='cancelled'){
   const r=await api('Result',{id});
   if(r.full){
     body+=box(select('pdfLang',u.reportLanguage,names,c.pdf_lang)+`<p>${u.valid} · ${date(r.until)}</p>`+actions(button('pdf',u.download,true),button('plan',t.choose)));
     body+=feedbackReport(t,r.result,{name:c.name,from:c.from_date,to:c.to_date,closed:c.closed,goal:c.goal});
     h.pdf=()=>fetchPdf({id,pdfLang:val('pdfLang')});
     h.plan=()=>show(box(select('goal',u.purpose,Object.fromEntries(r.result.rows.map(x=>[x.id,t[x.id]])),c.plan?.goal)+input('meeting',u.meeting,c.plan?.meeting||'','date')+
       check('day30',u.reminder.replace('{n}',30),c.plan?.day30)+check('day90',u.reminder.replace('{n}',90),c.plan?.day90)+actions(button('save',u.save,true),button('back',u.back))),{
         back:h.refresh,save:()=>mutate('Plan',{goal:val('goal'),meeting:val('meeting'),day30:yes('day30'),day90:yes('day90')})
       });
     if(!business){
       const entries=(account?.rows||[]).filter(x=>['disc','bf'].includes(x.kind));
       if(entries.length){
         const choices=Object.fromEntries(entries.map(x=>[x.id,u[x.kind.toUpperCase()]+' · '+date(x.at)]));
         body+=box(select('context',u.history,choices)+check('contextConsent',t.showContext)+button('context',u.confirm)+'<div id="priorTest" aria-live="polite"></div>');
         h.context=async()=>{
           if(!yes('contextConsent'))return problem({code:'consent_required'});
           const {entry}=await api('Context',{id,source:val('context'),confirm:true});
           $('#priorTest').innerHTML=`<h3>${u[entry.kind.toUpperCase()]} · ${date(entry.at)}</h3>`+
             cfg.context[entry.kind].map((k,i)=>'<p>'+e(k)+' · <bdi>'+fmt(entry.values[i])+'</bdi></p>').join('')+'<p>'+t.askContext+'</p>';
           $('#contextConsent').onchange=()=>{$('#priorTest').replaceChildren()};
         };
       }
     }
     const past=(await api('List')).items.filter(x=>x.state==='eligible'&&x.closed<c.closed);
     if(past.length){
       body+=box(select('previous',u.history,Object.fromEntries(past.map(p=>[p.id,date(p.closed)])))+button('compare',u.compare+' · Δ'));
       h.compare=async()=>{
         const change=await api('Compare',{id,previous:val('previous')});
         show(box('<h2>'+date(change.from)+' → '+date(change.to)+'</h2><p>'+t.composition+'</p>'+
           (change.rows.length?change.rows.map(r=>'<p><b>'+t[r.id]+'</b> · '+r.roles.map(v=>t.roles[v]).join(', ')+' · <bdi>'+fmt(r.before)+' → '+fmt(r.after)+' (Δ '+fmt(r.change)+')</bdi></p>').join(''):t.missing)+
           actions(button('back',u.back))),{back:h.refresh});
       };
     }
     if(business){
       if(c.named){body+=box('<h3>'+u.preview+' · '+e(c.viewer)+'</h3>'+namedRows(c.namedView||[])+button('deny',u.cancel+' · '+u.summary));h.deny=()=>mutate('Share',{named:false})}
       h.revoke=()=>mutate('Share',{team:false});
       if(c.team)body+=actions(button('revoke',t.withdraw+' · '+u.team));
       if(c.plan&&c.recipients.length){
         body+=box('<h3>'+u.preview+'</h3><p>'+t[c.plan.goal]+' · '+e(c.plan.meeting)+'</p>'+
           select('recipient',u.share,Object.fromEntries(c.recipients.map(m=>[m.id,m.name])),c.recipient)+
           actions(button('share',u.confirm),c.recipient?button('stop',u.cancel):''));
         h.share=()=>mutate('Share',{recipient:val('recipient')});h.stop=()=>mutate('Share',{recipient:null});
       }
     }
   }else{
     body+=box(`<h2>${u.results} · ${r.result.coverage} / ${spec.forms[c.form]}</h2><p>${t.minimum}</p><p>${r.result.missing.map(k=>t[k]).join(' · ')}</p>`);
     const pending=!business&&r.result.eligible&&!r.access?(await api('Status',{id})).order:null;
     if(pending){
       body+=box('<h2>'+u.payments+' · <bdi>'+e(pending.order_no)+'</bdi></h2><p><bdi>'+money(pending)+'</bdi> · '+(pending.status==='new'?u.waiting:u[pending.status]||u.queued)+'</p>'+
         (pending.payment_url?button('resumePay',u.pay):''));
       h.resumePay=()=>location.assign(pending.payment_url);
     }else if(r.canOrder){
       body+=box(select('pdfLang',u.reportLanguage,names,c.pdf_lang)+actions(button('quote',u.report+' · '+cfg.price,true)));
       h.quote=async()=>{
         const pdfLang=val('pdfLang'),quote=await api('Quote',{id,pdfLang});
         const go=x=>{if(x.order?.payment_url)location.assign(x.order.payment_url);else problem({code:'queued'})};
         if(quote.order)return go(quote);
         show(box(`<h2>${t.title} · ${money(quote)}</h2><p>PDF · ${names[pdfLang]}</p><p>${t.sales}</p><p>${u.valid} · ${date(+new Date(c.closed)+30*86400000)}</p>`+actions(button('pay',u.pay,true),button('back',u.back))),{
           back:h.refresh,pay:async()=>go(await api('Order',{id,quote:quote.quote,amount:quote.amount,currency:quote.currency,pdfLang,confirm:true}))
         });
       };
     }else if(r.access)body+=box(['paid','qualified'].includes(r.access)?u.building:u[r.access]||u.queued);
     if(pending?.status==='new'||['paid','qualified'].includes(r.access)){
       const current=locationState;
       setTimeout(()=>{if(locationState===current&&$('#view [data-action=refresh]')&&!document.hidden)detail(id).catch(problem)},8000);
     }
     body+=r.noSelf?box(t.missing):brief(r.result.rows);
   }
   if(!business){
     if(r.full)body+=actions(`<a href="${root}contact/">${t.refund}</a>`);
     body+=actions(button('repeat',u.again));
     h.repeat=async()=>{const x=await api('Repeat',{id,confirm:true});await detail(x.id)};
   }
 }
 show(body+actions(button('erase',u.delete)),h);
}
async function fetchPdf(args){
 const d=await api('Document',args);
 if(d.ready)return download(args);
 problem({code:'document_pending'});
}
async function openReview(token){
 if(!token)throw {code:'missing'};
 const v=await review('open',{token});put('invite',token);
 const details=`<h1>${e(v.name)}</h1><p>${e(v.org)} · ${t.roles[v.role]} · ${spec.forms[v.form]*3}</p><p>${date(v.from)} — ${date(v.to)}</p><p>${u.deadline} · ${date(v.due)}</p>`;
 const decline=async()=>{await review('decline',{token});put('invite',null);show(box(u.cancelled))};
 show(box(details+`<p>${v.role==='manager'?u.managerNotice:t.mail.groupOnly}</p><p>${t.minimum}</p><details><summary>${u.preview}</summary><p>${e(t.items[0].other)}</p><p>${t.never} — ${t.always} · ${t.unseen}</p></details>`+consent()+(v.role==='manager'?check('recognized',t.identifiable):'')+(v.org?check('team',t.include)+disclosure(v):'')+
   actions(button('accept',v.started?(v.addressed?u.resumeMail:u.start):t.feedback,true),button('little',t.little),button('wrong',t.wrong),button('decline',t.decline),button('mute',t.mute))),{
     decline,little:decline,wrong:()=>{
       if(!v.allowed?.length)return decline();
       show(box(details+select('correctRole',u.role,Object.fromEntries(v.allowed.map(k=>[k,t.roles[k]])))+
         actions(button('correct',t.correct,true),button('decline',t.decline),button('back',u.back))),{
         back:()=>openReview(token),decline,correct:async()=>{
           const next=await review('correct',{token,role:val('correctRole'),confirm:true});
           put('invite',null);
           if(next.token)return openReview(next.token);
           show(box(u.checkEmail));
         }
       });
     },mute:async()=>{await review('stopMail',{token});notice.textContent=u.success},
     accept:async()=>{
       if(v.started&&v.addressed){await review('recover',{token,confirm:true});return show(box(u.checkEmail))}
       if(v.started&&!confirm(u.delete+' · '+u.draft+'?'))return;
       const r=await review(v.started?'restart':'accept',{token,...permissions()});quiz({...r,step:0,answers:[]})
     }
   });
}
function accepted(token,corporate=false){
 put('withdraw',{token,corporate});
 const leave=business?button('tasks',u.mine):corporate?button('done',u.close):`<a href="${base}">${t.title}</a><a href="${root}">DISC</a>`;
 show(box(`<h1>${t.thanks}</h1><p>${t.revokeNote}</p>`+actions(token?button('withdraw',t.withdraw):'',token&&!business?button('copyWithdrawal',t.copyWithdraw):'',leave)),{
   tasks:list,done:()=>show(box(t.thanks)),
   copyWithdrawal:async()=>{await navigator.clipboard.writeText(location.origin+base+'respond/#withdraw-'+token);notice.textContent=u.success},
   withdraw:async()=>{await review('withdraw',{token});put('withdraw',null);show(box(u.revoked||u.success))}
 });
}
async function library(){
 const {items}=await api('Library');
 const h={back:companyStart};
 const body=items.map(c=>{
   h[c.id]=async()=>{
     const args={id:c.id,pdfLang:val('l'+c.id)};
     const doc=await api('Copy',args);if(!doc.ready)return problem({code:'document_pending'});
     const file=await api('File',args);
     savePdf(file,args.pdfLang);
   };
   return box(`<h2>${e(c.name)} · ${t[c.form]}</h2><p>${u.valid} · ${date(c.expires)}</p>`+select('l'+c.id,u.reportLanguage,names,c.pdf_lang)+button(c.id,u.download));
 }).join('');
 show(title()+actions(button('back',u.back))+(body||box(u.empty)),h);
}
async function companyStart(switching=false){
 business=true;
 if(switching){
   if(get('response')?.org===org){put('response',null);put('invite',null)}
   put('switch',null);
   org=company=role=zone=locationState=null;
   show(box(u.loading));
 }
 let session;
 try{session=await corp('session')}catch{
   if(!switching&&destination?.[1]==='business')put('returnAfterLogin',{token:destination[2],until:Date.now()+1800000});
   show(box(`<h2>${t.business}</h2><a class="btn" href="${root}business/account/">${u.login}</a>`));return}
 let target;
 if(!switching&&fragment==='cabinet'){
   const from=get('cabinet');put('cabinet',null);
   if(from?.until>Date.now()&&orgsAvailable(from.org))target=from;
 }
 function orgsAvailable(id){return session.orgs.some(o=>o.status==='active'&&o.id===id)}
 if(!switching&&destination?.[1]==='business'){
   put('returnAfterLogin',null);
   try{target=await corp('feedbackTarget',{token:destination[2]})}catch{return show(box(u.unavailable+actions(button('back',u.back))),{back:()=>location.reload()})}
 }
 const orgs=session.orgs.filter(x=>x.status==='active');
 multiple=orgs.length>1;
 const enter=async selected=>{
   if(!selected)return;
   org=selected.id;company=selected.legal;role=selected.role;zone=selected.zone;
   await corp('select');
   if(target){
     const x=target;target=null;
     if(x.order_no)return companyOrder(x,destination[2]);
     if(x.plan&&role!=='member')return projectForm((await api('Projects')).expanded,x.plan);
     if(x.projects&&role!=='member')return projects();
     if(x.task)return list(x.task);
     if(x.project)return projects(x.project);
     return list(x.invite||x.cycle);
   }
   if(!switching&&fragment==='bundle'&&role==='owner')return cart(true);return !switching&&resume?.org===org?resumeScreen():list();
 };
 if(target)return enter(orgs.find(o=>o.id===target.org));
 if(!switching&&!org&&resume?.org&&orgs.some(o=>o.id===resume.org))return enter(orgs.find(o=>o.id===resume.org));
 if(orgs.length===1)return enter(orgs[0]);
 org=null;company=null;role=null;locationState=null;
 show(box(`<h2>${t.business}</h2>`+orgs.map(o=>button(o.id,o.legal)).join('')+button('library',u.history+' · PDF')+`<p><a href="${root}business/account/">${u.register||t.business}</a></p>`),{library,...Object.fromEntries(orgs.map(o=>[o.id,()=>enter(o)]))});
}
function companyOrder(order,token){
 locationState={screen:'payment',token};
 const refresh=async()=>{
   const fresh=await corp('feedbackTarget',{token});
   if(fresh.org!==org||fresh.order_no!==order.order_no)throw {code:'unavailable'};
   companyOrder(fresh,token);
 };
 show(title()+box('<h2>'+u.payments+' · <bdi>'+e(order.order_no)+'</bdi></h2>'+breakdown(order)+
    '<p><bdi>'+money(order)+'</bdi> · '+(u[order.status]||u.waiting)+'</p>'+
    actions(button('refresh',u.refresh),button('projects',u.tasks,true),button('back',u.back))),{refresh,projects,back:list});
}
async function cart(bundle=false){
 locationState={screen:'cart'};
 const p=await corp('payments'),item=p.balance.products.F360||{available:0,reserved:0,used:0};
 show(title()+box(`<h2>${u.payments}</h2><p>${u.available} · ${item.available}　${u.reserved} · ${item.reserved}　${u.used} · ${item.used}</p>`+
   (role==='owner'?input('qty',u.qty,bundle===true?10:3,'number')+check('combo',u.leadKit+' · '+u.DISC_PLUS+' + '+u.BF_PLUS+' + '+u.THINKING,bundle===true)+button('quote',u.quote,true):button('request',u.topup))+actions(button('back',u.back))),{
    back:list,request:async()=>{await corp('topup');notice.textContent=u.success},
    quote:async()=>{
     const combo=yes('combo'),qty=Number(val('qty'));
     const products=combo?['DISC_PLUS','BF_PLUS','THINKING','F360']:['F360'];
     if(!Number.isInteger(qty)||qty<1||qty>100000)return problem({code:'invalid'});
     if(qty*products.length<3||qty*products.length>1000){
       problem({code:'invalid'});
       const min=Math.ceil(3/products.length),max=Math.floor(1000/products.length);
       const parts=[];
       for(let rest=Math.max(min,qty);rest>0;){
         const take=rest>max?Math.min(max,rest-min):rest;
         parts.push(take);rest-=take;
       }
       const prices=new Map();
       for(const n of new Set(parts))prices.set(n,await corp('price',{cart:products.map(sku=>({sku,qty:n}))}));
       if(!$('#qty')||Number(val('qty'))!==qty)return;
       const suggestion=document.createElement('div');
       suggestion.innerHTML='<p>'+u.qty+' · 3–1 000</p>'+(qty<min?'<p>'+u.added+' · '+(min-qty)+'</p>':'')+
         [...prices].map(([n,p])=>'<p><bdi>'+parts.filter(a=>a===n).length+' × ('+n+' · '+money(p)+')</bdi></p>').join('')+
         button('apply',u.quote+' · '+parts[0]);
       notice.append(suggestion);
       suggestion.querySelector('button').onclick=()=>{$('#qty').value=parts[0];$('[data-action=quote]').click()};
       return;
     }
     const p=await corp('price',{cart:products.map(sku=>({sku,qty}))});
     return showOffer(p,()=>cart(combo));
    }
 });
}
const breakdown=x=>x.cart.map(a=>`<p>${a.sku==='F360'?t.title:e(u[a.sku])} · <bdi>${a.qty} × ${money({...x,amount:a.unit})} = ${money({...x,amount:a.unit*a.qty})}</bdi></p>`).join('');
function showOffer(p,back){
 const pay=async x=>{const r=await corp('order',x);if(r.payment_url)location.assign(r.payment_url)};
 show(title()+[p,p.better].filter(Boolean).map((x,i)=>box(`<h2>${u.qty} · ${x.qty}</h2>`+breakdown(x)+(i?'<p>'+u.offer+' · −'+money({...p,amount:p.amount-x.amount})+' · '+u.added+' '+(x.qty-p.qty)+'</p>':'')+button('pay'+i,u.pay+' · '+money(x),!i))).join('')+button('back',u.back),
   {pay0:()=>pay(p),pay1:()=>pay(p.better),back});
}
async function projects(focus){
 locationState={screen:'projects'};
 const r=await api('Projects'),h={back:list,create:()=>projectForm(r.expanded),refresh:projects};
 let body=title()+actions(button('create',u.assign,true),button('back',u.back),button('refresh',u.refresh));
 for(const p of r.items){
   const project=p.id;
   const rows=r.cycles.filter(c=>c.project===project);
   let inner=`<h2>${e(p.title)}</h2><p>${t[p.state]||u[p.state]||u.completed} · ${date(p.due)}</p>`;
   if(rows.length)inner+=`<p>${u.people} · ${rows.length}　${u.accept} · ${rows.filter(x=>x.accepted).length}　${t.self} · ${rows.filter(x=>['nominations','collecting','eligible'].includes(x.state)).length}　${u.reserved} · ${rows.filter(x=>['qualified','reserved'].includes(x.access)).length}　${u.ready} · ${rows.filter(x=>x.access==='ready').length}　${u.cancelled} · ${rows.filter(x=>x.access==='released').length}</p>`;
   for(const c of rows){
     inner+=`<hr><bdi>${e(c.name)}</bdi> · ${t[c.state]||u[c.state]||u.results} · ${u[c.access]||u.queued}`;
     if(p.state==='active'&&['draft','self','nominations','collecting'].includes(c.state)){
       inner+=button('cancel'+c.id,u.cancel);
       h['cancel'+c.id]=async()=>{if(confirm(u.cancel+'?')){await api('CancelTask',{id:c.id,project,revision:c.revision,confirm:true});await projects()}};
     }
     if(c.clarification&&c.roster&&p.state==='active'&&!c.accepted){
       inner+=button('fix'+c.id,t.clarify);
       h['fix'+c.id]=()=>show(title()+box('<h2>'+e(c.name)+'</h2><p>'+t.minimum+'</p>'+rosterHtml(c.roster)+actions(button('save',u.confirm,true),button('back',u.back))),{
         add,back:projects,save:async()=>{await api('Fix',{project,id:c.id,revision:c.revision,confirm:true,list:contacts().filter(r=>r.email)});await projects()}
       });
     }
     for(const x of c.failed||[]){
       inner+=button('replace'+x.id,t.replaceAddress+' · '+x.email);
       h['replace'+x.id]=()=>show(title()+box('<p>'+e(c.name)+' · '+t.roles[x.role]+'</p>'+input('address',u.email,'','email')+select('lang',u.language,names,x.lang)+actions(button('save',u.send,true),button('back',u.back))),{
         back:projects,save:async()=>{
           const list=[{email:val('address'),role:x.role,lang:val('lang')}];
           await api('Replace',{project,id:c.id,revision:c.revision,invite:x.id,list,confirm:true});await projects()
         }
       });
     }
     if(c.changes)inner+=`<p>${t.returnList}</p>`;
     if(c.roster&&!c.changes&&c.state==='nominations'&&p.mode!=='self'){
       if(p.mode==='review'){
         inner+=button('changes'+c.id,t.returnList);
         h['changes'+c.id]=async()=>{await api('Approve',{id:c.id,project,revision:c.revision,confirm:true,approve:false});await projects()};
       }
       inner+=c.roster.map(x=>`<p>${e(x.email)} · ${t.roles[x.role]}</p>`).join('')+button(c.id,u.confirm+' · '+u.send);
       h[c.id]=async()=>{
         const args={id:c.id,project,revision:c.revision,confirm:true};
         await api('Approve',{...args,approve:true});
         await api('Launch',{...args,revision:c.revision+1});await projects();
       };
     }
     if(c.state==='collecting'){
       const args={id:c.id,project,revision:c.revision,confirm:true};
       inner+=actions(button('end'+c.id,u.close),button('nudge'+c.id,u.remind));
       h['end'+c.id]=async()=>{if(confirm(u.close+'?')){await api('Finish',args);await projects()}};
       h['nudge'+c.id]=async()=>{await api('Nudge',args);await projects()};
     }
     if(c.named)inner+=namedRows(c.named);
     if(c.shared)inner+=`<p>${t[c.shared.goal]} · ${e(c.shared.meeting)}</p>`;
   }
   if(p.state==='draft'){
     inner+=actions(button(project,u.next));
     h[project]=async()=>{
       return resumeMatrix(project);
     };
   }else if(p.state==='active'){
     if(p.pending){
       inner+='<p>'+t.pending+' · '+p.pending+'</p>'+button('batch'+project,u.next,true);
       h['batch'+project]=()=>resumeMatrix(project);
     }
     inner+=actions(button(project,u.close),button('due'+project,t.newDue));
     h['due'+project]=()=>show(box(input('due',u.deadline,'','datetime-local')+actions(button('save',u.confirm),button('back',u.back))),{
       back:projects,save:async()=>{await api('Postpone',{project,confirm:true,due:val('due')});await projects()}
     });
     h[project]=async()=>{
       const counts=await api('Estimate',{project});
       if(confirm(t.finalNote+(counts.pending?'\n'+t.pending+' · '+counts.pending:'')+'\n'+u.ready+' · '+counts.ready+'\n'+u.cancelled+' · '+counts.released)){await api('ProjectClose',{project,confirm:true,dropPending:!!counts.pending});await projects()}
     };
   }else if(['closed','archived'].includes(p.state)&&!p.blocked){
     if(p.state==='closed'){
       inner+=actions(button('archive'+project,u.archive));
       h['archive'+project]=async()=>{if(confirm(u.archive+'?')){await api('Archive',{project,confirm:true});await projects()}};
     }
     inner+=actions(button('repeat'+project,u.again));h['repeat'+project]=()=>projectForm(r.expanded,p);
     inner+=actions(button(project,u.team));h[project]=async()=>{
       const s=await api('Team',{project,confirm:true});
       const compare=s.prior.length?box(select('previous',u.history,Object.fromEntries(s.prior.map(x=>[x.id,x.title+' · '+date(x.created)])))+button('compare',u.compare+' · Δ')):'';
       show(actions(button('back',u.back),button('pdf',u.download,true))+select('pdfLang',u.reportLanguage,names,p.lang)+compare+feedbackReport(t,s.result,{name:p.title,purpose:p.purpose,closed:s.closed,from:s.from,to:s.to}),{
         back:projects,pdf:()=>fetchPdf({project,pdfLang:val('pdfLang')}),
         compare:async()=>{
           const v=await api('TeamCompare',{project,previous:val('previous')});
           show(box('<h2>'+date(v.from)+' → '+date(v.to)+'</h2><p>'+t.weight+' '+t.composition+'</p>'+
             (v.rows.length?v.rows.map(x=>'<p><b>'+t[x.id]+'</b> · '+x.roles.map(k=>t.roles[k]).join(', ')+' · <bdi>'+fmt(x.before)+' → '+fmt(x.after)+' (Δ '+fmt(x.change)+')</bdi></p>').join(''):t.missing)+
             button('back',u.back)),{back:h[project]});
         }
       });
     };
   }
   body+='<div id="project-'+project+'">'+box(inner)+'</div>';
 }
 show(body,h);
 if(typeof focus==='string')document.getElementById('project-'+focus)?.scrollIntoView();
}
async function resumeMatrix(project,edit){
 const {rows,staff,assignment,remaining,invitation}=await api('Draft',{project});
 const missing=staff.findIndex(m=>edit?m.id===edit:!rows.some(r=>r.member===m.id));
 if(missing<0)return showPlan(assignment,rows,staff,remaining,invitation);
 const person=staff[missing],existing=rows.find(r=>r.member===person.id);
 const omit=!assignment.group&&staff.length+remaining>1;
 const edits=rows.filter(r=>r.member!==person.id).map(r=>[r.member,staff.find(m=>m.id===r.member)?.name]);
 show(title()+box(`<h2>${e(person.name)} · ${missing+1} / ${staff.length}</h2><p>${t.minimum}</p>`+
   rosterHtml(existing?.roster||['peers','peers','peers','manager'].map(role=>({role})))+actions(button('next',u.next,true),omit?button('omit',t.omit):'',button('back',u.back))+
   (edits.length?select('row',u.edit,Object.fromEntries(edits))+button('edit',u.edit):'')),{
     add,back:projects,edit:()=>resumeMatrix(project,val('row')),
     omit:async()=>{
       if(!confirm(t.omit+' · '+person.name+'?'))return;
       await api('Omit',{project,revision:assignment.revision,member:person.id,confirm:true});
       return resumeMatrix(project);
     },next:async()=>{
       const list=contacts().filter(r=>r.email);
       const counts=spec.roles.filter(r=>list.filter(x=>x.role===r).length>=(r==='manager'?1:3));
       if(counts.length<2)return problem({code:'insufficient'});
       await api('Matrix',{project,revision:assignment.revision,rows:[{member:person.id,list}]});
       return resumeMatrix(project);
     }
   });
}
async function showPlan(assignment,rows=[],staff=[],remaining=0,invitation){
 const edit=select('row',u.edit,Object.fromEntries(staff.map(m=>[m.id,m.name])))+button('edit',u.edit);
 const editRow=()=>resumeMatrix(assignment.project,val('row'));
 let plan;
 try{plan=await corp('plan',assignment)}catch(err){
   show(title()+box(edit+button('back',u.back)),{back:projects,edit:editRow});return problem(err);
 }
 show(title()+box('<h2>'+e(assignment.title)+'</h2><p>'+u.required+' · '+assignment.people.length+'</p><p>'+u.deficit+' · '+plan.deficit+'</p>'+
   '<p>'+u.invite+' · '+rows.reduce((n,r)=>n+r.roster.length,0)+'　'+u.deadline+' · '+e(assignment.due)+' · '+e(zone)+'</p>'+
   (remaining?'<p>'+t.batch+' '+t.pending+' · '+remaining+'</p>':'')+'<p>'+t.accessNote+'</p>'+
   '<p>'+(invitation==='development'?t.developmentInvite:t.mail.request)+'</p><details><summary>'+u.preview+'</summary>'+
   staff.map(m=>'<h3>'+e(m.name)+'</h3>'+rows.find(r=>r.member===m.id).roster.map(x=>'<p><bdi>'+e(x.email)+'</bdi> · '+t.roles[x.role]+' · '+names[x.lang]+'</p>').join('')).join('')+edit+'</details>'+
   '<a href="'+base+'example/#personal" target="_blank" rel="noopener">'+t.example+'</a> · <a href="'+base+'example/#team" target="_blank" rel="noopener">'+u.team+'</a>'+plan.needs.map(n=>'<p>'+e(n.sku==='F360'?t.title:u[n.sku])+' · '+u.available+' '+n.available+' · '+u.required+' '+n.qty+' · '+u.expires+' '+date(n.expires)+'</p>').join('')+
   (plan.offer?.extra?'<p>'+u.added+' · '+plan.offer.extra+' × '+e(plan.offer.cart[0].sku==='F360'?t.title:u[plan.offer.cart[0].sku])+'</p>':'')+
   (plan.offer?.cart?breakdown(plan.offer)+'<p>'+u.total+' · '+money(plan.offer)+'</p>':'')+actions(button('go',plan.deficit?u.topup:u.assign,true),button('back',u.back))),{
     back:projects,edit:editRow,go:async()=>{await corp('assign',{...assignment,signature:plan.signature,request:!!plan.deficit&&role!=='owner'});if(role==='owner'&&plan.offer?.cart)return showOffer(plan.offer,projects);await projects()}
   });
}
async function projectForm(expanded,prior={}){
 const items=[];
 for(let page=0;page<=10000;page++){
   const part=(await corp('people',{page})).items;items.push(...part.slice(0,50));if(part.length<=50)break;
 }
 const members=items.filter(m=>m.state==='active'||m.state==='invited');
 const managers=members.filter(m=>m.state==='active'&&['owner','hr'].includes(m.role));
 const responsible=Object.fromEntries([['',u.me],...managers.map(m=>[m.id,m.name+' · '+m.email])]);
 show(title()+box(input('title',u.projectName,prior.title)+input('purpose',u.purpose,prior.purpose)+input('starts',u.startDate+' · '+zone,'','datetime-local')+input('due',u.deadline+' · '+zone,prior.due||'','datetime-local')+
  select('form',t.title,forms,prior.form||'manager')+select('mode',u.mode,{review:u.member+' → HR',hr:'HR',self:u.member},prior.mode||'review')+select('projectLanguage',u.reportLanguage,names,prior.language||prior.lang||lang)+(expanded?check('expanded',t.named+' '+u.me):'')+
  select('coordinator',t.coordinator,responsible,prior.coordinator)+select('invitation',t.invitation,{standard:t.mail.request,development:t.developmentInvite},prior.invitation)+
  '<p id="template"></p><p>'+t.batch+'</p>'+(prior.products?'<p>'+prior.products.map(k=>e(k==='F360'?t.title:u[k]||k)).join(' + ')+'</p>':check('combo','DISC Plus + Big Five Plus + IQ + '+t.title))+input('department',u.dept)+'<a href="'+root+'business/account/" target="_blank" rel="noopener">'+u.people+' ↗</a>'+members.map(m=>check('m'+m.id,m.name+' · '+m.email+' · '+(m.dept||''),prior.people?.includes(m.id))).join('')+actions(button('next',u.next,true),button('back',u.back))),{
   back:projects,next:async()=>{
     const staff=members.filter(m=>yes('m'+m.id));
     if(!staff.length)return problem({code:'invalid'});
     const args={coordinator:val('coordinator')||undefined,invitation:val('invitation'),previous:prior.id,title:val('title'),purpose:val('purpose'),starts:val('starts'),due:val('due'),form:val('form'),language:val('projectLanguage'),mode:val('mode'),extended:yes('expanded'),people:staff.map(m=>m.id),products:prior.products||(yes('combo')?['DISC_PLUS','BF_PLUS','THINKING','F360']:['F360'])};
     const p=await api('Project',args);
     return resumeMatrix(p.id);
   }
 });
 ($('#invitation').onchange=()=>{$('#template').textContent=val('invitation')==='development'?t.developmentInvite:t.mail.request})();
 $('#department').oninput=()=>{
   const q=val('department').toLocaleLowerCase(t.locale);
   for(const m of members){
     const el=$('#m'+m.id);
     el.parentElement.style.display=el.checked||(m.dept||'').toLocaleLowerCase(t.locale).includes(q)?'':'none';
   }
 };
}
async function resumeScreen(){
 const v=resume?.view;
 if(v?.screen==='quiz'){
   const c=await api('Get',{id:v.id});
   const prior=get('self.'+c.id);
   if(!c.closed&&['draft','self'].includes(c.state))return quiz({...c,answers:c.answers||[],step:prior?.revision===c.revision?prior.step:0});
   return detail(c.id);
 }
 if(v?.screen==='detail')return detail(v.id);
 if(business&&v?.screen==='projects')return projects();
 if(business&&v?.screen==='cart')return cart();
 if(business&&v?.screen==='payment'){
   const order=await corp('feedbackTarget',{token:v.token});
   if(order.org!==org)throw {code:'unavailable'};
   return companyOrder(order,v.token);
 }
 if(business&&v?.screen==='other'){
   const d=get('response');
   if(d?.session)return quiz({...d,...await review('resume',{token:d.session})});
 }
 return list();
}
async function boot(){
 if(kind==='respond'){
   business=false;
   if(/^recover-[A-Za-z0-9_-]{43}$/.test(fragment))return show(box(button('next',u.next,true)),{
     next:async()=>{const r=await review('transfer',{token:fragment.slice(8),confirm:true});put('invite',null);quiz({...r,step:r.answers.length})}
   });
   if(/^stop-[A-Za-z0-9_-]{43}$/.test(fragment))return show(box(button('mute',t.mute,true)),{
     mute:async()=>{await review('unsubscribe',{token:fragment.slice(5)});show(box(u.success))}
   });
   if(/^withdraw-[A-Za-z0-9_-]{43}$/.test(fragment))return show(box(button('withdraw',t.withdraw,true)),{
     withdraw:async()=>{await review('withdraw',{token:fragment.slice(9)});put('withdraw',null);show(box(u.revoked))}
   });
   if(fragment&&(!get('response')||get('invite')!==fragment)){
     put('response',null);put('invite',null);put('withdraw',null);return openReview(fragment)
   }
   const d=get('response');
   if(d?.session){const r=await review('resume',{token:d.session});return quiz({...d,...r,step:r.revision===d.revision?d.step:r.answers.length})}
   const saved=get('withdraw');
   if(saved?.token)return accepted(saved.token,saved.corporate);
   return openReview(get('invite'));
 }
 if(business)return companyStart();
 if(destination?.[1]==='account')return auth(async()=>{
   const r=await api('Target',{navigation:destination[2]});
   return detail(r.cycle);
 });
 if(fragment==='account')return list();
 if(resume?.view)return auth(resumeScreen);
 if(get('guest'))return quiz(get('guest'));
 start();
}
boot().catch(err=>{show(box(`<a href="${base}">${t.title}</a>`));problem(err)});
})();
