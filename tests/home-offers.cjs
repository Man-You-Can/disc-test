// Run after build.js. All navigation, analytics and payments stay local.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cfg = require('../site.config.json');
const root = path.resolve(__dirname,'../docs');
const engine = process.env.ENGINE || 'chromium';
const widths = [320,390,560,768,1280];
const time = Date.now()-60000;
const blocks = JSON.parse(fs.readFileSync(path.resolve(__dirname,'../src/template.html'),'utf8')
  .match(/var BLOCK_KEYS = (\[.*?\]);/)[1].replace(/'/g,'"'));
const saved = {
  'disc.last': {t:new Date(time).toISOString(),m:blocks.map(s=>s.indexOf('I')),l:blocks.map((s,i)=>s.indexOf('DSC'[i%3]))},
  'disc.bfLast': {d:time,a:'3'.repeat(100)}
};
async function check(browser,lang){
  const home=cfg.siteUrl+(lang===cfg.defaultLang?'/':'/'+lang+'/');
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',colorScheme:'dark'});
  page.setDefaultTimeout(5000);
  const errors=[];
  let holdOrder;
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(lang=>{
    localStorage.setItem('disc.consent','"noted"');
    localStorage.setItem('disc.lang',JSON.stringify(lang));
  },lang);
  await page.route('**/*',route=>{
    const req=route.request(), u=new URL(req.url());
    if(u.origin===cfg.siteUrl && req.method()==='GET'){
      const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(file.startsWith(root+path.sep) && fs.existsSync(file))return route.fulfill({path:file});
    }
    if(req.url().includes('/order')){
      if(holdOrder){ holdOrder(route); return; }
      errors.push('unexpected order');
    }
    if(req.resourceType()==='script')return route.fulfill({body:'',contentType:'text/javascript'});
    return route.fulfill({json:{ok:true,offer:true}});
  });
  const el=s=>page.locator(s);
  const disc=el('#lastOffer'), bf=el('#bfLastOffer');
  const put=values=>page.evaluate(entries=>{
    for(const [key,value] of Object.entries(entries))localStorage.setItem(key,JSON.stringify(value));
  },values);
  const shot=async label=>{
    if(!process.env.SHOTS)return;
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:path.join(process.env.SHOTS,lang+'-'+label+'.png')});
  };
  await page.goto(home);
  assert.equal(await el('.home-dismiss,#homeSaved').count(),0);
  await put(saved);
  await page.reload();
  await el('.home-dismiss').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  for(const width of widths){
    await page.setViewportSize({width,height:900});
    const layout=await el('.home-profile').evaluateAll(headers=>headers.map(header=>{
      const close=header.querySelector('.home-dismiss'), rect=close.getBoundingClientRect();
      const others=[...header.querySelectorAll('h2,.home-date,.home-open,.badge')];
      return Boolean(close.getAttribute('aria-label')) && rect.width>=40 && rect.height>=40 &&
        rect.left>=0 && rect.right<=innerWidth && header.scrollWidth<=header.clientWidth+1 &&
        others.every(other=>{
          const box=other.getBoundingClientRect();
          return rect.left>=box.right || rect.right<=box.left || rect.top>=box.bottom || rect.bottom<=box.top;
        });
    }));
    assert.deepEqual(layout,[true,true],lang+' '+width);
    if([320,390,1280].includes(width))await shot('both-'+width);
  }
  await disc.locator('.report-discount').waitFor();
  await bf.locator('.report-discount').waitFor();
  await bf.locator('.premium input').check();
  await bf.locator('.get').click();
  await el('#bfPayHome').fill('reader@example.invalid');
  await disc.locator('.home-dismiss').click();
  assert.equal(await disc.count(),0);
  assert(await el('#homeSaved #showLast').isVisible());
  assert.equal(await el('#bfPayHome').inputValue(),'reader@example.invalid');
  assert(await bf.locator('.premium input').isChecked());
  await page.reload();
  assert.equal(await disc.count(),0);
  assert(await bf.isVisible());
  await page.setViewportSize({width:390,height:844});
  await bf.locator('.home-dismiss').press('Enter');
  assert.equal(await bf.count(),0);
  assert.equal(await el('#homeSaved .link').count(),2);
  assert(await el('#bfShowLast').evaluate(node=>node===document.activeElement));
  assert.deepEqual(await page.evaluate(()=>['disc.last','disc.bfLast'].map(k=>JSON.parse(localStorage.getItem(k)))),Object.values(saved));
  await page.reload();
  assert.equal(await el('.home-offer,.home-dismiss,#extBar').count(),0);
  assert.equal(await el('#homeSaved .link').count(),2);
  await shot('closed');
  if(lang==='ru'){
    await page.goto(cfg.siteUrl+'/ar/');
    assert.equal(await el('.home-offer').count(),0);
    assert.equal(await el('#homeSaved .link').count(),2);
    await page.goto(home);
  }
  await el('#showLast').click();
  await el('#sitGraph').waitFor();
  await el('#brand').click();
  await el('#bfShowLast').click();
  await el('#bfGraph').waitFor();
  await put({'disc.last':{...saved['disc.last'],t:new Date(time+1000).toISOString()}});
  await page.goto(home);
  assert(await disc.isVisible());
  assert.equal(await bf.count(),0);
  await put({'disc.bfLast':{...saved['disc.bfLast'],d:time+1000}});
  await page.reload();
  assert(await bf.isVisible());
  await bf.locator('.home-dismiss').click();
  assert(await disc.isVisible());
  await disc.locator('.get').click();
  assert(await el('#xpayHome').isVisible());
  if(lang==='ru'){
    const pending=new Promise(resolve=>{holdOrder=resolve;});
    await el('#xpayHomen').fill('Test Example');
    await el('#xpayHome').fill('reader@example.invalid');
    await disc.locator('button[type=submit]').click();
    const order=await pending;
    await disc.locator('.home-dismiss').click();
    assert(await disc.isVisible());
    await order.fulfill({json:{ok:false,error:'bank'}});
    await disc.locator('.sendstatus.err').first().waitFor();
  }
  await disc.locator('.home-dismiss').click();
  await el('#start').click();
  await el('#next').waitFor();
  assert.deepEqual(errors,[]);
  console.log(engine,lang,'OK');
  await page.close();
}
(async()=>{
  const browser=await require('playwright')[engine].launch({headless:true});
  try{ for(const lang of process.argv.length>2?process.argv.slice(2):cfg.languages)await check(browser,lang); }
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
