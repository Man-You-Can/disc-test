'use strict';
// Run after node build.js. All requests stay local, including the mock purchase.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require('playwright'),{languages,defaultLang,siteUrl}=require('../site.config.json');
const docs=path.resolve(__dirname,'../docs'),now=Date.now()-86400000;
const scores={disc:[1,10,-4,-7],bf:[77,65,58,68,72,81,56,52,79,85,32,72,66,79,59],career:[6,12,16,15,14,8],at:[375,215],
 iq:[3,2,4,5,1],eq:[2,3,4,1,3],types:[4,3,2,1],socionics:[23,18,8,7],enneagram:[10,13,16,11,15,18,14,16,17],anxiety:'00'.repeat(45)};
const rows=Object.entries(scores).map(([kind,v],i)=>({id:'id'+i,kind,at:now-i*1000,v}));
const order={source:'bigfive',num:'TEST-1',currency:'RUB',amount:79000,date:now,until:now+864000000};
const headers={'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
async function check(browser,lang,width,guest=false){
 const base=siteUrl+(lang===defaultLang?'/':'/'+lang+'/')+'portrait/';
 const t=require('../src/locales/portrait/'+lang+'.json');
 const mobile=width<960;
 const p=await browser.newPage({viewport:{width,height:795},hasTouch:mobile,isMobile:mobile,colorScheme:width===430?'dark':'light'});
 p.setDefaultTimeout(5200);
 const errors=[],calls=[];
 p.on('pageerror',e=>errors.push(e.message));
 const data=guest?{ok:true,guest:true}:{ok:true,sessionId:'fixture',email:'test@example.invalid',
  preferences:{first:'',last:'',focus:'',avatar:'letters'},orders:[order],rows,due:220000,credit:79000};
 const click=s=>mobile?p.locator(s).tap():p.locator(s).click();
 const nav=k=>'nav .tab[data-a="'+k+'"]';
 const wait=async s=>{await p.locator(s).waitFor();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};
 const shot=async label=>{
  if(process.env.REPORT_SHOTS)await p.screenshot({path:path.join(process.env.REPORT_SHOTS,[lang,width,guest?'guest':'signed',label].join('-')+'.png')});
 };
 const fits=async()=>{
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+p.url());
  assert.equal(await p.locator('nav .tab[aria-current=page]').getAttribute('data-a'),'reports');
  assert(await p.locator('#methods').isHidden());
  assert(await p.locator('.sm-trail .scene').isHidden());
 };
 const detail=async k=>{
  await wait('.sm-current');
  assert.equal(new URL(p.url()).hash,'#result-'+k);
  assert.equal(await p.locator('.report-screen .profile-back').textContent(),t.allReports);
  assert.equal(await p.locator('.report-screen h1').innerText(),await p.locator('#methods a[href="#result-'+k+'"] strong').textContent());
  await fits();
 };
 const download=async(selector,paid=false)=>{
  const [file]=await Promise.all([p.waitForEvent('download'),click(selector)]);
  const bytes=fs.readFileSync(await file.path());
  assert(bytes.subarray(0,5).toString()==='%PDF-'&&(paid||bytes.length>1000));
  assert(paid?file.suggestedFilename()==='TEST-1.pdf':file.suggestedFilename().startsWith('Selfmio-'));
 };
 try{
  await p.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url());
   const file=path.resolve(docs,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
   if(url.origin===siteUrl&&file.startsWith(docs+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
   if(url.pathname==='/pay/portrait/me')return r.fulfill({json:data,headers});
   if(url.pathname==='/pay/portrait/file'){
    calls.push(req.postDataJSON().num);
    return r.fulfill({headers,contentType:'application/pdf',body:'%PDF-1.4 fixture'});
   }
   return r.fulfill({status:204});
  });
  if(guest)await p.addInitScript(now=>localStorage.setItem('disc.bfLast',JSON.stringify({d:now,a:'3'.repeat(100)})),now);
  await p.goto(base);
  const target='.sm-result-row[href="#result-bf"]';
  await wait(target);
  const prev=await p.evaluate(async sel=>{
   await document.fonts.ready;
   const a=document.querySelector(sel);
   const item=document.querySelector('#history details');
   if(item)item.open=true;
   window.scrollBy(0,a.getBoundingClientRect().top-190);
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   return scrollY;
  },target);
  await click(target);
  await detail('bf');
  await shot('reading');
  if(guest)assert(await p.locator('.sm-current a[href="../big-five/#last"]').isVisible());
  else assert(await p.locator('.sm-current a[href="#reports"]').isVisible());
  await click(mobile?nav('route'):'.report-route');
  await wait('#methods');
  const y=await p.evaluate(()=>scrollY);
  assert(Math.abs(y-prev)<=1,'Route moved '+prev+' -> '+y);
  if(!guest)assert(await p.locator('#history details').first().evaluate(el=>el.open));
  await click(target);
  await detail('bf');
  await click('.report-screen .profile-back');
  await wait('#reports');
  await fits();
  assert.equal(await p.locator('.report-open').count(),guest?2:11);
  assert.equal(await p.locator('#reports .free-download').count(),guest?2:5);
  assert(await p.locator('.report-open>span:last-child').evaluateAll(labels=>labels.every(label=>label.offsetHeight<30)));
  await shot('list');
  if(!guest){
   await download('#reports [data-do="file:TEST-1"]',true);
   assert.deepEqual(calls,['TEST-1']);
  }
  await download('#reports [data-do="free:bf"]');
  for(const k of (guest?['tp']:['disc','tp','career','at','anxiety','eq','iq','types','socionics','enneagram'])){
   await click('.report-open[href="#result-'+k+'"]');
   await detail(k);
   if(k==='disc'){
    await shot('disc');
    await download('.sm-current [data-do="free:disc"]');
   }
   if(k==='anxiety')assert(await p.locator('.sm-current [data-do^="unlock:"]').isVisible());
   if(['tp','career','at'].includes(k))await download('.sm-current [data-do="free:'+k+'"]');
   await click(mobile?nav('reports'):'.report-screen .profile-back');
   await wait('#reports');
  }
  if(mobile){
   await click(nav('tests'));
   await click('dialog[open] [data-a="close"]');
   await wait('nav [data-a="reports"][aria-current="page"]');
   await click(nav('tests'));
   await click('dialog[open] [data-a="test:2"]');
   await detail('bf');
   await click(nav('reports'));
   await wait('#reports');
  }
  await click('.report-screen .profile-back');
  await wait('#methods');
  assert(Math.abs(await p.evaluate(()=>scrollY)-prev)<=1,'All reports to route');
  await click(target);
  await detail('bf');
  await p.goBack();
  await wait('#methods');
  assert(Math.abs(await p.evaluate(()=>scrollY)-prev)<=1,'Back to route');
  await click(mobile?nav('reports'):'.shortcuts a[href="#reports"]');
  await wait('#reports');
  await fits();
  assert((await p.locator('.report-screen .profile-back').boundingBox()).y>=0);
  await p.reload();
  await wait('#reports');
  await fits();
  await p.goto(base+'#result-bf');
  await detail('bf');
  await p.reload();
  await detail('bf');
  if(!guest){
   await p.goto(base+'?order=MP-261101-ABCDEF');
   await wait('#reports');
   assert.equal(p.url(),base+'#reports');
  }
  assert.deepEqual(errors,[]);
 }catch(e){await shot('failed');throw Error([lang,width,guest,p.url(),...errors,e.message,e.stack.split('\n').slice(1,4)].join(' '))}
 finally{await p.close()}
}
(async()=>{
 for(const engine of (process.env.ENGINE?[process.env.ENGINE]:['webkit','chromium'])){
  const b=await pw[engine].launch();
  try{
   const langs=process.argv.length>2?process.argv.slice(2):languages;
   const jobs=langs.flatMap(l=>[[l,430],[l,320,true],[l,1200]]);
   const count=jobs.length,failed=[];
   const worker=async()=>{while(jobs.length){
    try{await check(b,...jobs.shift())}catch(e){failed.push(e.message)}
   }};
   await Promise.all([worker(),worker(),worker()]);
   console.log(engine,count-failed.length,'passed,',failed.length,'failed',failed.slice(0,4));
   if(failed.length)process.exitCode=1;
  }finally{await b.close()}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
