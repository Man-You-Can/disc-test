'use strict';
const fs = require('node:fs'), path = require('node:path');
const socialLinks = require('../navigation/social-links');
const prefix = 'iq-pilot/';
const topics = ['patterns','spatial','numbers','verbal'];
const slugs = ['what',...topics,'results','practice','report','faq'];
const route = slug => prefix + (slug ? slug+'/' : '');
const css = fs.readFileSync(path.join(__dirname,'guide.css'),'utf8');
// International test labels, price and delivery terms come from the same
// language pack as the standalone form. The Russian original is a static HTML file.
const forms = new Map();
function data(L) {
  const d=L.content.tests.iqGuide;
  if (!forms.has(L.lang)) forms.set(L.lang,d.form || require('./international').pack(L.lang).L);
  const sale=forms.get(L.lang);
  const labels={...d.labels,patterns:sale.m,spatial:sale.s,numbers:sale.n,verbal:sale.v};
  return {d,labels,sale};
}
function nav(L,start) {
  const {labels}=data(L);
  return [['iq',prefix,start], ...slugs.map(slug=>['iq:'+slug,route(slug),labels[slug]])];
}

const cover=(site,lang)=>site+'/og/iq/'+lang+'.png';
const ldJson = value => JSON.stringify(value).replace(/</g,'\\u003c');

// Only the public welcome screen is in the initial document. The test runner
// replaces it with the current private session when someone resumes the test.
function welcome(html,L,esc,{siteUrl,urlOf,hls,locales,def,og}) {
  const {d,labels}=data(L);
  const label=L.content.tests.iq.name, seo=d.seo.test;
  const url=urlOf(L.lang)+prefix, image=cover(siteUrl,L.lang);
  const lang=x=>hls(x.lang)[0];
  const alternates=locales.flatMap(x=>hls(x.lang).map(tag=>[tag,urlOf(x.lang)+prefix]));
  if(locales.includes(def))alternates.push(['x-default',urlOf(def.lang)+prefix]);
  const structured=[
    {'@context':'https://schema.org','@type':'WebApplication','@id':url+'#test',
     name:seo.h1,url,description:seo.answer,inLanguage:lang(L),image,
     applicationCategory:'EducationalApplication',operatingSystem:'Any',browserRequirements:'JavaScript',
     isAccessibleForFree:true,author:{'@type':'Organization',name:'DISC Test',url:siteUrl+'/'},
     hasPart:slugs.map(slug=>({'@type':'WebPage',name:labels[slug],url:url+slug+'/'}))},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      [L.ui['nav.home'],urlOf(L.lang)],[L.ui['nav.tests'],urlOf(L.lang)+'tests/'],[label,url]
    ].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))}
  ];
  const headTags=[
    '<link rel="canonical" href="'+url+'">',
    ...alternates.map(([tag,href])=>'<link rel="alternate" hreflang="'+tag+'" href="'+href+'">'),
    ...Object.entries({type:'website',site_name:'DISC Test',title:seo.title,description:seo.answer,url,
      locale:og[L.lang],image,'image:width':1200,'image:height':630,'image:alt':seo.h1})
      .map(([k,v])=>'<meta property="og:'+k+'" content="'+esc(v)+'">'),
    ...locales.filter(x=>x.lang!==L.lang).map(x=>'<meta property="og:locale:alternate" content="'+og[x.lang]+'">'),
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="'+esc(seo.title)+'">',
    '<meta name="twitter:description" content="'+esc(seo.answer)+'">',
    '<meta name="twitter:image" content="'+image+'">',
    '<script type="application/ld+json">'+ldJson(structured)+'</script>'
  ].join('\n');
  const links=slugs.map(key=>'<a href="'+key+'/">'+esc(labels[key])+'</a>').join('');
  const head='<div class="welcome">';
  if(!html.includes(head)||html.includes('class="iq-directory"'))throw Error('Missing or duplicate IQ welcome screen for '+L.lang);
  const menu='<nav class="iq-directory" aria-label="'+esc(label)+'"><a href="../">'+esc(L.ui['nav.home'])+'</a>'+
    '<details class="navmenu iq-menu"><summary>'+esc(label)+'</summary><div class="navdrop">'+links+'</div></details></nav>';
  const switcher='<details class="iq-langs"><summary>'+esc(L.ui.langLabel)+' · '+esc(L.name)+'</summary><div>'+
    locales.map(x=>'<a href="'+urlOf(x.lang)+prefix+'" lang="'+lang(x)+'" hreflang="'+lang(x)+'" dir="'+x.dir+'"'+
      (x.lang===L.lang?' aria-current="page"':'')+'>'+esc(x.name)+'</a>').join('')+'</div></details>';
  const catalog=topics.map(key=>'<a class="topic" href="'+key+'/"><strong>'+esc(labels[key])+'</strong></a>').join('');
  const more='<footer class="iq-more"><div><a href="../tests/">'+esc(L.ui['nav.tests'])+'</a>'+
    ['results','report','faq'].map(key=>'<a href="'+key+'/">'+esc(labels[key])+'</a>').join('')+
    '<a href="../help/">'+esc(L.ui['nav.help'])+'</a><a href="../contact/">'+esc(L.ui['nav.contact'])+'</a></div>'+socialLinks(L.lang).html+switcher+'</footer>';
  const style=`<style>
.iq-more{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;align-items:start;font-size:14px;margin:18px 6px 0;padding-top:12px;border-top:1px solid var(--line);line-height:1.55}
.iq-more .iq-langs{grid-column:1/-1}
.iq-more div{display:flex;flex-wrap:wrap;column-gap:18px}
.iq-more a,.welcome .catalog a{color:inherit;text-underline-offset:4px;text-decoration-color:var(--line)}
.iq-more a,.iq-more summary{display:inline-block;padding-block:8px}
.iq-more summary{display:list-item;cursor:pointer}
.iq-more a[aria-current]{font-weight:700}
.welcome :is(.iq-more,.catalog) a:hover{text-decoration-color:currentColor}
main .welcome .iq-summary{margin:16px 0;line-height:1.5;font-size:16px}
main .welcome .startRow + .iq-topics{padding-top:22px}
.welcome .catalog a{min-height:29px}
.welcome h1,.welcome a{overflow-wrap:anywhere}
.iq-directory{display:flex;align-items:center;gap:1.2em;margin:0 6px 14px;font-size:15px;position:relative}
.iq-directory a,.iq-directory summary{display:block;color:var(--ink);cursor:pointer;text-decoration:none;padding-block:9px}
.iq-directory summary{list-style:none;font-weight:600}.iq-directory summary::-webkit-details-marker{display:none}
.iq-directory summary::after{content:"";display:inline-block;margin-inline-start:9px;width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-3px) rotate(45deg)}
.iq-directory [open] summary::after{transform:rotate(225deg)}
.iq-directory .navdrop{position:absolute;inset-inline-start:0;top:100%;width:min(330px,100%);max-height:60vh;overflow:auto;padding:8px;z-index:5;background:var(--paper);border:1px solid var(--line);border-radius:14px;box-shadow:0 10px 24px #17223c20}
.iq-directory .navdrop a{padding:10px;border-radius:8px}.iq-directory a:is(:hover,:focus-visible){background:var(--tone)}
</style>`;
  const events=`<script>
document.addEventListener('keydown', function(e) {
  const d=document.querySelector('.iq-directory details[open]');
  if(d&&e.key==='Escape'){e.preventDefault();d.open=false;d.querySelector('summary').focus()}
});
document.addEventListener('click', function(e) {
  const d=document.querySelector('.iq-directory details[open]');
  if(d&&!d.contains(e.target))d.open=false;
});
</script>`;
  return html
    .replace(/<meta name="robots"[^>]+>/,'<meta name="robots" content="index, follow, max-image-preview:large">')
    .replace(/<title>.*?<\/title>/,()=>'<title>'+esc(seo.title)+'</title>')
    .replace(/<meta name="description"[^>]+>/,()=>'<meta name="description" content="'+esc(seo.answer)+'">')
    .replace('</head>',()=>headTags+'\n'+style+events+'</head>')
    .replace(head,()=>head+menu)
    .replace(/<h1>.*?<\/h1>/,()=>'<h1>'+esc(seo.h1)+'</h1>')
    .replace('<div class="iq-summary"></div>',()=>'<div class="iq-summary">'+esc(seo.answer)+'</div>')
    .replace('<div class="catalog"></div>',()=>'<h2 class="iq-topics">'+esc(labels.try)+'</h2><div class="catalog">'+catalog+'</div>'+more)
    .replace('</head>','<noscript><style>.welcome .known,.welcome .startRow{display:none!important}</style></noscript></head>');
}

// These illustrations are independent examples, unrelated to the scored item bank.
function figure(slug,alt,after=false) {
  const cells=[];
  for(let i=0;i<9;i++) {
    const x=i%3*60+30,y=Math.floor(i/3)*60+30;
    const block=slug==='spatial', occupied=(after?[0,1,2,5]:[0,1,3,6]).includes(i);
    cells.push('<rect x="'+(x-27)+'" y="'+(y-27)+'" width="54" height="54" rx="8" fill="'+(block&&occupied?'currentColor':'var(--surface)')+'"/>');
    if(block){
      if(i===(after?5:1))cells.push('<circle cx="'+x+'" cy="'+y+'" r="7" fill="var(--surface)"/>');
      continue;
    }
    const type=(Math.floor(i/3)+i%3)%3;
    const shape=['<circle r="16"/>','<path d="M0 -18 L18 14 H-18 Z"/>','<rect x="-15" y="-15" width="30" height="30"/>'][type];
    const item=i===8?'<text y="9" text-anchor="middle" font-size="26" fill="currentColor" stroke="none">?</text>':shape;
    cells.push('<g transform="translate('+x+' '+y+')" stroke="currentColor" stroke-width="3" stroke-linejoin="round" fill="'+(i%2?'none':'currentColor')+'">'+item+'</g>');
  }
  return '<svg class="iq-grid" dir="ltr" role="img" aria-label="'+alt+'" viewBox="0 0 180 180">'+cells.join('')+'</svg>';
}
const sliderJs=`(function(){
 const input=document.getElementById('iq-count'), equation=document.getElementById('iq-equation');
 function update(){const n=Number(input.value);equation.textContent='40 + 5 × '+n+' = '+(40+5*n)}
 input.addEventListener('input',update);update();
})();`;
const references = {
  what:[['https://dictionary.apa.org/iq','APA Dictionary of Psychology · IQ'],['https://members.intestcom.org/files/guideline_test_adaptation_2ed.pdf','International Test Commission · Guidelines for Translating and Adapting Tests (PDF)']],
  results:[['https://dictionary.apa.org/iq','APA Dictionary of Psychology · IQ'],['https://dictionary.apa.org/deviation-iq','APA Dictionary of Psychology · Deviation IQ']],
  practice:[['https://doi.org/10.1016/j.intell.2018.01.003','Scharfen, Peters & Holling (2018) · Retest effects in cognitive ability tests']],
  faq:[['https://dictionary.apa.org/iq','APA Dictionary of Psychology · IQ'],['https://members.intestcom.org/files/guideline_test_adaptation_2ed.pdf','International Test Commission · Guidelines for Translating and Adapting Tests (PDF)']]
};
function pages(L,esc,siteUrl,base){
  const {d,labels:t,sale}=data(L), iq=L.content.tests.iq;
  const p=s=>'<p>'+esc(s)+'</p>', h=s=>'<h2>'+esc(s)+'</h2>';
  const button='<a class="btn" href="../" data-goal="iq-article-start">'+esc(iq.button)+'</a>';
  const disclosure=(summary,inside)=>'<details><summary>'+esc(summary)+'</summary>'+inside+'</details>';
  const series=s=>'<p class="iq-series" dir="ltr">'+s+'</p>';
  const link=k=>'<a href="../'+k+'/">'+esc(t[k])+'</a>';
  const files=['src/iq-pilot/guide.js','src/iq-pilot/guide.css'];
  return slugs.map(key=>{
    const a=d[key],{title,answer}=d.seo[key],url=base+route(key);
    const article=key!=='faq'&&key!=='report';
    const application={'@id':url+'#'+(article?'article':'page'),isAccessibleForFree:true,
      about:{'@type':'WebApplication','@id':base+prefix+'#test',name:iq.name,url:base+prefix}};
    if(article)Object.assign(application,{headline:a.title,mainEntityOfPage:url});
    if(references[key])application.citation=references[key].map(([href])=>href);
    let body='',pageJs='';
    if(topics.includes(key)){
      let task='',solution='';
      if(key==='patterns')task=figure(key,esc(a.alt));
      if(key==='spatial'){
        task='<figure><figcaption>'+esc(t.before)+'</figcaption>'+figure(key,esc(a.alt))+'</figure>';
        solution='<figure><figcaption>'+esc(t.after)+'</figcaption>'+figure(key,esc(a.final),true)+'</figure>';
      }
      if(key==='numbers')task=series('4, 7, 13, 22, 34, ?, 67');
      if(key==='verbal'){
        const pair=(x,y)=>'<div class="iq-pair"><b>'+esc(x)+'</b><span aria-hidden="true">'+(L.dir==='rtl'?'←':'→')+'</span><b>'+esc(y)+'</b></div>';
        task=pair(a.from,a.to)+pair(a.tool,'?')+'<ul class="iq-options">'+[a.x,a.y,a.z].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
      }
      body=p(a.method)+'<section class="iq-task" id="example">'+h(t.try)+p(a.prompt)+task+
        disclosure(t.reveal,solution+p(a.answer))+'</section>'+h(t.check)+p(a.tip);
    } else if(key==='faq'){
      const questions=d.seo.questions.concat(a.items);
      body='<div class="iq-faq">'+questions.map((x,i)=>'<details id="question-'+(i+1)+'"><summary>'+esc(x.q)+'</summary>'+p(x.a)+'</details>').join('')+'</div>';
      application.mainEntity=questions.map((x,i)=>({'@type':'Question','@id':url+'#question-'+(i+1),name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}));
    } else if(key==='report'){
      body=h(t.free)+p(a.free)+h(t.paid)+p(a.paid)+p(a.example)+h(a.heading)+p(a.step)+
        '<section class="iq-task"><a href="../example.pdf" data-goal="iq-report-example">'+esc(sale.preview)+'</a>'+
        p(sale.once)+p(sale.deadline)+'</section>';
    } else {
      if(key==='results'){
        body='<div class="iq-task"><label for="iq-count">'+esc(t.correct)+' / 24</label>'+
          '<input dir="ltr" type="range" min="0" max="24" value="17" id="iq-count">'+
          '<output class="iq-series" dir="ltr" for="iq-count" id="iq-equation">40 + 5 × 17 = 125</output></div>';
        pageJs=sliderJs;
      }
      body+=h(a.first)+p(a.p);
      if(key==='results'){
        const rows=[0,6,12,17,20,24].map(n=>'<tr><th scope="row">'+n+'</th><td>'+(40+5*n)+'</td></tr>');
        body+='<table id="score-table"><caption>'+esc(d.seo.table)+'</caption><thead><tr><th scope="col">'+esc(t.correct)+
          '</th><th scope="col">'+esc(d.seo.points)+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
      }
      body+=h(a.second)+p(a.q)+h(a.third)+p(a.r);
      if(key==='practice')body+='<section class="iq-task" id="example">'+h(t.try)+p(a.challenge)+series('5, 9, 17, 29, 45, ?, ?')+disclosure(t.reveal,p(a.answer))+'</section>';
    }
    if(references[key])body+='<section id="references" class="iq-sources">'+h(t.sources)+'<ul>'+references[key].map(([url,name])=>'<li><a href="'+url+'"><bdi lang="en">'+esc(name)+'</bdi></a></li>').join('')+'</ul></section>';
    const related='<section class="iq-related">'+h(t.related)+'<div>'+slugs.filter(k=>k!==key).map(link).join('')+'</div></section>';
    const byline='<p class="iq-credit"><a href="../../about/" rel="author">DISC Test · '+esc(L.ui['nav.about'])+'</a></p>';
    const lead=['what','practice','verbal'].includes(key)?p(a.lead):'';
    return [route(key),{title,description:answer,navKey:'iq:'+key,article,files,css,pageJs,application,
      ldType:key==='faq'?'FAQPage':undefined,ogImage:cover(siteUrl,L.lang),
      crumbs:[{name:L.ui['nav.tests'],href:'../../tests/',sub:'tests/'},{name:iq.name,href:'../',sub:prefix},{name:t[key]}],
      content:'<article class="iq-guide"><div class="eyebrow">'+esc(iq.name)+'</div><h1>'+esc(a.title)+'</h1><p class="lead" id="summary">'+esc(answer)+'</p>'+lead+body+byline+
        '<p class="iq-start">'+button+'</p>'+related+'</article>'}];
  });
}
module.exports={prefix,slugs,nav,pages,welcome};
