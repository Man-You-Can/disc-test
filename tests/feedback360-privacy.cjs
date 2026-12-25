'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright-core');
const root=path.join(__dirname,'../docs');
(async()=>{
 const browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const lang of require('../site.config.json').languages){
  const origin='https://disc-test.org',url=origin+'/'+(lang==='en'?'':lang+'/')+'360-feedback/';
  const p=await browser.newPage({serviceWorkers:'block'}),calls=[];
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin===origin){
    const f=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
    return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort();
   }
   if(u.pathname!=='/pay/feedback360/v1/measure')return r.abort();
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'};
   if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});
   calls.push({data:r.request().postDataJSON(),headers:r.request().headers()});
   return r.fulfill({headers,json:{ok:true}});
  });
  await p.goto(url);assert.equal(calls.length,0);
  await p.evaluate(()=>localStorage.setItem('disc.consent',JSON.stringify('essential')));
  await p.reload();assert.equal(calls.length,0);
  await p.evaluate(()=>localStorage.setItem('disc.consent',JSON.stringify('analytics')));
  if(await p.evaluate(()=>JSON.parse(document.getElementById('config').textContent).stats)){
   await Promise.all([p.waitForResponse(r=>r.url().endsWith('/measure')&&r.request().method()==='POST'),p.reload()]);
   assert.equal(calls.length,1);
   const item=calls[0];assert.equal(item.data.lang,lang);assert.equal(item.data.action,'landing');
   assert.deepEqual(Object.keys(item.data).sort(),['action','lang','scope']);assert(!item.headers.cookie&&!item.headers.referer);
   await p.goto(url+'respond/');assert.equal(calls.length,1);
   await p.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
   await p.goto(url);assert.equal(calls.length,1);
  }
  await p.close();console.log(lang,'consent OK');
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1});
