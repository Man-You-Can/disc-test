'use strict';
// Run from the repository root. All HTTP requests are intercepted, including checkout.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT||'playwright');
const {enOrder}=require('../src/enneagram/model');
const {languages,siteUrl}=require('../site.config.json');
const answers=enOrder.flatMap(row=>row.map(i=>i===1||i===8?4:1));
async function exercise(browser,l,width){
 const context=await browser.newContext({viewport:{width,height:810},serviceWorkers:'block'});
 const errors=[],orders=[],base=siteUrl+'/'+(l==='en'?'':l+'/')+'enneagram/';
 await context.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),p=url.pathname;
  if(url.origin===siteUrl){
   const f=path.join(__dirname,'../docs',p,p.endsWith('/')?'index.html':'');
   if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  }
  if(req.resourceType()==='script')return r.fulfill({contentType:'application/javascript',body:''});
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, GET, OPTIONS'};
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  let json={ok:true};
  if(p==='/pay/offer')Object.assign(json,{offer:true,prices:{},enneagramReport:true,enneagramReportIntl:true});
  if(/^\/pay\/(enneagram|enneaduo)\/order$/.test(p)){
   const order=(p.includes('duo')?'ED':'EN')+'-261226-ABC123';
   orders.push(req.postDataJSON());
   Object.assign(json,{paid:true,key:'a'.repeat(24),order});
  }else if((req.postData()||'').includes(answers.join(''))||url.href.includes(answers.join('')))errors.push('unexpected answers');
  if(p==='/pay/status')Object.assign(json,{reportReady:true,status:'sent'});
  if(p==='/pay/report')return r.fulfill({headers,contentType:'application/pdf',path:path.join(__dirname,'../src/enneagram/samples/enneagram-personal-'+l+'.pdf')});
  return r.fulfill({headers,json});
 });
 const p=await context.newPage();p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(l,e.message)});
 const inspect=async name=>{
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   if(overflow>1)errors.push(name+' overflow '+overflow);
   if(process.env.SHOTS&&['ru','ar'].includes(l))await p.screenshot({path:path.join(process.env.SHOTS,l+width+name+'.png')});
 };
 await p.goto(base);await inspect('start');
 await p.selectOption('#ty-a','4');await p.selectOption('#ty-b','4');
 assert(await p.isVisible('#ty-buy-pair'));assert.equal(await p.locator('#ty-pair .ty-tip').count(),1);
 await p.click('#ty-start');await inspect('first');
 assert(await p.isDisabled('#ty-form [type=submit]'));
 const fill=([from,to,answers])=>{
  for(let n=from;n<to;n+=3){
   for(let j=n;j<n+3;j++)document.querySelector('input[name=r'+j+'][value="'+answers[j]+'"]').click();
   document.querySelector('#ty-form [type=submit]').click();
  }
 };
 await p.evaluate(fill,[0,6,answers]);await p.click('#ty-back');assert.equal(await p.locator('#ty-form :checked').count(),3);
 await p.reload();await p.click('#ty-continue');
 await p.evaluate(fill,[6,45,answers]);await p.click('#esSkip');
 await p.waitForSelector('#ty-advice');assert.equal(await p.locator('.en-top').count(),2);await inspect('result');
 await p.click('[data-choice="10"]');assert(!(await p.isVisible('#ty-buy')));
 await p.click('[data-choice="8"]');
 for(const suffix of ['','-pair']){
  const box=p.locator('#ty-buy'+suffix);
  await box.locator('summary').click();await box.locator('input[type=email]').fill('qa@example.invalid');
  for(const name of ['consent','terms'])await box.locator('[name='+name+']').check();
  await box.locator('[type=submit]').scrollIntoViewIfNeeded();await inspect('pay'+suffix);
  await box.locator('[type=submit]').click();await p.waitForSelector('#ty-download'+suffix);
  const o=orders.at(-1);assert.equal(o.lang,l);assert(o.consent&&o.terms);
  assert.equal(o.code,suffix?'ED1.18':'EN1.'+answers.join('')+'8');
  assert.equal(o.price,require('../src/enneagram').read(l).amounts[+!!suffix]);
  if(l==='ru'&&browser.browserType().name()==='chromium'){
    const [download]=await Promise.all([p.waitForEvent('download'),p.click('#ty-download'+suffix)]);
    assert((await download.suggestedFilename()).endsWith('.pdf'));
  }
 }
 assert.equal(orders.length,2);
 await p.goto(base+'?order=ED-261226-ABC123&pay=success');await p.waitForSelector('#ty-download-pair');
 assert.match(await p.getAttribute('meta[name=robots]','content'),/noindex/);
 assert.deepEqual(errors,[],l+' '+errors.join(', '));
 await context.close();console.log(browser.browserType().name(),l,width,'OK');
}
(async()=>{
 for(const engine of (process.env.ENGINE?[process.env.ENGINE]:['chromium','webkit'])){
  const b=await pw[engine].launch();
  try{
   for(const l of process.argv.length>2?process.argv.slice(2):engine==='chromium'?languages:['ru','ar','zh-hant','en'])await exercise(b,l,engine==='webkit'?390:l==='ru'?375:l==='en'?1280:320);
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
