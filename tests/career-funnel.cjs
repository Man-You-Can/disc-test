'use strict';
// Run after build.js. All traffic and goals are intercepted locally.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../docs'),site='https://disc-test.org/';
const {chromium}=require('playwright');
async function run(){
 const browser=await chromium.launch();
 try{
  for(const lang of require('../site.config.json').languages){
   const goals=[],errors=[],home=site+(lang==='en'?'':lang+'/'),ct=home+'career-test/',bf=home+'big-five/';
   const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'});
   page.setDefaultTimeout(4500);
   page.on('pageerror',err=>errors.push(err.message));
   await page.route('**/*',r=>{
     const u=new URL(r.request().url()),f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
     if(u.origin+'/'===site && f.startsWith(root+path.sep) && fs.existsSync(f) && r.request().method()==='GET')return r.fulfill({path:f});
     return r.abort();
   });
   await page.exposeFunction('goalSpy',g=>goals.push(g));
   await page.addInitScript(l=>{
     localStorage.setItem('disc.consent','"noted"');
     localStorage.setItem('disc.lang',JSON.stringify(l));
     Object.defineProperty(window,'discTrack',{get:()=>window.goalSpy,set:()=>{}});
   },lang);
   const count=k=>goals.filter(x=>x==='career-bf-'+k).length;
   const go=async()=>{
     await page.goto(ct+'#result');
     await page.click('#ct-bf');
     await page.waitForURL(bf);
     await page.locator('#bfStartBox').waitFor();
   };
   const answerPage=()=>page.evaluate(()=>{
     const groups=[...document.querySelectorAll('.bf-scale')];
     if(groups.length!==10)throw Error('Missing questions');
     groups.forEach(row=>row.querySelector('input[value="4"]').click());
     document.getElementById('bfNext').click();
   });
   await page.goto(ct+'#example');
   await page.click('#ct-bf');await page.waitForURL(bf);
   assert.equal(count('open'),0);
   await page.evaluate(()=>localStorage.setItem('disc.career.interests.v1',JSON.stringify(Array(30).fill(3))));
   await go();
   await page.reload();
   await page.click('#bfStart');
   assert.equal(count('open'),1);
   await answerPage();
   await page.reload();
   await page.click('#bfResume');
   for(let p=1;p<10;p++)await answerPage();
   await page.click('#esSkip');
   await page.locator('#bfTitle').waitFor();
   assert.deepEqual(['click','open','start','finish'].map(count),[1,1,1,1],lang);
   await page.goto(bf+'#last');await page.locator('#bfTitle').waitFor();
   await page.click('#bfAgain');
   for(let p=0;p<10;p++)await answerPage();
   await page.click('#esSkip');
   await page.locator('#bfTitle').waitFor();
   assert.equal(count('finish'),1);
   assert.equal(goals.filter(k=>k==='bf-finish').length,2);
   if(lang==='ru'){
    await page.goto(home+'tests/');await page.goto(bf+'#from-career'); await page.click('#bfStart');
    assert.equal(count('open'),1,'a direct address is not a referral');
    await answerPage();await go();await page.click('#bfResume');
    assert.equal(count('start'),2);
    await page.reload();await page.click('#bfRestart');
    for(let p=0;p<10;p++)await answerPage();
    await page.click('#esSkip');
    await page.locator('#bfTitle').waitFor();
    assert.equal(count('finish'),1,'restarting from an independent visit clears attribution');
   }
   assert.deepEqual(errors,[]);
   console.log(lang,'attribution OK');
   await page.close();
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
