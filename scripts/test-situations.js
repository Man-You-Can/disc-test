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
  const labels = require('../src/disc-preview/labels')(lang);
  const fragments = require('../src/disc-preview/data/'+lang+'.json').profiles;
  const excerpts = require('../src/report-excerpts.json')[lang];
  assert.deepEqual(Object.keys(excerpts.profiles).sort(),Object.keys(L.profiles).sort());
  assert.equal(new Set(Object.values(excerpts.profiles)).size,16);
  const url = cfg.siteUrl + (lang===cfg.defaultLang ? '/' : '/'+lang+'/');
  const pair = langs[lang] || prices[L.content.services.currency];
  const offer = {ok:true,offer:true,prices,langs,minutes:cfg.offerMinutes};
  const page = await browser.newPage({viewport:{width:390,height:844},locale:L.dateLocale,serviceWorkers:'block'});
  const errors = [], orders = [], finishes = [];
  let rejectOffer = false;
  await page.addInitScript(()=>localStorage.setItem('disc.consent',JSON.stringify('essential')));
  page.on('pageerror', e=>errors.push(String(e)));
  page.setDefaultTimeout(4500);
  await page.route('**/*',async route=>{
    const req=route.request(), u = new URL(req.url());
    if(req.method()==='POST' && req.postData()?.includes('"action":"stat"')) finishes.push(req.postDataJSON());
    if(req.method()==='POST' && req.postData()?.includes('sticky1')) errors.push('retired DISC button experiment');
    if(u.origin===cfg.siteUrl){
      const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(file.startsWith(root+path.sep) && fs.existsSync(file)) return route.fulfill({path:file});
    }
    // delivery-*.js также направляет заказ на резервные хосты.
    const api=req.url().replace(/^https:\/\/api[12]\./,'https://api.');
    if(api===cfg.payEndpoint+'/offer') return route.fulfill({json:offer});
    if(api===cfg.payEndpoint+'/order') {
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
  // The original full-page reader assertions below exercise arm A.
  let instant=Date.now();
  while(require('../src/disc-preview/arm')(instant)!=='A') instant--;
  const now=new Date(instant).toISOString();
  async function checkPremium(){
    if(lang!=='ru') return;
    const benefits=(await page.locator('#choice .premium .features').innerText()).replace(/\s+/g,' ');
    assert(benefits.includes('Как справляться со стрессом и разрешать конфликты'),benefits);
    const compact=await page.locator('#choice .premium .features .short').first().isVisible();
    assert(benefits.includes(compact ? T.display.compact[4] : editions.ru.items[4]),benefits);
  }
  async function checkHome(key){
    assert.equal(await page.locator('#extBar').count(),0);
    const box=page.locator('#lastOffer');
    assert(await box.isVisible());
    assert.equal(await box.locator('.report-excerpt,.edition-form,.xhook').count(),0);
    assert.equal(await box.locator('.plan').count(),2);
    assert.equal(await box.locator('.plan button,.plan a,.plan .dr-eye').count(),0);
    assert.equal(await box.locator('.home-pitch').textContent(),T.homePitch[key==='flat'?'flat':key[0]]);
    assert.equal(await box.locator('#lastProfile').textContent(),L.profiles[key==='flat'?'D':key].name);
    assert.equal(await box.locator('#sitCheckout').isVisible(),false);
    assert(await box.locator('.standard input').isChecked());
    await checkPremium();
    const overflow=await box.evaluate(el=>[el,...el.querySelectorAll('*')].filter(n=>
      n.clientWidth && n.scrollWidth>n.clientWidth+2 && !n.closest('.vh')
    ).map(n=>n.tagName+'.'+n.className+' '+n.scrollWidth+'/'+n.clientWidth));
    if(overflow.length){ console.error(lang,key,page.viewportSize().width,overflow); process.exitCode=1; }
  }
  async function checkResult(){
    await checkPremium();
    assert.equal(await page.locator('#extBar').count(),0);
    assert.equal(await page.locator('#secCard').count(),0,lang+' short DISC result');
    assert.equal(await page.locator('.report-excerpt,.sit-topic,#pairInviteCard').count(),0);
    assert(await page.locator('#resultProfile .plot').isVisible());
    assert(await page.locator('.qualities').isVisible());
    assert.equal(await page.locator('#meaningTitle').textContent(),labels.title);
    assert.equal(await page.locator('.dp-cards button').count(),4);
    assert((await page.locator('.dp-cards button:last-child small').textContent()).includes(editions[lang].premium));
    assert.equal(await page.locator('.plan').count(),2);
    assert.equal(await page.locator('#choice .plan button,#choice .plan a,#choice .plan .dr-eye').count(),0);
    assert.equal(await page.locator('.standard .best').textContent(),editions[lang].recommended);
    assert.deepEqual(await page.locator('.rec').evaluateAll(a=>a.map(x=>x.href)),['pair/','big-five/','business/'].map(path=>url+path));
    assert(await page.locator('#restart').isVisible());
  }
  async function checkExcerpt(key, parent){
    const box = page.locator(parent+' .report-excerpt');
    assert.equal(await page.locator('.report-excerpt').count(),1,lang+' '+key+' excerpt');
    assert(await box.isVisible());
    assert.equal(await box.locator('strong').textContent(),excerpts.heading);
    assert.equal(await box.locator('p').textContent(),excerpts.profiles[key]);
    assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth+1 && el.getBoundingClientRect().left>=-1));
  }
  const reportUrl = url+'extended-report/';
  await page.goto(reportUrl);
  assert.equal(await page.locator('#extBar').count(),0);
  assert.equal(await page.locator('.report-excerpt').count(),0);
  await page.goto(url);
  assert.equal(await page.locator('.report-excerpt').count(),0);
  assert.equal(await page.locator('#lastOffer').count(),0);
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
  const completion=await page.evaluate(()=>JSON.parse(localStorage.getItem('disc.last')));
  assert.equal(completion.sticky1,undefined);
  const at=Date.parse(completion.t), arm=require('../src/disc-preview/arm')(at);
  assert.equal(await page.locator('.dp-preview').getAttribute('data-preview-arm'),arm);
  assert.equal(finishes.length,1);
  assert.deepEqual(finishes[0].previewV1,{at,arm});
  assert.equal(finishes[0].lang,lang);
  assert.equal(finishes[0].profile,'S');
  assert.equal(await page.locator('.sit-profile .lead').textContent(),T.intro.S);
  await checkResult();
  // A returning visitor may still have the retired variant in their own result.
  await page.evaluate(()=>{
    const last=JSON.parse(localStorage.getItem('disc.last'));
    localStorage.setItem('disc.last',JSON.stringify({...last,sticky1:'B'}));
  });
  await page.reload();
  await page.locator('#sitGraph').waitFor();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await checkResult();
  await page.locator('#brand').click();
  await checkHome('S');
  const home=page.locator('#lastOffer');
  await home.locator('.report-discount').waitFor();
  await home.locator('.sit-code').click();
  assert(await home.locator('.xcodebox').isVisible());
  await home.locator('.sit-close').click();
  await home.locator('.seeAll').click();
  assert.equal(await page.locator('dialog[open] li').count(),13);
  await page.locator('[data-pick=premium]').click();
  assert(await home.locator('.premium input').isChecked());
  const amountText=s=>s.replace(/[\s\u2061-\u2063]/g,'');
  assert(amountText(await home.locator('.get').innerText()).includes(amountText(await home.locator('.premium bdi').innerText())));
  await home.locator('.get').click();
  assert.equal(await home.locator('.xdeal').isVisible(),false);
  assert.equal(await home.locator('.xcodebox').isVisible(),false);
  assert.equal(amountText(await home.locator('.xbig').innerText()),amountText(await home.locator('.premium bdi').textContent()));
  await home.locator('.xpay input[type=text]').first().fill('Test Example');
  await home.locator('input[type=email]').fill('preview@example.com');
  await home.locator('button[type=submit]').click();
  await home.locator('.sendstatus.err').first().waitFor();
  assert.equal(orders[0].edition,'premium');
  assert.equal(orders[0].source,'home');
  assert.equal(orders[0].price,editions[lang].price);
  orders.length=0;
  await home.locator('.sit-close').click();
  await home.locator('.basic').click();
  await home.locator('.get').click();
  assert(await home.locator('.xdeal').isVisible());
  assert.equal(amountText(await home.locator('.xbig .xnew').innerText()),amountText(await home.locator('.basic bdi').textContent()));
  await home.locator('.sit-close').click();
  await page.locator('#showLast').click();
  await page.locator('#sitGraph').waitFor();
  await checkResult();
  await page.goto(reportUrl);
  await checkExcerpt('S','body');
  assert.equal(await page.locator('.report-excerpt + #buy').count(),1);
  assert.equal(await page.locator('.xbuy form').count(),2);
  const product=page.locator('#sample.dp-preview');
  assert.equal(await product.locator('.dp-cards button').count(),4);
  await product.locator('button').last().click();
  assert.equal(finishes.length,1);
  assert.equal(await product.getAttribute('data-preview-arm'),arm);
  await page.locator(arm==='A'?'.dp-view .dp-card':'.dp-view .dp-note').first().waitFor();
  assert((await page.locator('.dp-top strong').textContent()).includes(fragments.S.name));
  await page.locator('.dp-pick').click();
  assert.equal(await page.locator('.xbuy .edition-form input[value=premium]:checked').count(),2);
  await page.locator('.xbuy .edition-form input[value=standard]').last().check();
  await page.locator('.xbuy .edition-form input[value=premium]').first().check();
  assert.equal(await page.locator('.xbuy .edition-form input[value=premium]:checked').count(),2);
  assert.equal(await page.locator('.xbuy .xdeal:visible').count(),0);
  assert.equal(await page.locator('.xbuy .price .xnew').last().innerText(),await page.locator('.xbuy .edition-form bdi').last().innerText());
  const bar=page.locator('#extBarGo');
  const center=el=>el.scrollIntoView({block:'center',behavior:'instant'});
  const betweenForms=()=>page.locator('.xbuy').evaluateAll(([upper,lower])=>{
    const middle=(upper.getBoundingClientRect().bottom+lower.getBoundingClientRect().top)/2;
    scrollBy({top:middle-innerHeight/2,behavior:'instant'});
  });
  await page.locator('#buy').evaluate(center);
  await bar.waitFor({state:'hidden'});
  await betweenForms();
  await bar.waitFor({state:'visible'});
  assert((await bar.innerText()).includes(editions[lang].premiumName));
  await page.locator('.xbuy').last().evaluate(center);
  await bar.waitFor({state:'hidden'});
  await page.locator('.xbuy .edition-form input[value=standard]').last().check();
  await betweenForms();
  await bar.waitFor({state:'visible'});
  assert((await bar.innerText()).includes(editions[lang].standardName));
  assert(amountText(await bar.innerText()).includes(amountText(await page.locator('#buy .price .xnew').innerText())));
  await bar.click();
  await bar.waitFor({state:'hidden'});
  assert(await page.locator('#buy input[type=email]').evaluate(el=>el===document.activeElement));
  if(process.env.SHOTS) await page.locator('#buy').screenshot({path:path.join(process.env.SHOTS,lang+'-product.png')});
  // Ссылка из письма или PDF может вести на другой результат, чем последний в этом браузере.
  await page.goto(reportUrl+'?src=pdf#r='+code(result('CD',now)));
  await checkExcerpt('CD','body');
  assert.equal(await page.locator('.edition-form').count(),0);
  assert((await page.locator('.edition-facts').innerText()).includes(editions[lang].large));
  await page.goto(reportUrl+'?src=pdf&v=2#r='+code(result('CD',now)));
  assert.equal(await page.locator('.edition-form').count(),2);
  await page.locator('#sample.dp-preview button').first().click();
  await page.locator('.dp-view .dp-copy').waitFor();
  assert((await page.locator('.dp-top strong').textContent()).includes(fragments.CD.name));
  await page.keyboard.press('Escape');
  await betweenForms();
  await page.locator('#extBarX').click();
  await bar.waitFor({state:'hidden'});
  await page.reload();
  assert.equal(await bar.count(),0);
  await page.goto(url+'#paper');
  await page.locator('#paperForm').evaluate(form=>{
    for (const input of form.querySelectorAll('input')){
      const {k,c}=input.dataset;
      input.value = k===(c==='m'?'I':'C') ? '24' : '0';
    }
    form.requestSubmit();
  });
  await checkResult();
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
    await checkResult();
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
  await page.locator('#sitGraph').click();
  assert.equal(await page.locator('dialog[open] .score').count(),4);
  await page.keyboard.press('Escape');
  await page.locator('.switch.l1').click();
  assert.equal(await page.locator('.series.l1').isVisible(),false);
  await page.locator('.switch.l1').click();
  assert(await page.locator('.series.l1').isVisible());
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#graph svg').isVisible(),true);
  assert.equal(await page.locator('#extOffer').isVisible(),false);
  await page.emulateMedia({media:'screen'});
  const row=page.locator('.rec.big-five');
  await row.hover({position:{x:2,y:14}});
  assert(await row.evaluate(el=>el.matches(':hover') && el.offsetWidth===el.parentElement.clientWidth));
  await page.locator('.sit-code').click();
  assert.equal(await page.locator('#sitCheckout .xcodebox').isVisible(),true);
  await page.locator('.sit-close').click();
  await page.locator('.sit-buy button').click();
  assert.equal(await page.locator('#sitCheckout .xcodebox').isVisible(),false);
  await page.locator('.sit-close').click();
  await page.locator('#restart').click();
  assert.equal(await page.locator('.pick.most').count(),4);
  assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('disc.progress')).i===0 && !!localStorage.getItem('disc.last')));
  for (const [i,key] of [...Object.keys(L.profiles),'flat'].entries()) {
    const width=[320,390,670,671,768,1280][i%6];
    await page.setViewportSize({width,height:920});
    await page.emulateMedia({colorScheme:i%2?'dark':'light'});
    await load(key,new Date(Date.now()-10000-i).toISOString());
    const values=await page.evaluate(()=>{
      const q = sel=>document.querySelector(sel);
      const overflow = new Set();
      function fits(){
        if(document.documentElement.scrollWidth>innerWidth+1) overflow.add('document '+document.documentElement.scrollWidth);
        for(const e of document.querySelectorAll('.sit-profile *,#extOffer *,#resultProfile .qualities *,.recgrid *')){
          if(!e.closest('.dp-leaf') && e.clientWidth && e.scrollWidth>e.clientWidth+2 && !e.closest('.vh'))
            overflow.add(e.tagName+'.'+e.className+':'+e.scrollWidth+'/'+e.clientWidth);
        }
        return !overflow.size;
      }
      return {ok:fits() && q('.sit-buy button').offsetWidth>0,overflow:[...overflow],
        raw:/\{\w+\}|undefined|__SITUATIONS/.test(q('#extOffer').innerText),topic:q('.dp-cards button:nth-child(2)>span+span').textContent};
    });
    assert.equal(values.raw,false,lang+' '+key+' placeholder');
    if(!values.ok){
      await shot(key+'-'+width);
      console.error(lang,key,width,values.overflow);
      process.exitCode=1;
    }
    assert(values.topic.endsWith(fragments[key==='flat'?'D':key].titles[0]));
    await page.locator('#brand').click();
    await checkHome(key);
    await page.goto(reportUrl);
    await checkExcerpt(key==='flat'?'D':key,'body');
    if(key==='DI') await shot('report');
  }
  await page.emulateMedia({colorScheme:'light'});
  await page.setViewportSize({width:1280,height:960});
  await load('DI','2026-12-05T05:10:33.835Z');
  await load('DI','2026-12-05T05:10:33.135Z');
  assert.equal(await page.locator('.report-discount').isVisible(),false);
  await page.evaluate(()=>window.scrollTo(0,0));
  await shot('desktop');
  // A shared code must show the short result regardless of age or matching local answers.
  await load('I',now,false);
  await page.reload();
  await checkResult();
  const old='2026-11-01T04:18:00.555Z';
  await load('SC',old,false);
  assert.equal(await page.locator('.report-discount').isVisible(),false);
  await load('DI',old,true);
  await page.goto(url+'#last');
  await page.locator('#sitGraph').waitFor();
  await checkResult();
  assert.equal(await page.locator('#sendForm').count(),1);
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
  await page.locator('[data-pick=premium]').click();
  assert(await choice.locator('input[value=premium]').isChecked());
  for(const key of ['standard','premium']){
    const card=choice.locator('.plan.'+key);
    const count=key==='standard'?3:4;
    const positions=fragments.S.loc[count-3];
    assert(clean(await card.locator('.page-estimate').innerText()).includes(clean(e.sampleLength[count-3].replace(/\d+/,positions[0]))));
    await card.locator('label').click();
    if(key==='standard'){
      await page.locator('.dp-cards button').last().click();
      const reader=page.locator('.dp-reader[open]');
      await reader.locator('.dp-view .dp-copy').waitFor();
      assert.equal(await reader.locator('.dp-running b').textContent(),labels.page.replace('{n}',fragments.S.loc[1][4]));
      await page.keyboard.press('Escape');
      assert(await card.locator('input').isChecked());
    }
    await page.locator('.dp-cards button').first().click();
    const modal=page.locator('dialog[open]');
    assert.equal(await modal.locator('.dp-tab').count(),count);
    await modal.locator('.dp-view .dp-copy').waitFor();
    assert((await modal.locator('.dp-top strong').textContent()).includes(fragments.S.name));
    for(let i=0;i<count;i++){
      assert.equal(await modal.locator('.dp-running b').textContent(),labels.page.replace('{n}',positions[i+1]));
      const copy=await modal.locator('.dp-view').textContent();
      assert(copy.length>180 && !/%%|undefined|\{\w+\}/.test(copy));
      await page.keyboard.press(lang==='ar'?'ArrowLeft':'ArrowRight');
    }
    await modal.locator('.dp-pdf').click();
    await modal.locator('.dp-sheet').click({position:{x:50,y:50}});
    assert(await modal.locator('.dp-frame.dp-zoom').isVisible());
    await page.keyboard.press('Escape');
    assert(await card.locator('input').isChecked());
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
