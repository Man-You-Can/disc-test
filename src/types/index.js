'use strict';
const fs=require('node:fs'),path=require('node:path');
const prefix='personality-types/';
const source=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const read=lang=>require('./lang/'+lang+'.json');
const safe=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const price=(l,n,c)=>new Intl.NumberFormat(l,{style:'currency',currency:c,minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
// Enneagram and Socionics use their own stable set of shared labels.
const sharedRead=lang=>require('./shared-labels.json')[lang];
function sharedProduct(lang,regular) {
  const copy=require('../eq/product').sharedProduct(lang),d=sharedRead(lang);
  const {currency,mail,privacy,terms,shipping,pay,bademail,blocked,pending,reprice,retry,order,checking,status,confirmed,sent,creating,get,failed,refund,wait,resumePay,other,support,deadline}=copy;
  const retention=lang==='ar'?copy.retention.replace('الثلاثين','العشرين'):copy.retention.replace('30','20');
  const returns=copy.returns.replaceAll('EQ-','TY-').replace('отчёту EQ','отчёту о личности');
  return {lang,discount:d.discount,currency,mail,privacy,terms,shipping,pay,bademail,blocked,pending,reprice,retry,order,checking,status,confirmed,sent,creating,get,failed,refund,wait,resumePay,other,support,deadline,retention,returns,
    regular,once:copy.once.replace(copy.price,'{price}'),consent:d.extra[8],title:d.ui[11]};
}
const shared={read:sharedRead,product:sharedProduct,price};
function product(lang,regular) {
  const d=read(lang);
  return {...sharedProduct(lang,regular),...require('./wording.json')[lang],
    discount:require('./notices.json')[lang][0],consent:d.extra[8],title:d.ui[11]};
}
function card(L){
 const {ui}=read(L.lang);
 return {test:'types',name:ui[0],text:ui[1],facts:[ui[2],ui[3],require('../eq').read(L).free],button:require('../eq').read(L).start,more:ui[10]};
}
function catalog(L,t){
 const a=card(L), [question,result]=require('./guide.json')[L.lang], title=t.title.replace('7','8');
 const lead=t.lead.replace('السبعة','الثمانية').replace('All seven','All eight').replace('siedmiu','ośmiu').replace('Yedi','Sekiz').replace('Ketujuh','Kedelapan').replace(/\b7\b/g,'8');
 return {...t,lead,title,h1:title,description:lead+' '+a.name+'.',items:t.items.concat(a),
   guide:{...t.guide,questions:{...t.guide.questions,types:{question,result}}}};
}
function nav(L,start){
 const u=read(L.lang).ui;
 return ['types',u[0],[['types',prefix,start],['types:method',prefix+'#method',u[10]],['types:report',prefix+'#report',u[11]]],' types-menu'];
}
const sample=lang=>'profile-example-'+lang+'.pdf';
function page(L,e,regular,endpoint){
 const lang=L.lang,d=read(lang),{ui:u,labels,extra:x}=d,a=card(L),p=product(lang,regular);
 const art=source('profile.svg'),model=source('model.js').split('if(typeof module')[0];
 const pageJs='(function(){\n'+model+'\n'+source('checkout.js')+'\n'+source('run.js')+'\nrun('+safe({...d,letters:require('../result-copy')(lang).letters,start:a.button,product:p,endpoint,sample:sample(lang)})+');\n})();';
 const link='<a href="'+sample(lang)+'" target="_blank" rel="noopener">'+e(x[18])+' ↗</a>';
 return {title:u[0]+' · '+u[3]+' · DISC Test',description:u[1],navKey:'types',
   crumbs:[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name:u[0],sub:prefix}],
   footer:u[2]+' · '+u[3],privacy:require('./notices.json')[lang][1],privateInputs:true,freeTest:true,noDate:true,disableClickmap:true,css:source('style.css'),pageJs,
   files:['notices.json','wording.json','index.js','style.css','profile.svg','model.js','checkout.js','run.js','lang/'+lang+'.json'].map(s=>'src/types/'+s),
   ldType:'WebApplication',application:{applicationCategory:'EducationalApplication',operatingSystem:'Any',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:p.currency}},
   content:'<article id="types"><section id="ty-order" class="ty-panel ym-hide-content" data-nosnippet hidden></section>'+
     '<div id="ty-welcome"><div class="ty-intro"><div><div class="eyebrow">'+e(a.facts[2])+'</div><h1>'+e(u[0])+'</h1></div>'+art+'</div>'+
     '<p class="lead">'+e(u[1])+'</p><p class="ty-facts">'+e(u[2])+' · '+e(u[3])+'</p>'+
     '<div class="ty-actions"><button type="button" class="btn" id="ty-start">'+e(a.button)+'</button><button type="button" class="ty-plain" id="ty-continue" hidden>'+e(d.end[12])+'</button></div>'+
     '<section id="method"><h2>'+e(u[10])+'</h2><p>'+e(x[0])+'</p>'+
     '<div class="ty-preview">'+[0,2,4,6].map((k,i)=>'<div style="--i:'+i+'"><strong>'+e(labels[k])+'</strong><span>↔</span><strong>'+e(labels[k+1])+'</strong></div>').join('')+'</div><p>'+e(x[1])+' '+e(x[6])+'</p></section>'+
     '<section class="ty-panel" id="report"><h2>'+e(u[11])+'</h2><p>'+e(x[9])+'</p><p>'+e(x[7])+' · <bdi>'+e(price(lang,regular,p.currency))+'</bdi></p>'+link+'</section></div>'+
     '<div id="ty-run" data-nosnippet class="ym-hide-content" hidden></div><section id="ty-buy" data-nosnippet class="ty-panel ym-hide-content" hidden></section></article>'};
}
function docs(dir,l,n,e) {
 const d=read(l),p=product(l,n),detail=[d.extra[9],p.once.replace('{price}',price(l,n,p.currency)),p.deadline];
 fs.copyFileSync(path.join(__dirname,'samples',sample(l)),path.join(dir,prefix,sample(l)));
 for(const [sub,lines] of Object.entries({services:[d.extra[9],p.deadline],offer:[...detail,p.returns],privacy:[p.retention,p.deadline],consent:[p.consent,p.retention],refund:[p.returns]})){
   const f=path.join(dir,sub,'index.html'),old=fs.readFileSync(f,'utf8');
   const block='<section id="types"><h2>'+e(d.ui[0])+' · '+e(p.title)+'</h2>'+lines.map(s=>'<p>'+e(s)+'</p>').join('')+
    (sub==='services'?'<p><a href="../'+prefix+'">'+e(d.ui[0])+'</a> · <a href="../'+prefix+sample(l)+'">'+e(d.extra[18])+'</a></p>':'')+'</section>';
   if(!old.includes('</main>'))throw Error(f);
   fs.writeFileSync(f,old.replace('</main>',()=>block+'</main>'));
 }
}
function descriptor(lang){
 const {ui,labels,names,extra,summary}=read(lang);
 return {kind:'types',name:ui[0],max:5,labels:labels.filter((_,i)=>i%2),poles:labels,names,summary,note:extra[6],close:extra[1]};
}
module.exports={shared,descriptor,prefix,read,card,nav,page,catalog,docs,price,product};
