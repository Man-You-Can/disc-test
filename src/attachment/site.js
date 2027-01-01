'use strict';
const fs=require('node:fs'),path=require('node:path');
const core=require('./model'),interpret=require('./interpret');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').trim();
const literal=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const pathName='attachment/';
const data=lang=>require('./lang/'+lang+'.json');
const ids=['LL','HL','LH','HH'];
const route=(key='')=>pathName+(key?key+'/':'');
function nav(L,start){
 const {ui:t,names}=data(L.lang);
 return [['nav.attachment',pathName,start],['att:pdf',route('pdf'),t.pdfTest],['att:what',route('what'),t.what],
  ['att:profiles',route('profiles'),t.nine],...ids.map((k,i)=>['att:'+k,route('profiles')+'#'+k,names[2+i]]),
  ['att:results',route('results'),t.method],['att:report',route('report'),t.book+' · PDF'],['att:faq',route('faq'),t.faq]];
}
function catalog(L){
 const a=data(L.lang),u=a.ui,c=L.content.careerTest.catalog;
 return {test:'attachment',name:a.names[1],text:u.lead,facts:[u.facts,c.facts.at(-1)],button:c.button,more:c.more};
}
// Render inside the start screen so the link disappears during the test and on results.
function recommendation(L,esc,base,goal='test-attachment'){
 const {ui:t,names}=data(L.lang);
 return `<aside class="attachment-card no-print">
  <a href="${base}${pathName}" data-goal="${goal}">
    <strong>${esc(names[1])}</strong>
    <span>${esc(t.lead)}</span><small>${esc(t.facts)}</small>
    <span class="more">${esc(t.start)} <span aria-hidden="true">${L.dir==='rtl'?'←':'→'}</span></span>
  </a></aside>`;
}
function pages(L,esc,cfg,form,dir){
 const d=data(L.lang),t=d.ui,C=L.content.careerTest,r=C.report;
 const name=d.names[1],art=read('birds.svg'),link=(path,v)=>`<a href="${path}">${esc(v)}</a>`;
 const faq=[1,2,3].map(n=>`<details><summary>${esc(t['q'+n])}</summary><p>${esc(t['a'+n])}</p></details>`).join('');
 const cta=`<p><a class="btn" href="../" data-goal="attachment-article-start">${esc(t.start)}</a></p>`;
 const report=`<h2>${esc(t.book)}</h2><p>${esc(t.pitch)}</p><p>${link('../example.pdf',t.preview+' · PDF')}</p>`;
 const crumbs=[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name}];
 // Shared checkout labels are fallbacks. Attachment has its own instructions and errors.
 const {orderTotal=r.orderTotal,orderTitle=r.orderTitle,...overrides}=d.checkout;
 const labels={...C.checkout,...overrides,t36:t.optional,t39:t.consent,consentLink:L.ui['pd.consentLink'],t46:t.book,t50:''};
 const payment={...cfg,labels,regularLabel:r.regularLabel,total:orderTotal,buy:r.buy,orderTitle};
 const video=require('../test-video/attachment')(L.lang);
 const landing=`<div id="at"><section id="at-intro"><div class="at-hero at-card">
  <div><div class="at-tag">${esc(name)}</div><h1>${esc(t.headline)}</h1><p>${esc(t.lead)}</p>
  <div class="at-hint">${esc(t.facts)}</div>
  <p class="at-hint">${esc(t.intro)}</p>
  <button class="at-primary" id="at-start" disabled>${esc(t.start)}</button><noscript>${esc(d.nojs)}</noscript></div>
  <div class="at-art">${art}</div></div>
  ${require('../test-guide').preview(L,'attachment',esc)}
  ${video.html}
  <div class="at-text"><h2>${esc(t.what)}</h2><p>${esc(t.about)}</p>
  ${require('../test-guide').method(L,'attachment',esc)}
  <p>${esc(t.private)}</p><p class="at-links">${nav(L,'').filter(([key])=>['att:pdf','att:profiles','att:results','att:report'].includes(key)).map(x=>link(x[1].slice(pathName.length),x[2])).join('')}</p>
  <h2>${esc(t.faq)}</h2>${faq}</div></section>
  <div id="at-screen" class="ym-hide-content ym-disable-keys" hidden></div></div>`;
 const reading=require('./reading.'+L.lang+'.json');
 const {evidence,reflections,checkout,...screen}=d;
 screen.reading=reading;
 screen.phrases=reflections.map(r=>r.phrase);
 const files=['reading.'+L.lang+'.json','site.js','site.css','model.js','interpret.js','live.js','checkout.js','birds.svg','lang/'+L.lang+'.json'].map(x=>'src/attachment/'+x);
 const result=[[pathName,{navKey:'nav.attachment',noDate:true,ldType:'WebApplication',title:t.title,description:t.lead,
  application:{applicationCategory:'EducationalApplication',operatingSystem:'Web',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:payment.currency}},
  crumbs,files:[...files,...video.files],privateInputs:true,disableClickmap:true,freeTest:true,testCopy:literal(screen),
  footer:t.facts,privacy:t.pilot,content:landing,css:read('site.css')+video.css,
  pageJs:`;(${read('live.js')})(${literal(screen)},(${core.toString()})(),${interpret.toString()},${read('checkout.js')},${literal(payment)});`+video.js}]];
 const extra=(key,title,desc,body,more={})=>{
   result.push([route(key),{navKey:'att:'+key,footer:t.facts,title:title+' · '+d.names[0],description:desc,noDate:true,files,
     crumbs:[{name:L.ui['nav.tests'],href:'../../tests/',sub:'tests/'},{name,href:'../',sub:pathName},{name:title}],
     content:`<h1>${esc(title)}</h1>${body}${cta}`,...more}]);
 };
 const para=(...list)=>list.map(x=>`<p>${esc(x)}</p>`).join('');
 extra('pdf',t.pdfTest+' · '+name,t.intro,para(t.facts)+form.html+para(t.intro,t.prompt,t.pilot),
     {privateInputs:true,disableClickmap:true,css:form.css,pageJs:form.js});
 extra('what',t.what,t.about,para(t.about,t.intro)+`<h2>${esc(t.aboutProfile)}</h2>`+para(t.zones,t.limit,t.pilot)+link('../profiles/',t.nine));
 extra('profiles',t.nine,t.zones,para(t.zones,t.pilot)+require('../test-guide').practical(L,'attachment','profiles',esc)+Object.entries(d.profiles).map(([id,a])=>
    `<section id="${id}"><h2>${esc(a.title)}</h2>${para(a.summary,a.example)}<h3>${esc(t.today)}</h3>${para(a.practice,a.phrase)}</section>`).join(''));
 extra('results',t.method,t.limit,para(t.limit,t.zones)+`<h2>${esc(t.why)}</h2>`+para(t.calc,t.nearGuide,t.pilot)+link('../profiles/',t.nine));
 extra('report',t.extended+' · '+name,t.pitch,report+para(t.orderInfo,t.focus,t.terms,t.pilot)+link('../../services/',L.ui['nav.services']));
 extra('faq',t.faq+' · '+name,t.a3,faq+para(t.private,t.pilot,t.safe)+link('../results/',t.method));
 fs.mkdirSync(dir,{recursive:true});
 fs.copyFileSync(path.join(__dirname,'../test-video',video.poster),path.join(dir,video.poster));
 fs.copyFileSync(path.join(__dirname,'sample',L.lang,'example.pdf'),path.join(dir,'example.pdf'));
 return result;
}
module.exports={data,nav,pages,catalog,recommendation};
