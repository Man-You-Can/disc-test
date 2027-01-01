'use strict';
const fs=require('node:fs'),path=require('node:path');
const facilitator=require('./bf-facilitator'), career=require('./bf-career');
const { merge, wording }=require('./temperament/copy');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
// Same regional price tiers as the two Big Five kits. Product codes and files are separate.
const products=[
  {id:'career',root:'career-test/',sku:'career-kit',prefix:'CTK',filename:'Career-kit',rate:career.rate,nav:'nav.career'},
  {id:'tempo',root:'temperament/',sku:'temperament-kit',prefix:'TPK',filename:'Temperament-kit',rate:facilitator.rate,nav:'tp:'}
];
function list(L,cfg,endpoint){
 const t=L.content.hrKits;
 if(!t||!endpoint)return [];
 return products.filter(p=>t[p.id]&&(p.id==='career'?L.content.careerTest:L.content.temperament)).map(p=>({
   ...p, ...p.rate(L,cfg), page:p.root+'facilitator-kit/', copy:t[p.id],
   more:(p.id==='tempo' && wording(L).shop?.more)||L.content.bigfive.facilitatorKit.more
 }));
}
function card(p,L,e){
 const t=p.copy;
 return `<section class="service no-print"><div><h2>${e(t.name)}</h2><p>${e(t.lead)}</p>
  <p><a class="more" href="../${p.page}">${e(p.more)} ${L.dir==='rtl'?'←':'→'}</a></p></div><p class="price"><bdi>${e(p.cost)}</bdi></p></section>`;
}
function render(p,L,endpoint,email,url,e){
 const {price,currency,sku,prefix,filename,copy:t}=p;
 const scoped=p.id==='tempo'?wording(L):{};
 const b=merge(L.content.bigfive.facilitatorKit,scoped.shop),c=merge(L.content.hrKits.common,scoped.common);
 const cta=e(b.cta.replace('{cost}',p.cost));
 const file=p.id==='career'?'02-session.html':'02-room.html';
 const content=`<div class="career hrkit hr-${p.id}">
 <section id="ckReturn" hidden tabindex="-1" aria-live="polite">
   <strong id="ckOrder"></strong><p id="ckState"></p>
   <button type="button" class="btn" id="ckGet" hidden>${e(b.download)}</button>
   <button type="button" class="btn secondary" id="ckRetry" hidden>${e(b.again)}</button>
   <p class="ck-help">${e(b.contact).replace('{email}',`<a href="mailto:${e(email)}">${e(email)}</a>`)}</p>
 </section>
 <div class="hr-head">
   <div class="eyebrow">${e(c.audience)}</div>
   <h1>${e(t.name)}</h1>
   <p class="lead">${e(t.lead)}</p>
   <p class="hr-meta">${e(t.meta)}</p>
   <div class="hr-actions"><a class="btn ck-cta" href="#buy">${cta}</a><a href="#contents">${e(b.insideLink)} ↓</a></div>
   <p class="ck-help">${e(b.license)}</p>
 </div>
 <div class="hr-demo"><div class="eyebrow">${e(b.example)}</div><h2>${e(t.title)}</h2>
   <p>${e(t.sample)}</p><details><summary>${e(b.action)}</summary><p>${e(t.try)}</p></details>
 </div>
 <h2 id="contents">${e(b.inside)}</h2>
 <div class="hr-files"><section><small>01-guide.pdf</small><h3>${e(c.guide)}</h3><p>${e(t.paper)}</p></section>
 <section><small>${file}</small><h3>${e(t.app)}</h3><p>${e(t.tool)}</p></section></div>
 <h2>${e(b.faq)}</h2><p>${e(c.offline)}</p><p>${e(c.test)} <a href="../">${e(b.testLink)}</a></p><p>${e(c.safe)}</p>
 <section id="buy">
  <h2>${e(b.checkout)}</h2><p>${e(b.delivery)}</p>
  <form class="ym-disable-keys" id="ckForm" method="post">
   <label for="ckEmail">${e(b.email)}</label>
   <div class="ck-row"><input type="email" inputmode="email" autocomplete="email" id="ckEmail" maxlength="64" required placeholder="name@example.com"><button type="submit" class="btn" disabled>${cta}</button></div>
   <noscript>${e(b.noscript)}</noscript>
   <div role="status" id="ckError"></div>
   <p class="ck-help">${e(b.accept).replace('{offer}',`<a href="../../offer/">${e(L.content.offer.linkText)}</a>`)} ${e(c.termsNote)}</p>
   <p class="ck-help"><a href="../../privacy/">${e(b.privacy)}</a> · <a href="../../refund/">${e(b.returns)}</a></p>
  </form>
 </section></div>`;
 const settings=JSON.stringify({endpoint,price,currency,lang:L.lang,status:b.status,sku,prefix,filename,storage:sku+'.'}).replace(/</g,'\\u003c');
 return {content,title:t.name+' · '+p.cost,description:t.lead,css:read('bf-career.css')+'\n'+read('hr-kits.css'),
  pageJs:read('bf-facilitator-client.js')+`\ninitFacilitatorKit(${settings});`,
  files:['src/hr-kits.js','src/hr-kits.css','src/bf-career.css','src/bf-facilitator-client.js'],
  ldExtra:[{'@context':'https://schema.org','@type':'Product',name:t.name,description:t.lead,offers:{'@type':'Offer',price,priceCurrency:currency,availability:'https://schema.org/InStock',url}}]};
}
module.exports={list,card,render};
