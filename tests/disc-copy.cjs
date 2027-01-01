'use strict';
// Local checks after building. DISC wording and its shared equivalents can differ within one language.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const docs = file => fs.readFileSync(path.join(root,'docs',file),'utf8');
const src = file => fs.readFileSync(path.join(root,'src',file),'utf8');
const config = require('../site.config.json');
const variants = require('../src/disc-overrides.json');
const template = src('template.html');
const BLOCK_KEYS = JSON.parse(template.match(/var BLOCK_KEYS = (\[.*?\]);/)[1].replace(/'/g,'"'));
const KEYS = Array.from('DISC');
const model = {BLOCK_KEYS, KEYS};
vm.runInNewContext(src('disc-result.js'),model);
assert.equal(BLOCK_KEYS.length,24);
for(const order of BLOCK_KEYS)assert.deepEqual([...order].sort(),[...KEYS].sort());
for(let D=1;D<=24;D++){
  for(let I=0;I<=Math.min(D,24-D);I++){
    const net={D,I,S:-Math.floor((D+I)/2),C:-Math.ceil((D+I)/2)};
    assert.equal(model.classify({net}).key,I>=3 && I>=Math.round(D*0.4) ? 'DI':'D');
  }
}
function asset(page, prefix){
  const name=page.match(new RegExp('src="/('+prefix+'[-a-z0-9]+[.]js)"'))?.[1];
  assert(name,prefix);
  return docs(name);
}
const params = s => s.match(/\{[a-zA-Z0-9_]+\}|<[^>]+>/g) || [];
const parts = s => s.split(/\{\w+\}/g).map(t=>t.trim()).filter(Boolean);
for(const lang of config.languages){
  const L = require('../src/typo.js')(JSON.parse(src('locales/'+lang+'.json')));
  const overrides=variants[lang] || {};
  const base=lang===config.defaultLang?'':lang+'/';
  const page=docs(base+'index.html'), other=docs(base+'big-five/index.html');
  assert.equal(L.blocks.length,24);
  for(const [i,row] of L.blocks.entries()){
    for(const k of BLOCK_KEYS[i]){
      assert(row[k] && page.includes(JSON.stringify(row[k])),lang+' '+(i+1)+k);
    }
  }
  for(const [kind,entries] of Object.entries(overrides)){
    const target=kind==='email'?'result-email-':kind==='delivery'?'delivery-':null;
    const here=target?asset(page,target):page, there=target?asset(other,target):other;
    for(const [field,text] of Object.entries(entries)){
      const message=lang+' '+kind+'.'+field;
      if(kind!=='email'){
        const original=({pay:L.content.product.pay, display:L.content.situations.display, delivery:L.content.delivery})[kind][field];
        assert.deepEqual(params(text),params(original),message);
      }
      assert(parts(text).every(part=>here.includes(part)),message);
      assert(!there.includes(parts(text).sort((a,b)=>b.length-a.length)[0]),'Big Five: '+message);
    }
  }
}
console.log('DISC wording, form isolation, answer keys and profile thresholds OK for '+config.languages.length+' languages');
