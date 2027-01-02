'use strict';
const fs=require('node:fs'),path=require('node:path');
const prefix='anxiety/',read=l=>require('./lang/'+l+'.json');
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const safe=obj=>JSON.stringify(obj).replaceAll('<','\\u003c');
const price=require('../types').price;
const wording=require('./wording.json');
function product(l){
 const {amount,book}=read(l),p=require('../enneagram').product(l);
 return {...p,regular:amount,consent:book[2],title:book[0],retention:undefined,returns:p.returns.replace('EN- / ED-','AW-').replace('К отчётам по эннеаграмме','К практикуму'),...wording[l].buy};
}
function card(L){
 const d=read(L.lang),common=require('../eq').read(L);
 return {test:'anxiety',name:d.meta[0]+' GAD-7',text:d.meta[2],facts:[d.meta[3],common.free],button:wording[L.lang].start||common.start,more:d.scale[0]};
}
function catalog(L,t){
 const a=card(L),items=[...t.items,a],guideQuestion=require('./catalog-question.json')[L.lang];
 const total=items.length+(t.iq?1:0);
 const title=t.title.replace(/10|9|8/,String(total)).replace('11つの','11の').replace('11 اختبارات مجانية','11 اختبارًا مجانيًا');
 const lead=t.lead.replace('الاختبارات التسعة','الاختبارات الأحد عشر').replace('All nine','All eleven').replace('dziewięciu','jedenastu').replace('Dokuz','On bir').replace('Kesembilan','Kesebelas');
 return {...t,items,title,h1:title,lead,description:lead,guide:{...t.guide,questions:{...t.guide.questions,anxiety:{question:guideQuestion,result:a.text}}}};
}
const topics=d=>[['gad-7/',d.scale],['overthinking/',d.thought],['sleep/',d.sleep]];
function nav(L,start){
 const d=read(L.lang);
 return ['anxiety',d.meta[0],[['anxiety',prefix,wording[L.lang].start||start],...topics(d).map(([s,x])=>['anxiety:'+s,prefix+s,x[0]])]];
}
function art(){
 return '<svg class="ax-art" aria-hidden="true" viewBox="0 0 220 166" fill="none"><defs><clipPath id="ax-cut"><circle cx="110" cy="83" r="80"/></clipPath></defs><g clip-path="url(#ax-cut)"><path fill="#f3ede1" d="M20 0h180v166H20z"/><circle cx="127" cy="59" r="26" fill="#ecaa70"/><path fill="#abcac0" d="M0 69q43-22 104 17t116-17v100H0"/><path fill="#5b968b" d="M4 115q50 14 114-15t100 11v70H4"/><path fill="#235c59" d="M0 120q50-24 112 4t116 0v55H0"/><path stroke="#fff9eb" stroke-width="2.5" d="M73 40q7-2 12 4 5-7 11-7m-40 20q6-2 10 3 3-6 10-6"/></g></svg>';
}
function pages(L,e,endpoint,url){
 const l=L.lang,d=read(l),a=card(L),p=product(l),{meta:m,notes:n,book:b,ui:u,scale:s,thought:t,sleep:z}=d;
 const link=(href,label)=>'<a href="'+href+'">'+e(label)+'</a>',h=v=>'<h2>'+e(v)+'</h2>',para=v=>'<p>'+e(v)+'</p>';
 const files=['index.js','run.js','checkout.js','wording.json','style.css','lang/'+l+'.json'].map(f=>'src/anxiety/'+f);
 const common={files,css:source('style.css'),localAnswers:true,disableClickmap:true,freeTest:true,ogImage:url+prefix+'cover.png',ogAlt:m[1]};
 const test={name:m[0],href:'../',sub:prefix};
 const references=['https://pubmed.ncbi.nlm.nih.gov/16717171/','https://www.cochrane.org/evidence/CD015455_how-accurate-are-gad-7-and-gad-2-questionnaires-detecting-anxiety-disorders','https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anxiety-fear-panic/','https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/thought-record/','https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-worries/','https://www.nhs.uk/every-mind-matters/mental-health-issues/sleep/'];
 const labels=['Spitzer, Kroenke, Williams & Löwe (2006) · GAD-7','Cochrane · CD015455','NHS · Anxiety','NHS · Thought record','NHS · Worry time','NHS · Sleep'];
 const refs=ids=>'<footer class="ax-sources"><b>Selfmio</b> · '+ids.map(i=>link(references[i],labels[i])).join(' · ')+'</footer>';
 const scale='<div class="ax-scale">'+d.levels.map((v,i)=>'<div><bdi>'+['0–4','5–9','10–14','15–21'][i]+'</bdi>'+e(v)+'</div>').join('')+'</div>';
 const story=i=>'<section class="ax-case"><h3>'+e(d.scenes[i][0])+'</h3>'+d.scenes[i].slice(1).map((v,k)=>'<p><b>'+e(u[4+k])+'</b> · '+e(v)+'</p>').join('')+link('../#try-'+(i+1),u[7])+'</section>';
 const hub=(sub,base)=>'<div class="ax-grid">'+topics(d).filter(([k])=>k!==sub).map(([k,r])=>'<a href="'+base+k+'">'+e(r[0])+' <span aria-hidden="true">'+(l==='ar'?'←':'→')+'</span></a>').join('')+'</div>';
 const header=(title,intro)=>'<div class="ax-hero"><div><div class="eyebrow">'+e(m[3])+'</div><h1>'+e(title)+'</h1></div>'+art()+'</div><p class="lead">'+e(intro)+'</p>';
 const order=id=>'<section class="ax-box" id="ty-'+id+'" data-nosnippet hidden></section>';
 const result='<section id="ax-run" data-nosnippet hidden></section>';
 const {exercise:exampleLabel,example}={...require('../result-copy')(l),...wording[l]};
 const app=source('checkout.js')+'\n'+source('run.js')+'\nmountAnxiety('+safe({...d,exampleLabel,example,start:a.button,product:p,endpoint})+');';
 const content='<article class="ax" id="anxiety">'+order('order')+'<div id="ax-intro">'+header(m[1],m[2])+
 '<div class="ax-actions"><button type="button" class="btn" id="ax-start">'+e(a.button)+'</button>'+link('#try',u[3])+'</div><p class="ax-small">'+e(n[0])+'</p></div>'+result+
 '<section id="ax-exercise" data-nosnippet hidden></section>'+order('buy')+
 '<div id="ax-info">'+h(s[0])+'<div class="ax-before">'+para(n[1])+'</div>'+para(s[1])+scale+'<div class="ax-before">'+para(n[2])+'</div>'+para(s[4])+hub('','')+
 '<section class="ax-box" id="ax-sample">'+h(d.first[0])+para(d.first[1])+link('#try',u[7])+'</section>'+
 '<section id="ax-preview">'+h(b[0])+para(b[1])+'<ol>'+d.contents.map(v=>'<li>'+e(v)+'</li>').join('')+'</ol>'+para(p.once.replace('{price}',price(l,d.amount,d.currency)))+link('#try',u[3])+' · '+link('../portrait/',b[7])+'</section>'+refs([0,1,2,3])+'</div></article>';
 const list=[[prefix,{...common,title:m[1],description:m[2],navKey:'anxiety',content,privacy:n[0],pageJs:'(function(){'+app+'})();',ldType:'WebApplication',application:{applicationCategory:'EducationalApplication',operatingSystem:'Any',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:p.currency},image:common.ogImage},crumbs:[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name:m[0],sub:prefix}]}]];
 const sections=[
   [scale+h(s[2])+para(s[3])+h(d.impact[0])+para(n[3])+para(n[1])+para(s[4])+'<ol>'+d.q.slice(1).map(v=>'<li>'+e(v)+'</li>').join('')+'</ol>',[0,1,2]],
   [h(t[3])+para(d.first[1])+d.scenes.map((_,i)=>story(i)).join(''),[3,4]],
   [h(z[2])+para(z[3])+story(2)+h(z[4])+para(z[5])+story(0),[4,5]]
 ];
 topics(d).forEach(([slug,r],i)=>{
  const [body,ids]=sections[i],sub=prefix+slug;
  list.push([sub,{...common,article:true,title:r[0]+' · '+m[0],description:r[1],navKey:'anxiety:'+slug,crumbs:[test,{name:r[0],sub}],
   application:{citation:ids.map(k=>references[k]),isAccessibleForFree:true},
   content:'<article class="ax">'+header(r[0],r[1])+body+'<aside class="ax-tip">'+e(n[2])+'</aside>'+refs(ids)+
    '<div class="ax-actions"><a class="btn" href="../#start">'+e(a.button)+' · GAD-7</a>'+link('../#try',u[3])+'</div>'+hub(slug,'../')+'</article>'}]);
 });
 return list;
}
function docs(dir,l,e){
 const d=read(l),p=product(l),order=[d.book[1],p.once.replace('{price}',price(l,d.amount,d.currency)),p.deadline];
 fs.copyFileSync(path.join(__dirname,'covers',l+'.png'),path.join(dir,prefix,'cover.png'));
 for(const [sub,lines] of Object.entries({services:order,offer:[...order,p.returns],privacy:[d.notes[0],p.consent,p.deadline],consent:[p.consent,d.notes[0]],refund:[p.returns]})){
   const f=path.join(dir,sub,'index.html'),old=fs.readFileSync(f,'utf8');
   const block='<section id="anxiety"><h2>'+e(d.book[0])+'</h2>'+lines.map(s=>'<p>'+e(s)+'</p>').join('')+'<p><a href="../anxiety/">'+e(d.meta[0])+'</a></p></section>';
   if(!old.includes('</main>'))throw Error(f);
   fs.writeFileSync(f,old.replace('</main>',()=>block+'</main>'));
 }
}
module.exports={prefix,read,card,catalog,nav,pages,docs,art,product};
