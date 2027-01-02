'use strict';
const fs = require('fs'), path = require('path');
const bf = require('../bigfive');
const guide = require('./guide');
const { questionnaire, wording, merge } = require('./copy');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const literal = data => JSON.stringify(data).replace(/</g,'\\u003c');
const keys = id => ['EN','AS','VO','WI'].includes(id.slice(0,2));

function catalog({temperament: t, tests}) {
  const {text, facts, button, choose} = t.catalog;
  return {...tests,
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
  const t=L.content.temperament, B=questionnaire(L);
  const result=read('result.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>{
    if(!t.texts[k]) throw new Error('temperament: '+k);
    return esc(t.texts[k]);
  });
  const image=result.match(/<figure[\s\S]*?<\/figure>/)[0].replaceAll('tp-fade','tp-intro-fade').replaceAll('tp-pine','tp-intro-pine')
    .replaceAll('tp-land','tp-intro-land').replaceAll('tp-sky','tp-intro-sky').replaceAll('tp-mist','tp-intro-mist');
  const video=require('../test-video/temperament')(L.lang);
  const content=`<section id="tp-home">
    <h1>${esc(t.name)}</h1>
    <div class="tp-invitation"><p class="lead">${esc(t.lead)}</p>${image}</div>
    <ul class="tp-facts">${t.facts.map(v=>'<li>'+esc(v)+'</li>').join('')}</ul>
    <p id="tp-notice" class="small" role="status" hidden></p>
    <div id="tp-actions" class="tp-start"><button class="btn" id="tp-start" type="button" disabled>${esc(t.start)}</button></div>
    <p class="small" id="tp-privacy">${esc(t.privacy)}</p>
    ${require('../test-guide').preview(L,'temperament',esc)}${video ? '\n    '+video.html : ''}
    <h2>${esc(t.more)}</h2><p>${esc(t.resultInfo)}</p><p>${esc(t.introNext)} <a href="../big-five/">${esc(B.h1)}</a></p>
    ${guide(L).directory(t,esc)}
    ${L.content.hrKits ? `<p class="no-print"><a href="facilitator-kit/">${esc(L.content.hrKits.tempo.name)}</a></p>` : ''}
    <h2>${esc(t.method)}</h2><p>${esc(t.methodText)}</p>
    ${require('../test-guide').method(L,'temperament',esc)}
    <p><a href="https://ipip.ori.org/BFASKeys.htm" rel="noopener noreferrer">IPIP · Big Five Aspect Scales</a></p>
    ${require('../attachment/site').recommendation(L,esc,'../')}
  </section>
  <div id="tp-questions" class="ym-hide-content" hidden></div>
  <div id="tp-disc-ru" hidden><div class="tp-inner">${result}</div></div>`;
  const {catalog:unused, home, texts, paper, ...labels}=t;
  labels.middle=require('../result-copy')(L.lang).middle;
  labels.axes=[texts.result11,texts.result12];
  labels.nextTitle=texts.result20;
  labels.nextText=texts.result21;
  const {scale,hint,step,count,next,back,items,traits,aspects}=B;
  const test={scale,hint,step,count,next,back,items,traits:Object.fromEntries(Object.keys(traits).map(k=>[k,traits[k].name])),
    aspectNames:Object.fromEntries(Object.keys(aspects).filter(k=>keys(k)).map(k=>[k,aspects[k].name]))};
  return {navKey:'tp:', ldType:'WebApplication',
    application:{applicationCategory:'LifestyleApplication',operatingSystem:'Web',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}, privateInputs:true,noDate:true,
    freeTest:true,footer:t.footer,privacy:t.footPrivacy,
    title:t.title,description:t.description,crumbs:[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name:t.name}],
    files:['build.js','result.html','result.css','flow.js','flow.css','result.js','start.js','guide.js','localize.js',L.lang==='ru'?'guide.ru.json':'lang/'+L.lang+'.json','guide.css'].map(x=>'src/temperament/'+x).concat('src/bigfive.js',video?.files || []),
    testCopy:literal([items,scale,labels]),content,css:[...(video ? [video.css] : []),bigfiveCss,read('result.css'),read('flow.css'),read('guide.css')].join('\n'),
    pageJs:[bf.toString(),read('flow.js'),read('result.js'),read('start.js'),
      'startTemperament('+literal(labels)+','+literal(test)+');',...(video ? [video.js] : [])].join('\n')};
}
function prepare(L) {
  require('./localize').localize(L);
  const t=L.content.temperament;
  const copy=wording(L);
  t.paper.requestForm=merge(t.paper.requestForm||{},copy.form);
  if(copy.letter) Object.assign(t.paper.letter,copy.letter);
  t.texts.you=L.lang==='ru'?'Вы':require('./lang/'+L.lang+'.json').you;
}
module.exports={catalog,continuation,page,prepare,menu:(L,label)=>guide(L).menu(label),
  guides:(L,...args)=>guide(L).guides(L,...args),get questionCss(){return read('flow.css')}};
