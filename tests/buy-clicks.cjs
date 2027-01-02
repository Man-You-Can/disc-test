'use strict';
// Use real buttons in the static build. Intercept every request, including analytics and checkout.
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {complete,paths}=require('./result-email.cjs');
const cfg=require('../site.config.json'),root=path.resolve('docs');
async function run(browser,lang){
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:lang==='ru'?390:1280,height:890}});
 const errors=[],clicks=[],orders=[];
 try{
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'webdriver',{get:()=>false});
    localStorage.setItem('disc.consent',JSON.stringify('analytics'));
  });
  await ctx.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(req.method()==='GET' && url.origin===cfg.siteUrl){
      const f=path.join(root,url.pathname,url.pathname.endsWith('/')?'index.html':'');
      if(f.startsWith(root+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile()) return r.fulfill({path:f});
    }
    const headers={'Access-Control-Allow-Origin':cfg.siteUrl,'Access-Control-Allow-Credentials':'true',
      'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':req.headers()['access-control-request-headers']||'Content-Type'};
    if(req.method()==='POST'){
      let body;try{body=JSON.parse(req.postData())}catch{}
      if(body?.action==='buyClick')clicks.push({body,url:req.url(),headers:req.headers()});
      if(url.pathname.endsWith('/order'))orders.push(url.pathname);
    }
    const js=req.resourceType()==='script';
    return r.fulfill({headers,contentType:js?'text/javascript':'application/json',body:js?'':'{"ok":true}'});
  });
  const p=await ctx.newPage(); p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  const go=slug=>p.goto(cfg.siteUrl+'/'+(lang==='en'?'':lang+'/')+slug,{waitUntil:'domcontentloaded'});
  let expected=0;
  async function press(b){
    const fired=p.waitForRequest(req=>req.method()==='POST'&&req.postData()?.includes('"buyClick"'));
    await b.click();
    await fired; expected++;
  }
  for(const test of lang==='ru'?['disc','bigfive','career','attachment','socionics']:['disc']){
    await go(paths[test]);await p.evaluate(complete,test);await p.click('#esSkip');
    if(test==='disc'||test==='bigfive'){
      await p.locator('.sit-buy .get:visible').first().click();
      const b=p.locator('form.xpay button[type=submit]:visible').first();
      await b.waitFor();
      if(lang==='ru')assert.equal((await b.textContent()).trim(),'Купить');
      assert.equal(clicks.length,expected);
      await press(b);await press(b);
      if(test==='disc'){
        await b.evaluate(x=>x.click());
        await p.evaluate(()=>localStorage.setItem('disc.nostat','1'));await b.click();
        await p.evaluate(()=>{localStorage.removeItem('disc.nostat');localStorage.setItem('disc.consent','"essential"')});await b.click();
        await p.evaluate(()=>localStorage.setItem('disc.consent','"analytics"'));
        const f=p.locator('form.xpay:visible').first();
        if(await f.locator('.xname input').count())await f.locator('.xname input').fill('Example');
        await f.locator('input[type=email]').fill('example@example.invalid');
        const ordered=p.waitForRequest(r=>r.method()==='POST'&&new URL(r.url()).pathname==='/pay/order');
        await press(b);await ordered;
      }
    }else await press(p.locator(test==='socionics'?'button[data-buy] span':'#ct-buy').first());
  }
  if(lang==='ru'){
    await go('kit/');await press(p.locator('#kitBuy button[type=submit]'));
    await go('services/');await press(p.locator('a[data-buy]:visible').first());
  }
  await p.waitForLoadState('networkidle');
  assert.equal(orders.length,1);
  assert.deepEqual(errors,[]);
  assert.equal(clicks.length,expected);
  for(const e of clicks){
    // The existing failover wrapper can route directly to a healthy node.
    assert.equal(e.url.replace(/^https:\/\/api[12]\./,'https://api.'),cfg.sendEndpoint);
    assert.deepEqual(Object.keys(e.body).sort(),['action','token']);assert.equal(e.body.token,cfg.sendToken);
    assert.equal(e.headers.cookie,undefined);assert.equal(e.headers.referer,undefined);
  }
  console.log(lang,expected,'clicks, 1 mock order, OK');
 }finally{await ctx.close()}
}
(async()=>{
 const b=await (process.env.WEBKIT?webkit:chromium).launch();
 try{for(const lang of process.argv.length>2?process.argv.slice(2):cfg.languages)await run(b,lang)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1});
