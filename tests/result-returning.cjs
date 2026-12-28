'use strict';
// All requests are intercepted. Run after building the site.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT||'playwright');
const {complete,paths}=require('./result-email.cjs');
const root=path.resolve(process.env.DOCS||'docs'),base='https://disc-test.org/';
const key='selfmio.resultContact.v1',email='alex@example.com',other='other@example.invalid';
const languages=process.argv.slice(2);
const day=Math.floor(Date.now()/86400000);
const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const proof=hash('selfmio:result-contact:v1:mock');
const saved={email,proof,when:day,day};
const url=(lang,test)=>base+(lang==='en'?'':lang+'/')+paths[test];
async function fixture(browser,lang,test,mode='active'){
 const width=mode==='account'?1280:mode==='active'?390:320;
 const c=await browser.newContext({serviceWorkers:'block',viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,colorScheme:'light'});
 const p=await c.newPage(),errors=[],mails=[],reads=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const headers={'access-control-allow-origin':base.slice(0,-1),'access-control-allow-credentials':'true','access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'};
 let release;
 const delayed=new Promise(resolve=>{release=resolve});
 await c.route('**/*',async r=>{
  const q=r.request(),u=new URL(q.url());
  if(q.method()==='GET'&&u.origin+'/'===base){
   const f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   if(f.startsWith(root+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  }
  if(q.method()==='OPTIONS')return r.fulfill({headers,status:204});
  if(q.resourceType()==='script')return r.fulfill({contentType:'text/javascript',body:''});
  let b={};try{b=q.postDataJSON()||{}}catch{}
  if(u.pathname==='/pay/portrait/result-contact'){
   reads.push(b);
   if(mode==='error')return r.fulfill({status:503,headers,json:{ok:false}});
   if(mode==='late')await delayed;
   const data=mode==='expired'?{guest:true}:Object.hasOwn(b,'proof')?{subscribed:mode!=='unsub'}:{email,subscribed:mode!=='accountPlain'};
   return r.fulfill({headers,json:{ok:true,...data}});
  }
  if(b.to||b.action==='testResult'){
   mails.push(b);
   return r.fulfill({headers,json:{ok:true,pdf:true,saved:true,subscribed:b.subscribe===true}});
  }
  return r.fulfill({headers,json:{ok:true,guest:true,steps:[],prices:{}}});
 });
 await p.addInitScript(({key,saved,mode,other})=>{
   if(sessionStorage.getItem('prepared'))return;
   sessionStorage.setItem('prepared','1');
   if(['account','accountPlain','expired','late','logout'].includes(mode)){
    localStorage.setItem('selfmio.resume','1');localStorage.setItem(key,JSON.stringify({...saved,email:other}));
   }else if(mode==='legacy'){
    localStorage.setItem('disc.who',JSON.stringify({name:'',email:saved.email}));
   }else if(mode==='fresh')return;
   else if(mode==='noStorage'){
    Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}});
   }else{
    if(mode==='plain')delete saved.proof;
    if(mode==='old')saved.day-=366;
    localStorage.setItem(key,JSON.stringify(saved));
   }
 },{key,saved,mode,other});
 try{
   const pass=async(l,k)=>{
    await p.goto(url(l,k),{waitUntil:'domcontentloaded'});
    await p.evaluate(complete,k);await p.locator('#result-email').waitFor();
    await p.evaluate(()=>document.fonts.ready);
   };
   const value=()=>p.inputValue('#esEm');
   const visible=()=>p.isVisible('#esSub');
   const checkOff=async()=>{assert.equal(await p.isChecked('#esPd'),false);assert.equal(await p.isChecked('#esSub'),false)};
   const checkOnFile=async()=>{
    await p.locator('#esSub').waitFor({state:'hidden'});
    assert.equal(await value(),email);assert(await p.isDisabled('#esSub'));await checkOff();
   };
   await pass(lang,test);
   const name=await p.locator('#result-email .hook .es-test-name').innerText();
   assert(name.length&&await p.locator('#result-email .brand').innerText()==='Selfmio');
   assert(await p.locator('#result-email').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   if(mode==='logout'){
    await checkOnFile();await p.check('#esPd');
    const tab=await c.newPage();
    await tab.goto(base+'ru/anxiety/',{waitUntil:'domcontentloaded'});
    await tab.evaluate(k=>{localStorage.removeItem('selfmio.resume');localStorage.setItem(k,'null')},key);
    await p.waitForFunction(()=>!document.querySelector('#esEm').value);
    await checkOff();assert(await visible());await p.click('#esSkip');assert.equal(mails.length,0);
   }else if(mode==='fresh'){
    await p.fill('#esEm',email);await p.check('#esPd');await p.check('#esSub');await p.click('#esForm button');
    await p.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k))?.proof,key);
    const previous=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    if(test==='disc')await p.evaluate(k=>localStorage.removeItem(k),key);
    await pass('en',test==='disc'?'disc':'anxiety');
    await checkOnFile();
    assert.equal(reads[0].proof,previous.proof);
    assert.equal(mails.length,1);await p.click('#esSkip');
   }else if(['active','account'].includes(mode)){
    await checkOnFile();
    assert.deepEqual(reads,[mode==='account'?{sessionMode:'cookie'}:{sessionMode:'cookie',proof,day}]);
    if(process.env.SHOTS&&lang==='ru'&&['disc','anxiety','bigfive'].includes(test)){
     await p.screenshot({path:path.join(process.env.SHOTS,test+'-'+mode+'.png')});
    }
    await p.check('#esPd');await p.fill('#esEm',other);await checkOff();
    assert(await visible());await p.check('#esSub');await p.check('#esPd');await p.fill('#esEm',email);
    await checkOnFile();
    await p.check('#esPd');await p.click('#esForm button');
    await p.waitForFunction(()=>!document.querySelector('#result-email'));
    await p.waitForTimeout(100);
    assert.equal(mails.length,1);assert.equal(mails[0].to,email);assert(!mails[0].subscribe);
    assert.equal(mails[0].consent,true);assert.equal(reads.length,1);
   }else{
    if(mode==='late'){await p.fill('#esEm',other);release()}
    if(mode==='accountPlain')await p.waitForFunction(()=>!!document.querySelector('#esEm').value);
    await p.waitForTimeout(140);
    assert.equal(await value(),mode==='late'?other:['expired','old','noStorage'].includes(mode)?'':email);
    assert(await visible());await checkOff();assert.equal(mails.length,0);
    if(['legacy','plain','old','noStorage'].includes(mode))assert.equal(reads.length,0);
    if(mode==='unsub'){
      await p.fill('#esEm',other);await p.check('#esPd');await p.click('#esForm button');
      await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).email==='other@example.invalid',key);
      assert(!(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).proof,key)));
    }else{
      await p.click('#esSkip');assert.equal(mails.length,0);
    }
   }
   assert.deepEqual(errors,[]);
 }finally{release();await c.close()}
}
(async()=>{
 const b=await pw[process.env.ENGINE||'chromium'].launch();
 try{
  const jobs=[];
  for(const lang of languages.length?languages:require('../site.config.json').languages)
    for(const test of Object.keys(paths))jobs.push([lang,test,'active']);
  for(const test of Object.keys(paths))jobs.push(['ru',test,'account']);
  for(const s of ['logout','accountPlain','expired','late','legacy','unsub','error','plain','old','noStorage'])jobs.push(['ru','anxiety',s]);
  for(const t of ['disc','bigfive'])jobs.push(['ru',t,'fresh']);
  const n=jobs.length;
  const worker=async()=>{while(jobs.length){
    const job=jobs.shift();try{await fixture(b,...job)}catch(e){console.error(job,e.message.slice(0,320),e.stack.split('\n').slice(-3));process.exitCode=1}
  }};
  await Promise.all([worker(),worker(),worker()]);console.log(n,'returning scenarios',process.exitCode?'failures':'passed');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
