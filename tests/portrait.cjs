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

const cfg=require('../site.config.json');
for(const lang of cfg.languages){
  const prefix=lang===cfg.defaultLang?'':lang+'/';
  const base=path.join(__dirname,'..','docs',prefix);
  const read=sub=>fs.readFileSync(path.join(base,sub,'index.html'),'utf8');
  const page=read('portrait'),copy=require('../src/locales/portrait/'+lang+'.json');
  const js=fs.readFileSync(path.join(base,'portrait/portrait.js'),'utf8');
  assert.match(page,/noindex,nofollow/);
  assert.doesNotMatch(page,/360-feedback\/start\/#account/,lang);
  assert.doesNotMatch(js,/account\?address\(account\.email\)/,lang);
  assert(js.includes('href="#history"')&&js.includes('sm-result-row')&&!js.includes('main.append(featured)'),lang);
  assert(js.includes('id="history"')&&js.includes('id="auth-slot"'),lang);
  assert.match(page,/name="referrer" content="no-referrer"/);
  assert.doesNotMatch(page,/mc\.yandex|googletagmanager|metrika|__\w+__|undefined/i);
  assert(page.includes('dir="'+(lang==='ar'?'rtl':'ltr')+'"'),lang);
  assert(page.includes('<h1>'+copy.title+'</h1>'),lang);
  assert(js.includes('lang:T.lang')&&js.includes('"lang":"'+lang+'"')&&js.includes(copy.pages),lang);
  assert(page.match(/<details id="language"[^>]*>\s*<summary[^>]*>[\s\S]*?<\/summary>/)?.[0].includes('href="#flag-'+lang+'"'),lang);
  const options=[...page.matchAll(/<a href="([^"]+)" [^>]*data-lang="([^"]+)"( aria-current="page")?>(.*?)<\/a>/g)];
  assert.deepEqual(options.map(x=>x[2]),cfg.languages);
  const current=new URL(prefix+'portrait/',cfg.siteUrl);
  for(const [,value,target,selected,content] of options){
    assert(content.includes('href="#flag-'+target+'"')&&page.includes('<symbol id="flag-'+target+'"'),lang+' '+target);
    assert.equal(new URL(value,current).pathname,'/'+(target===cfg.defaultLang?'':target+'/')+'portrait/');
    assert.equal(!!selected,target===lang);
  }
  for(const key of ['privacy','consent','offer','services','refund','tests','extended-report/thanks']){
    const html=read(key);
    const href=key==='services' ? html.match(/<details class="product" id="portrait"[^>]*>[\s\S]*?<a href="([^"]*portrait\/)">[^<]*<\/a><\/p><\/div>/)?.[1]
      : html.match(/<a href="([^"]*portrait\/)">[^<]*<\/a><\/(?:p><\/)?section>/)?.[1];
    assert(href,lang+' '+key);
    assert.equal(new URL(href,new URL(prefix+key+'/',cfg.siteUrl)).href,current.href);
  }
  for(const key of ['','big-five','temperament','career-test'])assert(read(key).includes("box.id='portrait-next'"),lang+key);
  assert(read('attachment').includes("location.assign('../portrait/')"),lang);
  const test=require('../src/portrait/model')(copy);
  assert(test.routes.every((_,i)=>test.hint(p,i)&&!test.hint(p,i).includes('undefined')),lang);
}
console.log('Verified private account, language picker, disclosures and result links in',cfg.languages.length,'languages');
