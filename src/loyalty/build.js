'use strict';
const fs=require('node:fs'),path=require('node:path');
const names=require('../cabinet/languages.json');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
function build({OUT,locales,payEndpoint,pathOf,hls,urlOf,pages,accountHeader}){
 const write=(file,body)=>{
  const p=path.join(OUT,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,body);
 };
 const ui='loyalty-ui/',publicSite=process.env.LOYALTY_VISIBLE==='1';
 const cabinet=process.env.LOYALTY_CABINET!=='0',selling=require('./sale').selling();
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
 const asset=(list)=>list.map(read).join('\n;\n');
 write(ui+'company.js',asset(['../qr.js','report.js','form.js','company.js']));
 write(ui+'respond.js',asset(['form.js','respond.js']));
 const styles=(accountHeader?.css||'')+read('style.css')+read('report.css');
 const navScript=accountHeader?accountHeader.script+"\ninitAccountHeader();\ninitAccountLanguage(document.getElementById('language'));\n":'';
 const navVersion=require('node:crypto').createHash('sha256').update(styles).update(navScript).digest('hex').slice(0,12);
 write(ui+'site.css',styles);
 if(accountHeader)write(ui+'nav.js',navScript);
 const keys=o=>Object.keys(o).sort().flatMap(k=>!o[k]?(()=>{throw Error('Missing '+k);})():typeof o[k]==='object'?[k,...keys(o[k])]:[k]).join('.');
 const base=keys(require('../locales/loyalty/en.json'));
 for(const L of locales){
  const l=L.lang,t=require('../locales/loyalty/'+l+'.json'),u=t.ui;
  if(keys(t)!==base||t.prefix!=='/'+pathOf(l)||!names[l])throw Error('Invalid loyalty locale '+l);
  write(ui+l+'.json',JSON.stringify(t));
  write(ui+l+'.js','window.LoyaltyLocale='+JSON.stringify(t)+';');
  const section='business/loyalty/',prefix=t.prefix,home=prefix+section;
  const html=`<!doctype html><html lang="${l==='pt'?'pt-BR':l}" dir="${t.dir}"`;
  const head=`<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">`;
  const css='<link rel="stylesheet" href="/loyalty-ui/site.css?v=20270102">';
  const locked='<meta name="robots" content="noindex,nofollow,noarchive">';
  write(pathOf(l)+'loyalty/respond/index.html',`${html} data-api="${payEndpoint}" data-names='${JSON.stringify(names)}'>${head}${locked}
   <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; connect-src 'self' ${new URL(payEndpoint).origin}; img-src 'self' data:; style-src 'self'; base-uri 'none'; form-action 'none'">
   <title>${t.section}</title>${css}<script src="/loyalty-ui/${l}.js?v=20270102" defer></script><script src="/loyalty-ui/respond.js?v=20270102" defer></script></head>
   <body class="lo-page"><div class="lo-wrap lo-answer"><div role="alert" id="lo-err" tabindex="-1"></div><main class="lo-card"></main></div></body></html>`);
  if(!publicSite)continue;
  const products=['customer','employee'];
  for(const kind of ['',...products]){
    const sub=section+(kind?kind+'s/':''),title=kind?t[kind].title:t.section;
    const href=code=>'/'+pathOf(code)+sub;
    const links=locales.flatMap(x=>hls(x.lang).map(h=>`<link rel="alternate" hreflang="${h}" href="${urlOf(x.lang)+sub}">`)).join('');
    const nav=accountHeader?.render(L,href,'company',u.locale)||'<header>'+locales.map(x=>'<a href="'+href(x.lang)+'">'+names[x.lang]+'</a>').join(' · ')+'</header>';
    const url=urlOf(l)+sub,description=kind?(kind==='customer'?t.introC:t.introE):t.description+' '+t.how;
    const crumbs=[{name:'DISC',url:urlOf(l)},{name:t.section,url:urlOf(l)+section}];
    if(kind)crumbs.push({name:title,url});
    const schema={'@context':'https://schema.org','@type':kind?'WebPage':'CollectionPage',url,name:title,description,
      inLanguage:l==='pt'?'pt-BR':l,breadcrumb:{'@type':'BreadcrumbList',itemListElement:crumbs.map((x,i)=>({
       '@type':'ListItem',position:i+1,name:x.name,item:x.url}))}};
    const card=k=>`<article class="lo-card"><p class="lo-eyebrow">${k==='customer'?t.openMode+' · ':''}${t.personal}</p>
     <h2>${kind?t.survey:'<a href="'+home+k+'s/">'+t[k].title+'</a>'}</h2><p>${t[k].question}</p>
     <p>${t[k].topics.join(' · ')}</p><div class="lo-row"><a class="${selling&&cabinet?'':'lo-primary'}" href="${prefix}loyalty/respond/#demo=${k}">${t.demo}</a>
     <a href="/loyalty-ui/${l}-${k}.pdf">${require('../locales/navigation/header.json')[l].sampleReport}</a>
     ${cabinet?`<a class="${selling?'lo-primary':''}" href="${prefix}business/account/#loyalty-${k}">${selling?t.create:t.draftLink}</a>
     <a href="${prefix}business/account/?survey=${k}#consult">${u.consult}</a>`:''}</div></article>`;
    if(kind)fs.copyFileSync(path.join(__dirname,'samples',l+'-'+kind+'.pdf'),path.join(OUT,ui,l+'-'+kind+'.pdf'));
    const other=kind==='customer'?'employee':'customer';
    const body=`<main class="lo-wrap"><nav class="lo-crumb">${crumbs.map((x,i)=>i===crumbs.length-1?x.name:'<a href="'+x.url+'">'+x.name+'</a>').join(' / ')}</nav>
      <h1>${title}</h1><p class="lo-lead">${description}</p>${selling?'':'<p class="lo-status">'+(cabinet?t.availability:t.previewOnly)+'</p>'}
      <div class="lo-grid">${kind?card(kind)+`<section class="lo-card"><h2>${u.purpose}</h2><p>${kind==='customer'?t.useC:t.useE}</p><p>${kind==='customer'?t.openHint:t.teams}</p></section>`:products.map(card).join('')}</div>
      ${selling?require('./sale').priceBlock(t,kind):''}
      <section class="lo-card" id="calculation"><h2>${t.how}</h2><p>${t.meaning}</p>
      <div class="lo-example" dir="ltr">100 × (60 − 15) / 100 = +45</div>
      <p>${t.supporters} <bdi dir="ltr">(9–10) 60</bdi> · ${t.neutral} <bdi dir="ltr">(7–8) 25</bdi> · ${t.critics} <bdi dir="ltr">(0–6) 15</bdi></p><p>${t.guide}</p>
      <h2>${t.privacyQ}</h2><p>${t.limit} ${kind?t.context[kind+'Hint']:t.commentHint}</p>
      <details><summary>${t.insufficient}</summary><p>${t.context.minResponses} ${t.small}</p></details>
      <details><summary>${t.withdraw}</summary><p>${t.withdrawHint} ${t.storage}</p></details>
      </section>
      <div class="lo-row"><a href="${prefix}business/">DISC · ${u.company}</a><a href="${prefix}help/#loyalty">${L.ui['nav.help']}</a><a href="${prefix}contact/">${L.ui['nav.contact']}</a>${kind?'<a href="'+home+other+'s/">'+t[other].title+'</a>':''}</div></main>`;
    write(pathOf(l)+sub+'index.html',`${html}>${head}<title>${title} · DISC</title><meta name="description" content="${esc(description)}">
      <meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
      <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
      <link rel="canonical" href="${urlOf(l)+sub}">${links}<link rel="alternate" hreflang="x-default" href="${urlOf('en')+sub}"><link rel="stylesheet" href="/loyalty-ui/site.css?v=${navVersion}">
      ${accountHeader?'<script defer src="/loyalty-ui/nav.js?v='+navVersion+'"></script>':''}</head><body class="lo-page">${nav}${body}</body></html>`);
    pages.push({lang:l,sub,date:'2027-01-02'});
  }
  for(const d of ['business','services']){
    const file=path.join(OUT,pathOf(l),d,'index.html');
    const page=fs.readFileSync(file,'utf8');
    const block=`<aside class="shell" style="text-align:center;padding:16px"><a style="color:#075b56;font-weight:650" href="${home}">${t.section} →</a></aside>`;
    if(!page.includes('</main>'))throw Error(file);
    fs.writeFileSync(file,page.replace('</main>',block+'</main>'));
  }
 }
}
module.exports={build};
