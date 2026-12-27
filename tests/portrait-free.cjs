'use strict';
// Run after node build.js. Use the actual localized bundles delivered to accounts.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const config=require('../site.config.json');
const model=require('../src/portrait/model'),reading=require('../src/portrait/free');
const summary=require('../src/result-email/summary');
const at=Date.now()-86400000;
let total=0;
for(const lang of config.languages){
 const folder=path.join(__dirname,'..','docs',lang===config.defaultLang?'':lang,'portrait');
 const read=file=>fs.readFileSync(path.join(folder,file),'utf8');
 const js=read('portrait.js'),moduleText=read('free-report.js');
 const t=JSON.parse(js.match(/\nmountPortrait\(.*?\],(\{.*\})\);\}\)\(\);/s)[1]);
 const copy=JSON.parse(moduleText.match(/\nconst copy=(.*);\nexport/)[1]);
 const M=model(t);
 assert.equal(t.lang,lang);
 assert.equal(t.freeModule,'free-report.js?v='+crypto.createHash('sha256').update(moduleText).digest('hex').slice(0,12));
 for(const k of ['freeDownload','freeWait','freeEmpty','freeError','freeReports','purchases'])assert(t[k],lang+' '+k);
 assert.doesNotMatch(moduleText,/\b(fetch|localStorage|sessionStorage|XMLHttpRequest|sendBeacon)\b/);
 const check=(kind,v)=>{
   const r=reading(M,t,{kind,at,v},copy);
   assert.equal(r.name,t.titles[kind]);
   assert.deepEqual(r.values.map(row=>row.label),t.names[kind]);
   assert(r.values.every(row=>row.ratio>=0&&row.ratio<=1&&row.value));
   assert([r.title,r.intro,r.unit,...r.sections.flat()].every(str=>typeof str==='string'&&str.trim()&&!/null|undefined|\{.+?\}/.test(str)),lang+' '+kind);
   total++;
   return r;
 };
 for(const key of Object.keys(copy.profiles)){
   const v=Array.from('DISC',k=>key.length===1?(k===key?9:-3):k===key[0]?8:k===key[1]?4:-6);
   assert.equal(check('disc',v).title,key+' · '+copy.profiles[key].name);
 }
 assert.equal(check('disc',[0,0,0,0]).title,t.mixed);
 assert.equal(check('disc',[9,9,-9,-9]).title,t.mixed);
 assert.throws(()=>reading(M,t,{kind:'disc',v:[25,-25,0,0],at},copy));
 for(const x of [35,36,64,65])for(const y of [35,36,64,65]){
   const tp=check('tp',[x,y]);
   assert.equal(tp.title,summary(copy.tp,[x,y]).title);
   const v=[50,50,x,50,100-y,...Array(10).fill(50)];
   assert.equal(check('bf',v).intro,summary(copy.bf,v.slice(0,5)).text);
   const p=M.combine([{kind:'bf',v,at}]);
   assert.deepEqual(p.tp.v,[x,y]);
   assert.equal(reading(M,t,p.tp,copy).derived,t.derived);
 }
 for(const x of [100,249,250,350,351,500])for(const y of [100,249,250,350,351,500]){
   const report=check('at',[x,y]);
   const scores=[x,y].map(n=>n<250?37:n>350?63:50);
   assert.equal(report.title,summary(copy.at,scores).title);
   assert.deepEqual(report.values.map(row=>row.value),[M.mean(x),M.mean(y)]);
 }
 assert.equal(check('career',[11,20,1,16,2,0]).sections.length,3);
 assert.equal(check('career',[19,19,19,19,0,0]).sections.length,0);
 assert.equal(check('career',[6,5,7,9,10,9]).sections.length,0);
}
console.log(total,'free report variants verified in',config.languages.length,'languages');
