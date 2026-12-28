'use strict';
// Browser acceptance: local pages only, no analytics, email, payments or account writes.
// node tests/free-results.cjs [chromium|webkit] [viewport width] [language ...]
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),pw=require('playwright');
const engine=process.argv[2]||'chromium',width=Number(process.argv[3]||390);
const langs=process.argv.length>4?process.argv.slice(4):require('../site.config.json').languages;
const origin='https://disc-test.org',dir=path.resolve('docs');
const fixture=async(browser,l,route,width=390,setup)=>{
 const p=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width,height:844},locale:l==='zh-hant'?'zh-TW':l,colorScheme:l==='ru'?'dark':'light'});
 p.errors=[];p.setDefaultTimeout(4500);p.on('pageerror',e=>p.errors.push(e.message));
 await p.route('**/*',async r=>{
  const q=r.request(),u=new URL(q.url()),f=path.join(dir,decodeURIComponent(u.pathname),u.pathname.endsWith('/')?'index.html':'');
  if(q.method()==='GET'&&u.origin===origin&&f.startsWith(dir+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  if(q.resourceType()==='script')return r.fulfill({contentType:'application/javascript',body:''});
  const headers={'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-headers':'*'};
  return r.fulfill({headers,json:{ok:true,steps:[],guest:true,prices:{},offer:false,careerReport:true,careerReportIntl:true,attachmentReport:true,attachmentReportIntl:true}});
 });
 if(setup)await p.addInitScript(setup);
 await p.goto(origin+'/'+(l==='en'?'':l+'/')+route,{waitUntil:'domcontentloaded'});
 return p;
}

const paths={disc:'#last',bf:'big-five/#last',tp:'temperament/#result',iq:'iq-pilot/',eq:'emotional-intelligence/',types:'personality-types/',en:'enneagram/',ax:'anxiety/'};
async function run(b,l,k){
 const subset=require('../src/bigfive')().ORDER.map(x=>['EN','AS','VO','WI'].includes(x.slice(0,2)));
 const p=await fixture(b,l,paths[k],width,new Function('const kind='+JSON.stringify(k)+';const subset='+JSON.stringify(subset)+';('+(()=>{
  const put=(key,v)=>localStorage.setItem(key,JSON.stringify(v));
  const arr=n=>Array.from({length:24},(_,i)=>(i*7+Math.floor(i/3)+n)%4);
  const a='41524351133255412144'.repeat(5);
  if(kind==='disc')put('disc.last',{name:'',email:'',pos:'',m:arr(0),l:arr(2),t:new Date().toISOString()});
  if(kind==='bf')put('disc.bfLast',{a,d:Date.now()});if(kind==='tp')put('disc.temperament.v1',{a:subset.map((keep,i)=>keep?a[i]:'0').join(''),v:1,done:true});
  put('disc.consent','noted');if(location.pathname.startsWith('/ar/'))localStorage.setItem('selfmio.resume','1');
 }).toString()+')()'));
 try{
 const e=require('../src/enneagram/model').enOrder.flatMap(row=>row.map(i=>i===1||i===8?4:1));
 await p.evaluate(([k,e])=>{
  const $=s=>document.querySelector(s),click=s=>{if(!$(s))throw Error(s);$(s).click()};
  if(k==='ax'){click('#ax-start');for(let j of [1,2,1,1,0,1,1,1])click('[data-ax=ans'+j+']')}
  if(k==='types'||k==='en'){
   click('#ty-start');let n=0;
   for(let i=0;i<(k==='en'?15:20);i++){
    for(let j=0;j<(k==='en'?3:1);j++){
     const v=k==='en'?e[n]:'01101001001101011010'[n];
     click('#ty-form input'+(k==='en'?'[name=r'+n+']':'')+'[value="'+v+'"]');n++;
    }click('#ty-form [type=submit]');
   }
  }
  if(k==='eq'){
   click('#eq-start');const root=$('#eq-runner').shadowRoot;
   for(let i=0;i<15;i++){
    root.querySelectorAll('fieldset').forEach((el,j)=>{let options=el.querySelectorAll('input');options[(i+j*2+1)%options.length].click()});root.querySelector('button[type=submit]').click();
   }
  }
  if(k==='iq'){
   click('[data-go=begin]');
   for(let i=0;i<42;i++){
    if($('[data-go=finish]')){click('[data-go=finish]');break;}
    click('[data-option="'+(i%3)+'"]');
    if($('[data-go=verify]'))click('[data-go=verify]');
    click('[data-go=next]');
   }
  }
  $('#esSkip')?.click();
 },[k,e]);
 await p.evaluate(()=>document.fonts.ready);

 const host=p.locator('.sm-trail');
 await host.locator('.route-fold').waitFor();
 const top=await host.boundingBox();
 const first=await p.locator(({disc:'.result-tip',bf:'.result-tip',tp:'#tp-tiptext',iq:'.testscore',eq:'#details blockquote',types:'#ty-run .ty-tip',en:'#ty-advice',ax:'#ax-run .ax-level'})[k]).first().boundingBox();
 assert(first&&top.y>=first.y+first.height,k+' result precedes journey');
 const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),l+' '+k+' overflow');
 await fits();
 assert(!await host.locator('.scene').isVisible());
 assert(await host.locator('[data-a=save]').isVisible());
 if(width<760){
   await host.locator('[data-a=tests]').click();
   await host.locator('dialog[open]').waitFor();
   await host.locator('[data-a=route]').click();
   await host.locator('dialog').waitFor({state:'hidden'});
   await host.locator('nav').waitFor({state:'visible'});
 }else{
   await host.locator('.route-fold>summary').click();
   if(width>=960&&k==='disc'){
    assert(await p.locator('.sm-aside').isVisible());
    assert(!await host.locator('nav').isVisible());
   }
 }
 await host.locator('.scene').waitFor();
 await fits();
 await host.locator('.route-fold>summary').click();
 if(k==='disc'||k==='bf'){
  const offer=k==='disc'?'#extOffer':'#bfBuy';
  assert(await p.evaluate(()=>document.querySelector('.result-tip').compareDocumentPosition(document.querySelector('.sm-pick'))&4));
  await p.click('.sm-pick');
  assert((await p.locator(offer).boundingBox()).y<844);
  if(k==='bf')assert.equal(await p.locator('.bf-highlights li strong').count(),10);
 }
 if(k==='types'){
  assert(await p.isVisible('.ty-close')&&!await p.isVisible('#ty-market'));
  await p.click('.ty-country summary');await p.selectOption('#ty-market','-');
  assert(await p.textContent('#ty-code'));
 }
 if(k==='en'){
  assert.equal(await p.locator('.en-example p').count(),2);
  assert.equal(await p.locator('.en-score').count(),9);
  assert.equal(await p.locator('.en-evidence:not([open])').count(),2);
  await p.click('[data-choice="9"]');assert.equal(await p.locator('#ty-advice strong').count(),2);
 }
 if(k==='eq'){
  assert.equal(await p.locator('.topics button').count(),5);
  for(let i=0;i<5;i++){
   await p.locator('.topics button').nth(i).evaluate(b=>b.click());
   const text=await p.locator('#eq-runner .hero').textContent();
   for(const name of await p.locator('#details .evidence h4').allTextContents())assert(text.includes(name));
  }
 }
 if(k==='iq'){
  assert.equal(await p.textContent('.scorevalue b'),'7 / 24');
  assert.match(await p.textContent('.testscore'),/3 \/ 6/);
  await p.click('.testscore summary');
  assert((await p.innerText('.testscore')).includes('40 + 5 × 7 = 75'));
  await p.click('[data-go=jump-2]');assert(!await p.isVisible('.testscore'));
 }
 if(k==='ax'){
  assert(await p.isVisible('#ax-preview'));
  for(const [a,limit] of [[[2,2,2,1,1,1,1,0],true],[[0,0,1,1,0,0,0,2],true],[[0,1,1,1,1,1,1,0],false]]){
   await p.evaluate(a=>{document.querySelector('[data-ax=reset]').click();for(const n of a)document.querySelector('[data-ax=ans'+n+']').click()},a);
   await p.locator('#result-email').waitFor();
   assert.equal(await p.isChecked('#esPd'),false);
   assert.equal(await p.isChecked('#esSub'),false);
   await p.click('#esSkip');
   assert.equal(await p.isVisible('#ax-preview'),!limit);
   assert.equal(await p.isVisible('#ax-run .ax-tip'),limit);
   assert.equal(await p.locator('#ax-info .ax-before:visible').count(),0);
   await p.click('[data-ax=try]');assert(await p.isVisible('#ax-exercise'));
   assert.equal(await p.isVisible('#ax-preview'),!limit);
  }
 }
 assert.deepEqual(p.errors,[]);
 console.log(engine,width,l,k,'OK');
 }finally{await p.close()}
}
(async()=>{
 const b=await pw[engine].launch();
 try{
  for(const l of langs){
   const queue=Object.keys(paths);
   await Promise.all([1,2,3].map(async()=>{while(queue.length)await run(b,l,queue.shift())}));
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
