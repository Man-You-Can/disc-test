'use strict';
const text=require('./search.json'),spec=require('./form.json');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const publicKinds=['','questions','method','companies','example'];
const route=k=>'360-feedback/'+(k?k+'/':'');
const menu=lang=>{
 const s=text[lang],t=require('./content')(lang);
 return ['circle',t.title,publicKinds.map(k=>['f360-'+k,route(k),s[k||'what']]),' f360-menu'];
};
function page({t,kind,root,urlOf,price,tiers}){
 const s=text[t.lang],url=urlOf(t.lang)+route(kind),base=root+route(''),home=urlOf(t.lang);
 const title=s[kind||'title'],desc=s[({questions:'qLead',method:'mLead',companies:'cLead',example:'sample'})[kind]||'lead'];
 const img=new URL('/og/feedback360/'+t.lang+'.png',home).href;
 const crumbs=[['DISC',home],[t.title,home+route('')],...(kind?[[title,url]]:[])];
 const graph=[
  {'@type':'BreadcrumbList','@id':url+'#breadcrumbs',itemListElement:crumbs.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},
  {'@type':'WebPage','@id':url+'#page',url,name:title,description:desc,inLanguage:t.locale,image:img,
   breadcrumb:{'@id':url+'#breadcrumbs'},isPartOf:{'@type':'WebSite',url:new URL('/',home).href,name:'DISC'},
   ...(!kind?{mainEntity:{'@type':'Service',name:t.title,url,description:s.lead,availableChannel:{'@type':'ServiceChannel',serviceUrl:url+'start/'},
    provider:{'@type':'Organization',name:'DISC',url:new URL('/',home).href}}}:{}),
   ...(kind==='example'?{hasPart:['manager','team'].map((file,i)=>({'@type':'DigitalDocument',name:i?t.business:t.personal,url:url+file+'.pdf',encodingFormat:'application/pdf',inLanguage:t.locale}))}:{})}
 ];
 const meta=`<title>${esc(title)} | DISC</title><meta name="description" content="${esc(desc)}">
 <meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:url" content="${url}"><meta property="og:type" content="${kind?'article':'website'}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="DISC">
 <meta property="og:image" content="${img}"><meta property="og:image:alt" content="${esc(s.title)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
 <script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')}</script>`;
 const trail='<nav class="crumb360">'+crumbs.map(([name,href],i)=>i===crumbs.length-1?'<span aria-current="page">'+esc(name)+'</span>':'<a href="'+href+'">'+esc(name)+'</a>').join(' <span aria-hidden="true">/</span> ')+'</nav>';
 const related='<nav class="tile more360">'+publicKinds.filter(k=>k!==kind).map(k=>'<a href="'+root+route(k)+'">'+esc(s[k||'what'])+'</a>').join('')+'</nav>';
 const cta=`<div class="actions"><a class="btn" href="${base}start/${kind==='companies'?'#business':''}">${kind==='companies'?t.business:t.freeStart} →</a><a href="${base}example/${kind==='companies'?'#team':'#personal'}">${t.example}</a></div>`;
 const intro=`<h1>${title}</h1><p class="lead360">${desc}</p>`;
 let body='';
 if(kind==='questions'){
  body=`<section class="tile"><p>${s.scale}</p><ol>${[t.never,t.rarely,t.sometimes,t.often,t.always].map(x=>'<li>'+esc(x)+'</li>').join('')}</ol><b>— ${t.unseen}</b></section>`+
    spec.skills.map((skill,i)=>`${i===0||i===8?'<h2>'+(i?t.manager:t.specialist)+'</h2>':''}
    <details class="tile" id="${skill}" ${i?'':'open'}><summary>${i+1}. ${t[skill]}</summary>${t.items.filter(x=>x.skill===skill).map(item=>`<div class="pair pair360"><p><b>${t.self}</b><br>${esc(item.self)}</p><p><b>${t.external}</b><br>${esc(item.other)}</p></div>`).join('')}</details>`).join('');
 }else if(kind==='method'){
  body=`<section class="tile"><h2>${s.calc}</h2><p>${s.formula}</p>${[[t.peers,4],[t.reports,3],[t.external,3.5],[t.self,4]].map(([label,n])=>`<div class="stat"><span>${label}</span><b>${n.toLocaleString(t.locale)}</b></div><div class="meter"><div style="width:${20*n}%;background:#2866bd"></div></div>`).join('')}
  <p>${t.method}</p></section><h2>${t.how}</h2><p>${t.minimum} ${t.rule}</p><p>${t.accessNote}</p>
  <section class="tile"><h2>${t.discussion}</h2><p>${s.action}</p>${['delegate','communication','initiative'].map(k=>'<p><b>'+t[k]+'</b> · '+esc(t.questions[k])+'</p>').join('')}</section>`;
 }else if(kind==='companies'){
  body=`<section class="tile"><h2>1. ${t.ui.people}</h2><p>${s.setup}</p><p>${s.qLead}</p><p>${t.minimum} ${t.rule}</p></section>
  <section class="tile"><h2>2. ${t.invitePeople}</h2><p>${t.duration} ${t.voluntary}</p><h3>${t.who}</h3><p>${t.accessNote} ${t.revokeNote}</p></section>
  <section class="tile"><h2>3. ${t.ui.team}</h2><p>${s.follow}</p><p>${s.action}</p><p>${t.delegateQuestion}</p></section>
  <h2>${t.business} · ${t.ui.report}</h2>${tiers}<p>${t.ui.qty} · <bdi>3–1 000</bdi></p><p>${t.sales}</p>`;
 }
 const opt=`<label class="opt360" hidden><input type="checkbox" id="allow360"> ${s.opt}</label>`;
 return {meta,trail,related,opt,intro,lead:s.lead,what:s.what,title,article:body?`<article class="article360">${intro}${body}<p>${t.pilot}</p>${cta}</article>`:''};
}
module.exports={menu,publicKinds,page,text};
