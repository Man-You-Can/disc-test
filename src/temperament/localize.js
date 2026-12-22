'use strict';
// The questionnaire, trait descriptions and response anchors come from the same
// language as the full test. Only the interpretation of the pair is specific here.
const reference = require('./guide.ru.json');
const corners = ['HH','HL','LH','LL'];
const nearby = {MH:['HH','LH'], ML:['HL','LL'], HM:['HH','HL'], LM:['LH','LL']};
const level = {L:'low',M:'mid',H:'high'};
const inverse = {L:'high',M:'mid',H:'low'};
const bands = (low,mid,high) => ({L:low,M:mid,H:high});
const values = o => bands(o.low,o.mid,o.high);

function localize(L) {
  const b=L.content.bigfive, r=b.result, a=b.aspects, t=b.traits;
  if (L.lang==='ru') return;
  const w=require('./lang/'+L.lang+'.json');
  const join=(...s)=>s.join(/^(ja|zh)/.test(L.lang)?'':' ');
  const label=id=>w[id] || nearby[id].map(k=>w[k]).join(' / ');
  const {name,nav,title,description,lead,types}=w;
  const profiles={};
  for (const id of [...corners,...Object.keys(nearby),'MM']) {
    const [x,y]=id, tip=k=>w.profiles[id]?.[k] || (id==='MM'?
      {work:w.exampleWork,relationships:w.exampleLove,stress:w.mixture}[k]:nearby[id].map(n=>w.profiles[n][k]).join(' '));
    const headline=r.view.headlines;
    const summary=w.profiles[id]?.summary || (id==='MM'?w.middle:
      (x==='M'?headline['N'+inverse[y]]:headline['E'+level[x]])+' · '+w.middle);
    profiles[id]=[label(id),summary,
      [a.AS.name, 'AS', tip('work')],
      [a.EN.name, 'EN', tip('relationships')],
      [w.stability, 'VO', tip('stress')]];
  }
  const texts = [w.map,w.results,w.calm+' ↑',w.LH,w.HH,w.LL,w.HL,w.introvert,t.E.name,w.sensitive+' ↓',
    t.E.name,w.stability,w.reading,w.middle,r.title,w.work,w.relationships,w.stress,w.tip,w.invite,w.cta,
    w.what,r.again,r.view.notable,w.model,w.limits];
  const facts=[w.count,w.steps,b.facts[2]], privacy=b.facts[3], heading=r.eyebrow;
  const cta=b.home.button, resume=n=>b.resume.replace('{total}',String(n));
  const resultInfo=join(w.reading,w.middle), introNext=join(w.compare,w.carry);
  const paper={revision:'2026-12-22',privacy:L.content.paper.mail.lead,
    letter:{name:w.mailName||name,title:name,guideTitle:w.pdf,guide:[w.print,w.answer,w.score]}};
  const axes=t.E.name+' {x} · '+w.stability+' {y}';
  L.content.temperament={
    nav,name,title,description,lead,facts,types,privacy,paper,footer:w.count+' · '+b.facts[2],footPrivacy:privacy,
    home:{name,text:join(description,w.count+' · '+b.facts[2]),button:b.start},
    catalog:{title:w.tests,h1:w.tests,lead:join(w.lead,w.compare),description:join(w.tests+' · '+b.facts[2]+'.',w.carry),
      text:description,facts,button:b.start,choose:w.typeIntro},
    typeList:corners.map(id=>[w[id],w.profiles[id].summary]),
    start:b.start,more:w.results,resultInfo,introNext,method:w.what,methodText:join(w.model,w.limits),
    repeat:r.again,resume:resume(40),show:b.showLast,fromFull:w.saved,saved:w.saved+'{date}',date:' · {date}',
    already:w.complete,alreadyText:w.compare,fullLink:b.home.name,over:r.title,two:w.mixed,one:nav,
    noStorage:w.temporary,thisTab:w.temporary,conflict:w.conflict,separate:b.home.name,stale:w.stale,retry:w.reload,
    reset:b.restart,resetText:w.reset,confirm:b.restart,cancel:b.back,allSame:w.uniform,check:w.review,done:b.finish,
    pause:b.back+' · '+nav,cta,free:w.left,big:w.credited,again:cta,nextQuestions:[w.q1,w.q2,w.q3],
    scoresOnly:r.summary,end:w.complete,heading,continueIntro:w.carry,continuing:nav+' · '+resume(100),
    returnLink:b.back+' · '+nav,notHere:w.absent,reminder:w.carry,miss:b.needAll+' ({n})',finish:b.finish,full:r.summary,
    note:r.scaleCap,mapLabel:'{name}. '+axes,zones:bands(r.levels[0],r.levels[2],r.levels[4]),
    why:t.E.name+' {x} ({ex}) · '+w.stability+' {y} ({st})',
    ex:{...values(t.E),first:a.EN.high,second:a.AS.high},
    st:{...bands(t.N.high,t.N.mid,t.N.low),first:a.VO.high,second:a.WI.high},
    aspectCopy:Object.fromEntries(['EN','AS','VO','WI'].map(k=>[k,values(a[k])])),
    profiles,texts:Object.fromEntries(texts.map((v,i)=>['result'+(i+1),v]))
  };
}

function directory(L) {
  if(L.lang==='ru')return reference;
  const w=require('./lang/'+L.lang+'.json'), b=L.content.bigfive, ui=b.articlesUi;
  const {traits:t,aspects:a}=b;
  const scale=(k,u,v)=>[t[k].name,t[k].what,a[u].name+' · '+a[u].mid,a[v].name+' · '+a[v].mid];
  const samples=k=>corners.map(id=>[w[id],w.profiles[id][k]]);
  const page=(label,lead,sections,exercise,title=w.nav+' · '+label)=>({label,title,lead,sections,exercise});
  const faqLead=[w.retake,w.privacyQuestion,w.freeQuestion].join(' ');
  const pages={
    pdf:page('PDF',w.pdfIntro,[[w.pdf,w.print,w.answer,w.score],[w.results,w.match]],null,w.pdf),
    what:page(w.what,w.model,[scale('E','EN','AS'),scale('N','VO','WI'),[w.map,w.reading,w.limits]],w.mixture,w.what),
    types:page(w.types,w.typeIntro,[[t.E.name,t.E.low,t.E.high],[w.stability,t.N.low,t.N.high],[w.mixed,w.middle,w.example]],w.mixture,w.types),
    mixed:page(w.mixed,w.mixture,[[w.map,w.middle,w.example],...Object.values(nearby).map(pair=>[pair.map(id=>w[id]).join(' / '),...pair.map(id=>w.profiles[id].summary)])],w.exampleLove,w.mixed),
    results:page(w.results,w.reading,[[w.map,b.result.lead,w.example],[w.mixed,w.middle],[b.result.view.notable,
      ...['EN','AS','VO','WI'].map(k=>a[k].name+' · '+a[k].low+' '+a[k].high)],[w.what,w.limits]],w.exampleWork),
    work:page(w.work,w.workText,[[a.AS.name,a.AS.low,a.AS.high],...samples('work'),[t.C.name,t.C.what]],w.exampleWork),
    relationships:page(w.relationships,w.relationsText,[[a.EN.name,a.EN.low,a.EN.high],...samples('relationships'),[t.A.name,t.A.what]],w.exampleLove),
    'big-five':page(b.result.eyebrow,w.compare,[[w.count,w.model,w.carry],...['O','C','A'].map(k=>[t[k].name,t[k].what,t[k].low,t[k].high]),[w.results,w.limits]],w.q1,w.compareTitle),
    faq:{label:b.faqTitle,title:w.faq,lead:faqLead,faq:[[w.what,w.model],[w.retake,w.retakeAnswer],[w.privacyQuestion,b.facts[3]],
      [w.freeQuestion,b.facts[2]],[w.results,w.reading+' '+w.middle],[w.pdf,w.pdfIntro],[w.invite,w.carry+' '+w.compare]]}
  };
  return {title:w.nav,related:ui.relatedTitle,example:w.tip,ctaTitle:w.map,ctaText:w.lead,resources:ui.sourcesTitle,
    sources:reference.sources.map((v,i)=>[i?'Weisberg, DeYoung & Hirsh (2011)':'IPIP · Big Five Aspect Scales',v[1]]),
    articles:reference.articles.map(({slug,profile,related,sources})=>{
      if(!profile)return {slug,related,sources,...pages[slug]};
      const p=w.profiles[profile],x=level[profile[0]],n=inverse[profile[1]];
      return {slug,related,profile,...page(w[profile],p.summary,[
        [w.work,t.E[x],p.work],[w.relationships,a.EN[x],p.relationships],[w.stress,t.N[n],p.stress],
        [w.map,a.AS[x],a.VO[n],a.WI[n]]],null,w[profile]+' · '+w.nav+' · '+w.work+' / '+w.relationships)};
    })};
}
module.exports={localize,directory};
