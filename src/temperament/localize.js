'use strict';
// The questionnaire, trait descriptions and response anchors come from the same
// language as the full test. Only the interpretation of the pair is specific here.
const { questionnaire, wording } = require('./copy');
const reference = require('./guide.ru.json');
const corners = ['HH','HL','LH','LL'];
const nearby = {MH:['HH','LH'], ML:['HL','LL'], HM:['HH','HL'], LM:['LH','LL']};
const level = {L:'low',M:'mid',H:'high'};
const inverse = {L:'high',M:'mid',H:'low'};
const bands = (low,mid,high) => ({L:low,M:mid,H:high});
const values = o => bands(o.low,o.mid,o.high);

function localize(L) {
  const b=questionnaire(L), r=b.result, a=b.aspects, t=b.traits;
  if (L.lang==='ru') return;
  const w=require('./lang/'+L.lang+'.json');
  const join=(...s)=>s.join(/^(ja|zh)/.test(L.lang)?'':' ');
  const label=id=>w[id] || nearby[id].map(k=>w[k]).join(' / ');
  const {name,nav,title,description,lead,types}=w;
  const profiles={};
  for (const id of [...corners,...Object.keys(nearby),'MM']) {
    const [x,y]=id;
    const summary=w.profiles[id]?.summary || w.blends[id];
    // Choose one concrete suggestion per situation. The middle bands have their own examples.
    const tip=k=>{
      if(w.profiles[id]) return w.profiles[id][k];
      if(k==='stress') return y==='M'? w.neutral : w.profiles[y==='H'?'LH':'LL'].stress;
      if(x==='M') return k==='work'?w.exampleWork:w.exampleLove;
      return w.profiles[x==='H'?'HL':'LH'][k];
    };
    profiles[id]=[label(id),summary,
      [a.AS.name, 'AS', tip('work')],
      [a.EN.name, 'EN', tip('relationships')],
      [a.VO.name, 'VO', tip('stress')]];
  }
  const texts = [w.map,w.results,w.calm+' ↑',w.LH,w.HH,w.LL,w.HL,w.introvert,t.E.name,w.sensitive+' ↓',
    t.E.name,w.stability,w.reading,w.middle,w.scenes,w.work,w.relationships,w.stress,w.tip,w.invite,w.cta,
    w.detail,r.again,w.aspectsTitle,w.model,w.limits];
  const facts=[w.count,w.steps,b.facts[2]], privacy=b.facts[3], heading=r.eyebrow;
  const cta=w.continue, resume=n=>b.resume.replace('{total}',String(n));
  const resultInfo=join(w.reading,w.middle), introNext=join(w.compare,w.carry);
  const paper={requestForm:w.requestForm,revision:'2026-12-22',privacy:w.requestForm?.lead||wording(L).form?.lead||L.content.paper.mail.lead,
    letter:{name:w.mailName||name,title:name,guideTitle:w.guideTitle,guide:[w.print,w.answer,w.score],
      ...(w.mailIntro?{intro:w.mailIntro}:{}),...(w.mailSubject?{subject:w.mailSubject}:{})}};
  const axes=t.E.name+' {x} · '+w.stability+' {y}';
  L.content.temperament={
    nav,name,title,description,lead,facts,types,privacy,paper,footer:w.count+' · '+b.facts[2],footPrivacy:privacy,
    aboutBody:w.aboutBody||lead,aboutCarry:w.aboutCarry||w.carry,
    home:{name,text:join(description,w.count+' · '+b.facts[2]),button:b.start},
    catalog:{text:description,facts,button:b.start,choose:L.lang==='es'?join(w.aboutBody,w.aboutCarry):join(w.lead,w.carry)},
    typeList:corners.map(id=>[w[id],w.profiles[id].summary]),
    start:b.start,more:w.results,resultInfo,introNext,method:w.what,methodText:join(w.model,w.limits),
    repeat:r.again,resume:resume(40),show:b.showLast,fromFull:w.saved,saved:w.savedNote+'{date}',date:' · {date}',
    already:w.complete,alreadyText:w.compare,fullLink:w.seeFull,over:nav,two:w.mixed,one:nav,
    noStorage:w.temporary,thisTab:w.temporary,conflict:w.conflict,separate:b.home.name,stale:w.stale,retry:w.reload,
    resetText:w.reset,confirm:b.restart,cancel:b.back,allSame:w.uniform,check:w.review,done:b.finish,
    pause:w.back,cta,free:w.left,big:w.credited,again:cta,nextQuestions:[w.q1,w.q2,w.q3],
    scoresOnly:w.offline,end:w.complete,allAnswered:w.credited,heading,continueIntro:w.counted,continuing:w.continue+' ({n}/100)',
    returnLink:w.back,notHere:w.absent,reminder:w.counted,miss:w.miss,finish:b.finish,full:r.summary,
    note:r.scaleCap,mapLabel:'{name}. '+axes,zones:bands(r.levels[0],r.levels[2],r.levels[4]),
    why:t.E.name+' {x} ({ex}) · '+w.stability+' {y} ({st})',
    ex:{...values(t.E),first:'EN',second:'AS'},
    st:{...bands(t.N.high,t.N.mid,t.N.low),first:'VO',second:'WI'},
    aspectCopy:Object.fromEntries(['EN','AS','VO','WI'].map(k=>[k,values(a[k])])),
    profiles,texts:Object.fromEntries(texts.map((v,i)=>['result'+(i+1),v]))
  };
}

function directory(L) {
  if(L.lang==='ru')return reference;
  const w=require('./lang/'+L.lang+'.json'), b=questionnaire(L), ui=b.articlesUi;
  const {traits:t,aspects:a}=b;
  const [profileTitle,workTitle,relationshipsTitle,resultsTitle,mixedTitle]=w.pageTitles;
  const join=(...s)=>s.join(/^(ja|zh)/.test(L.lang)?'':' ');
  const levelText=(k,lower,upper)=>[b.result.levels[0]+' · '+k[lower],b.result.levels[4]+' · '+k[upper]];
  const scale=(k,u,v)=>[t[k].name,t[k].what,a[u].name+' · '+a[u].mid,a[v].name+' · '+a[v].mid];
  const samples=k=>corners.map(id=>[w[id],w.profiles[id][k]]);
  const page=(label,lead,sections,exercise,title=w.nav+' · '+label)=>({label,title,lead,sections,exercise});
  const faqLead=join(w.retake,w.privacyQuestion,w.freeQuestion);
  const pages={
    pdf:page('PDF',w.pdfIntro,[[w.guideTitle,w.print,w.answer,w.score],[w.results,w.reverse,w.match,w.online]],null,w.pdf),
    what:page(w.what,w.model,[scale('E','EN','AS'),scale('N','VO','WI'),[w.map,w.reading,w.limits]],w.mixture,w.what),
    types:page(w.types,w.typeIntro,[[t.E.name,...levelText(t.E,'low','high')],[w.stability,...levelText(t.N,'high','low')],[w.mixed,w.middle,w.example]],w.mixture,w.types),
    mixed:page(w.mixed,w.mixture,[[w.map,w.middle,w.example],...Object.entries(nearby).map(([id,pair])=>[pair.map(k=>w[k]).join(' / '),w.blends[id]]),[w.MM,w.blends.MM]],w.exampleLove,mixedTitle),
    results:page(w.results,w.reading,[[w.map,b.result.lead,w.example],[w.mixed,w.middle],...['EN','AS','VO','WI'].map(k=>[a[k].name,...levelText(a[k],'low','high')]),[w.what,w.limits]],w.exampleWork,resultsTitle),
    work:page(w.work,w.workText,[[a.AS.name,...levelText(a.AS,'low','high')],...samples('work')],w.exampleWork,workTitle),
    relationships:page(w.relationships,w.relationsText,[[a.EN.name,...levelText(a.EN,'low','high')],...samples('relationships')],w.exampleLove,relationshipsTitle),
    'big-five':page(b.result.eyebrow,w.compare,[[w.count,w.model,w.carry],...['O','C','A'].map(k=>[t[k].name,t[k].what,...levelText(t[k],'low','high')]),[w.results,w.limits]],w.q1,w.compareTitle),
    faq:{label:b.faqTitle,title:w.faq,lead:faqLead,faq:[[w.what,w.model],[w.retake,w.retakeAnswer],[w.privacyQuestion,b.facts[3]],
      [w.freeQuestion,b.facts[2]],[w.results,join(w.reading,w.middle)],[w.pdf,w.pdfIntro],[w.invite,join(w.carry,w.compare)]]}
  };
  return {title:w.nav,related:ui.relatedTitle,example:w.tip,ctaTitle:w.map,ctaText:w.lead,resources:ui.sourcesTitle,
    sources:reference.sources.map((v,i)=>[i?'Weisberg, DeYoung & Hirsh (2011)':'IPIP · Big Five Aspect Scales',v[1]]),
    articles:reference.articles.map(({slug,profile,related,sources})=>{
      if(!profile)return {slug,related,sources,...pages[slug]};
      const p=w.profiles[profile],x=level[profile[0]],n=inverse[profile[1]];
      return {slug,related,profile,...page(w[profile],p.summary,[
        [w.work,t.E[x],p.work],[w.relationships,a.EN[x],p.relationships],[w.stress,t.N[n],p.stress],
        [w.map,a.AS[x],a.VO[n],a.WI[n]]],null,profileTitle.replace('{type}',/^(en|es|fr|pt|tr|id)$/.test(L.lang)?w[profile].toLocaleLowerCase(L.lang):w[profile]))};
    })};
}
module.exports={localize,directory};
