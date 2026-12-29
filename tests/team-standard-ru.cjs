'use strict';
// node tests/team-standard-ru.cjs [webkit]. No traffic outside the local build.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright'), cfg=require('../site.config.json'), root=path.resolve(__dirname,'../docs');
const data=require('../src/assets/team-ru/demo.json');
const host='https://local.invalid';
const engine=process.argv[2]||'chromium';
(async()=>{
 for(const lang of cfg.languages.filter(x=>x!=='ru')){
   const p=lang==='en'?'':lang;
   assert(!fs.readFileSync(path.join(root,p,'services/index.html'),'utf8').includes('ru-example'));
   assert(!require('../src/cabinet/team-sample').data(lang).extra);
 }
 for(const name of ['demo','meeting']){
   const file=fs.readFileSync(path.join(root,'ru/business/'+name+'.pdf'));
   assert(file.equals(fs.readFileSync(path.resolve(__dirname,'../src/assets/team-ru/'+name+'.pdf'))));
 }
 const browser=await pw[engine].launch({headless:true,timeout:12000});
 try{
 for(const width of [320,390,768,1366]){
  const page=await browser.newPage({viewport:{width,height:880},reducedMotion:'reduce',serviceWorkers:'block',locale:'ru-RU'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(5000);
  await page.addInitScript(()=>{localStorage.setItem('disc.lang','"ru"');localStorage.setItem('disc.consent','"noted"');localStorage.setItem('disc.nostat','1');});
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.origin===host){
     const file=path.join(root,url.pathname,url.pathname.endsWith('/')?'index.html':'');
     return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
    }
    const headers={'Access-Control-Allow-Origin':host,'Access-Control-Allow-Credentials':'true',
     'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-DISC-Account'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    return r.fulfill({headers,status:401,json:{error:'session'}});
  });
  const check=async(sel,name)=>{
   const loc=page.locator(sel);await loc.waitFor();
   assert.deepEqual(await loc.locator('.ru-files a').evaluateAll(as=>as.map(a=>a.pathname)),['/ru/business/demo.pdf','/ru/business/meeting.pdf']);
   assert.deepEqual(await loc.evaluate(e=>[document.documentElement,e,...e.querySelectorAll('*')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>el.className)),[]);
   if(process.env.SHOTS&&[390,1366].includes(width))await loc.screenshot({path:path.join(process.env.SHOTS,name+'-'+width+'.png')});
  };
  await page.goto(host+'/ru/services/');
  await page.locator('#shop .feature a[href="#team-sample"]').click();
  await check('#team-sample','services');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'team-sample');
  await page.locator('#team-sample a[href*="account"]').click();
  await check('.team-demo','account');
  assert.deepEqual(await page.locator('.sm-measure').evaluateAll(es=>es.map(e=>Number(e.textContent.match(/\d+/)[0]))),data.scores.flat());
  await page.locator('.sm-open').first().click();
  await page.locator('.sm-detail:visible [data-talk="dispute"]').click();
  await page.locator('.ru-extract summary').first().click();
  await page.locator('.ru-extract summary').last().click();
  await check('.team-demo','open');
  await page.goto(host+'/ru/business/#team-sample');
  await check('#team-sample .team-demo','business');
  await page.goto(host+'/ru/services/#calc');
  await page.locator('#calc').waitFor();
  assert(await page.locator('#team-sample').isHidden());
  await page.goto(host+'/ru/services/#team-sample');
  await page.emulateMedia({colorScheme:'dark'});
  await check('#team-sample','dark');
  assert.deepEqual(errors,[]);
  console.log(engine,width,'OK');
  await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
