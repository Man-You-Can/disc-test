'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const source = path.join(root, 'src/attachment');
const calculate = require('../src/attachment/interpret');
const model = require('../src/attachment/model')();
const samples = require('../src/attachment/examples.json');
const config = require('../site.config.json');
const core = JSON.parse(fs.readFileSync(path.join(root,'backend/apps-script/Code.gs'),'utf8').match(/^var DATA = (.*);$/m)[1]);
const langs = Object.keys(require('../src/attachment/blank.json'));
assert.equal(langs.length,13);
for(const lang of langs){
  const copy = require(path.join(source, 'lang',lang+'.json'));
  const dest = path.join(root,'docs',lang==='en'?'':lang,'attachment');
  const base = new URL(lang===config.defaultLang?'':lang+'/',config.siteUrl);
  const read = sub => fs.readFileSync(path.join(dest,'..',sub,'index.html'),'utf8');
  const main = sub => read(sub).match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const cards = ['', 'big-five/', 'temperament/', 'career-test/'];
  const embedded = ['disc/', 'results/', 'colors/', ...fs.readdirSync(path.join(dest,'../profiles'),{withFileTypes:true})
    .filter(x=>x.isDirectory() && /^[disc]{1,2}$/.test(x.name)).map(x=>'profiles/'+x.name+'/')];
  for (const sub of [...cards,...cards.map(p=>p+'pdf/'),...embedded]) {
    const body = main(sub);
    if (embedded.includes(sub)) assert.ok(body.includes('id="embedTest"'),lang+sub);
    const matches = [...body.matchAll(/<a [^>]*href="([^"]+)" data-goal="(?:home-attachment|test-attachment|attachment-article-start)">([\s\S]*?)<\/a>/g)];
    assert.equal(matches.length,1,lang+sub);
    assert.equal(new URL(matches[0][1],new URL(sub,base)).href,new URL('attachment/',base).href,lang+sub);
    assert.ok(matches[0][2].includes(copy.ui.facts),lang+sub);
  }
  assert.ok(!main('attachment/').includes('class="attachment-card '));
  for (const sub of ['consent','privacy','offer','refund']) assert.ok(read('attachment/').includes('../'+sub+'/#attachment'));
  const consent = core[lang].pd;
  assert.equal(consent.v,config.pdVersion);
  assert.ok(consent.text.includes(copy.ui.consent),lang);
  assert.ok(consent.text.includes(require('../src/locales/'+lang+'.json').content.consentDoc.paperForm),lang);
  for (const test of [...cards,'attachment/']) assert.ok(read(test+'pdf/').includes(consent.v),lang+test);
  const pages = ['','pdf','what','profiles','results','report','faq'];
  assert.equal(copy.questions.length,12);
  assert.equal(copy.ui.labels.length,6);
  assert.ok(copy.ui.choose.includes(copy.ui.labels[5]),lang+' skip option');
  const escaped = value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const guide=main('attachment/results/');
  assert.ok(guide.includes(escaped(copy.ui.nearGuide)),lang+' conditional boundary explanation');
  assert.ok(!guide.includes(escaped(copy.ui.near)),lang+' general guide must not report a personal score');
  const app=read('attachment/');
  for (const [k,v] of Object.entries(copy.checkout)) {
    const key=k==='orderTotal'?'total':k;
    assert.ok(app.includes(JSON.stringify(key)+':'+JSON.stringify(v)),lang+' attachment label '+k);
    if(k==='t0') assert.ok(v.includes('{price}'),lang+' total placeholder');
  }
  assert.ok(main('attachment/faq/').includes(escaped(copy.ui.a3)),lang+' FAQ');
  if(lang==='ru'){
    assert.deepEqual(copy.reflections,require('../src/attachment/reflections.ru.json'));
    assert.deepEqual(copy.profiles,require('../src/attachment/profiles.ru.json'));
  }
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
    const foot=text.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/);
    assert.ok(foot && foot[1].includes(escaped(copy.ui.facts)),lang+' '+part+' test duration');
    assert(text.includes('at-menu') && text.includes('hreflang='));
    if(!part)assert(text.includes('AT1') && text.includes('/attachment/order') && text.includes('id="at-start"'));
    if(part==='pdf')assert(text.includes('id="pmForm"') && text.includes('attachment-test-'));
  }
  const example=fs.readFileSync(path.join(dest,'example.pdf'));
  assert(example.length>100000 && example.equals(fs.readFileSync(path.join(source,'sample',lang,'example.pdf'))));
}
console.log(langs.length+' languages, 9 profiles and 7 pages per language OK');
