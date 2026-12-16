'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'bf-duo'+f),'utf8');

const json=data=>JSON.stringify(data).replaceAll('<','\\u003c');
function rate(L,cfg){
 const {currency,price:format}=L.content.services;
 const price=cfg.bfDuoLangPrices[L.lang]??({RUB:cfg.bfDuoPriceRub,USD:cfg.bfDuoPriceUsd,EUR:cfg.bfDuoPriceEur})[currency];
 if(!Number.isFinite(price)||price<=0||(L.lang==='ru')!==(currency==='RUB'))throw Error('bf-duo price '+L.lang);
 const digits=currency==='RUB'?0:2;
 const number=new Intl.NumberFormat(L.dateLocale,{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(price);
 return {price,currency,cost:format.replace('{price}',number).replaceAll(' ','\u00a0')};
}
function entry(L,cfg){
 const t=L.content.bigfive.duo,s=t.shop,{cost}=rate(L,cfg);
 return read('-entry.js')+'\ninitDuoEntry('+json([t.h1,...t.entry,rate(L,cfg).cost,L.dir==='rtl'?'←':'→'])+');';
}
function duoGraph(people,names,esc,s,demo=false){
 const [a,b]=people;
 return `<section class="dd-chart"><div class="dd-legend"><b>${esc(a.name)}</b><b>${esc(b.name)}</b>${demo?'<span>'+s[19]+'</span>':''}</div>
 ${Object.keys(names).map(k=>{
  const x=a.tr[k],y=b.tr[k];
  return `<div class="dd-row"><div class="dd-values"><span>${names[k]}</span><b>${x}</b><b>${y}</b></div>
  <div aria-hidden="true" class="dd-track${Math.abs(x-y)<6?' dd-near':''}"><span style="left:${Math.min(x,y)}%;width:${Math.abs(x-y)}%"></span><i style="left:${x}%"></i><i style="left:${y}%"></i></div></div>`;
 }).join('')}
 ${demo?'<p class="dd-take"><strong>'+s[20]+'</strong> '+s[21]+'</p>':'<p class="dd-note">'+s[22]+'</p>'}</section>`;
}
function card(L,cfg,prefix,e){
 const t=L.content.bigfive.duo,s=t.shop,{cost}=rate(L,cfg);
 return `<section class="service no-print" style="margin-top:24px"><div><h2>${e(t.h1)}</h2><p>${e(t.tagline)}</p><p><a class="more" href="${prefix}duo/">${s[23]}</a></p></div><p class="price"><small>${s[24]}</small><bdi>${cost}</bdi></p></section>`;
}
function render(L,cfg,endpoint,contact,url,e){
 const t=L.content.bigfive.duo,s=t.shop,{price,currency,cost}=rate(L,cfg);
 const contexts={pair:s.slice(0,4),work:s.slice(4,8),friends:s.slice(8,12)};
 const names=Object.fromEntries([...'OCEAN'].map(k=>[k,L.content.bigfive.traits[k].name]));
 const example=[{name:s[17],tr:{O:72,C:90,E:57,A:48,N:52}},{name:s[18],tr:{O:31,C:22,E:61,A:41,N:77}}];
 const c=contexts.pair;
 const content=`<div class="dd">
 <div id="ddPanel" hidden class="ym-disable-keys" tabindex="-1"></div>
 <div id="ddHome">
 <section class="dd-hero"><div>
 <div class="dd-ey"><i></i> ${s[25]}</div>
 <h1>${e(t.lines[0])}<br><span>${e(t.lines[1])}</span></h1>
 <p class="dd-lead">${s[27]}</p>
 <p>${s[28]}</p>
 <button class="btn" data-do="start">${s[29]} <span>→</span></button>
 <p class="dd-cost">${s[30]} <b><bdi>${cost}</bdi></b></p>
 <a class="dd-example" href="example.pdf" target="_blank" rel="noopener">${s[31]}</a></div>
 <div class="dd-frame">${duoGraph(example,names,e,s,true)}</div></section>
 <div class="dd-steps">${[[s[32],s[33]],[s[34],s[35]],[s[36],s[37]]].map(([h,p],i)=>`<div><b>0${i+1}</b><div><h3>${h}</h3><p>${p}</p></div></div>`).join('')}</div>
 <section class="dd-block"><h2>${s[38]}</h2>
 <div class="dd-tabs">${Object.entries(contexts).map(([k,v])=>`<button data-rel="${k}" aria-pressed="${k==='pair'}">${v[0]}</button>`).join('')}</div>
 <div class="dd-scene" aria-live="polite"><div><h3 id="ddQuestion">${c[1]}</h3><p id="ddCase">${c[2]}</p></div><div><strong>${s[39]}</strong><p id="ddTry">${c[3]}</p></div></div></section>
 <section class="dd-block dd-product"><div><div class="dd-ey">${s[40]}</div><h2>${s[41]}</h2><p>${s[42]}</p>
 <a class="dd-example" href="example.pdf" target="_blank" rel="noopener">${s[43]}</a></div>
 <div><ul><li>${s[44]}</li><li>${s[45]}</li><li>${s[46]}</li></ul>
 <b>${s[47]} <bdi>${cost}</bdi></b><br><button data-do="start" class="btn">${s[48]}</button></div></section>
 <section class="dd-block dd-faq"><h2>${s[49]}</h2>
 ${[[s[50],s[51]],
 [s[52],s[53]],
 [s[54],s[55]],
 [s[56],s[57]]].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}
 </section></div>
 <div class="dd-note dd-help">${s[58]} <a href="mailto:${e(contact)}">${e(contact)}</a> · <a href="../../privacy/">${s[59]}</a></div>
 <noscript>${s[60]}</noscript>
 </div>`;
 return {content:L.dir==='rtl'?content.replaceAll('→','←'):content,footer:s[61],privacy:t.privacyNote,title:t.h1+' · '+s[62]+' · '+cost,description:t.description,css:read('.css'),
  pageJs:duoGraph.toString()+'\n'+read('-client.js')+'\nbfDuo('+JSON.stringify({names,contexts,price,endpoint,currency,cost,lang:L.lang,locale:L.dateLocale,rtl:L.dir==="rtl",s,c:t.client}).replace(/</g,'\\u003c')+');',
  files:['src/bf-duo.js','src/bf-duo.css','src/bf-duo-client.js','src/assets/bigfive/duo-example-'+L.lang+'.pdf'],
  ldExtra:[{'@context':'https://schema.org','@type':'Product',name:t.h1,description:t.description,offers:{'@type':'Offer',price,priceCurrency:currency,availability:'https://schema.org/InStock',url}}]};
}
module.exports={render,card,entry,rate};
