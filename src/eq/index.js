'use strict';
// Self-contained section using the site's standard navigation, content pages and language menu.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {product}=require('./product');
const prefix='emotional-intelligence/';
const topics=['self-awareness','pause','assumptions','support','feelings'];
const slugs=['what',...topics,'results','practice','report','faq'];
const references=[
 ['APA Dictionary of Psychology — Emotional intelligence','https://dictionary.apa.org/emotional-intelligence'],
 ['John D. Mayer (2004). What is Emotional Intelligence? University of New Hampshire','https://scholars.unh.edu/personality_lab/8/']
];
const route=k=>prefix+(k?k+'/':'');
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const css=source('guide.css'), portrait=source('portrait.svg');
const keyOf=k=>k?'eq:'+k:'eq';
const memo=new Map();
function read(L){
 if(memo.has(L.lang))return memo.get(L.lang);
 const rows=source('copy/'+L.lang+'.txt').trim().split(/\r?\n/).map(x=>x.split('|').map(v=>v.trim()));
 assert.deepEqual(rows.map(r=>r.length),[15,1,1,1,6,6,6,6,6,3,3,3,2,2,2,2,2,2],L.lang);
 assert.ok(rows.every(r=>r.every(Boolean)),L.lang);
 const [name,title,what,week,example,reply,day,explore,scale,eqFree,catalog,lead,reportQuestion,pickQuestion,pickResult]=rows[0];
 const test=require('./data/'+L.lang+'.json');
 test.ui.privacy=product(L.lang).retention;
 const ui=test.ui, meta=test.meta;
 const shared=require('./shared-labels.json')[L.lang].guide;
 const labels={...shared,what,...Object.fromEntries(topics.map((k,i)=>[k,test.topics[i]]))};
 if(L.lang==='en')labels.results='Understanding your results';
 labels.try=({ru:'Попробуйте сами',en:'Try it yourself',es:'Pruébalo',pt:'Experimente',fr:'À vous de jouer',de:'Probieren Sie es aus',ja:'練習してみましょう',ar:'جرّب بنفسك',pl:'Proste ćwiczenie',id:'Coba sendiri',zh:'自己试一试','zh-hant':'自己試一試',tr:'Siz de deneyin'})[L.lang];
 const start=L.content.bigfive.nav.find(it=>!it.slug).label;
 // Other tests still use start and free for their catalogue cards.
 const eqStart=L.lang==='ja'?'テストを始める':start;
 const free=L.lang==='id'?'Gratis tanpa daftar':eqFree;
 const all={eqStart,eqFree,name,title,what,week,example,reply,day,explore,scale,free,catalog,lead,reportQuestion,pickQuestion,pickResult,labels,test,ui,meta,start,
   intro:rows[1][0],definition:rows[2][0],story:rows[3][0],chapters:rows.slice(4,9),result:rows[9],practice:rows[10],report:rows[11],faq:rows.slice(12)};
 memo.set(L.lang,all);return all;
}
function nav(L,start){
 const a=read(L);
 return [['eq',prefix,start],...slugs.map(k=>[keyOf(k),route(k),a.labels[k]])];
}
function card(L){
 const a=read(L);
 return {test:'eq',name:a.title,text:a.intro,facts:[a.ui.minutes,a.ui.items,a.eqFree],button:a.eqStart,more:a.what};
}
function catalog(L,t){
 const a=read(L);
 return {...t,h1:a.catalog,title:a.catalog,lead:a.lead,description:a.lead+' '+a.title+'.',items:t.items.concat(card(L)),
  guide:{...t.guide,questions:{...t.guide.questions,eq:{question:a.pickQuestion,result:a.pickResult}}}};
}
const paper=(L,paid)=>'eq-'+(paid?'full':'free')+'-'+L.lang+(paid?'-v2':'')+'.pdf';
function samples(L,out){
 fs.mkdirSync(out,{recursive:true});
 for(const name of [paper(L,false),paper(L,true),...(L.lang==='ar'?['journal.html']:[])])
   fs.copyFileSync(path.join(__dirname,'samples',name),path.join(out,name));
}
function client(a,lang){
 const formCSS=(source('common.css').replace(':root',':host')+source('test.css')+source('runner.css'))
  .replaceAll('body{',':host{').replaceAll('body:lang',':host:lang');
 const script=source('test.js').replaceAll('document.querySelector','root.querySelector')
   .replace('document.addEventListener','root.addEventListener')
   .replace("root.querySelector('footer').hidden=mode==='test'&&step!==0;", "document.getElementById('eq-examples').hidden=mode==='test';offer(mode,demo,answers);")
   .replace('window.scrollTo(0,0)',"if(mode!=='test')host.scrollIntoView({block:'start'})");
 const markup='<style>'+formCSS+'</style><header><span>EQ</span><button type="button" data-act="demo"></button></header><main tabindex="-1"></main><template>'+portrait+'</template>';
 const local=x=>JSON.stringify(x).replaceAll('<','\\u003c');
 return `(function(){
 const host=document.getElementById('eq-runner'),root=host.attachShadow({mode:'open'}),intro=document.getElementById('eq-welcome');
 const DATA=${local({...a.test,eqFree:require('../result-copy')(lang).eqFree})};
 ${source('checkout.js')}
 const offer=checkout(${local(product(lang))},${local(a.report[1])});
 let ready=false;
 function start(example=false){
  intro.hidden=true;host.hidden=false;
  if(!ready){ready=true;root.innerHTML=${local(markup)};${script}
  }else host.scrollIntoView({block:'start'});
 }
 document.getElementById('eq-start').addEventListener('click',()=>start());
 document.getElementById('eq-sample').addEventListener('click',()=>{start(true);const demo=root.querySelector('header button');if(demo.dataset.act==='demo')demo.click()});
 })();`;
}
// Calculate the illustration from the actual demo answers, never from a visitor.
function exampleCounts(test){
 const counts=test.topics.map((_,topic)=>{
  const answers=test.items.flatMap(([id],i)=>id===topic?[test.sample[i]]:[]);
  assert.equal(answers.length,4);
  return answers.filter(n=>n>=3).length;
 });
 assert.equal(counts[3],4,'Check support example in content.eqSearch.example');
 return counts;
}
function pages(L,esc,base){
 const a=read(L),{labels:t,ui:u,meta:m,test:d}=a;
 const search=L.content.eqSearch,sale=product(L.lang);
 const ogImage=new URL('/og/eq/'+L.lang+'.png',base).href;
 const app={'@type':'WebApplication','@id':base+prefix+'#test',name:a.title,url:base+prefix};
 const forward=L.dir==='rtl'?'←':'→';
 const txt=s=>esc(s);
 const p=s=>'<p>'+txt(s)+'</p>',h=s=>'<h2>'+txt(s)+'</h2>';
 const disclosure=(q,html,attr='')=>'<details'+attr+'><summary>'+txt(q)+'</summary>'+html+'</details>';
 const card=(title,body,className='')=>'<section class="eq-panel '+className+'">'+h(title)+body+'</section>';
 const action='<a class="btn" href="../">'+txt(a.eqStart)+' <span aria-hidden="true">'+forward+'</span></a>';
 const topicLabels=d.topics;
 const dayName=n=>['zh','zh-hant'].includes(L.lang)?'第'+n+'天':L.lang==='ja'?n+'日目':L.lang==='tr'?n+'. gün':a.day+' '+n;
 const strip=all=>'<div class="eq-tiles">'+all.map(k=>'<a href="'+k+'/"><span>'+txt(t[k])+'</span><span aria-hidden="true">'+forward+'</span></a>').join('')+'</div>';
 const day=(i,s)=>'<div class="eq-step"><b>'+txt(dayName(i))+'</b>'+p(s)+'</div>';
 const samplesBox=rel=>{
  const docs=[false,true].map(paid=>'<a class="eq-doc" href="'+rel+paper(L,paid)+'" target="_blank" rel="noopener"><span>'+txt(m[paid?6:5])+'</span><bdi>PDF · '+(paid?'16':'1')+'</bdi></a>').join('');
  const journal=L.lang==='ar'?'<a class="eq-doc" href="'+rel+'journal.html">تعبئة صفحة الملاحظات في المتصفح</a>':'';
  return card(u.reports+' · '+m[1],p(u.explain)+docs+journal);
 };
 const fields=['what','results','practice','report','faq'];
 const faq=a.faq.map(([q,r],i)=>[q,i===5?sale.retention:r]).concat([
  [a.what,a.definition],[a.reportQuestion,a.report[1]+' '+u.explain],[search.cost.question,search.cost.answer+' '+sale.once]
 ]);
 return ['',...slugs].map(k=>{
  const idx=topics.indexOf(k),root=!k,rel=root?'':'../',url=base+route(k);
  const {title,description}=search[k||'test'];
  let lead=description,body='',pageJs='',extra={};
  if(root){
   const scales='<dl class="eq-profile">'+exampleCounts(d).map((count,i)=>
    '<div><dt><a href="'+topics[i]+'/">'+txt(topicLabels[i])+'</a></dt><dd><bdi dir="ltr">'+count+' / 4</bdi></dd></div>').join('')+'</dl>';
   const example=card(search.example.question,scales+p(search.example.answer)+'<a href="results/">'+txt(a.scale)+' '+forward+'</a>','eq-faint');
   body='<section class="eq-panel" id="eq-order" data-nosnippet hidden></section><div id="eq-welcome"><div class="eq-intro"><div><div class="eyebrow">'+txt(m[4])+'</div><h1>'+txt(a.title)+'</h1></div>'+portrait+'</div>'+
    '<p class="lead" id="summary">'+txt(a.intro)+'</p><ul class="eq-facts">'+[u.minutes,u.items,a.eqFree].map(x=>'<li>'+txt(x)+'</li>').join('')+'</ul>'+
    '<div class="eq-actions"><button class="btn" type="button" id="eq-start">'+txt(a.eqStart)+' '+forward+'</button><button type="button" id="eq-sample">'+txt(u.demo)+'</button></div>'+
    '<p class="eq-small">'+txt(u.privacy)+'</p>'+h(u.how)+p(a.faq[0][1])+p(u.how1)+p(u.how2)+example+
    h(search.cost.question)+p(search.cost.answer)+'<a href="report/">'+txt(a.reportQuestion)+' '+forward+'</a></div>'+
    '<div id="eq-runner" data-nosnippet hidden></div><section class="eq-panel" id="eq-buy" data-nosnippet hidden></section><div id="eq-examples" hidden>'+samplesBox(rel)+'</div>'+
    h(t.related)+strip(fields);
   pageJs=client(a,L.lang);
   extra={ldType:'WebApplication',application:{...app,applicationCategory:'EducationalApplication',operatingSystem:'Any',
    isAccessibleForFree:true,offers:{'@type':'Offer',name:a.title,url,price:0,priceCurrency:sale.currency},
    image:ogImage,hasPart:slugs.map(x=>({'@type':'WebPage',name:search[x].title,url:base+route(x)}))}};
  }else if(k==='what'){
   lead=a.definition;
   body=card(a.example,p(a.story))+h(u.how)+p(search.method)+'<ul class="eq-index">'+topics.map((x,j)=>'<li><a href="../'+x+'/">'+txt(topicLabels[j])+'</a>'+p(a.chapters[j][1])+'</li>').join('')+'</ul>'+
    p(a.result[0])+'<a href="../results/">'+txt(a.scale)+' '+forward+'</a>';
   const {question:q,answer,link}=search.compare;
   body+='<section id="eq-vs-iq">'+h(q)+p(answer)+'<a href="../../iq-pilot/">'+txt(link)+' '+forward+'</a></section>';
   body+=h(t.sources)+'<ul>'+references.map(([label,href])=>'<li><a href="'+href+'" lang="en" dir="ltr">'+txt(label)+'</a></li>').join('')+'</ul>';
   extra.application={citation:references.map(([,href])=>href)};
  }else if(idx>=0){
   const [,intro,story,line,caveat,task]=a.chapters[idx];
   lead=intro;
   body=card(a.example,p(story)+disclosure(a.explore,'<div class="eq-hint">'+txt(a.reply)+'</div><blockquote>'+txt(line)+'</blockquote>'+p(caveat),' open'))+
    h(t.try)+p(task)+card(u.yourself,p(d.journals[idx]),'eq-faint');
  }else if(k==='results'){
   lead=a.result[0];
   const start=[3,4,2,3];
   const rows=d.items.filter(([id])=>id===0).map(([,s],j)=>'<label class="eq-item"><span>'+txt(s)+'</span><select>'+d.freq.map((v,i)=>'<option value="'+i+'"'+(i===start[j]?' selected':'')+'>'+txt(v)+'</option>').join('')+'</select></label>').join('');
   body=card(a.scale,p(a.result[1])+'<fieldset id="eq-score"><legend>'+txt(d.topics[0])+'</legend>'+rows+'<div class="eq-total"><strong>'+txt(d.freq[3]+' / '+d.freq[4])+'</strong><span class="eq-bars" aria-hidden="true">'+start.map(n=>'<i'+(n>=3?' class="on"':'')+'></i>').join('')+'</span><output aria-live="polite" dir="ltr">3 / 4</output></div></fieldset>')+p(a.result[2])+h(m[7])+p(a.faq[3][1])+p(a.report[2]);
   pageJs=`(function(){const box=document.querySelector('#eq-score'),bars=box.querySelectorAll('i');box.addEventListener('change',()=>{const n=[...box.querySelectorAll('select')].filter(s=>+s.value>=3).length;box.querySelector('output').textContent=n+' / 4';bars.forEach((b,i)=>b.classList.toggle('on',i<n))})})();`;
  }else if(k==='practice'){
   lead=a.practice[0];
   body=h(a.week)+topics.map((x,i)=>disclosure(dayName(i+1)+' · '+t[x],p(a.chapters[i][5])+p(d.journals[i])+'<a href="../'+x+'/">'+txt(a.chapters[i][0])+' '+forward+'</a>',i===0?' open':'')).join('')+
   day(6,a.practice[1])+day(7,a.practice[2])+card(t.report,p(a.report[1])+'<a href="../report/">'+txt(u.reports)+' '+forward+'</a>');
  }else if(k==='report'){
   body=h(m[5])+p(a.report[0])+h(m[6])+p(a.report[1])+'<p class="eq-price"><strong>'+txt(sale.once)+'</strong></p>'+
    samplesBox(rel)+h(m[7])+p(a.report[2])+
    h(d.planweek[2]+' · '+d.planweek[3])+p(d.planweek[4])+
    d.week.map(([subtitle,task],i)=>disclosure(dayName(i+1)+' · '+subtitle,p(task),i===0?' open':'')).join('')+
    h(d.planmonth[0])+p(d.planmonth[4])+d.month.map(([days,subtitle,intro,task,question])=>disclosure(days+' · '+subtitle,p(task)+p(question))).join('')+card(d.planmonth[5],p(d.planmonth[6]));
  }else{
   body=faq.map(([q,r],i)=>disclosure(q,p(r),' id="question-'+(i+1)+'"'+(i===0?' open':''))).join('');
   extra={ldType:'FAQPage',application:{mainEntity:faq.map(([q,r],i)=>({'@type':'Question','@id':url+'#question-'+(i+1),name:q,acceptedAnswer:{'@type':'Answer',text:r}}))}};
  }
  if(!root)body='<div class="eyebrow">'+txt(a.title)+'</div><h1>'+txt(title)+'</h1><p class="lead" id="summary">'+txt(lead)+'</p>'+body+
    '<div class="eq-actions">'+action+'</div><section class="eq-more">'+h(t.related)+'<div>'+slugs.filter(x=>x!==k).map(x=>'<a href="../'+x+'/">'+txt(t[x])+'</a>').join('')+'</div></section>';
  const crumbs=[{name:L.ui['nav.tests'],href:rel+'../tests/',sub:'tests/'},{name:a.title,href:root?'./':'../',sub:prefix}];
  if(k)crumbs.push({name:t[k],sub:route(k)});
  const article=!root&&!['report','faq'].includes(k);
  if(!root)extra.application={...extra.application,about:app,isAccessibleForFree:true,...(article?{mainEntityOfPage:url,articleSection:m[2]}:{})};
  if(k==='report')extra.application.hasPart=[false,true].map(paid=>({
   '@type':'DigitalDocument',name:u.reports+' · '+m[1]+' · '+m[paid?6:5],encodingFormat:'application/pdf',
   url:base+prefix+paper(L,paid),isAccessibleForFree:true
  }));
  const ogAlt=[a.title,u.items,u.minutes].join(' · ');
  return [route(k),{title,navKey:keyOf(k),description,ogImage,ogAlt,crumbs,article,freeTest:true,noDate:root,disableClickmap:true,css,pageJs,
   files:['src/eq/index.js','src/eq/copy/'+L.lang+'.txt','src/eq/data/'+L.lang+'.json','src/eq/guide.css','src/eq/test.js','src/eq/checkout.js','src/eq/product.js','src/eq/wording.json','src/eq/order-copy.txt'],
   content:'<article class="eq-guide" data-section="'+(k||'test')+'">'+body+'<p class="eq-small"><a href="'+rel+'../about/" rel="author">DISC Test · '+txt(L.ui['nav.about'])+'</a></p></article>',...extra}];
 });
}
module.exports={prefix,slugs,read,nav,pages,card,catalog,samples};
