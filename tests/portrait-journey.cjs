'use strict';
// Run after node build.js. The test only uses the generated public bundle and artificial state.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const progress=require('../src/portrait/journey/progress');
const tests=[null,...require('../src/locales/portrait/peaks-ru.json').map(([source,kind,name,dur])=>({source,kind,name,dur}))];
const all=tests.slice(1).map((_,i)=>i+1),now=Date.now()-10000;
function check(current=0,profile={},saved=[],store={},paid=[]){
 let write=null;
 const model=progress(tests,current,profile,paid,key=>store[key],arr=>write=arr,saved);
 assert.deepEqual(model.routeTests().sort((a,b)=>a-b),all);
 assert.deepEqual(all.map(k=>model.slot(k)).sort((a,b)=>a-b),all);
 assert.equal(new Set(model.state.done).size,model.state.done.length);
 if(write)assert(write.every(id=>id!==11&&id!==5&&Number.isInteger(id)));
 return {...model,write};
}
assert.equal(check().state.pos,0);
for(const id of all){
 const start=check(id);
 assert.equal(start.slot(id),start.groups[start.rank(id)].ids[0]);
 assert.deepEqual(start.walk,{from:0,goals:id===2?[2,3]:[id]});
 assert.equal(start.state.pos,id===2?3:id);
}
const p={disc:{at:now}},more={...p,bf:{at:now+5},tp:{at:now+5}};
assert.deepEqual(check(7,p,[1]).walk,{from:1,goals:[7]});
assert.deepEqual(check(2,p,[1,7]).walk,{from:7,goals:[2,3]});
assert.deepEqual(check(1,more).state.done,[1,2,3]);
assert.equal(check(1,more,[1,7,2,3]).walk,null);
assert.equal(check(1,more,[1,7,2,3]).state.pos,3);
assert.deepEqual(check(2,{tp:{at:now}},[3]).walk,{from:3,goals:[2]});
assert.equal(check(5,p,[1]).write,null);
assert.equal(check(11,p,[1]).write,null);
assert.deepEqual(check(0,{},[5,11,7,7,-1,50,null,'1']).state.done,[7]);
assert.equal(check(0,{},[1]).state.done.length,0);
const completed={...more,career:{at:now+6},at:{at:now+7}};
const extra={'disc.iq.iq-ru-pilot-0.1':{mode:'result'},'disc.types.v1.ru':{answers:Array(20).fill(0),time:now+8},
 'disc.socionics.v1':{step:8,answers:Array(32).fill(2)},'selfmio.enn.1.ru':{done:true,a:Array(45).fill(1)}};
const end=check(0,completed,[1,7,2,3],extra,['disc']);
assert.deepEqual(end.state.done.slice().sort((a,b)=>a-b),all.slice(0,10));
assert.equal(end.upcoming(),0);
assert(end.paid(1)&&!end.paid(2)&&end.achieved(0)&&end.achieved(1)&&end.achieved(2)&&!end.achieved(3));
const js=fs.readFileSync('docs/ru/portrait/journey.js','utf8');
new vm.Script(js);
assert(!/selfmio\.example|openai\.|demoEmail|setWidgetState|function buy\(/.test(js));
assert.equal((js.match(/fetch\(/g)||[]).length,1);
assert(js.includes("fetch(new URL(endpoint+'/portrait/me'")&&js.includes('progressOnly:true'));
const savedRows=[7,5,9,3,2,1,6,8,4,10,11,7].map((k,i)=>({kind:tests[k].kind,at:now+i}));
const restored=rows=>progress(tests,0,{},[],()=>null,()=>assert.fail('never cache account progress'),[2,1],rows);
const path=restored(savedRows.slice().reverse());
assert.deepEqual(path.state.done,[7,5,9,3,2,1,6,8,4,10,11]);
assert.equal(path.state.pos,11);assert.equal(path.upcoming(),0);
assert(!path.asDone(3));
assert.deepEqual(restored(savedRows.filter(x=>x.kind!=='tp')).state.done,[7,5,9,2,3,1,6,8,4,10,11]);
assert.equal(restored([]).state.pos,0);
assert.equal(restored(savedRows.slice(0,2)).state.pos,5);
const files=['','big-five','temperament','career-test','attachment','iq-pilot','emotional-intelligence','personality-types','socionics','enneagram','anxiety'];
for(const [i,name] of files.entries()){
 const html=fs.readFileSync('docs/ru/'+name+'/index.html','utf8');
 assert(html.includes('window.smResult?.(')&&html.includes(name==='iq-pilot'?js:'/ru/portrait/journey.js?v='),name);
 assert(html.includes('window.smResult?.(')&&new RegExp('smResult\\?\\.\\([^,]+,'+(i+1)+'[,)]').test(html),name);
}
console.log('11 result hooks, all starts, cross-peak moves, reopens, optional steps, local state and purchases OK');
// The same account data must work with every catalog. English is served at the root.
const config=require('../site.config.json');
const keys=Object.keys(require('../src/locales/portrait/journey/en.json')).sort();
for(const lang of config.languages){
 const prefix=lang===config.defaultLang?'':'/'+lang;
 const read=f=>fs.readFileSync('docs'+prefix+'/'+f,'utf8');
 const copy=require('../src/locales/portrait/journey/'+lang+'.json');
 assert.deepEqual(Object.keys(copy).sort(),keys,lang);
 const bundle=read('portrait/journey.js'),client=read('portrait/portrait.js');
 const settings=require('../src/locales/portrait/settings.json')[lang];
 assert(client.includes(JSON.stringify(settings.title))&&client.includes('#settings'));
 assert.equal(new Set(Object.values(settings.avatarNames)).size,8);
 assert(client.includes(JSON.stringify(settings.avatarNames)),lang+' avatar labels');
 for(const key of ['tips','news','offers','language','reminder','end','save'])assert(client.includes(JSON.stringify(settings[key])),lang+' '+key);
 new vm.Script(bundle);
 const J=JSON.parse(bundle.match(/^const J=(.*);$/m)[1]);
 const accountTitle=require('../src/locales/navigation/header.json')[lang].account;
 assert.equal(J.portrait,accountTitle);
 assert.equal(require('../src/locales/portrait/'+lang+'.json').title,accountTitle);
 assert(read('portrait/index.html').includes('<h1>'+accountTitle+'</h1>'));
 assert.equal(J.lang,lang);assert.equal(J.home,prefix+'/portrait/');
 assert.equal(J.save,copy.save);assert(client.includes(copy.password)&&client.includes('journey:records?1:undefined'));
 assert(bundle.includes('lang:J.lang,journey:1,progressOnly:true'));
 const catalog=JSON.parse(bundle.match(/installJourney\((\[null,.*?\]),"#selfmio/)[1]);
 assert.deepEqual(catalog.slice(1).map(t=>t.kind),tests.slice(1).map(t=>t.kind));
 // A saved interest may change the next test, never the history or local storage.
 for(const preferred of ['career','disc','at']){
  const rows=[{kind:'iq',at:now}];
  const next=()=>progress(catalog,0,{},[],()=>null,()=>assert.fail('write'),[],rows,J,preferred);
  assert.deepEqual(next().state.done,[6]);
  assert.equal(catalog[next().upcoming()].kind,preferred);
  rows.push({kind:preferred,at:now+5});
  assert.notEqual(catalog[next().upcoming()]?.kind,preferred);
 }
 const m=progress(catalog,0,{},[],()=>null,()=>assert.fail('write'),[],savedRows,J);
 assert.deepEqual(m.state.done,path.state.done);
 assert.deepEqual(m.groups.map(x=>x.peak),[copy.p1,copy.p2,copy.p3,copy.p4]);
 assert(m.groups.every((_,i)=>m.achieved(i)));
 const script=prefix+'/portrait/journey.js?v=';
 assert(read('portrait/index.html').includes(script));
 for(const [i,name] of files.entries()){
  const page=read((name?name+'/':'')+'index.html');
  assert.equal(catalog[i+1].href,prefix+'/'+(name?name+'/':''));
  assert(page.includes(name==='iq-pilot'?bundle:script),lang+'/'+name);
  assert(new RegExp('smResult\\?\\.\\([^,]+,'+(i+1)+'[,)]').test(page),lang+'/'+name);
 }
}
console.log('Localized account and 11 result pages for each of',config.languages.length,'languages OK');
