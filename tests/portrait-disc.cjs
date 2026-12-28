'use strict';
// Run after node build.js. Use the same block order, labels and data as the site.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const config=require('../site.config.json'),model=require('../src/portrait/model');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=['src/disc-profile.js','src/portrait/disc.js','src/portrait/free.js'].map(read).join('\n');
const {localDiscScores,discChartScores,portraitDisc}=vm.runInNewContext(code+'\n;({localDiscScores,discChartScores,portraitDisc})');
const blocks=read('src/template.html').match(/var BLOCK_KEYS = (\[[^\]]+\]);/)[1].match(/[DISC]{4}/g);
const at=Date.now()-60000;
const raw={t:new Date(at).toISOString(),
 m:blocks.map((b,i)=>b.indexOf('DDDDIIIIIIISSSSSSSSCCCCC'[i])),
 l:blocks.map((b,i)=>b.indexOf('DDDDDDDIIIISSSSSSSSCCCCC'[(i+12)%24]))};
const scores=localDiscScores(raw,blocks);
assert.equal(scores.at,at);
assert.deepEqual(Array.from(scores.v),[-3,3,0,0]);
assert.deepEqual(Object.values(scores.most),[4,7,8,5]);
assert.deepEqual(Object.values(scores.least),[7,4,8,5]);
for(const r of [null,{}, {...raw,l:raw.m},{...raw,m:raw.m.slice(1)},{...raw,m:['1',...raw.m.slice(1)]}]){
 assert.equal(localDiscScores(r,blocks),null);
}
const remote=discChartScores(scores.v,[4,7,8,5]);
assert.deepEqual(remote.most,scores.most);
assert.deepEqual(remote.least,scores.least);
for(const counts of [undefined,[],[4,7,8],[4,7,8,4],[12,4,4,4],[8,2,7,7],[4.5,6.5,8,5]]){
 assert.equal(discChartScores(scores.v,counts),null);
}
for(const lang of config.languages){
 const folder='docs/'+(lang===config.defaultLang?'':lang+'/')+'portrait/';
 const bundle=read(folder+'portrait.js');
 const t=JSON.parse(bundle.match(/\nmountPortrait\(.*?\],(\{.*\})\);\}\)\(\);/s)[1]);
 const copy=JSON.parse(read(folder+'free-report.js').match(/\nconst copy=(.*);\nexport/)[1]);
 const M=model(t);
 const render=(v,local)=>portraitDisc({kind:'disc',v,at},local,M,t,copy,String,()=>'');
 assert(t.disc.buy.includes('{price}')&&t.disc.again&&t.discNetOnly&&t.reportPrice);
 assert(t.discNetOnly.includes(t.discSync));
 assert.equal(render(scores.v,remote),render(scores.v,scores));
 for(const local of [scores,remote,null]){
   const html=render(scores.v,local);
   assert(html.includes(copy.profiles.I.name)&&html.includes(t.disc.intro.I));
   assert(copy.styles.I.traits.every(trait=>html.includes(trait)));
   assert.deepEqual([...html.matchAll(/<strong dir="ltr">(\d+%)<\/strong>/g)].map(m=>m[1]),['44%','56%','50%','50%']);
   assert.equal((html.match(/<polyline /g)||[]).length,local?3:1);
   assert.equal((html.match(/aria-pressed=/g)||[]).length,local?3:0);
   assert.doesNotMatch(html,/undefined|null/);
 }
 for(const v of [[0,0,0,0],[6,6,-6,-6]]){
   const html=render(v,null);
   assert(html.includes(t.mixed));
   assert.doesNotMatch(html,/class="qualities"|class="disc-code"/);
 }
 for(const key of Object.keys(copy.profiles)){
   const v=Array.from('DISC',k=>key.length===1?(k===key?9:-3):k===key[0]?8:k===key[1]?4:-6);
   const html=render(v,null);
   assert(html.includes(copy.profiles[key].name)&&html.includes(t.disc.intro[key]),lang+' '+key);
 }
}
console.log('DISC profiles, local and saved scores and localized chart labels OK in',config.languages.length,'languages');
