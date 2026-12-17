// После сборки. Нужен Playwright с Chromium или CHROME_BIN. Все запросы перехватываются локально.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const cfg = require('../site.config.json');
const editions = require('../src/report-editions.json');
const root = path.join(__dirname, '..', 'docs');
const template = fs.readFileSync(path.join(__dirname, '../src/template.html'), 'utf8');
const blocks = JSON.parse(template.match(/var BLOCK_KEYS = (\[.*?\]);/)[1].replace(/'/g, '"'));
const prices = {
  RUB: {regular:cfg.servicePriceRub, offer:cfg.offerPriceRub},
  USD: {regular:cfg.servicePriceUsd, offer:cfg.offerPriceUsd},
  EUR: {regular:cfg.servicePriceEur, offer:cfg.offerPriceEur}
};
const langs = Object.fromEntries(Object.entries(cfg.langPrices).map(([k,[regular,offer]])=>[k,{regular,offer}]));
function result(key, time) {
  const flat = key === 'flat';
  const rest = [...'DISC'].filter(k => !key.includes(k));
  const m = blocks.map((s,i)=>s.indexOf(flat ? 'DISC'[i%4] : key.length === 2 && i>=15 ? key[1] : key[0]));
  const l = blocks.map((s,i)=>s.indexOf(flat ? 'DISC'[(i+1)%4] : rest[i%rest.length]));
  return {m,l,t:time,name:'',pos:'',email:''};
}
function code(r) {
  return 'DISC1.'+Buffer.from(JSON.stringify({n:'',p:'',e:'',t:r.t,m:r.m.join(''),l:r.l.join('')})).toString('base64url');
}
async function check(browser,lang) {
  const L = require('../src/typo')(require('../src/locales/'+lang+'.json'));
  const T = L.content.situations;
  const excerpts = require('../src/report-excerpts.json')[lang];
  assert.deepEqual(Object.keys(excerpts.profiles).sort(),Object.keys(L.profiles).sort());
  assert.equal(new Set(Object.values(excerpts.profiles)).size,16);
  const url = cfg.siteUrl + (lang===cfg.defaultLang ? '/' : '/'+lang+'/');
  const pair = langs[lang] || prices[L.content.services.currency];
  const offer = {ok:true,offer:true,prices,langs,minutes:cfg.offerMinutes};
  const page = await browser.newPage({viewport:{width:390,height:844},locale:L.dateLocale,serviceWorkers:'block'});
  const errors = [], orders = [];
  let rejectOffer = false;
  await page.addInitScript(()=>localStorage.setItem('disc.consent',JSON.stringify('essential')));
  page.on('pageerror', e=>errors.push(String(e)));
  page.setDefaultTimeout(4500);
  await page.route('**/*',async route=>{
    const req=route.request(), u = new URL(req.url());
    if(u.origin===cfg.siteUrl){
      const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(file.startsWith(root+path.sep) && fs.existsSync(file)) return route.fulfill({path:file});
    }
    if(req.url()===cfg.payEndpoint+'/offer') return route.fulfill({json:offer});
    if(req.url()===cfg.payEndpoint+'/order') {
      orders.push(req.postDataJSON());
      if(orders.at(-1).edition==='premium') return route.fulfill({json:{ok:false,error:'bank'}});
      if(rejectOffer) return route.fulfill({json:{ok:false,error:'offer expired'}});
      return route.fulfill({json:{ok:true,url:'https://checkout.invalid/',order:'TEST',key:'mock'}});
    }
    if(req.url()==='https://checkout.invalid/') return route.fulfill({body:'mock'});
    if(req.resourceType()==='script') return route.fulfill({body:'',contentType:'text/javascript'});
    if(req.method()==='POST' && req.postData()?.includes('report-excerpt')) errors.push('old experiment');
    return route.fulfill({json:{ok:true}});
  });
  const now=new Date().toISOString();
  async function checkExcerpt(key, parent='#extOffer'){
    const box = page.locator(parent+' .report-excerpt');
    assert.equal(await page.locator('.report-excerpt').count(),1,lang+' '+key+' excerpt');
    assert(await box.isVisible());
    assert.equal(await box.locator('strong').textContent(),excerpts.heading);
    assert.equal(await box.locator('p').textContent(),excerpts.profiles[key]);
    assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth+1 && el.getBoundingClientRect().left>=-1));
  }
  const reportUrl = url+'extended-report/';
  await page.goto(reportUrl);
  assert.equal(await page.locator('.report-excerpt').count(),0);
  await page.goto(url);
  assert.equal(await page.locator('.report-excerpt').count(),0);
  const fresh = result('S',now);
  await page.locator('#start').click();
  await page.evaluate(r=>{
    for(let i=0;i<24;i++){
      document.querySelectorAll('.pick.most')[r.m[i]].click();
      document.querySelectorAll('.pick.least')[r.l[i]].click();
      document.querySelector('#next').click();
    }
  },fresh);
  await page.locator('#esSkip').click();
  await page.locator('#sitGraph').waitFor();
  assert.equal(await page.locator('.sit-profile .lead').textContent(),T.intro.S);
  await checkExcerpt('S');
  await page.reload();
  await page.locator('#sitGraph').waitFor();
  await checkExcerpt('S');
  await page.locator('#brand').click();
  await checkExcerpt('S','#lastOffer');
  await page.locator('#lastOffer .edition-form input[value=premium]').check();
  assert.equal(await page.locator('#lastOffer .xdeal').isVisible(),false);
  assert.equal(await page.locator('#lastOffer .xbig').innerText(),await page.locator('#lastOffer .edition-form bdi').last().innerText());
  await page.locator('#showLast').click();
  await page.locator('#sitGraph').waitFor();
  await checkExcerpt('S');
  await page.goto(reportUrl);
  await checkExcerpt('S','body');
  assert.equal(await page.locator('.report-excerpt + #buy').count(),1);
  assert.equal(await page.locator('.xbuy form').count(),2);
  await page.locator('.xbuy .edition-form input[value=premium]').first().check();
  assert.equal(await page.locator('.xbuy .edition-form input[value=premium]:checked').count(),2);
  assert.equal(await page.locator('.xbuy .xdeal:visible').count(),0);
  assert.equal(await page.locator('.xbuy .price .xnew').last().innerText(),await page.locator('.xbuy .edition-form bdi').last().innerText());
  if(await page.locator('#extBarGo').isVisible()) assert((await page.locator('#extBarGo').innerText()).includes(editions[lang].premiumName));
  if(process.env.SHOTS) await page.locator('#buy').screenshot({path:path.join(process.env.SHOTS,lang+'-product.png')});
  // Ссылка из письма или PDF может вести на другой результат, чем последний в этом браузере.
  await page.goto(reportUrl+'?src=pdf#r='+code(result('CD',now)));
  await checkExcerpt('CD','body');
  assert.equal(await page.locator('.edition-form').count(),0);
  assert((await page.locator('.edition-facts').innerText()).includes(editions[lang].large));
  await page.goto(reportUrl+'?src=pdf&v=2#r='+code(result('CD',now)));
  assert.equal(await page.locator('.edition-form').count(),2);
  await page.goto(url+'#paper');
  await page.locator('#paperForm').evaluate(form=>{
    for (const input of form.querySelectorAll('input')){
      const {k,c}=input.dataset;
      input.value = k===(c==='m'?'I':'C') ? '24' : '0';
    }
    form.requestSubmit();
  });
  await checkExcerpt('I');
  async function load(key, time=now, own=true) {
    const r=result(key,time);
    await page.evaluate(r=>{
      localStorage.removeItem('disc.last');
      if(r) localStorage.setItem('disc.last', JSON.stringify(r));
    }, own ? r : null);
    await page.goto(url+'#r='+code(r));
    await page.locator('#sitGraph').waitFor();
    assert.equal(await page.locator('#sendForm').count(),own?1:0);
    assert.equal(await page.locator('.rtitle h1').innerText(),L.profiles[key==='flat'?'D':key].name);
    await checkExcerpt(key==='flat'?'D':key);
    if(key!=='flat') assert.equal(await page.locator('.sit-profile .lead').textContent(),T.intro[key]);
  }
  const shot=async label=>{
    if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,lang+'-'+label+'.png')});
  };
  await load('S');
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await shot('list');
  if(process.env.SHOTS){
    for (const width of [390,1250,320]){
      await page.setViewportSize({width,height:940});
      await page.locator('#choice').screenshot({path:path.join(process.env.SHOTS,lang+'-'+width+'.png')});
    }
    await page.setViewportSize({width:390,height:844});
  }
  assert.equal(await page.locator('#sitDetails').isVisible(),false);
  await page.locator('#sitGraph').click();
  assert.equal(await page.locator('#graph svg').isVisible(),true);
  await page.locator('.legend input').first().uncheck();
  await page.locator('#sitGraph').click();
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#graph svg').isVisible(),true);
  assert.equal(await page.locator('#extOffer').isVisible(),false);
  await page.emulateMedia({media:'screen'});
  await page.locator('.sit-topic').first().click();
  await shot('answer');
  await page.locator('.sit-all').click();
  await page.locator('.sit-code').click();
  assert.equal(await page.locator('#sitCheckout .xcodebox').isVisible(),true);
  await page.locator('.sit-close').click();
  await page.locator('.sit-buy button').click();
  assert.equal(await page.locator('#sitCheckout .xcodebox').isVisible(),false);
  await page.locator('.sit-close').click();
  const topics=['decline','disagree','work'];
  for (const [i,key] of [...Object.keys(L.profiles),'flat'].entries()) {
    const width=[320,390,670,671,768,1280][i%6];
    await page.setViewportSize({width,height:920});
    await page.emulateMedia({colorScheme:i%2?'dark':'light'});
    await load(key,new Date(Date.now()-10000-i).toISOString());
    const values=await page.evaluate(expected=>{
      const q = sel=>document.querySelector(sel);
      const overflow = new Set();
      function fits(){
        if(document.documentElement.scrollWidth>innerWidth+1) overflow.add('document '+document.documentElement.scrollWidth);
        for(const e of document.querySelectorAll('.sit-profile *,#extOffer *')){
          if(e.clientWidth && e.scrollWidth>e.clientWidth+2 && !e.closest('.vh'))
            overflow.add(e.tagName+'.'+e.className+':'+e.scrollWidth+'/'+e.clientWidth);
        }
        return !overflow.size;
      }
      const out = {ok:fits(), answers:[], raw:false};
      for (const b of document.querySelectorAll('.sit-topic')){
        b.click();
        const reply=q('#sitReply');
        out.answers.push([reply.querySelector('p').textContent,reply.querySelector('blockquote').textContent]);
        out.raw ||= /\{\w+\}|undefined|__SITUATIONS/.test(q('#extOffer').innerText);
        const excerpt=q('.report-excerpt');
        out.ok &&= fits() && reply.offsetWidth>0 && excerpt.offsetWidth>0 && excerpt.querySelector('p').textContent===expected;
        if(q('.sit-all').offsetWidth) q('.sit-all').click();
        else b.click();
      }
      out.ok &&= !q('#sitReply').offsetWidth && q('.sit-buy button').offsetWidth>0;
      return {...out,overflow:[...overflow]};
    },excerpts.profiles[key==='flat'?'D':key]);
    assert.equal(values.raw,false,lang+' '+key+' placeholder');
    if(!values.ok){
      await shot(key+'-'+width);
      console.error(lang,key,width,values.overflow);
      process.exitCode=1;
    }
    assert.deepEqual(values.answers,topics.map(k=>[T[k].advice[key==='flat'?'flat':key[0]],T[k].example[key==='flat'?'S':key.at(-1)]]));
    await page.locator('#brand').click();
    await checkExcerpt(key==='flat'?'D':key,'#lastOffer');
    await page.goto(reportUrl);
    await checkExcerpt(key==='flat'?'D':key,'body');
    if(key==='DI') await shot('report');
  }
  await page.emulateMedia({colorScheme:'light'});
  await page.setViewportSize({width:1280,height:960});
  await load('DI','2026-12-05T05:10:33.835Z');
  await load('DI','2026-12-05T05:10:33.135Z');
  assert.equal(await page.locator('.report-discount').isVisible(),false);
  await page.locator('.sit-topic').nth(1).click();
  await page.evaluate(()=>window.scrollTo(0,0));
  await shot('desktop');
  await load('SC','2026-11-01T04:18:00.555Z',false);
  assert.equal(await page.locator('#secCard').isVisible(),true);
  assert.equal(await page.locator('.sit-topic').count(),3);
  assert.equal(await page.locator('.report-discount').isVisible(),false);
  assert.equal(await page.locator('#extOffer + #secCard').count(),1);
  await page.setViewportSize({width:390,height:844});
  await load('S');
  await page.locator('.report-discount').waitFor();
  const e=editions[lang], choice=page.locator('#choice');
  const get=choice.locator('.get'), clean=s=>s.replace(/[\s\u2061-\u2063]/g,'');
  const formatted=n=>clean(new Intl.NumberFormat(L.dateLocale,n%1?{minimumFractionDigits:2}:{}).format(n));
  assert(clean(await choice.locator('.report-discount').innerText()).includes(formatted((Math.round(pair.regular*100)-Math.round(pair.offer*100))/100)));
  assert(clean(await choice.locator('.report-regular').innerText()).includes(formatted(pair.regular)));
  assert(clean(await get.innerText()).includes(formatted(pair.offer)));
  await choice.locator('.seeAll').click();
  assert.equal(await page.locator('dialog[open] li').count(),13);
  await page.keyboard.press('Escape');
  for(const key of ['standard','premium']){
    await choice.locator('.'+(key==='standard'?'basic':'more')).click();
    await choice.locator('.samples').click();
    await page.waitForFunction(()=>document.querySelector('dialog[open] img')?.naturalWidth>0);
    assert((await page.locator('dialog[open] img').getAttribute('src')).endsWith(key+'.webp'));
    await page.keyboard.press('Escape');
  }
  assert(clean(await get.innerText()).includes(formatted(e.price)));
  await get.click();
  const premium=page.locator('#sitCheckout');
  assert.equal(await premium.locator('.xdeal').isVisible(),false);
  assert(clean(await premium.locator('.xbig').innerText()).includes(formatted(e.price)));
  await premium.locator('input[type=text]').first().fill('Test Example');
  await premium.locator('input[type=email]').fill('preview@example.com');
  await premium.locator('button[type=submit]').click();
  await premium.locator('.sendstatus.err').first().waitFor();
  assert.equal(orders[0].edition,'premium');
  assert.equal(orders[0].price,e.price);
  orders.length=0;
  await page.locator('.sit-close').click();
  await choice.locator('.basic').click();
  assert(clean(await get.innerText()).includes(formatted(pair.offer)));
  await page.locator('.sit-buy button').click();
  const f=page.locator('#sitCheckout');
  await shot('checkout');
  await f.locator('input[type=text]').first().fill('Test Example');
  await f.locator('input[type=email]').fill('preview@example.com');
  if(lang==='ru'){
    rejectOffer=true;
    await f.locator('button[type=submit]').click();
    await f.locator('.sendstatus.err').first().waitFor();
    assert.equal(orders[0].price,pair.offer);
    await page.locator('.sit-close').click();
    assert.equal(await page.locator('.report-discount').isVisible(),false);
    assert((await page.locator('.sit-buy button').innerText()).includes(pair.regular));
    await page.locator('.sit-topic').last().click();
    await page.locator('.sit-buy button').click();
    rejectOffer=false;
  }
  await f.locator('button[type=submit]').click();
  await page.waitForURL('https://checkout.invalid/');
  assert.equal(orders.length,lang==='ru'?2:1);
  assert.equal(orders.at(-1).price,lang==='ru'?pair.regular:pair.offer);
  assert.equal(orders[0].edition,'standard');
  assert.equal(orders[0].lang,lang);
  assert.equal(orders[0].source,'result-block');
  assert.deepEqual(errors,[]);
  console.log(lang,'OK',pair.offer,pair.regular);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,headless:true});
  try {
    for (const lang of process.argv.length>2 ? process.argv.slice(2) : cfg.languages) await check(browser,lang);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
