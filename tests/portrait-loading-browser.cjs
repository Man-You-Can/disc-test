'use strict';
// Run after build.js. The first request stays pending until the local view has
// actually been used. No account data, code, checkout or API leaves the test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {siteUrl,languages,defaultLang}=require('../site.config.json');
const docs=path.resolve(__dirname,'../docs'),pw=require('playwright');
const headers={'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
const guest={ok:true,guest:true};
const signed={ok:true,sessionId:'fixture',email:'fixture@example.invalid',orders:[],credit:0,due:299000,
 preferences:{first:'',last:'',focus:'',avatar:'letters'},rows:[{kind:'career',id:'saved',at:Date.now()-40000,v:[6,12,16,15,14,8]}]};
async function check(browser,lang,mode,mobile){
 const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:{width:mobile?340:1240,height:820},colorScheme:mobile?'dark':'light'});
 page.setDefaultTimeout(7500);
 const prefix=lang===defaultLang?'/':'/'+lang+'/',url=siteUrl+prefix+'portrait/';
 const text=require('../src/locales/portrait/'+lang+'.json');
 const calls=[],errors=[];
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 page.on('pageerror',err=>errors.push(err.message));
 try{
  await page.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url());
   if(u.origin===siteUrl){
    const file=path.resolve(docs,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    return file.startsWith(docs+path.sep)&&fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:404});
   }
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
   const op=u.pathname.split('/').pop();
   calls.push({url:req.url(),body:req.postDataJSON()});
   if(op==='link')return r.fulfill({headers,json:{ok:true,sessionId:'fixture'}});
   if(mode==='retry'&&calls.length===1||mode==='offline')return;
   if(['signed','guest','empty'].includes(mode))await gate;
   if(mode==='service')return r.fulfill({headers,status:503,json:{ok:false,error:'service'}});
   return r.fulfill({headers,json:['signed','retry','link'].includes(mode)?signed:guest});
  });
  await page.addInitScript(mode=>{
   const at=Date.now()-80000;
   if(mode!=='empty'){
    localStorage.setItem('disc.bfLast',JSON.stringify({d:at,a:'3'.repeat(100)}));
    sessionStorage.setItem('selfmio.pending.iq',JSON.stringify({at,kind:'iq',v:[3,2,4,5,1]}));
    sessionStorage.setItem('selfmio.pending.anxiety',JSON.stringify({at,kind:'anxiety',v:[7]}));
   }
   if(mode==='legacy')sessionStorage.setItem('disc.portrait.session',JSON.stringify('legacy-test'));
   const timeout=AbortSignal.timeout.bind(AbortSignal);
   window.deadlines=[];
   AbortSignal.timeout=ms=>{
    window.deadlines.push(ms);
    return timeout(mode==='offline'?Math.min(ms,450):ms);
   };
   window.sawPreview=false;
   new MutationObserver(()=>{if(document.querySelector('#device-preview'))window.sawPreview=true})
    .observe(document,{subtree:true,childList:true});
  },mode);
  await page.goto(url+({order:'?order=MP-123456-ABCDEF',link:'#login='+'a'.repeat(64),reports:'#reports'}[mode]||''),{waitUntil:'domcontentloaded'});
  assert.deepEqual(await page.locator('link[rel=preconnect]').evaluateAll(ls=>ls.map(l=>[l.getAttribute('href'),l.hasAttribute('crossorigin')])),
   [['https://api.disc-test.org',true],['https://api.disc-test.org',false]]);
  const preview=page.locator('#device-preview');
  if(['signed','guest','empty','retry'].includes(mode)){
   await preview.waitFor();
   assert.equal(await preview.locator('[role=status]').innerText(),text.loading);
   assert.equal(await preview.locator('a').evaluate(a=>a.href),siteUrl+prefix+'tests/');
   assert.equal(await page.locator('#reports,#history,#auth,#full,[data-do]').count(),0);
   assert.equal(await preview.locator('details').count(),mode==='empty'?0:2);
   if(mode!=='empty'){
    assert.equal(await preview.locator('h2').innerText(),text.device);
    await preview.locator('summary').first().click();
    assert(await preview.locator('.mini-chart').isVisible());
    assert(!await preview.evaluate(e=>e.innerHTML.includes('GAD-7')));
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang);
   release();
  }
  await page.locator('#profile .sm-trail[data-ready]').waitFor({state:'attached'});
  assert.equal(await preview.count(),0);
  assert.equal(await page.locator('#history').count(),Number(['signed','retry','link'].includes(mode)));
  if(mode==='signed'){
   assert.equal(await page.locator('#methods a[href="#result-career"]').count(),1);
   assert.equal(await page.locator('#methods a[href="#result-bf"]').count(),0);
  }
  if(mode==='guest')assert.equal(await page.locator('#methods a[href="#result-bf"]').count(),1);
  if(['order','reports'].includes(mode))assert(await page.locator('#reports').isVisible());
  if(['service','offline'].includes(mode))assert.equal(await page.locator('#msg').textContent(),text.offline);
  if(['fast','link','order','reports'].includes(mode))assert.equal(await page.evaluate(()=>sawPreview),false);
  const retry=['retry','offline'].includes(mode),single=['legacy','order','link'].includes(mode);
  assert.deepEqual(await page.evaluate(()=>deadlines),mode==='link'?[30000,30000]:single?[30000]:retry?[2200,7800]:[2200]);
  if(mode==='link'){
   assert.equal(calls.shift().url,'https://api.disc-test.org/pay/portrait/link');
   assert.equal(page.url(),url);
  }
  assert.equal(calls.length,retry?2:1);
  for(const {url,body} of calls){
   assert.equal(url,'https://api.disc-test.org/pay/portrait/me');
   assert.deepEqual(body,{settings:1,journey:1,discChart:1,lang,sessionMode:'cookie',sessionId:mode==='link'?'fixture':'',
    ...(mode==='legacy'?{legacy:'legacy-test'}:{})});
  }
  assert.deepEqual(errors,[]);
 }finally{release();await page.close()}
}
(async()=>{
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch();
  try{
   for(const [i,l] of languages.entries())await check(browser,l,i%2?'guest':'signed',engine==='webkit');
   for(const mode of ['fast','empty','retry','offline','service','legacy','order','link','reports'])await check(browser,'ru',mode,true);
   console.log(engine,languages.length,'locales, device previews, timeout, retry, offline and single-use actions OK');
  }finally{await browser.close()}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
