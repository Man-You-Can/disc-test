// После build.js. Нужен Playwright. Браузер получает только файлы из docs и ответы заглушек.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const cfg = require('../site.config.json');
const root = path.resolve(__dirname, '../docs');
const keys = ['IT','OP','IN','OR','EN','AS','CO','PO','VO','WI'];
const topics = ['interview','load','space'];
// Покрываем все 15 пар из совета и примера, в том числе середину всех пяти шкал.
const fixtures = [
  [[40,42,37,38,29,32,44,40,28,30], 'quiet','help','quiet'],
  [[35,35,26,28,43,41,38,36,24,28], 'team','scatter','social'],
  [[44,42,38,39,34,34,34,34,36,27], 'learn','finish','tense'],
  [[35,37,30,40,39,29,43,37,28,38], 'order','worry','gentle'],
  [[35,37,32,34,35,33,39,36,27,29], 'typical','check','pause']
];
const prices = {
  RUB: {regular:cfg.servicePriceRub, offer:cfg.offerPriceRub},
  USD: {regular:cfg.servicePriceUsd, offer:cfg.offerPriceUsd},
  EUR: {regular:cfg.servicePriceEur, offer:cfg.offerPriceEur}
};
const langs = Object.fromEntries(Object.entries(cfg.langPrices).map(([k,[regular,offer]])=>[k,{regular,offer}]));
const clean = str => str.replace(/[\u2061-\u2063\s]/g,'');
async function check(browser,lang){
  const L = require('../src/typo')(require('../src/locales/'+lang+'.json'));
  const Q = L.content.bigfive.situations;
  const pair = langs[lang] || prices[L.content.services.currency];
  const base = cfg.siteUrl + (lang === cfg.defaultLang ? '/' : '/'+lang+'/') + 'big-five/';
  const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',locale:L.dateLocale});
  const errors = [], orders = [], codes = [];
  let expired = false;
  const offer = {ok:true,offer:true,prices,langs,minutes:cfg.offerMinutes};
  const el = s => page.locator(s);
  const shot = async name => {
    if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,lang+'-'+name+'.png')});
  };
  page.setDefaultTimeout(5000);
  await page.addInitScript(()=>localStorage.setItem('disc.consent',JSON.stringify('essential')));
  page.on('pageerror',e=>{errors.push(String(e));console.error(e.message)});
  await page.route('**/*',async r=>{
    const req=r.request(), u=new URL(req.url());
    if(u.origin===cfg.siteUrl){
      const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(file.startsWith(root+path.sep) && fs.existsSync(file)) return r.fulfill({path:file});
    }
    const api=req.url().replace(/^https:\/\/api[12]\.disc-test\.org\//,'https://api.disc-test.org/');
    if(api===cfg.payEndpoint+'/offer') return r.fulfill({json:offer});
    if(api===cfg.payEndpoint+'/bigfive/order'){
      orders.push(req.postDataJSON());
      return r.fulfill({json:expired?{ok:false,error:'offer expired'}:{ok:true,url:'https://checkout.invalid/',order:'TEST',key:'test'}});
    }
    if(api===cfg.payEndpoint+'/bf-pack/redeem'){
      codes.push(req.postDataJSON());
      return r.fulfill({json:{ok:true,ref:'TEST'}});
    }
    if(req.url()==='https://checkout.invalid/')return r.fulfill({body:'mock'});
    if(req.resourceType()==='script')return r.fulfill({body:'',contentType:'text/javascript'});
    if(req.method()==='POST' && req.postData()?.includes('BF1.'))errors.push('Unexpected request with scores');
    return r.fulfill({json:{ok:true}});
  });
  await page.goto(base);
  await el('#bfStart').click();
  await page.evaluate(()=>{
    for(let i=0;i<10;i++){
      document.querySelectorAll('.bf-scale input[value="3"]').forEach(b=>b.click());
      document.getElementById('bfNext').click();
    }
  });
  await el('#esSkip').click();
  await el('#bfPurchase').waitFor();
  const read = ()=>page.evaluate(()=>JSON.parse(localStorage.getItem('disc.bfLast')));
  const online=await read();
  assert.equal(online.a,'3'.repeat(100));
  assert.match(online.code,/^BF1\.(30){10}\.\d{12}$/);
  // График, шкалы и заметки используют тот же результат, что и отчёт.
  const R=L.content.bigfive.result;
  assert.equal(await el('h1:visible').count(),1);
  assert.equal(await el('.sitenav').isVisible(),false);
  assert.equal(await el('.crumbs').isVisible(),false);
  assert.equal(await el('.foot .privacy').isVisible(),false);
  assert.equal(await el('.footshort').isVisible(),true);
  assert.equal(await el('.series').count(),3);
  assert.equal(await el('#bfRelated .rec').count(),3);
  assert.equal(await el('.bf-highlights li').count(),10);
  assert.deepEqual(await el('.bf-srow strong').allTextContents(),[...'OCEAN'].map(k=>String(online.tr[k])));
  await el('#bfGraph').click();
  assert.equal(await el('#bfGraphHelp .bf-graph-key strong').count(),15);
  await page.keyboard.press('Escape');
  await el('.switch.l2').click();
  await el('.switch.l1').click();
  await el('.switch.l0').click();
  assert(await el('.series.l0').isVisible());
  assert.equal(await el('.series.l1').isVisible(),false);
  // При сохранении в сводке только пять оценок. Системные диалоги заменены заглушками.
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:async({text})=>{window.shared=text}});
    window.print=()=>{window.printed=true};
  });
  await el('#bfShare').click();
  const summary=await page.evaluate(()=>window.shared);
  assert(summary.includes(R.eyebrow) && !summary.includes('BF1.') && !summary.includes(online.a));
  for(const k of 'OCEAN')assert(summary.includes(L.content.bigfive.traits[k].name+' — '+online.tr[k]));
  await el('#bfPrint').click();
  assert(await page.evaluate(()=>window.printed));
  await el('#bfAgain').click();
  assert(await el('.sitenav').isVisible());
  assert(await el('#bfNext').isVisible());
  assert.equal(await el('.bf-step').isVisible(),false);
  await page.evaluate(()=>localStorage.removeItem('disc.bf'));
  const old=Date.UTC(2026,10,19,10,20);
  const setLast=r=>page.evaluate(r=>localStorage.setItem('disc.bfLast',JSON.stringify(r)),r);
  await setLast({a:online.a,d:old});
  await page.reload();
  await el('#bfShowLast').click();
  assert.equal((await read()).code,'BF1.'+'30'.repeat(10)+'.202611191320');
  assert.equal(await el('.report-discount').isVisible(),false);
  await el('#bfPurchase').click();
  await el('#bfPayEmail').waitFor();
  await el('#bfClose').click();
  await el('#bfExpand').click();
  assert.equal(await el('.bf-trait:visible').count(),5);
  assert.equal(await el('.bf-asp:visible').count(),10);
  await el('#bfExpand').click();
  await page.emulateMedia({media:'print'});
  assert.equal(await el('.bf-trait:visible').count(),5);
  assert.equal(await el('.bf-choices').isVisible(),false);
  assert.equal(await el('#bfBuy').isVisible(),false);
  assert.equal(await el('#bfSave').isVisible(),false);
  assert.equal(await el('.bf-asp:visible').count(),10);
  await page.emulateMedia({media:'screen'});
  const paper=(scores,d)=>({s:Object.fromEntries(keys.map((k,i)=>[k,scores[i]])),d});
  for(const [idx,[scores,...answers]] of fixtures.entries()){
    const width=[390,320,680,681,1280][idx];
    await page.setViewportSize({width,height:width>680?950:844});
    await setLast(paper(scores,idx?old:Date.now()));
    await page.goto(base+'?case='+idx+'#last');
    await el('#bfPurchase').waitFor();
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    if(idx===0){
      await el('.report-discount').waitFor();
      for(const [card,checkout] of [['.basic bdi','.xnew'],['.report-regular','.xold']]){
        const price=await el('#bfCheckout .xbig '+checkout).evaluate(n=>n.lastChild.textContent);
        assert.equal(clean(await el(card).textContent()),clean(price));
      }
      assert(!/\{\w+\}/.test(await el('.report-discount').textContent()));
      assert.equal(await el('.bf-profile > div:first-child p.lead').textContent(),Q.intro.explore);
      await shot('phone');
    }
    if(idx===4)assert.equal(await el('.bf-profile > div:first-child p.lead').textContent(),Q.intro.balanced);
    if(idx===0 || idx===4)assert.equal(await el('#bfTitle').textContent(),R.view.headlines[idx===0?'explore':'balanced']);
    assert.equal(await el('.bf-topic').count(),3);
    assert(await el('#bfBuy').evaluate(b=>b.getBoundingClientRect().bottom<=document.querySelector('.bf-choices').getBoundingClientRect().top));
    assert.equal(await el('.bf-srow').count(),5);
    assert.equal(await el('#duoNext a').getAttribute('href'),'duo/');
    assert.equal(await el('.report-discount').isVisible(),idx===0);
    const amount=clean(await el('#bfCheckout .xbig .xnew').textContent());
    assert(clean(await el('#bfPurchase').textContent()).includes(amount));
    const checkWidth=async()=>{
      const overflow=await el('.bf-res').evaluate(res=>[res,...res.querySelectorAll('.bf-profile *, .bf-choices *, #resultProfile *, #bfBuy *, #bfRelated *, #bfExpand, #bfSave *')].filter(n=>
        !n.closest('details:not([open]) .xgrid') && n.clientWidth>0 && n.scrollWidth>n.clientWidth+2 &&
        !n.matches('.sr,.vh,.bf-bar,.bf-bar *') && !n.closest('svg,.series,.vh')).map(n=>n.id||n.className||n.tagName));
      if(overflow.length) errors.push({lang,idx,width,overflow});
    };
    await checkWidth();
    for(const [j,k] of topics.entries()){
      await el('.bf-topic').nth(j).click();
      const match=Q[k][answers[j]];
      assert.equal(await el('#bfReply p').textContent(),match.advice,lang+' '+k+' '+answers[j]);
      assert.equal(await el('#bfReply blockquote').textContent(),match.example);
      assert((await el('#bfBenefit').textContent()).endsWith(Q[k].offer));
      await checkWidth();
      if(idx===0 && j===0)await shot('answer');
      if(width<=680)await el('#bfAll').click();
    }
    if(width>680)await el('.bf-topic').last().click();
    assert((await el('#bfBenefit').textContent()).endsWith(Q.summary));
    if(process.env.SHOTS && [0,4].includes(idx)) await el('#bfPayBox').screenshot({path:path.join(process.env.SHOTS,lang+'-plans-'+idx+'.png')});
    if(idx===0 || idx===4){
      for(const key of ['standard','premium']){
        await el('[data-sample='+key+']').click();
        const thumbs=el('#sample .thumbnails button');
        assert.equal(await thumbs.count(),key==='premium'?4:3);
        for(const button of await thumbs.all()){
          await button.click();
          await el('#sample .viewer img').evaluate(img=>img.decode());
        }
        await el('#sample .zoomBtn').click();
        await el('#sample .viewer.zoom').waitFor();
        await el('#sample .exit').click();
      }
    }
    await el('.seeAll').click();
    assert.equal(await el('#compare li').count(),14);
    await el('#compare [data-pick=premium]').click();
    const premium=clean(await el('.more bdi').textContent());
    assert(clean(await el('#bfPurchase').textContent()).includes(premium));
    assert.equal(clean(await el('#bfCheckout .xbig .xnew').textContent()),premium);
    await el('.basic strong').click();
    assert(clean(await el('#bfPurchase').textContent()).includes(amount));
    await el('#bfPurchase').click();
    if(idx===1)await shot('narrow');
    await checkWidth();
    await el('#bfClose').click();
  }
  await page.goto(base+'?from=pair#duo');
  await el('#bfShowLast').click();
  await el('#duoNext + .bf-profile').waitFor();
  await page.goto(base+'?from=code#code');
  await el('#bfShowLast').click();
  await el('#bpToken').waitFor();
  await el('#bpClose').click();
  await el('#bpOpen').click();
  await el('#bpToken').fill('BF5-ABCD-EFGH-ABCD-EFGH');
  await el('#bpName').fill('Test Example');
  await el('#bpEmail').fill('test@example.com');
  await el('#bpRedeem button[type=submit]').click();
  await el('#bpDone').waitFor();
  assert.equal(codes[0].code,(await read()).code);
  assert.equal(await el('#bfPurchase').isVisible(),false);
  if(lang==='ru'){
    const now=Date.now();
    offer.sale={ru:{start:new Date(now-60000).toISOString(),end:new Date(now+3600000).toISOString(),
      price:370,regular:790,day:new Date(now).toISOString().slice(0,10)}};
    await page.goto(base+'?src=sale#last');
    await el('.report-discount').waitFor();
    assert(clean(await el('#bfPurchase').textContent()).includes('370₽'));
    assert.equal(await el('.report-discount').textContent(),await el('#bfCheckout .xdeal-t small').textContent());
    delete offer.sale;
    await setLast(paper(fixtures[0][0],Date.now()));
    offer.prices={...prices,RUB:{regular:935,offer:555}};
    offer.minutes=120;
    await page.goto(base+'?case=price#last');
    await el('.report-discount').waitFor();
    assert.equal(await el('.report-discount').innerText(),'Скидка 380 ₽ в течение 2 часов после теста');
    assert(clean(await el('#bfPurchase').textContent()).includes('555₽'));
    offer.prices=prices;
    offer.minutes=cfg.offerMinutes;
  }
  await page.goto(base+'?src=test#paper');
  await el('#bfPForm').evaluate((form,scores)=>{
    form.querySelectorAll('input').forEach((e,i)=>{e.value=scores[i]});
    form.requestSubmit();
  },fixtures[0][0]);
  await el('.report-discount').waitFor();
  await el('.bf-topic').first().click();
  await page.mouse.move(0,0);
  await shot('desktop');
  await page.goto(base+'?pay=fail&order=TEST&src=retry');
  await el('#bfPayAgain').click();
  await page.setViewportSize({width:390,height:844});
  await el('#bfPurchase').click();
  await shot('checkout');
  await el('#bfPayEmailn').fill('Test Example');
  await el('#bfPayEmail').fill('preview@example.com');
  const submit=el('#bfCheckout button[type=submit]');
  assert.equal(orders.length,0);
  if(lang==='ru'){
    expired=true;
    await submit.click();
    await el('#bfCheckout .sendstatus.err').waitFor();
    await el('#bfClose').click();
    assert.equal(await el('.report-discount').isVisible(),false);
    assert(clean(await el('#bfPurchase').textContent()).includes(pair.regular));
    await el('#bfPurchase').click();
    expired=false;
  }
  const code=(await read()).code;
  await submit.click();
  await page.waitForURL('https://checkout.invalid/');
  assert.equal(orders[0].price,pair.offer);
  assert.equal(orders.at(-1).price,lang==='ru'?pair.regular:pair.offer);
  assert.equal(orders[0].from,'retry');
  assert.equal(orders[0].lang,lang);
  assert.equal(orders[0].code,code);
  assert.equal(orders[0].edition,'standard');
  await page.goto(base+'?edition=premium#last');
  await el('#bfPurchase').click();
  await el('#bfPayEmailn').fill('Test Example');
  await el('#bfPayEmail').fill('preview@example.com');
  await submit.click();
  await page.waitForURL('https://checkout.invalid/');
  assert.equal(orders.at(-1).edition,'premium');
  assert.equal(orders.at(-1).price,require('../src/report-editions.json')[lang].price);
  assert.equal(orders.at(-1).code,code);
  const premiumPrice=orders.at(-1).price;
  // Оба сохранённых результата могут присутствовать на одной главной.
  const homeUrl=new URL('../',base).href, home=el('#bfLastOffer'), disc=el('#lastOffer');
  await page.goto(homeUrl);
  await home.locator('.report-discount').waitFor();
  assert.equal(await home.locator('.plan').count(),2);
  assert.equal(await home.locator('.edition-form,.xhook,.xthumbs').count(),0);
  assert.equal(await home.locator('form').isVisible(),false);
  assert.equal(await home.locator('#bfShowLast').evaluate(a=>a.href),base+'#last');
  await home.locator('.under a').click();
  await el('#bpToken').waitFor();
  assert(await el('#bpToken').evaluate(input=>document.activeElement===input));
  await page.evaluate(()=>localStorage.setItem('disc.last', JSON.stringify({
    m:Array(24).fill(0),l:Array(24).fill(1),t:new Date().toISOString()
  })));
  await page.goto(homeUrl);
  await disc.waitFor();
  assert(await disc.locator('.standard input').isChecked());
  assert(await home.locator('.standard input').isChecked());
  assert(await home.evaluate(box=>[...box.querySelectorAll('[id]')].every(el=>document.getElementById(el.id)===el)));
  for(const [key,n] of [['standard',3],['premium',4]]){
    await home.locator('.'+key+' .samples').click();
    assert.equal(await home.locator('dialog[open] .thumbnails button').count(),n);
    const img=home.locator('.viewer img');
    await img.evaluate(i=>i.decode());
    assert.equal(await img.evaluate(i=>i.src),cfg.siteUrl+'/bigfive/'+lang+'-v2-'+key+'.webp');
    await page.keyboard.press('Escape');
  }
  await home.locator('.seeAll').click();
  assert.equal(await home.locator('dialog[open] li').count(),14);
  await home.locator('[data-pick=premium]').click();
  assert(await disc.locator('.standard input').isChecked());
  assert(await home.locator('.premium input').isChecked());
  await home.locator('.get').click();
  assert.equal(await disc.locator('form').isVisible(),false);
  await home.locator('.sit-close').click();
  assert(await home.locator('.premium input').isChecked());
  await home.locator('.get').click();
  await el('#bfPayHomen').fill('Test Example');
  await el('#bfPayHome').fill('preview@example.com');
  await home.locator('button[type=submit]').click();
  await page.waitForURL('https://checkout.invalid/');
  assert.equal(orders.at(-1).from,'home');
  assert.equal(orders.at(-1).edition,'premium');
  assert.equal(orders.at(-1).price,premiumPrice);
  assert.equal(orders.at(-1).code,code);
  // В записях до появления отчётов нет готового кода. Срок скидки не начинается заново.
  await page.goto(homeUrl);
  await setLast({a:online.a,d:old});
  await page.reload();
  await home.locator('.get').click();
  assert.equal(await home.locator('.xdeal').isVisible(),false);
  await el('#bfPayHomen').fill('Test Example');
  await el('#bfPayHome').fill('preview@example.com');
  await home.locator('button[type=submit]').click();
  await page.waitForURL('https://checkout.invalid/');
  assert.equal(orders.at(-1).code,'BF1.'+'30'.repeat(10)+'.202611191320');
  assert.equal(orders.at(-1).edition,'standard');
  assert.equal(orders.at(-1).price,pair.regular);
  await page.goto(homeUrl);
  await page.evaluate(()=>localStorage.setItem('disc.bfpay',JSON.stringify({done:true})));
  await page.reload();
  assert.equal(await home.count(),0);
  assert(await disc.isVisible());
  assert.deepEqual(errors,[]);
  console.log(lang,'OK',pair.offer,pair.regular);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,headless:true});
  try{
    for(const lang of process.argv.length>2?process.argv.slice(2):cfg.languages){
      try{await check(browser,lang)}catch(e){console.error(lang,e);process.exitCode=1}
    }
  }finally{await browser.close()}
})();
