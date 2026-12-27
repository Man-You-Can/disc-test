'use strict';
// Run after the multilingual build, alongside tests/portrait.cjs.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const portraitRoute=require('../src/portrait/route');
const model=require('../src/portrait/model')();
const config=require('../site.config.json');
const now=Date.now()-10000;
const scores={disc:[1,10,-4,-7],bf:[77,65,58,68,72,81,56,52,79,85,32,72,66,79,59],
 tp:[67,41],career:[6,12,16,15,14,8],at:[375,215]};
const sample=Object.entries(scores).map(([kind,v],i)=>({kind,v,at:now+i}));
const topics=['career','at','disc'];
let cases=0;
for(let mask=0;mask<32;mask++){
 const rows=sample.filter((_,i)=>mask&(1<<i)).reverse();
 const profile=model.combine(rows);
 const finished=Object.keys(profile);
 for(const topic of topics){
   const state=portraitRoute(model,rows,topic);
   const {count,left,suggested,next,route}=state;
   assert.deepEqual(state.profile,profile);
   assert.deepEqual(state.path.slice().sort(),model.keys.slice().sort());
   assert.deepEqual(state.path.slice(0,count).sort(),finished.slice().sort());
   assert.equal(count,finished.length);
   assert.equal(left,['disc','bf','career','at'].filter(k=>!profile[k]).length);
   assert.equal(left===0,count===5);
   assert.equal(state.path[count],next);
   assert.equal(suggested,!profile[topic]?topic:!profile.bf?'bf':undefined);
   assert.equal(Boolean(model.hint(profile,route)),!suggested);
   if(suggested)assert.equal(next,suggested);
   if(!!profile.bf)assert(profile.tp.derived);
   cases++;
 }
}
const initial=[sample[0],sample[1]];
const retake={kind:'disc',v:[0,0,0,0],at:now+40};
const updated=portraitRoute(model,[retake,...initial,{kind:'at',v:[0,0],at:now}],'at');
assert.deepEqual(updated.path,['disc','bf','tp','at','career']);
assert.equal(updated.count,3);
assert.deepEqual(updated.profile.disc,retake);
assert.equal(portraitRoute(model,[sample[2]],'disc').count,1);
for(const lang of config.languages){
 const dir=path.join(__dirname,'../docs',lang===config.defaultLang?'':lang);
 const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
 const js=read('portrait/portrait.js');
 assert.doesNotMatch(js,/class="insights"|T\.(?:insights|unlocked|newHint)\b/,lang);
 assert.doesNotMatch(read('portrait/portrait.css'),/\.insights\b/,lang);
 const t=require('../src/locales/portrait/'+lang+'.json');
 for(const k of ['journey','interests','topicCareer','topicPair','topicTalk','filled','replay','goal','summit','matchNeeded']){
   assert(t[k]&&js.includes(JSON.stringify(t[k])),lang+' '+k);
 }
 assert(t.filled.includes('{n}')&&t.remaining.includes('{n}')&&t.combineTests.includes('{test}'));
 assert(js.includes('portraitTrail(T,esc)')&&js.includes('portraitRoute(M,rows,topic)'));
 const amount=JSON.parse(js.match(/"reportPrice":("[^"]+")/)[1]);
 const services=read('services/index.html').replaceAll('\u2063','');
 for(const id of ['disc-standard','big-five-standard','career','attachment']){
   const product=services.split('id="report-'+id+'"')[1]?.split('</details>')[0];
   assert(product?.includes('class="price">'+amount+'</bdi>'),lang+' '+id+' '+amount);
 }
 for(const test of ['career-test','attachment','big-five','temperament','extended-report','career-test/report','attachment/report']){
   assert(fs.existsSync(path.join(dir,test,'index.html')),lang+' '+test);
 }
}
console.log(cases,'route states, retakes, localization and prices in',config.languages.length,'languages OK');
