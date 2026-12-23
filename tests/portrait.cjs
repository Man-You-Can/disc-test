'use strict';
// Run after a full multilingual build.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const m=require('../src/portrait/model')();
const now=Date.now();
const results=[[0,12,-4,-8],[60,54,50,45,34,41,52,48,50,88,22,44,55,33,40],[5,11,14,16,5,7],[350,200]]
  .map((v,i)=>({kind:['disc','bf','career','at'][i],v,at:now}));
const p=m.combine(results);
assert.equal(m.price,299000);
assert.equal(Object.keys(p).length,5);
assert.deepEqual(p.tp.v,[50,66]);
assert.match(m.hint(p,0),/энтузиазм/);
assert.equal(m.hint(m.combine(results.slice(0,1)),0),'');
assert(m.routes.every((_,i)=>m.hint(p,i)));
assert.equal(m.clean({...p.at,v:[350,999]}),null);
assert.equal(m.clean({...p.disc,v:[0,1,1,0]}),null);
assert.deepEqual(m.combine([...results,{...p.disc,at:now-1,v:[0,0,0,0]}]),p);
const dir=path.join(__dirname,'..','docs','ru');
const html=key=>fs.readFileSync(path.join(dir,key,'index.html'),'utf8');
for(const key of ['','tests','big-five','temperament','attachment','career-test','extended-report/thanks','offer','services','privacy','consent','refund']){
  assert.match(html(key),/<a href="[^"]*ru\/portrait\/" class="personal-link"[^>]*>.*?<span>Личный кабинет<\/span><\/a>/,key);
}
assert.match(html('portrait'),/noindex/);
const client=fs.readFileSync(path.join(dir,'portrait/portrait.js'),'utf8');
assert.doesNotMatch(client,/Вход на 12 часов|Подписки на рассылку нет/);
assert.match(client,/credentials:'include'/);
assert.match(client,/Получить ссылку и код/);
assert.match(client,/api\('link'/);
assert.match(client,/autocomplete="one-time-code"/);
assert.doesNotMatch(client,/После пяти попыток|8 цифр<input/);
assert.doesNotMatch(client,/sessionStorage\.setItem\(session,/);
for(const key of ['privacy','consent']){
  assert.match(html(key),/по ссылке или четырёхзначному коду/);
  assert.match(html(key),/400 дней с последнего обращения/);
  assert.doesNotMatch(html(key),/срок сеанса 12 часов/);
}
assert.doesNotMatch(html('portrait'),/mc\.yandex|googletagmanager|metrika/i);
assert.match(html('attachment'),/disc\.portrait\.at/);
assert.match(html('offer'),/2 990/);
assert.match(html('privacy'),/365 дней/);
assert.equal(fs.readFileSync(path.join(dir,'portrait/example.pdf')).subarray(0,5).toString(),'%PDF-');
console.log('Portrait: links, private page, derived temperament, hints, validation, sample OK');
