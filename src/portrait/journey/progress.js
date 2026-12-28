'use strict';
// The account owns the five portrait scales. This module has no scores, PII,
// order payloads or network methods. It derives a route from actual completions.
function progressForJourney(tests,current,profile,paidKinds,read,write,orderData){
 const groups=[
  {peak:'Сила характера',ids:[1,2,3,4,5],icon:'mountain',color:'light-dark(#2755bc,#8abbff)'},
  {peak:'Новые горизонты',ids:[6,7],icon:'mountain',color:'light-dark(#087760,#69d4bc)'},
  {peak:'Внутренний огонь',ids:[8,9,10],icon:'mountain',color:'light-dark(#7747b4,#c1a8ff)'},
  {peak:'Гармония',ids:[11],icon:'heart',color:'light-dark(#14744e,#77dfb0)'}
 ];
 const rank=k=>groups.findIndex(g=>g.ids.includes(k));
 const known=new Map();
 const now=Date.now();
 function mark(k,stamp){
  if(k>0&&Number.isSafeInteger(stamp)&&stamp>1609459200000&&stamp<now+600000)
   known.set(k,Math.min(known.get(k)??Infinity,stamp));
 }
 if(profile){
  for(const [kind,x] of Object.entries(profile))mark(tests.findIndex(t=>t?.kind===kind),x.at);
 }else{
  const d=read('disc.last'),b=read('disc.bfLast');
  if(Array.isArray(d?.m)&&d.m.length===24&&Array.isArray(d.l)&&d.l.length===24)mark(1,Date.parse(d.t));
  if(b&&(/^[1-5]{100}$/.test(b.a)||b.s&&typeof b.s==='object'))mark(2,Number(b.d));
  const tp=read('disc.temperament.v1')||read('disc.temperament.v1',true);
  if(tp?.done&&/^[0-5]{100}$/.test(tp.a))mark(3,tp.portraitAt||tp.completed||now);
  const c=read('disc.career.interests.v1');
  if(Array.isArray(c)&&c.length===30&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=4))
   mark(4,read('disc.career.interests.v1.completed'));
  const at=read('disc.portrait.at',true);
  if(at?.kind==='at')mark(5,at.at);
 }
 const iq=read('disc.iq.iq-ru-pilot-0.1',true);
 const types=read('disc.types.v1.ru',true);
 const soc=read('disc.socionics.v1',true);
 const en=read('selfmio.enn.1.ru',true);
 if(iq?.mode==='result')mark(6,now);
 if(types?.answers?.length===20)mark(8,types.time);
 if(soc?.step===8&&soc.answers?.length===32)mark(9,now);
 if(en?.done&&en.a?.length===45)mark(10,now);
 // EQ has no saved result. Remember only that its final screen was shown in this tab.
 const previous=Array.isArray(orderData)?orderData.filter((n,i,a)=>Number.isInteger(n)&&n>=1&&n<=10&&n!==5&&a.indexOf(n)===i):[];
 if(previous.includes(7))mark(7,now);
 if(current)mark(current,now);
 const ids=[...known.keys()].sort((a,b)=>known.get(a)-known.get(b));
 const path=previous.filter(k=>known.has(k));
 function add(k){
  if(!path.includes(k))path.push(k);
  if(k===2&&!path.includes(3))path.push(3);
 }
 for(const k of ids)if(k!==current)add(k);
 const before=path.at(-1)||0,oldCount=path.length;
 if(current)add(current);
 const arrivals=path.slice(oldCount);
 // Do not store attachment or anxiety activity. Their result is shown in place.
 if(current&&current!==11&&current!==5)write(path.filter(k=>k!==5&&k!==11));
 const state={done:path,arrivals,pos:path.at(-1)||0};
 const focus=current||state.pos||1;
 const done=k=>path.includes(k);
 const count=g=>groups[g].ids.filter(done).length;
 const achieved=g=>count(g)===groups[g].ids.length;
 const asDone=k=>k===3&&done(2)&&path.indexOf(2)<path.indexOf(3);
 const paid=k=>done(k)&&paidKinds.includes(tests[k]?.source);
 const time=k=>k===2&&done(3)&&!done(2)?'9 мин':tests[k].dur;
 const orderedTests=g=>path.filter(k=>rank(k)===g).concat(groups[g].ids.filter(k=>!done(k)));
 const routeTests=()=>groups.flatMap((_,i)=>orderedTests(i));
 const stepInGroup=k=>orderedTests(rank(k)).indexOf(k)+1;
 const slot=k=>groups[rank(k)].ids[stepInGroup(k)-1];
 const upcoming=()=>[...groups[rank(focus)].ids,...routeTests()].find(k=>k!==11&&!done(k))||0;
 return {tests,groups,rank,state,focus,done,paid,count,achieved,asDone,time,orderedTests,slot,routeTests,stepInGroup,upcoming,
  walk:arrivals.length?{from:before,goals:arrivals}:null};
}
if(typeof module!=='undefined')module.exports=progressForJourney;
