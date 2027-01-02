'use strict';
// node tests/full-portrait-browser.cjs [--webkit]. All requests are intercepted locally.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const pw=require('playwright'),{siteUrl}=require('../site.config.json');
const docs=path.resolve(__dirname,'../docs'),root=siteUrl+'/ru/',url=root+'full-portrait/';
const headers={'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
const now=Date.now()-86400000;
const scores={disc:[1,10,-4,-7],bf:[77,65,58,68,72,81,56,52,79,85,32,72,66,79,59],career:[6,12,16,15,14,8],at:[375,215]};
const rows=Object.entries(scores).map(([kind,v],i)=>({id:'id'+i,kind,at:now-i*1000,v}));
const profile={ok:true,sessionId:'fixture',email:'test@example.invalid',preferences:{first:'',last:'',focus:'',avatar:'letters'},orders:[],rows,due:250000,credit:49000};
const guest={ok:true,guest:true};
async function run(browser,width){
 const page=await browser.newPage({viewport:{width,height:851},locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600});
 page.setDefaultTimeout(5500);
 const errors=[];
 let data=guest,status='sent',me=0;
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 await page.addInitScript(()=>{
   localStorage.setItem('disc.lang','"ru"');
   localStorage.setItem('disc.consent','"noted"');
   localStorage.setItem('disc.nostat','1');
 });
 await page.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url());
   const file=path.resolve(docs,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   if(u.origin===siteUrl&&file.startsWith(docs+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
   if(u.pathname==='/pay/portrait/me'){
     if(page.url().startsWith(url)){
       me++;
       assert.deepEqual(req.postDataJSON(),{sessionMode:'cookie',lang:'ru'});
     }
     return r.fulfill({json:data,headers});
   }
   if(u.pathname==='/stats')return r.fulfill({headers,json:{ok:true}});
   if(u.pathname==='/pay/status')return r.fulfill({headers,json:{ok:true,status,reportReady:status==='sent',edition:'standard'}});
   if(u.pathname.startsWith('/pay/portrait/')||u.pathname==='/pay/create')errors.push(u.pathname);
   return r.fulfill({status:204,headers});
 });
 const $=s=>page.locator(s).first();
 const check=async (name,selector)=>{
   await $(selector).waitFor();
   await page.evaluate(()=>document.fonts.ready);
   const fit=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
   assert(fit[0]<=fit[1]+1,name+' overflow '+fit);
   if(process.env.PORTRAIT_SHOTS&&engine==='chromium'){
     const options={path:path.join(process.env.PORTRAIT_SHOTS,name+'-'+width+'.png'),animations:'disabled'};
     if(name==='landing')await page.screenshot(options);
     else await $(selector).screenshot(options);
   }
 };
 const text=async s=>(await $(s).innerText()).replace(/\s/g,' ');
 const wait=async s=>$(s).waitFor();
 try{
   await page.goto(url);
   await check('landing','.step');
   assert.equal(await page.locator('.leaf').count(),10);
   assert.equal(await text('#money'),'2 990 ₽');
   assert.equal(await $('[data-start]').getAttribute('href'),'../#test');
   await $('.cover-stack').click();
   assert.equal(await text('#pageNum'),'4 из 10');
   await $('#scale').click();await wait('#scale.big');
   await $('#readText').click();assert((await text('#accessible')).length>200);
   await $('#next').click();assert.equal(await text('#pageNum'),'5 из 10');
   await $('[data-close]').click();
   await $('#topic3').click();await $('.scene button').click();
   assert.equal(await text('#pageNum'),'10 из 10');
   await $('[data-close]').click();
   await check('gallery','#sample');
   await $('.leaf').click();await wait('#reader[open]');
   await page.evaluate(()=>document.querySelector('#sheet').decode());
   await $('[data-close]').click();
   await $('[data-start]').click();await wait('[data-pick="m"]');
   await page.goto(root+'services/#person');
   await check('services','.pfCatalog');
   await $('.pfStack').click();
   await page.waitForURL(url+'#sample');await wait('.step');
   await page.evaluate(now=>localStorage.setItem('disc.bfLast',JSON.stringify({d:now,a:'3'.repeat(100)})),now);
   await page.goto(url+'?local');
   await wait('#progressTop');
   assert.match(await text('#progressTop'),/1 из 4/);
   await $('#checkResults').click();await wait('#modal[open]');
   await page.evaluate(()=>localStorage.removeItem('disc.bfLast'));
   data={...profile,rows:rows.slice(0,2)};
   await page.goto(root+'portrait/?saved#full');await check('account','#full.pfAccount');
   assert.equal(await page.locator('#full .filled').count(),3);
   assert.match(await text('#full p'),/10 минут/);
   await $('#full .pfMain').click();await page.waitForURL(url);
   await wait('#progressTop');assert.match(await text('#progressTop'),/2 из 4/);
   assert.equal(await text('#money'),'2 500 ₽');
   assert.equal(await $('[data-start]').getAttribute('href'),'../career-test/');
   data=profile;
   await page.reload();await wait('[href="../portrait/#checkout"]');
   await $('[data-start]').click();await wait('#modal[open]');
   assert.match(await text('#modal'),/2 500 ₽/);
   assert(await $('#modal input[name="name"]').isVisible());
   data={...profile,due:0,credit:299000};
   await page.goto(url);await wait('#progressTop');
   assert.equal(await text('#money'),'Без доплаты');
   await $('[data-start]').click();await wait('#modal[open]');
   assert.equal(await page.locator('#modal input[type=checkbox]:checked').count(),0);
   data={...profile,due:0,owned:true};
   await page.goto(url);await wait('[href="../portrait/#reports"]');
   await $('[data-start]').click();await wait('#reports');
   data=guest;
   const receipt=root+'extended-report/thanks/';
   const record=price=>page.evaluate(price=>localStorage.setItem('disc.pay',JSON.stringify({order:'261230-DEMO01',email:'test@example.invalid',key:'test',price,currency:'RUB',edition:'standard',done:true})),price);
   await record(490);await page.goto(receipt);
   await check('thanks','#afterDisc');
   assert.match(await text('#afterDiscTitle'),/490 ₽/);
   assert.equal(await text('.pfPrices dd'),'Бесплатно');
   assert.equal(await text('.pfPrices div+div dd'),'2 500 ₽');
   if(engine==='chromium'){
     const c=await page.context().newCDPSession(page);
     await c.send('DOM.enable');await c.send('CSS.enable');
     const {root}=await c.send('DOM.getDocument');
     for(const selector of ['#afterDiscTitle','.pfPrices div+div dd']){
       const {nodeId}=await c.send('DOM.querySelector',{nodeId:root.nodeId,selector});
       const {fonts}=await c.send('CSS.getPlatformFontsForNode',{nodeId});
       assert.equal(new Set(fonts.map(f=>f.familyName)).size,1,JSON.stringify(fonts));
       assert(fonts.every(f=>f.isCustomFont),JSON.stringify(fonts));
     }
     await c.detach();
   }
   await $('#afterDisc .pfMain').click();await page.waitForURL(url);
   await wait('.step');
   assert.equal(await text('#money'),'2 500 ₽');
   assert.match(await text('#credit'),/Пока мы учли только последнюю покупку/);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('disc.portrait.estimate')),null);
   await record(790);status='paid';await page.goto(receipt);await wait('#afterDisc');
   assert.equal(await text('.pfPrices div+div dd'),'2 200 ₽');
   for(status of ['new','failed','refunded']){
     await Promise.all([page.waitForResponse(r=>r.url().endsWith('/pay/status')),page.reload()]);
     assert(await $('#afterDisc').isHidden());
   }
   assert(me>=5);assert.deepEqual(errors,[]);
   console.log(engine,width,'OK');
 }finally{await page.close()}
}
(async()=>{
 const browser=await pw[engine].launch();
 try{for(const width of [390,1440,320,768])await run(browser,width)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
