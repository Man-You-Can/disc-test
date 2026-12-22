'use strict';
const fs = require('fs'), path = require('path');
const bf = require('../bigfive');
const guide = require('./guide');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const literal = data => JSON.stringify(data).replace(/</g,'\\u003c');
const keys = id => ['EN','AS','VO','WI'].includes(id.slice(0,2));

function catalog({temperament: t, tests}) {
  const {title, h1, description, lead, text, facts, button, choose} = t.catalog;
  return {...tests, title, h1, description, lead,
    items:[{test:'temperament',name:t.name,text,facts,button,more:t.method}, ...tests.items],
    choose:[choose,...tests.choose]};
}

function continuation(L) {
  const t = L.content.temperament;
  const labels = Object.fromEntries(['heading','continueIntro','continuing','returnLink','notHere','reminder',
    'miss','finish','stale','retry','noStorage','thisTab','fromFull','show'].map(k => [k,t[k]]));
  return '\n'+read('flow.js')+'\n'+read('continue.js')+'\nconst tpLabels='+literal(labels)+';\n';
}

function page(L, esc, bigfiveCss) {
  const t=L.content.temperament, B=L.content.bigfive;
  const result=read('result.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>{
    if(!t.texts[k]) throw new Error('temperament: '+k);
    return esc(t.texts[k]);
  });
  const image=result.match(/<figure[\s\S]*?<\/figure>/)[0].replaceAll('tp-fade','tp-intro-fade').replaceAll('tp-pine','tp-intro-pine')
    .replaceAll('tp-land','tp-intro-land').replaceAll('tp-sky','tp-intro-sky').replaceAll('tp-mist','tp-intro-mist');
  const content=`<section id="tp-home">
    <h1>${esc(t.name)}</h1>
    <div class="tp-invitation"><p class="lead">${esc(t.lead)}</p>${image}</div>
    <ul class="tp-facts">${t.facts.map(v=>'<li>'+esc(v)+'</li>').join('')}</ul>
    <p id="tp-notice" class="small" role="status" hidden></p>
    <div id="tp-actions" class="tp-start"><button class="btn" id="tp-start" type="button" disabled>${esc(t.start)}</button></div>
    <p class="small" id="tp-privacy">${esc(t.privacy)}</p>
    <h2>${esc(t.more)}</h2><p>${esc(t.resultInfo)}</p><p>${esc(t.introNext)} <a href="../big-five/">${esc(B.h1)}</a></p>
    ${guide(L).directory(t,esc)}
    <h2>${esc(t.method)}</h2><p>${esc(t.methodText)}</p>
    <p><a href="https://ipip.ori.org/BFASKeys.htm" rel="noopener noreferrer">IPIP · Big Five Aspect Scales</a></p>
  </section>
  <div id="tp-questions" class="ym-hide-content" hidden></div>
  <div id="tp-disc-ru" hidden><div class="tp-inner">${result}</div></div>`;
  const {catalog:unused, home, texts, paper, ...labels}=t;
  labels.nextTitle=texts.result20;
  labels.nextText=texts.result21;
  const {scale,hint,step,count,next,back,items,traits,aspects}=B;
  const test={scale,hint,step,count,next,back,items,traits:Object.fromEntries(Object.keys(traits).map(k=>[k,traits[k].name])),
    aspectNames:Object.fromEntries(Object.keys(aspects).filter(k=>keys(k)).map(k=>[k,aspects[k].name]))};
  return {navKey:'tp:', ldType:'WebApplication',
    application:{applicationCategory:'LifestyleApplication',operatingSystem:'Web',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}, privateInputs:true,noDate:true,
    freeTest:true,footer:t.footer,privacy:t.footPrivacy,
    title:t.title,description:t.description,crumbs:[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name:t.name}],
    files:['build.js','result.html','result.css','flow.js','flow.css','result.js','start.js','guide.js','localize.js',L.lang==='ru'?'guide.ru.json':'lang/'+L.lang+'.json','guide.css'].map(x=>'src/temperament/'+x).concat('src/bigfive.js'),
    testCopy:literal([items,scale,labels]),content,css:[bigfiveCss,read('result.css'),read('flow.css'),read('guide.css')].join('\n'),
    pageJs:[bf.toString(),read('flow.js'),read('result.js'),read('start.js'),
      'startTemperament('+literal(labels)+','+literal(test)+');'].join('\n')};
}
function prepare(L) {
  require('./localize').localize(L);
  const {policy,consentDoc,temperament:t}=L.content;
  const old=consentDoc.paperForm.split(/[.。]/)[0];
  const scope=L.lang==='ru'?'Бланки DISC, Big Five и теста на темперамент':require('./lang/'+L.lang+'.json').scope.slice(0,-1);
  const include = text => text.replace(old,scope)
    .replace('бланка DISC или Big Five', 'бланка DISC, Big Five или теста на темперамент');
  consentDoc.paperForm=include(consentDoc.paperForm);
  for (const doc of [policy,policy.legal].filter(Boolean)) for (const section of doc.sections)
    if (section.p) section.p=section.p.map(include);
  t.texts.you=L.lang==='ru'?'Вы':require('./lang/'+L.lang+'.json').you;
}
module.exports={catalog,continuation,page,prepare,menu:(L,label)=>guide(L).menu(label),
  guides:(L,...args)=>guide(L).guides(L,...args),get questionCss(){return read('flow.css')}};
