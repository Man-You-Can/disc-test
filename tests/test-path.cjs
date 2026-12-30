'use strict';
// Exercise the real questionnaires without contacting any external service.
const {chromium,webkit}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),cfg=require('../site.config.json');
const {complete,paths}=require('./result-email.cjs');
const root=path.resolve('docs');
const steps=['disc','career','temperament','bigfive','attachment','iq','eq','types','socionics','enneagram','anxiety'];
async function run(b,lang){
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:lang==='ru'?390:1280,height:890}});
 const errors=[],events=[];
 try {
  await c.addInitScript(()=>Object.defineProperty(navigator,'webdriver',{get:()=>false}));
  await c.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(req.method()==='GET' && url.origin===cfg.siteUrl){
      const file=path.join(root,url.pathname,url.pathname.endsWith('/')?'index.html':'');
      if(file.startsWith(root+'/')&&fs.existsSync(file)&&fs.statSync(file).isFile()) return r.fulfill({path:file});
    }
    const headers={'Access-Control-Allow-Origin':cfg.siteUrl,'Access-Control-Allow-Credentials':'true',
      'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':req.headers()['access-control-request-headers']||'Content-Type'};
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    if(req.method()==='POST'){
      let a;try{a=JSON.parse(req.postData())}catch{}
      if(a?.action==='testPath'){
        assert.equal(req.headers().referer,undefined);assert.equal(req.headers().cookie,undefined);
        assert.deepEqual(Object.keys(a).sort(),['action','date','gaps','id','prev','same','test','token']);
        events.push(a);
      }
    }
    return r.fulfill({headers,contentType:req.resourceType()==='script'?'text/javascript':'application/json',body:req.resourceType()==='script'?'':'{"ok":true}'});
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);
  for (const [i,test] of steps.entries()){
    const href=cfg.siteUrl+'/'+(lang==='en'?'':lang+'/')+paths[test];
    await p.goto(href,{waitUntil:'domcontentloaded'});
    assert.equal(events.length,i,test+' on open');
    await p.evaluate(complete,test);
    await p.waitForSelector('#result-email');
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('selfmio.testPath.v1'))?.pending.length===0);
    assert.equal(events.length,i+1,test);
    const e=events[i];assert.equal(e.test,test);assert.equal(e.prev,steps[i-1]||'');
    assert.equal(e.same,366);assert.deepEqual(e.gaps,Array(i).fill(0));
    await p.click('#esSkip');
    // Let the optional portrait name lookup settle before tearing down the page.
    if(process.env.WEBKIT) await p.waitForLoadState('networkidle');
    await p.reload({waitUntil:process.env.WEBKIT?'networkidle':'domcontentloaded'});
    assert.equal(events.length,i+1,test+' on reopen');
  }
  assert.equal(new Set(events.map(e=>e.id)).size,11);
  // A continuation after the 40-item test is a real Big Five completion.
  await p.goto(cfg.siteUrl+'/'+(lang==='en'?'':lang+'/')+paths.bigfive+'#temperament');
  await p.waitForSelector('#tp-forward');
  await p.evaluate(()=>{
    for(let i=0;i<6;i++) {
      document.querySelectorAll('.bf-item').forEach((el,j)=>el.querySelectorAll('input')[j%5].click());
      document.querySelector('#tp-forward').click();
    }
  });
  await p.waitForSelector('#result-email');
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('selfmio.testPath.v1')).pending.length===0);
  assert.equal(events.length,12);assert.equal(events[11].test,'bigfive');
  assert.equal(events[11].same,0);assert.equal(events[11].prev,'anxiety');
  await p.click('#esSkip');
  if(process.env.WEBKIT) await p.waitForLoadState('networkidle');
  await p.reload();
  assert.equal(events.length,12);
  assert.deepEqual(errors,[]);
  console.log(lang,'11 tests + 10 transitions + repeat via continuation + reloads OK');
 } finally {await c.close()}
}
(async()=>{
 const b=await (process.env.WEBKIT?webkit:chromium).launch({headless:true});
 const queue=process.argv.slice(2);if(!queue.length)queue.push(...cfg.languages);
 const worker=async()=>{while(queue.length)await run(b,queue.shift())};
 try{await Promise.all([worker(),worker(),worker()])}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
