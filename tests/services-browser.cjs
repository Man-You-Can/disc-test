'use strict';
// node tests/services-browser.cjs [--webkit]. All requests are intercepted locally.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const cfg=require('../site.config.json'), {quote,money,tariffs,kits}=require('../src/services/pricing');
const root=path.resolve(__dirname,'../docs');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const errors=[];
const languages=process.env.SERVICES_LANGS?.split(',')||cfg.languages;
const widths=[320,390,768,1024,1366];
let screens=0,forms=0;
async function run(browser,lang){
  const L=require('../src/locales/'+lang+'.json');
  const page=await browser.newPage({locale:L.dateLocale,serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  page.on('pageerror',err=>errors.push([lang,err.message]));
  await page.addInitScript(lang=>{
    localStorage.setItem('disc.lang',JSON.stringify(lang));
    localStorage.setItem('disc.consent','"noted"');
    localStorage.setItem('disc.nostat','1');
  },lang);
  const base=cfg.siteUrl+(lang===cfg.defaultLang?'/':'/'+lang+'/');
  const service=base+'services/';
  let posted=null;
  await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin===cfg.siteUrl&&req.method()==='GET'){
      const file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(file.startsWith(root+path.sep)&&fs.existsSync(file))return r.fulfill({path:file});
    }
    if(/^api[12]?\.disc-test\.org$/.test(url.hostname)){
      const headers={'access-control-allow-origin':'*'};
      if(req.method()==='POST'&&url.pathname==='/'){
        posted=req.postDataJSON();
        return r.fulfill({headers,json:{ok:true}});
      }
      return r.fulfill({headers,json:{ok:false}});
    }
    return r.abort();
  });
  const $=s=>page.locator(s);
  const click=s=>$(s).click();
  async function fit(view){
    for(const width of widths){
      await page.setViewportSize({width,height:width<600?844:940});
      await page.evaluate(()=>document.fonts.ready);
      const issues=await page.evaluate(()=>{
        const nodes=[document.documentElement,...document.querySelectorAll('#shop :is(.product,summary,button,a,select,.step,.money,.bill,.about,.tasks,.side,h1,h2,.receipt,.pdf-grid,.bundles,.st-head)')];
        return nodes.filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.tagName,n.className,n.scrollWidth,n.clientWidth]);
      });
      if(issues.length)errors.push([lang,view,width,issues.slice(0,4)]);
      screens++;
    }
  }
  await page.goto(service);
  await $('#shop.ready').waitFor();
  assert.equal(await $('#org .feature').isVisible(),true);
  const extra=process.env.F360_SITE!=='0'&&process.env.F360_VISIBLE!=='0'?1:0;
  assert.equal(await $('#feedback360-team:visible').count(),extra);
  assert.equal(await $('#feedback360-team').count(),extra);
  assert.equal(await $('#feedback360').count(),extra);
  assert.equal(await $('.product:visible').count(),5+extra);
  assert.equal(await $('#shop [data-sheet]').count(),5);
  await fit('tasks');
  for(const category of ['training','career','codes','team']){
    await click('#org [data-cat="'+category+'"]');
    await $('.product[data-categories~="'+category+'"]:visible').first().waitFor();
    await page.waitForFunction(k=>document.querySelector('#org [aria-pressed=true]').dataset.cat===k,category);
    const shown=await $('.product:visible').evaluateAll(nodes=>nodes.map(el=>el.dataset.categories.split(' ')));
    assert(shown.length&&shown.every(tags=>tags.includes(category)),category);
  }
  await click('#careerKit summary');
  await click('#careerKit a[href="#calc-careerKit"]');
  await $('[data-bundle=careerKit][aria-pressed=true]').waitFor();
  const currency=L.content.services.currency;
  assert.equal(await $('#svc-market').inputValue(),tariffs[currency]?currency:'');
  if(!tariffs[currency]){
    assert(!await $('.big bdi').count());
    assert(!await $('.bill .primary').isVisible());
  }
  const catalogPrices=await $('.product .price').allTextContents();
  await fit('estimate');
  for(const [id,skus] of Object.entries(kits)){
    await click('[data-bundle='+id+']');
    for(const cur of ['USD','RUB']){
      await $('#svc-market').selectOption(cur);
      assert.equal(await $('#selection').isVisible(),currency===cur);
      for(const n of [10,25,50,100]){
        await $('#quantity').fill(String(n));
        const expect=money(L.dateLocale,cur,quote(skus,n,tariffs[cur]).amount);
        // Currency spacing and direction marks can vary across engines.
        const norm=s=>s.replace(/[^\p{N}]+/gu,'');
        assert.equal(norm(await $('.bill-output .big').textContent()),norm(expect),lang+' '+id+' '+n+' '+cur);
      }
    }
  }
  for(const n of ['0','2.1','251','']){
    await $('#quantity').fill(n);
    assert(!await $('.bill .primary').isVisible());
    assert(!await $('.big bdi').count());
  }
  await click('.presets [data-n="10"]');
  await click('[data-delta="1"]');assert.equal(await $('#quantity').inputValue(),'11');
  await click('[data-delta="-1"]');assert.equal(await $('#quantity').inputValue(),'10');
  await click('[data-bundle="workKit"]');
  await $('#quantity').fill('24');await click('.saving');assert.equal(await $('#quantity').inputValue(),'25');
  await click('#calc a[href="#catalog"]');
  await $('#svc-search').waitFor();
  assert.deepEqual(await $('.product .price').allTextContents(),catalogPrices);
  await fit('catalog');
  assert.equal(await $('.product:visible').count(),8);
  await click('.next');
  assert.equal(await $('.product:visible').count(),15+extra);
  await $('.product:visible').evaluateAll(cards=>cards.forEach(card=>card.open=true));
  await fit('expanded-company');
  await $('.product:visible').evaluateAll(cards=>cards.forEach(card=>card.open=false));
  await $('#svc-search').fill('DISC');
  assert(await $('#workKit').isVisible());
  await $('#svc-search').fill('nosuchservice999');
  assert(await $('.empty').isVisible());
  await click('[data-clear]');
  await click('.side [data-cat="pdf"]');
  assert.equal(await $('[data-sheet]:visible').count(),5);
  await fit('pdf');
  await click('[data-person="home"]');
  await $('#home .tasks').waitFor();
  await click('#report-disc-premium>summary');
  await $('#report-disc-premium .more-info details summary').click();
  assert.equal(await $('#report-disc-premium li:visible').count(),13);
  await fit('home');
  await click('#home a[href="#personal-catalog"]');
  await $('#svc-search').waitFor();
  await click('.next');
  assert.equal(await $('.product:visible').count(),13+extra);
  assert(await $('#types').isVisible());
  await $('.product:visible').evaluateAll(cards=>cards.forEach(card=>card.open=true));
  await fit('expanded-personal');
  await $('.product:visible').evaluateAll(cards=>cards.forEach(card=>card.open=false));
  if(extra){
    await $('#svc-search').fill('360');
    assert(await $('#feedback360').isVisible());
    await click('#feedback360 > summary');
    assert((await $('#feedback360 .more-info a').getAttribute('href')).endsWith('/360-feedback/'));
  }
  for(const key of ['eq','portrait','thinking','report-big-five-duo','report-attachment','report-career','report-disc-standard']){
    await page.goto(service+'#'+key);
    await $('#'+key+'[open]').waitFor();
  }
  await click('[data-person="company"]');
  await $('#org .feature').waitFor();
  await page.setViewportSize({width:390,height:844});
  await click('.get-pdf');
  await page.waitForURL(service+'#pdf');
  const sheets=await $('[data-sheet]').evaluateAll(nodes=>nodes.map(a=>[a.dataset.sheet,a.href]));
  for(const [product,url] of sheets){
    posted=null;
    await click('[data-sheet="'+product+'"]');
    await page.waitForURL(url);
    assert.equal(new URL(page.url()).hash,'#paper-request');
    assert(await $('#pmForm').isVisible());
    assert(!await $('#pmNl').isChecked());
    assert(!await $('#pmNl').evaluate(el=>el.required));
    await $('#pmEm').fill('local@example.invalid');
    await $('#pmRole').selectOption({index:1});
    await $('#pmPd').check();
    await click('#pmSend');
    await $('#pmStatus.ok').waitFor();
    assert.deepEqual([posted.action,posted.lang,posted.product,posted.subscribe,posted.consent],['paperMail',lang,product,false,true]);
    forms++;
    await page.goto(service+'#pdf');
  }
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto(service+'#calc-leadKit');
  await $('[data-bundle=leadKit][aria-pressed=true]').waitFor();
  await fit('dark');
  await page.close();
  console.log(engine,lang,'OK');
}
(async()=>{
 const browser=await require('playwright')[engine].launch();
 try{
   for(let i=0;i<languages.length;i+=3)await Promise.all(languages.slice(i,i+3).map(lang=>run(browser,lang)));
   console.log({screens,forms,errors:errors.length});
   if(errors.length){console.log(JSON.stringify(errors.slice(0,20)));process.exitCode=1}
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
