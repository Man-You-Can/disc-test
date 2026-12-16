'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'bf-pack'+f),'utf8');
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
function rate(L,cfg){
 const {currency,price:format}=L.content.services;
 const price=cfg.bfPackLangPrices?.[L.lang]??({RUB:cfg.bfPackPriceRub,USD:cfg.bfPackPriceUsd,EUR:cfg.bfPackPriceEur})[currency];
 const cents=Math.round(price*100);
 if(!Number.isFinite(price)||price<=0||cents%10||((L.lang==='ru')!==(currency==='RUB')))throw Error('bf-pack price: '+L.lang);
 const digits=currency==='RUB'?0:2;
 const fmt=new Intl.NumberFormat(L.dateLocale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
 const money=n=>format.replace('{price}',fmt.format(n/100)).replaceAll(' ','\u00a0');
 return {price,cost:money(cents),each:money(cents/10),currency};
}
function card(L,cfg,prefix,e){
 const t=L.content.bigfive.reportPack;
 return `<section class="service no-print" style="margin-top:24px"><div><h2>${e(t.h1)}</h2><p>${e(t.tagline)}</p><p><a class="more" href="${prefix}report-pack/">${e(t.more)} ${L.dir==='rtl'?'←':'→'}</a></p></div><p class="price" style="font-size:clamp(18px,5vw,26px)"><bdi>${e(rate(L,cfg).cost)}</bdi></p></section>`;
}
function render(L,cfg,endpoint,contact,url,e){
 const t=L.content.bigfive.reportPack,F=L.content.bigfive.report.block;
 const {price,currency,cost,each}=rate(L,cfg),fmt=s=>e(s.replace('{cost}',cost).replace('{each}',each));
 const images=t.pageNames.map((name,i)=>`<a href="${L.lang==='en'?'../../':'../../../'}bigfive/${L.lang}-${i+1}.webp" target="_blank" rel="noopener" ${i?'hidden':''}><img src="${L.lang==='en'?'../../':'../../../'}bigfive/${L.lang}-${i+1}.webp" alt="${e(F.sampleAlt[i])}" width="350" height="495" ${i?'loading="lazy"':'fetchpriority="high"'}></a>`).join('');
 const cols=rows=>`<div class="bp-grid">${rows.map(([h,p],i)=>`<section><b>0${i+1}</b><h3>${e(h)}</h3><p>${e(p)}</p></section>`).join('')}</div>`;
 const support=`<a href="mailto:${contact}">${e(contact)}</a>`;
 const content=`<div class="bp">
 <section id="bpReturn" hidden tabindex="-1" aria-live="polite">
 <div class="eyebrow" id="bpOrder"></div><h2 id="bpStatus"></h2><p id="bpMessage"></p>
 <button class="btn secondary" id="bpRetry" hidden>${e(t.again)}</button>
 <div id="bpCodes" class="ym-disable-keys" hidden><p>${e(t.paidText)}</p>
 <div class="bp-tools"><strong id="bpLeft"></strong><button class="btn" id="bpCsv">${e(t.csv)}</button><button class="linkbtn" id="bpRefresh">${e(t.refresh)}</button></div>
 <p class="bp-small" id="bpUntil"></p><div id="bpList"></div><p id="bpCopyState" role="status"></p><textarea id="bpManual" readonly hidden aria-label="${e(t.manual)}"></textarea></div>
 <button type="button" class="linkbtn" id="bpHide" hidden>${e(t.hide)}</button><p class="bp-small">${e(t.support)} · ${support}</p></section>
 <div id="bpSale">
 <div class="bp-hero"><div>
 <div class="eyebrow">${e(t.eyebrow)}</div>
 <h1>${e(t.h1).replace('Big Five','<span>Big Five</span>')}</h1>
 <p class="bp-lead">${e(t.lead)}</p>
 <div class="bp-prices"><strong><bdi>${cost}</bdi></strong><span>${fmt(t.each)}</span></div>
 <a class="btn" href="#bpBuy" id="bpGo">${fmt(t.cta)}</a>
 <p class="bp-small">${e(t.term)}</p>
 <a class="bp-entry" href="../#code">${e(t.free)} ${L.dir==='rtl'?'←':'→'}</a>
 </div>
 <section class="bp-sample" aria-label="${e(t.sample)}">
 <div class="bp-pages" dir="ltr">${images}</div>
 <div class="bp-pager"><button aria-label="${e(t.prev)}">←</button><div aria-live="polite"><b id="bpPage">${e(t.pageNames[0])}</b><small id="bpNum">1 / 5</small></div><button aria-label="${e(t.next)}">→</button></div>
 <p>${e(t.sampleNote)}</p></section></div>
 <details id="access"><summary>${e(t.reopen)}</summary><form id="bpAccess" class="ym-disable-keys" method="post"><label for="bpKey">${e(t.keyLabel)}</label><div class="bp-row"><input id="bpKey" type="password" maxlength="60" autocomplete="off" required><button class="btn" type="submit">${e(t.keyCta)}</button></div><p role="status" id="bpKeyError"></p><p class="bp-small">${e(t.keyHint)}</p></form></details>
 <h2>${e(t.stepsTitle)}</h2>${cols(t.steps)}
 <aside class="bp-privacy"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="13" width="22" height="16" rx="4"/><path d="M10 13V9a6 6 0 0 1 12 0v4M16 19v4"/></svg><div><h3>${e(t.privacyTitle)}</h3><p>${e(t.privacyText)}</p></div></aside>
 <h2>${e(t.contents)}</h2><div class="bp-inside"><div class="bp-fan" dir="ltr">${[3,2,5].map(i=>`<a href="${L.lang==='en'?'../../':'../../../'}bigfive/${L.lang}-${i}.webp" target="_blank" rel="noopener"><img src="${L.lang==='en'?'../../':'../../../'}bigfive/${L.lang}-${i}-s.webp" loading="lazy" alt="${e(F.sampleAlt[i-1])}"></a>`).join('')}</div>
 <div>${t.points.map(([h,p])=>`<h3>${e(h)}</h3><p>${e(p)}</p>`).join('')}</div></div>
 <h2>${e(t.faq)}</h2>
 ${t.answers.map(([q,a])=>`<details><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('')}
 <section id="bpBuy"><h2>${e(t.checkout)}</h2><p>${e(t.delivery)}</p>
 <form id="bpForm" method="post" class="ym-disable-keys"><label for="bpEmail">${e(t.email)}</label><div class="bp-row"><input id="bpEmail" required maxlength="64" type="email" placeholder="name@example.com" autocomplete="email"><button class="btn" type="submit" disabled>${fmt(t.cta)}</button></div>
 <p id="bpError" role="status"></p><noscript>${e(t.noscript)}</noscript>
 <p class="bp-small">${e(t.accept).replace('{offer}',`<a href="../../offer/">${e(L.content.offer.linkText)}</a>`)} <a href="../../refund/">${e(t.legal)}</a> · <a href="../../privacy/">${e(t.privacy)}</a></p></form>
 <p class="bp-small">${e(t.support)} · ${support}</p></section></div></div>`;
 const {redeem,offer,refund,privacyNote,points,steps,answers,...labels}=t;
 return {content,title:t.title.replace('{cost}',cost),description:t.description,css:read('.css'),pageJs:read('-client.js')+'\nbfPack('+json({t:labels,endpoint,lang:L.lang,price,currency,test:url.replace('report-pack/','#code')})+');',
 files:['src/bf-pack.js','src/bf-pack.css','src/bf-pack-client.js'],ldExtra:[{'@context':'https://schema.org','@type':'Product',name:t.h1,description:t.description,offers:{'@type':'Offer',price,priceCurrency:currency,availability:'https://schema.org/InStock',url}}]};
}
module.exports={card,render,rate,redeemJs:read('-redeem.js'),redeemCss:read('-redeem.css')};
