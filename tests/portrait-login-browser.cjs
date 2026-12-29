'use strict';
// Run after node build.js, with WEBKIT=1 for WebKit. Serve only local files and mock the API.
const assert=require('node:assert/strict'),path=require('node:path');
const {siteUrl,languages,defaultLang}=require('../site.config.json');
const root=path.resolve(__dirname,'../docs');
async function check(browser,lang){
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:430,height:860},colorScheme:'dark'});
 const home=siteUrl+(lang===defaultLang?'/':'/'+lang+'/');
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   const file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
   if(url.origin===siteUrl&&file.startsWith(root+path.sep))return route.fulfill({path:file});
   return route.fulfill({json:{ok:true,guest:true},headers:{
     'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true',
     'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'
   }});
 });
 await page.goto(home+'portrait/');
 const tabs=page.locator('#selfmio-peaks nav .tab');
 await tabs.last().waitFor();
 assert.deepEqual(await tabs.evaluateAll(items=>items.map(item=>item.dataset.a)),['route','tests','reports','settings']);
 assert.equal(await tabs.last().innerText(),require('../src/locales/portrait/settings.json')[lang].title);
 await tabs.last().click();
 await page.locator('#modal[open] .login-fields').waitFor();
 assert.equal(page.url(),home+'portrait/#settings');
 await page.click('#close');
 await page.click('#auth');
 const label=page.locator('#modal .check'),link=label.locator('a');
 assert.equal(await link.evaluate(a=>a.href),home+'consent/#portrait');
 assert(await label.locator('input').evaluate(box=>box.required&&!box.checked));
 const help=page.locator('#modal a[href$="help/#code"]');
 assert.equal(await help.evaluate(a=>a.href),home+'help/#code');
 assert.equal(await help.textContent(),require('../src/locales/portrait/'+lang+'.json').codeHelp);
 if(lang==='ru'){
   assert.equal(await help.textContent(),'Не приходит код?');
   assert.equal(await link.textContent(),'обработку данных');
   assert.equal(await label.textContent(),'Даю согласие на обработку данных для входа в кабинет и поиска моих заказов.');
 }
 // Some keyboards resize the page, others leave the layout viewport unchanged and pan it.
 for(const [width,height,top] of [[430,425,0],[375,320,0],[360,340,0],[320,270,0],[1280,780,0],[430,425,88]]){
   await page.setViewportSize({width,height:top?860:height});
   const result=await page.evaluate(async({height,top})=>{
     await document.fonts.ready;
     await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
     if(top){
       Object.defineProperties(visualViewport,{height:{value:height},offsetTop:{value:top}});
       visualViewport.dispatchEvent(new Event('resize'));
       visualViewport.dispatchEvent(new Event('scroll'));
     }
     const modal=document.querySelector('#modal'),button=modal.querySelector('[type=submit]');
     const box=modal.getBoundingClientRect(),b=button.getBoundingClientRect();
     const hit=[b.top+3,b.bottom-3].every(y=>document.elementFromPoint(b.left+b.width/2,y)===button);
     const help=modal.querySelector('a[href$="help/#code"]'),h=help.getBoundingClientRect();
     const beside=h.left>b.right&&h.right<box.right&&b.left>box.left&&h.height>=44&&
       Math.abs((h.top+h.bottom)-(b.top+b.bottom))<2&&h.bottom<box.bottom&&
       document.elementFromPoint(h.left+h.width/2,h.top+h.height/2)===help;
     return {visible:hit&&beside&&box.top>=top&&box.bottom<=top+height&&b.bottom<box.bottom&&b.height>=44,
       fits:[modal,modal.querySelector('.login-fields')].every(el=>el.scrollHeight<=el.clientHeight+1)};
   },{height,top});
   assert(result.visible,lang+' '+width+'x'+height+' top '+top);
   if(lang==='ru'&&width>=375)assert(result.fits,'Unexpected login scroll at '+width+'x'+height);
 }
 await page.close();
}
(async()=>{
 const engine=process.env.WEBKIT?'webkit':'chromium',browser=await require('playwright')[engine].launch();
 try{for(const lang of languages)await check(browser,lang)}finally{await browser.close()}
 console.log(engine,'email login and consent OK in',languages.length,'languages');
})().catch(err=>{console.error(err);process.exitCode=1});
