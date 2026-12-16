'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
function rate(L, cfg) {
  const {currency,price:format} = L.content.services;
  const base = {USD:cfg.bfFacilitatorPriceUsd,EUR:cfg.bfFacilitatorPriceEur,RUB:cfg.bfFacilitatorPriceRub};
  const price = cfg.bfFacilitatorLangPrices?.[L.lang] ?? base[currency];
  if (!base[currency] || !Number.isFinite(price) || price<=0 || (currency==='RUB') !== (L.lang==='ru')) throw Error('Invalid facilitator kit rate: '+L.lang);
  const digits=currency==='RUB'?0:2;
  const number=new Intl.NumberFormat(L.dateLocale,{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(price);
  return {price, currency, cost:format.replace('{price}', number).replaceAll(' ','\u00a0')};
}

function card(L,{cost},prefix,e) {
 const t=L.content.bigfive.facilitatorKit;
 return `<section class="service no-print" style="margin-top:24px"><div><h2>${e(t.h1)}</h2><p>${e(t.tagline)}</p><p><a class="more" href="${prefix}facilitator-kit/">${e(t.more)} ${L.dir==='rtl'?'←':'→'}</a></p></div><p class="price"${L.lang==='ar'?' style="font-size:clamp(20px,7vw,28px)"':''}><bdi>${e(cost)}</bdi></p></section>`;
}
function examples() {
 const qa=q=>[...document.querySelectorAll('.fk '+q)];
 let i=0;
 function step(dir){
  const cards=qa('.fk-sample');
  const stack=qa('.fk-stack')[0];
  stack.style.minHeight=stack.getBoundingClientRect().height+'px';i=(i+dir+cards.length)%cards.length;
  cards.forEach((v,j)=>v.hidden=j!==i);
  qa('.fk-solution').forEach((v,j)=>v.hidden=j!==i);
  qa('.fk-dots b').forEach((v,j)=>v.classList.toggle('on',j===i));
 }
 qa('.fk-arrows button').forEach((b,j)=>b.onclick=()=>step(j?1:-1));
 window.addEventListener('resize',()=>{qa('.fk-stack')[0].style.minHeight=''});
 const tabs=qa('.fk-time button');
 tabs.forEach((b,i)=>b.onclick=()=>{
  tabs.forEach((o,j)=>o.setAttribute('aria-pressed',String(i===j)));
  qa('.fk-plan').forEach((o,j)=>o.hidden=i!==j);
 });
}
function render(L,{price,currency,cost},endpoint,email,url,e) {
 const t=L.content.bigfive.facilitatorKit,arrow=L.dir==='rtl'?'←':'→';
 const fill=s=>s.replace('{cost}',cost),cta=e(fill(t.cta));
 const samples=t.samples.map((s,i)=>`<article class="fk-sample" ${i?'hidden':''}>
 <div class="fk-cap"><span>${e(s.trait)}</span><b>${L.lang==='ru'?'№ ':'#'}${s.n}</b></div>
 <h2>${e(s.title)}</h2><p>${e(s.story)}</p>
 <div class="fk-dialog"><p>${e(s.a)}</p><p>${e(s.b)}</p></div>
 <strong>${e(s.ask)}</strong></article>`).join('');
 const solve=t.samples.map((s,i)=>`<div class="fk-solution" ${i?'hidden':''}>
 ${[[t.method,s.angle],[t.action,s.hint],[t.check,s.measure]].map(([label,p],j)=>`<div><span>0${j+1}</span><h3>${e(label)}</h3><p>${e(p)}</p></div>`).join('')}</div>`).join('');
 const plans=t.agenda.map((item,i)=>{
  let min=0;
  const rows=item.steps.map(([time,name,p])=>{const from=min;min+=time;
    return `<details><summary><span>${String(from).padStart(2,'0')}–${String(min).padStart(2,'0')}</span>${e(name)}</summary><p>${e(p)}</p></details>`;
  }).join('');
  return `<div class="fk-plan"${i?' hidden':''}><p>${e(item.intro)}</p>${rows}</div>`;
 }).join('');
 const content=`<div class="career fk">
 <section id="ckReturn" hidden tabindex="-1" aria-live="polite">
  <strong id="ckOrder"></strong><p id="ckState"></p>
  <button type="button" class="btn" id="ckGet" hidden>${e(t.download)}</button>
  <button type="button" class="btn secondary" id="ckRetry" hidden>${e(t.again)}</button>
  <p class="ck-help">${e(t.contact).replace('{email}',`<a href="mailto:${e(email)}">${e(email)}</a>`)}</p>
 </section>
 <div class="fk-hero">
  <div class="fk-intro">
   <div class="eyebrow">${e(t.eyebrow)}</div>
   <h1>${e(t.h1).replace('Big Five','<span>Big Five</span>')}</h1>
   <p class="fk-lead">${e(t.lead)}</p>
   <div class="fk-meta"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M2 20v-1a7 5 0 0114 0v1M15 5a3 3 0 010 6m2 3q5 1 5 6"/></svg>${e(t.meta)}</div>
   <div class="fk-buy"><a href="#buy" class="btn ck-cta">${cta}</a><a href="#contents">${e(t.insideLink)} ↓</a></div>
   <p class="ck-help">${e(t.license)}</p>
  </div>
  <div class="fk-demo" id="sample">
   <div class="fk-stack" aria-live="polite">${samples}</div>
   <div class="fk-arrows"><button type="button" aria-label="${e(t.prev)}">${L.dir==='rtl'?'→':'←'}</button><div><span>${e(t.sample)}</span>
    <div class="fk-dots" aria-hidden="true">${t.samples.map((_,i)=>`<b${i?'':' class="on"'}></b>`).join('')}</div></div>
    <button type="button" aria-label="${e(t.next)}">${arrow}</button></div>
  </div>
 </div>
 <h2>${e(t.result)}</h2>${solve}
 <div class="fk-head"><h2>${e(t.schedule)}</h2><div class="fk-time" role="group" aria-label="${e(t.duration)}">${t.agenda.map((item,j)=>`<button type="button" aria-pressed="${!j}">${e(item.label)}</button>`).join('')}</div></div>
 ${plans}
 <h2 id="contents">${e(t.inside)}</h2>
 <div class="fk-files">${t.items.map(([label,n,p],j)=>`<section><span>0${j+1}  /  ${j<3?'PDF · ':''}${e(n)}</span><h3>${e(label)}</h3><p>${e(p)}</p></section>`).join('')}</div>
 <h2>${e(t.faq)}</h2>${t.answers.map(([q,a],i)=>`<details><summary>${e(q)}</summary><p>${e(a)} ${i===0?`<a href="../">${e(t.testLink)} ${arrow}</a>`:i===3?`<a href="../career-kit/">${e(t.careerLink)} ${arrow}</a>`:i===4?`<a href="../workshop/">${e(t.freeLink)} ${arrow}</a>`:''}</p></details>`).join('')}
 <section id="buy"><h2>${e(t.checkout)}</h2><p>${e(t.delivery)}</p>
  <form class="ym-disable-keys" id="ckForm" method="post">
   <label for="ckEmail">${e(t.email)}</label>
   <div class="ck-row"><input type="email" inputmode="email" autocomplete="email" id="ckEmail" maxlength="64" required placeholder="name@example.com"><button type="submit" class="btn" disabled>${cta}</button></div>
   <noscript>${e(t.noscript)}</noscript>
   <div role="status" id="ckError"></div>
   <p class="ck-help">${e(t.accept).replace('{offer}',`<a href="../../offer/">${e(L.content.offer.linkText)}</a>`)} ${e(t.data)}</p>
   <p class="ck-help"><a href="../../privacy/">${e(t.privacy)}</a> · <a href="../../refund/">${e(t.returns)}</a></p>
  </form>
 </section>
 <p class="ck-help">${e(t.contact).replace('{email}',`<a href="mailto:${e(email)}">${e(email)}</a>`)}</p>
 </div>`;
 const settings=JSON.stringify({endpoint,price,currency,lang:L.lang,status:t.status}).replace(/</g,'\\u003c');
 return {content,title:fill(t.title),description:t.description,css:read('bf-career.css')+'\n'+read('bf-facilitator.css'),
 pageJs:read('bf-facilitator-client.js')+`\ninitFacilitatorKit(${settings});\n(${examples.toString()})();`,
 files:['src/bf-facilitator.js','src/bf-facilitator.css','src/bf-career.css','src/bf-facilitator-client.js'],
 ldExtra:[{'@context':'https://schema.org','@type':'Product',name:t.h1,description:t.description,offers:{'@type':'Offer',price,priceCurrency:currency,availability:'https://schema.org/InStock',url}}]};
}
module.exports={card,render,rate};
