'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const source = path.join(root, 'src/attachment');
const calculate = require('../src/attachment/interpret');
const model = require('../src/attachment/model')();
const samples = require('../src/attachment/examples.json');
const langs = Object.keys(require('../src/attachment/blank.json'));
assert.equal(langs.length,13);
for(const lang of langs){
  const copy = require(path.join(source, 'lang',lang+'.json'));
  const dest = path.join(root,'docs',lang==='en'?'':lang,'attachment');
  const pages = ['','pdf','what','profiles','results','report','faq'];
  assert.equal(copy.questions.length,12);
  assert.equal(copy.ui.labels.length,6);
  assert.deepEqual(copy.questions.map(q=>q.items.length),Array(12).fill(2));
  assert.equal(copy.steps.length,12);
  assert.equal(copy.reflections.length,12);
  if(lang==='ru')assert.deepEqual(copy.questions,require('../src/attachment/questions.ru.json'));
  for(const [key,answers] of Object.entries(samples)){
    const out=calculate(model,answers);
    assert.equal(out.profile,key);
    assert(copy.profiles[key].summary && copy.profiles[key].practice);
    assert.equal(new Set(out.focus).size,3);
    out.rows.forEach(row=>assert(copy.reflections[row.i][row.kind]));
    for(const n of out.focus)assert.equal(calculate(model,answers,n).focus[0],n);
  }
  assert.deepEqual(copy.evidence.pairs.flat(),samples.HL);
  for(const part of pages){
    const text=fs.readFileSync(path.join(dest,part,'index.html'),'utf8');
    assert(text.includes('at-menu') && text.includes('hreflang='));
    if(!part)assert(text.includes('AT1') && text.includes('/attachment/order') && text.includes('id="at-start"'));
    if(part==='pdf')assert(text.includes('id="pmForm"') && text.includes('attachment-test-'));
  }
  const example=fs.readFileSync(path.join(dest,'example.pdf'));
  assert(example.length>100000 && example.equals(fs.readFileSync(path.join(source,'sample',lang,'example.pdf'))));
}
console.log(langs.length+' languages, 9 profiles and 7 pages per language OK');
