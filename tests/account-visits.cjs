'use strict';
// Run after build.js. Browser and API traffic stay inside the test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const track=require('../src/account-visits'),vm=require('node:vm');
const config=require('../site.config.json'),host=new URL(config.siteUrl).hostname;
const docs=path.resolve(__dirname,'../docs');
function counterTest(){
  let now=Date.parse('2026-12-26T19:00Z');
  const storage=new Map(),reports=[],listeners={};
  const page={location:{hostname:host,pathname:'/ru/portrait/'},navigator:{},window:{},document:{
    visibilityState:'hidden',addEventListener:(event,fn)=>listeners[event]=fn, removeEventListener:event=>delete listeners[event]},
    crypto,Date:{now:()=>now},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    fetch:async(_,opts)=>reports.push(JSON.parse(opts.body))};
  const make=vm.runInNewContext('('+track.toString()+')',page);
  const init=(lang='ru')=>make({host},'personal',lang);
  const visit=init();visit('signed');assert.equal(reports.length,0);
  page.document.visibilityState='visible';listeners.visibilitychange();
  assert.deepEqual(reports.map(r=>r.step),['open','signed']);visit('signed');assert.equal(reports.length,2);
  assert.equal(reports[0].gap,-1);
  now+=1799999;init();assert.equal(reports[0].id,reports.at(-1).id);
  now+=1800000;init('en');assert.notEqual(reports[0].id,reports.at(-1).id);
  assert.equal(reports.at(-1).gap,0);assert.equal(reports.at(-1).localGap,-1);
  now=Date.parse('2026-12-26T20:59Z');init();
  const last=reports.at(-1).id;
  now+=60000;init();assert.notEqual(last,reports.at(-1).id);assert.equal(reports.at(-1).gap,1);
  storage.set('disc.nostat','1');const n=reports.length;init();assert.equal(reports.length,n);
  storage.clear();page.localStorage.getItem=()=>{throw Error('disabled')};init();assert.equal(reports.at(-1).gap,-2);
  page.navigator.webdriver=true;init();assert.equal(reports.length,n+1);
}
async function run(engine) {
 const browser=await engine.launch();
 try {
  const p=await browser.newPage();
  const errors=[],reports=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>Object.defineProperty(navigator,'webdriver',{get:()=>false}));
  let personal=false,company=false;
  await p.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.hostname===host) {
      const file=path.join(docs,u.pathname,u.pathname.endsWith('/')?'index.html':'');
      return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
    }
    if(u.origin!==new URL(config.sendEndpoint).origin)return r.abort();
    const headers={'Access-Control-Allow-Origin':config.siteUrl,'Access-Control-Allow-Credentials':'true',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-DISC-Account'};
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    if(u.pathname==='/'){
      assert.ok(!req.headers().referer && !req.headers().cookie);
      const event=JSON.parse(req.postData());
      assert.equal(event.action,'accountVisit');
      assert.deepEqual(Object.keys(event).sort(),['action','entry','gap','id','kind','lang','localGap','step','token']);
      assert.ok(!req.postData().includes('example.invalid'));
      reports.push(event);
      return r.fulfill({headers,json:{ok:true}});
    }
    if(u.pathname.endsWith('/link'))personal=true;
    if(u.pathname.endsWith('/login'))company=true;
    if(u.pathname.endsWith('/session')&&!company)return r.fulfill({headers,status:401,json:{error:'session'}});
    const json=u.pathname.includes('business')?{ok:true,orgs:[],invites:[],user:{name:'Demo',email:'mock@example.invalid'}}:
      personal?{ok:true,sessionId:'demo',email:'mock@example.invalid',credit:0,orders:[],rows:[]}:{ok:true,guest:true};
    return r.fulfill({headers,json});
  });
  const go=async route=>p.goto(config.siteUrl+route,{waitUntil:'networkidle'});
  await go('/ru/portrait/');await go('/ru/portrait/?signin#login='+'a'.repeat(64));
  await go('/ru/portrait/');
  assert.deepEqual(reports.map(x=>x.step),['open','open','login','open','signed']);
  assert.equal(new Set(reports.map(x=>x.id)).size,1);
  await go('/ru/business/account/');
  assert.equal(reports.at(-1).kind,'company');
  await p.click('[data-a=auth][data-v=login]');
  await p.fill('[data-op=login] [name=email]','mock@example.invalid');
  await p.fill('[data-op=login] [name=password]','dummy_password');
  await p.locator('[data-op=login] button[type=submit]').click();
  await p.waitForSelector('[data-op=company]');
  await p.waitForLoadState('networkidle');
  await go('/ru/business/account/');
  assert.deepEqual(reports.slice(5).map(x=>x.step),['open','login','open','signed']);
  assert.notEqual(reports[0].id,reports[5].id);
  await p.evaluate(()=>localStorage.setItem('disc.nostat','1'));
  await go('/ru/portrait/');await go('/ru/business/account/');
  assert.equal(reports.length,9);assert.deepEqual(errors,[]);
  console.log(engine.name(),'visible visits, login link, company login, restored sessions, no cookies, opt out OK');
 } finally {await browser.close()}
}
(async()=>{
  counterTest();
  for(const lang of config.languages) {
    const dir=path.join(docs,lang==='en'?'':lang);
    assert.ok(fs.readFileSync(path.join(dir,'portrait/portrait.js'),'utf8').includes("trackCabinet('personal'"));
    for(const sub of ['','tests/'])assert.match(fs.readFileSync(path.join(dir,'business/account',sub,'index.html'),'utf8'),/cabinet\/app.js\?v=/);
  }
  console.log('13 locales, background tab, repeats, 30 min, midnight, storage disabled OK');
  if(process.env.CHECK_BROWSER)for(const e of ['chromium','webkit'])await run(require('playwright')[e]);
})().catch(err=>{console.error(err);process.exitCode=1});
