'use strict';
// node tests/full-portrait-locales.cjs [--webkit]. All requests are intercepted locally.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const pw=require('playwright'),{siteUrl}=require('../site.config.json');
const docs=path.resolve(__dirname,'../docs');
const headers={'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
const now=Date.now()-86400000;
const scores={disc:[1,10,-4,-7],bf:[77,65,58,68,72,81,56,52,79,85,32,72,66,79,59],career:[6,12,16,15,14,8],at:[375,215]};
const rows=Object.entries(scores).map(([kind,v],i)=>({id:'id'+i,kind,at:now-i*1000,v}));
const profile={ok:true,sessionId:'fixture',email:'test@example.invalid',preferences:{first:'',last:'',focus:'',avatar:'letters'},orders:[],rows,due:250000,credit:49000};
const guest={ok:true,guest:true};
async function run(browser,width,lang){
 const root=siteUrl+(lang==='en'?'/':'/'+lang+'/'),url=root+'full-portrait/';
 const page=await browser.newPage({viewport:{width,height:851},locale:require('../src/locales/'+lang+'.json').dateLocale,serviceWorkers:'block',reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600});
 page.setDefaultTimeout(9500);
 const errors=[];
 let data=guest,status='sent',me=0;
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 await page.addInitScript(lang=>{
   localStorage.setItem('disc.lang',JSON.stringify(lang));
   localStorage.setItem('disc.consent','"noted"');
   localStorage.setItem('disc.nostat','1');
 },lang);
 await page.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url());
   const file=path.resolve(docs,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   if(u.origin===siteUrl&&file.startsWith(docs+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
   if(u.pathname==='/pay/portrait/me'){
     if(page.url().startsWith(url)){
       me++;
       assert.deepEqual(req.postDataJSON(),{sessionMode:'cookie',lang});
     }
     return r.fulfill({json:data,headers});
   }
   if(u.pathname==='/stats')return r.fulfill({headers,json:{ok:true}});
   if(u.pathname==='/pay/status')return r.fulfill({headers,json:{ok:true,status,reportReady:status==='sent',edition:'standard'}});
   if(u.pathname.startsWith('/pay/portrait/')||u.pathname==='/pay/create')errors.push(u.pathname);
   return r.fulfill({status:204,headers});
 });
 const $=s=>page.locator(s).first();
 const t=require('../src/locales/full-portrait/'+lang+'.json');
 const shot=async(name,selector)=>{
   if(!process.env.PORTRAIT_SHOTS||engine!=='chromium')return;
   const opts={path:path.join(process.env.PORTRAIT_SHOTS,lang+'-'+name+'-'+width+'.png'),animations:'disabled'};
   await (selector?$(selector):page).screenshot(opts);
 };
 const check=async(step)=>{
   await page.evaluate(()=>document.fonts.ready);
   const issue=await page.evaluate(()=>{
     const bad=[];
     if(document.documentElement.scrollWidth>innerWidth+2)bad.push(['page',innerWidth,document.documentElement.scrollWidth]);
     for(const el of document.querySelectorAll('h1,h1 .ink,h2,.step,.leaf-name,.paper-quote,.header .bar,.hero-actions a,.hero-actions button,.pfLabel,.pfPreview,.pfMain,.pfPrices dd,.pfStack span,.scale span,.cost-line,.tabs button,#money')){
       if(el.clientWidth&&el.scrollWidth>el.clientWidth+3)bad.push([el.className||el.tagName,el.clientWidth,el.scrollWidth]);
     }
     return bad;
   });
   if(issue.length)errors.push([step,width,issue]);
 };
 const widths=[320,390,768,1024,1440];
 const resize=async(w)=>{width=w;await page.setViewportSize({width,height:890});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};
 try{
   await page.goto(url);await $('.step').waitFor();
   assert.equal(await page.locator('.languages a').count(),13);
   assert.equal(await page.locator('.leaf').count(),10);
   assert.equal(await $('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
   assert.equal(await $('.intro').innerText(),t.intro);
   assert((await $('#credit').innerText()).includes(t.buy),lang);
   assert.equal(await $('#getPdf').getAttribute('href'),'sample.pdf');
   for(const w of widths){
     await resize(w);await check('main');
     if([390,1440].includes(w))await shot('landing');
   }
   await resize(390);
   assert(Math.abs(await $('#shelf').evaluate(s=>s.scrollLeft))<4,'first sheet after resize');
   await $('#morePages').click();
   await page.waitForFunction(()=>Math.abs(document.getElementById('shelf').scrollLeft)>5);
   await $('#backPages').click();
   await page.waitForFunction(()=>Math.abs(document.getElementById('shelf').scrollLeft)<4);
   await $('.leaf').click();await $('#reader[open]').waitFor();
   for(let i=1;i<=10;i++){
     await page.evaluate(()=>document.querySelector('#sheet').decode());
     assert.equal(await $('#pageNum').innerText(),i+' / 10');
     assert((await $('#accessible').textContent()).length>100);
     if(i===1){
       await $('#readText').click();await $('#accessible').waitFor();await $('#readText').click();
       await page.keyboard.press(lang==='ar'?'ArrowLeft':'ArrowRight');
     }else if(i<10)await $('#next').click();
   }
   await $('[data-close]').click();
   for(let i=0;i<4;i++){
     await $('#topic'+i).click();assert.equal(await $('.scene h3').innerText(),t['q'+i]);
     if(i===2)assert.equal((await $('.scale b').innerText()).replace(',','.'),'3.75');
     await check('tab'+i);
   }
   await page.goto(root+'services/#person');await $('.pfCatalog').waitFor();
   for(const w of [320,390,768,1440]){await resize(w);await check('services');if(w===390)await shot('services','.pfCatalog')}
   await $('.pfStack').click();await page.waitForURL(url+'#sample');await $('.step').waitFor();
   data={...profile,rows:rows.slice(0,2)};
   await page.goto(root+'portrait/#full');await $('#full .pfPreview').waitFor();
   for(const w of [320,390,768,1440]){await resize(w);await check('profile');if(w===390)await shot('account','#full')}
   await $('#full .pfMain').click();await page.waitForURL(url);
   await $('#progressTop').waitFor();assert.equal(await $('[data-start]').getAttribute('href'),'../career-test/');
   data=profile;
   await page.reload();await $('[href="../portrait/#checkout"]').waitFor();await resize(320);await check('complete');
   await $('[data-start]').click();await $('#modal[open]').waitFor();
   assert.equal(await page.locator('#modal input[type=checkbox]:checked').count(),0);
   data=guest;
   await page.evaluate(()=>localStorage.setItem('disc.pay',JSON.stringify({order:'261230-DEMO01',email:'test@example.invalid',key:'test',price:10,currency:'USD',edition:'standard',done:true})));
   await page.goto(root+'extended-report/thanks/');await $('#afterDiscPortrait').waitFor();
   assert.equal(await $('#afterDiscPortraitTitle').innerText(),t.thanksTitle);
   await $('#afterDisc .bf-next-actions a').waitFor();
   assert.doesNotMatch(await $('#afterDiscPortrait').innerText(),/₽|RUB|490|2 500/);
   for(const w of [320,390,768,1440]){await resize(w);await check('thanks');if(w===390)await shot('thanks','#afterDiscPortrait')}
   await $('#afterDiscPortrait .pfMain').click();await page.waitForURL(url);await $('.step').waitFor();
   status='new';
   await Promise.all([page.waitForResponse(r=>r.url().endsWith('/pay/status')),page.goto(root+'extended-report/thanks/')]);
   assert(await $('#afterDiscPortrait').isHidden());
   assert(me>=3);
   if(errors.length)throw Error(JSON.stringify(errors));
   console.log(engine,lang,'OK');
 }finally{await page.close()}
}
(async()=>{
 const browser=await pw[engine].launch();
 const langs=(process.env.PORTRAIT_LANGS?.split(',')||require('../site.config.json').languages).filter(l=>l!=='ru');
 async function loop(){while(langs.length){const lang=langs.shift();try{await run(browser,390,lang)}catch(e){console.error(engine,lang,e.message.slice(0,650),e.stack.split('\n').filter(l=>l.includes('at run')).slice(0,1));process.exitCode=1}}}
 try{await Promise.all([loop(),loop()])}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
