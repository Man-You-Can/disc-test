'use strict';
// Browser acceptance. The bank, email, analytics and every POST are intercepted even on a live read.
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {profile,evaluate,notation}=require('../src/types/model'),types=require('../src/types');
const cfg=require('../site.config.json'),langs=cfg.languages;
const live=process.argv.includes('--online'),root=path.resolve('docs'),base='https://disc-test.org/';
const prices=process.env.OFFER?require(path.resolve(process.env.OFFER)):null;
const codes=new Set();
for(let i=0;i<16;i++){
 const a=Array.from({length:20},(_,j)=>(i>>(3-j%4))&1);
 const r=evaluate(a);assert.equal(r.index,i);
 const s=r.scores.map(n=>n?3:2);
 assert.equal(profile(s).index,i);
 assert.match(notation(s,'RU'),/^[EI][SN][TF][JP]$/);
 for(const l of ['',null,'KR','-','ZZ'])assert.equal(notation(s,l),'');
 codes.add(notation(s,'RU'));
}
assert.equal(codes.size,16);
assert.throws(()=>evaluate([0]));assert.throws(()=>profile([3,5,0,6]));
const input='01101001001101011010',expected=evaluate(Array.from(input,Number));
async function run(b,lang){
 const p=await b.newPage({locale:lang,viewport:{width:lang==='en'?1280:375,height:840},serviceWorkers:'block'});
 const prefix=lang==='en'?'':lang+'/',page=base+prefix+types.prefix;
 const errors=[],posts=[],order='TY-'+(lang==='ru'?'':lang.toUpperCase()+'-')+'261225-A2BCDE';
 const product=types.product(lang,1),price=prices?.langs[lang]||prices?.prices[product.currency]||{offer:3.79,regular:7.89};
 const local={ok:true,offer:true,minutes:1440,prices:{[product.currency]:price},typesReport:true,typesReportIntl:true,langs:{[lang]:price}};
 let quoted,attempt=0,download=false;
 const shot=async label=>{if(process.env.SHOTS&&['ru','ar','en'].includes(lang))await p.screenshot({path:process.env.SHOTS+'/'+lang+'-'+label+'.png'})};
 p.setDefaultTimeout(live?20000:5000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(l=>{localStorage.setItem('disc.lang',JSON.stringify(l));localStorage.setItem('disc.consent','"noted"')},lang);
 await p.route('**/*',async r=>{
  const q=r.request(),u=new URL(q.url()),headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  const json=data=>r.fulfill({headers,json:data});
  if(q.method()==='GET'&&u.href.startsWith(base)){
   if(live)return r.continue();
   const f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   if(f.startsWith(root+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  }
  if(q.method()==='GET'&&u.pathname==='/pay/offer'){
   if(live&&u.hostname==='api.disc-test.org'){const resp=await r.fetch();quoted=await resp.json();return r.fulfill({response:resp})}
   quoted=local;return json(local);
  }
  if(q.method()==='POST'&&u.pathname.startsWith('/pay/')){
   const a=q.postDataJSON();posts.push([u.pathname,a]);
   if(u.pathname==='/pay/types/order'){
    if(++attempt===1)return json({ok:false,error:'offer expired',price:price.regular});
    return json({ok:true,order,key:'x'.repeat(24),url:'https://example.invalid/pay'});
   }
   if(u.pathname==='/pay/status')return json({ok:true,status:'sent',reportReady:true});
   if(u.pathname==='/pay/report'){download=true;return r.fulfill({headers,contentType:'application/pdf',body:'%PDF-1.6 test'})}
  }
  if(u.href==='https://example.invalid/pay')return r.fulfill({contentType:'text/html',body:'<p>Bank test</p>'});
  if(q.resourceType()==='script')return r.fulfill({contentType:'text/javascript',body:''});
  return json({ok:true});
 });
 const width=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width');
 try{
  await p.goto(page,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#ty-start');await width();await shot('start');
  assert(!/mbti/i.test(await p.content()));
  assert.equal(new Set(types.read(lang).names).size,16);
  await p.click('#ty-start');assert(await p.isDisabled('#ty-form button[type=submit]'));
  await p.click('#ty-form label:first-child');await p.click('#ty-form button[type=submit]');await p.click('#ty-back');
  assert(await p.isChecked('#ty-form input[value="0"]'));await shot('question');
  await p.click('#ty-form button[type=submit]');await p.reload({waitUntil:'domcontentloaded'});await p.click('#ty-continue');
  await p.evaluate(s=>{for(let j=1;j<20;j++){
   document.querySelector('#ty-form input[value="'+s[j]+'"]').click();document.querySelector('#ty-form [type=submit]').click();
  }},input);
  await p.click('#esSkip');await p.waitForSelector('.ty-country summary');
  assert(!await p.isVisible('#ty-market'));
  assert(await p.isVisible('#ty-run .ty-tip'));
  await p.click('.ty-country summary');await p.waitForSelector('#ty-market');
  assert.equal(await p.textContent('#ty-code'),'');
  assert.equal(await p.textContent('#ty-run h1'),types.read(lang).names[expected.index]);
  await p.selectOption('#ty-market','RU');assert.equal(await p.textContent('#ty-code'),notation(expected.scores,'RU'));
  await width();await shot('result');await p.selectOption('#ty-market','-');assert.equal(await p.textContent('#ty-code'),types.read(lang).extra[4]);
  assert.equal(posts.length,0);
  await p.click('#ty-checkout summary');const submit='#ty-checkout button[type=submit]';
  await p.waitForSelector(submit+':enabled');await width();
  await p.locator('#ty-buy').scrollIntoViewIfNeeded();await shot('payment');
  assert.equal(await p.locator('#ty-checkout input:checked').count(),0);
  await p.fill('#ty-checkout input[type=email]','site-qa@example.invalid');
  await p.check('#ty-checkout [name=consent]');await p.click(submit);assert.equal(posts.length,0);
  await p.check('#ty-checkout [name=terms]');await p.click(submit);
  await p.waitForSelector('#ty-buy [role=alert]:not(:empty)');
  await p.waitForFunction(()=>!document.querySelector('#ty-buy button').disabled);
  assert(quoted.typesReport&&quoted.typesReportIntl);
  const a=posts[0][1];assert.equal(a.currency,product.currency);assert.equal(a.lang,lang);
  assert.match(a.code,new RegExp('^TY1\\.'+input+'\\.\\d{13}$'));
  assert.equal(a.price,quoted.offer?price.offer:price.regular);assert.equal(a.market,undefined);
  await p.click(submit);await p.waitForURL('https://example.invalid/pay');
  assert.equal(posts[1][1].price,price.regular);
  await p.goto(page+'?order='+order+'&pay=ok',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#ty-download');const loaded=p.waitForEvent('download');await p.click('#ty-download');
  assert.equal((await loaded).suggestedFilename(),'Personality-profile.pdf');
  assert(download);assert.equal(posts.at(-1)[1].proof,a.proof);
  assert.deepEqual(errors,[]);console.log('PASS',lang,product.currency,a.price);
 } catch(e){console.error(lang,p.url(),errors,e.message.slice(0,320),posts.map(a=>a[0]));process.exitCode=1}
 finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const queue=process.env.LANGS?.split(',')||langs.slice();
  const worker=async()=>{while(queue.length)await run(b,queue.shift())};
  await Promise.all([worker(),worker(),worker()]);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
