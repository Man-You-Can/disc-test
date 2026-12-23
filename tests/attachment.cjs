'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const model=require('../src/attachment/model')();
const questions=require('../src/attachment/questions.ru.json');
const profiles=require('../src/attachment/profiles.ru.json');
const reflections=require('../src/attachment/reflections.ru.json');
const examples=require('../src/attachment/examples.json');
const {page}=require('../src/attachment/build');
const example=[5,4,4,4,2,2,2,4,3,4,1,2,3,3,4,3,5,4,1,2,4,2,3,3];
const approved=[[1,4,8,16,17,21],[5,9,12,13,20,24],[2,6,7,11,19,22],[3,10,14,15,18,23]];
const all=approved.flat().sort((a,b)=>a-b);
assert.deepEqual(all,Array.from({length:24},(_,i)=>i+1));
assert.deepEqual(Object.values(model.keys).flatMap(k=>[k.direct,k.reverse]),approved);
assert.equal(questions.length,12);
assert.equal(reflections.length,12);
for(let i=0;i<12;i++){
  assert.equal(questions[i].items.length,2);
  assert.ok(['both','one','two','reflect','phrase'].every(k=>reflections[i][k].length>10));
  for (const k of Object.values(model.keys)) assert.equal(k.direct.concat(k.reverse).filter(n=>Math.ceil(n/2)===i+1).length,1);
}
assert.equal(Object.keys(profiles).length,9);
assert.equal(new Set(Object.values(profiles).map(p=>p.title)).size,9);
for(const p of Object.values(profiles)) assert.ok(['summary','practice','title','example','phrase'].every(k=>p[k].length>10));
const approvedText=path.join(__dirname,'../private/attachment/questionnaire-ru-v01.md');
if(fs.existsSync(approvedText)){
  const section=fs.readFileSync(approvedText,'utf8').split('## 12 ситуаций')[1].split('## Ключ')[0];
  assert.deepEqual(questions.flatMap(q=>q.items),Array.from(section.matchAll(/^\d+\. (.*)$/gm),m=>m[1]));
}
const known=model.score(example);
assert.equal(known.profile,'HL');
assert.equal(known.anxiety.sum,46);
assert.equal(known.avoidance.sum,26);
assert.equal(Math.round(known.anxiety.index),71);
assert.equal(Math.round(known.avoidance.index),29);
assert.equal(model.highlight(example),0);
assert.deepEqual(examples.HL,example);
for(const id of Object.keys(profiles)){
  assert.equal(model.score(examples[id]).profile,id);
  assert.ok(model.highlight(examples[id])>=0);
}
assert.throws(()=>model.score([]));
for(const invalid of [-1,0,6,'4',NaN,1.3,{},false])assert.throws(()=>model.score([invalid,...example.slice(1)]));
for(let i=1;i<=5;i++)assert.equal(model.score(Array(24).fill(i)).status,'uniform');
assert.equal(model.score(Array(24).fill(null)).status,'missing');
assert.equal(model.score(Array(24)).status,'pending');
assert.equal(model.score([undefined,...example.slice(1)]).status,'pending');
assert.equal(model.score([null,...Array(23).fill(4)]).status,'uniform');
const skipped=example.slice();
for(const pos of [1,5,2,3])skipped[pos-1]=null;
assert.equal(model.score(skipped).anxiety.n,10);
assert.equal(model.score(skipped).anxiety.sum,37);
assert.equal(model.score(skipped).avoidance.n,10);
assert.equal(model.score(skipped).avoidance.sum,20);
skipped[8]=null;
assert.deepEqual(model.score(skipped),{status:'missing',review:[0,4,8]});
function make(a,d,n){
  const values=Array(24).fill(null);
  [a,d].forEach((sum,j)=>{
    const seq=approved[j*2].concat(approved[j*2+1]);
    for(let i=0;i<n;i++){
      const v=1+Math.min(4,Math.max(0,sum-n-4*i));
      values[seq[i]-1]=i<6?v:6-v;
    }
  });
  if(new Set(values.filter(Boolean)).size===1){values[0]=4;values[4]=4;}
  return values;
}
let checked=0;
const used=new Set();
for(const n of [10,11,12])for(let a=n;a<=5*n;a++)for(let d=n;d<=5*n;d++){
  const result=model.score(make(a,d,n));
  const band=s=>s/n<2.5?'L':s/n<=3.5?'M':'H';
  assert.equal(result.status,'ok');assert.equal(result.profile,band(a)+band(d));
  assert.equal(result.anxiety.sum,a);assert.equal(result.avoidance.sum,d);
  assert.ok(profiles[result.profile]);used.add(result.profile);checked++;
}
assert.equal(used.size,9);
for(const gallery of [false,true]){
  const html=page(gallery);
  assert.ok(!/https?:\/\/(?!www.w3.org)/.test(html));
  assert.ok(!/localStorage|sessionStorage|document\.cookie|fetch\(/.test(html));
  new Function(html.match(/<script>([\s\S]*)<\/script>/)[1]);
}
console.log('Attachment scoring OK:',checked,'score pairs with 10–12 answers, 9 profiles, control example, omissions and validation');
module.exports={example,make};
