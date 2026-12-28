'use strict';
// node tests/cabinet-workspace.cjs after build.js. All traffic stays inside Playwright.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {tariffs}=require('../src/services/pricing');
const pw=require('playwright'),config=require('../site.config.json'),estimate=require('../src/cabinet/estimate').bind(null,tariffs);
const docs=path.resolve(__dirname,'../docs'),host=new URL(config.siteUrl).origin;
const now='2026-03-04T10:00:00Z';
const pathFor=lang=>(lang==='en'?'':'/'+lang)+'/business/account/';
const locales=process.env.SMOKE?['ru','ar','de']:config.languages;
const clean=text=>text.replace(/[\u00a0\u202f]/g,' ');
function catalogPrice(lang,amount){
  const {dateLocale,content}=require('../src/locales/'+lang+'.json');
  const cur=content.services.currency;
  const digits=cur==='RUB'?0:2;
  const number=(amount/100).toLocaleString(dateLocale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  return clean(content.business.buy.money.replace('{n}',number));
}
function compare(){
  if(process.env.CABINET_CATALOG){
    const catalog=require(path.resolve(process.env.CABINET_CATALOG));
    for(const lang of config.languages)for(const kind of [0,1,2])for(let n=1;n<=(kind===2?500:1000);n++)for(const stock of [0,2,47,51,100]){
      const skus=[['DISC'],['BF'],['BF','CAREER']][kind];
      const available=sku=>sku==='CAREER'?Math.floor(stock/2):stock;
      const bill=catalog.shortage(skus.map(sku=>({sku,qty:n-available(sku)})).filter(x=>x.qty>0),lang);
      const local=estimate(kind,n,lang,Object.fromEntries(skus.map(sku=>[sku,{available:available(sku)}])));
      if(bill)assert.equal(local.currency,bill.currency);
      assert.deepEqual(local.cart,bill?.cart||[]);
      assert.equal(local.amount,bill?.amount||0);
      assert.equal(local.extra,bill?.extra||0);
    }
    console.log('162500 server comparisons passed');
  }
  for(const lang of config.languages)for(const kind of [0,1,2]){
    const {standard,bfTen}=tariffs[lang];
    assert.equal(estimate(kind,0,lang),null);
    assert.equal(estimate(kind,kind===2?501:1001,lang),null);
    assert.equal(estimate(kind,1.3,lang),null);
    for(const n of [1,2,3,5,9,10,24,25,49,50,99,100,500]){
      const q=estimate(kind,n,lang);
      const qty=Math.max(3,kind===2?n*2:n);
      const base=standard[qty>=100?2:qty>=50?1:0];
      assert.equal(q.qty,qty);
      assert.equal(q.amount,qty*base-(kind&&n>=10?n*Math.max(0,base-bfTen):0));
    }
  }
  assert.equal(estimate(2,7,'en',{BF:{available:7},CAREER:{available:7}}).amount,0);
  assert.equal(estimate(0,10,'ru',{DISC:{available:2}}).amount,472000);
}
async function run(engine,width){
  const browser=await pw[engine].launch({headless:true});
  const page=await browser.newPage({viewport:{width,height:width>700?920:844},hasTouch:width<700});
  page.setDefaultTimeout(4500);
  const errors=[],calls=[];
  page.on('pageerror',err=>errors.push(err.message));
  let mode='guest',locale='ru',large=false,history='DISC',stock=2;
  const org=()=>({id:'O',brand:'Север',legal:'Север',zone:'Europe/Moscow',country:'RU',lang:locale,
    role:['hr','member'].includes(mode)?mode:'owner',status:mode==='blocked'?'blocked':'active'});
  const prices=['DISC','BF','CAREER','DISC_PLUS','BF_PLUS','THINKING','ATTACHMENT','F360'];
  const balance=()=>({available:mode==='fresh'?0:stock,reserved:mode==='fresh'?0:2,used:mode==='fresh'?0:8,
    products:{DISC:{available:mode==='fresh'?0:stock,reserved:2,used:8}}});
  function reply(op,b){
    const fresh=mode==='fresh';
    const currency=require('../src/locales/'+b.lang+'.json').content.services.currency;
    const [a,b50,b100]=tariffs[b.lang].standard,units=[a,a,b50,b100];
    switch(op){
      case 'session':return mode==='guest'?{error:'session'}:{orgs:mode==='new'?[]:[org()],invites:[],user:{name:'Алексей',email:'qa@example.invalid'}};
      case 'pin':return {};
      case 'register':mode='new';return {};
      case 'login':mode='owner';return {};
      case 'overview':return {balance:balance(),people:12,counts:fresh?{}:{completed:8,assigned:2}};
      case 'groups':return {items:fresh?[]:[
        {id:'D',title:'Отдел продаж',purpose:'Test',products:mode==='360'?['F360']:['DISC'],draft:Array.from({length:10},(_,i)=>'id'+i)},
        {id:'G',title:'Продуктовая команда',purpose:'Test',products:['DISC'],total:large?80:10,shared:6,report:'ready'}]};
      case 'tasks':return {items:Array.from({length:large?51:10},(_,i)=>({state:i<8?'completed':'assigned',sku:'DISC'}))};
      case 'details':return {company:org(),items:[]};
      case 'people':case 'mine':case 'loyaltyMine':case 'feedbackTasks':return {items:[],tasks:[],pools:[]};
      case 'archive':return {items:[{id:'P',title:'Поддержка',state:'ready',revision:2,created:now,language:locale}]};
      case 'reprice':return {offer:stock===10?null:{count:8,...estimate(0,8,b.lang)}};
      case 'payments':return {balance:balance(),currency,rates:Object.fromEntries(prices.map(k=>[k,units])),
        requests:[],items:fresh?[]:[{order_no:'demo',status:'paid',account_cart:[{sku:history,qty:12,unit:59000}],amount:708000,currency:'RUB',created_at:now}]};
      case 'price':return estimate(b.cart.length>1?2:b.cart[0].sku==='BF'?1:0,b.cart[0].qty,b.lang);
      case 'order':assert.equal(b.currency,currency);assert.equal(b.amount,b.cart.reduce((n,x)=>n+x.unit*x.qty,0));return {payment_url:'https://example.invalid/test',pay_until:now};
      case 'confirm':return {purpose:'register',email:'qa@example.invalid'};
      default:errors.push('Unexpected request '+op);return {error:'invalid'};
    }
  }
  await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin===host){
      const file=path.join(docs,url.pathname,url.pathname.endsWith('/')?'index.html':'');
      return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
    }
    const headers={'Access-Control-Allow-Origin':host,'Access-Control-Allow-Credentials':'true',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-DISC-Account'};
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    if(!url.pathname.includes('/business/v1/'))return r.fulfill({headers,json:{}});
    const op=url.pathname.split('/').pop(),b=req.postDataJSON();
    calls.push({op,b});
    if(op==='pdf')return r.fulfill({headers,contentType:'application/pdf',body:'%PDF-1.4\n%%EOF'});
    const json=reply(op,b);
    return r.fulfill({headers,status:json.error?401:200,json});
  });
  const click=s=>page.locator(s).first().click(),act=(a,v)=>click('[data-a="'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]'));
  const ready=s=>page.waitForSelector(s),count=s=>page.locator(s).count();
  const go=async(m,s,sub='')=>{
    mode=m;calls.length=0;
    await page.goto(host+pathFor(locale)+sub);
    await ready(s);
    await page.evaluate(()=>document.fonts.ready);
  };
  const theme=async (mode,card)=>{
    await page.emulateMedia({colorScheme:mode});
    const dark=mode==='dark';
    await page.waitForFunction(([card,expected])=>
      getComputedStyle(document.querySelector(card)).backgroundColor===expected,
      [card,dark?'rgb(28, 32, 38)':'rgb(255, 255, 255)']);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),
      dark?'rgb(20, 23, 27)':'rgb(243, 244, 246)');
  };
  const materials=async()=>{
    const before=calls.length;
    const prefix=pathFor(locale).replace(/business\/account\/$/,'');
    for(const kind of ['kits','papers']){
      await act('ws-materials',kind);
      await ready('dialog[open] .sm-material-list');
      const list=page.locator('dialog .sm-material-list');
      const hrefs=await list.locator('a').evaluateAll(rows=>rows.map(a=>a.getAttribute('href')));
      assert.equal(new Set(hrefs).size,5);
      assert(hrefs.every(s=>s.startsWith(prefix)&&s.endsWith(kind==='kits'?'/':'/pdf/#paper-request')));
      assert.equal(await list.locator('bdi').count(),kind==='kits'?5:0);
      assert.doesNotMatch(await list.innerText(),/undefined|NaN|\{price\}/);
      assert(await page.locator('dialog').evaluate(el=>[el,...el.querySelectorAll('a,bdi,button')].every(e=>e.scrollWidth<=e.clientWidth+1)));
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({state:'hidden'});
    }
    assert.equal(calls.length,before,'no company or order calls from materials');
  };
  const publicPrice=async (lang,amount)=>{
    assert.equal(await count('.sm-order-box select,[name=ws-region]'),0);
    const value=clean(await page.textContent('.sm-price-row .sm-price'));
    assert.equal(value,catalogPrice(lang,amount),lang+' total');
    const foreign=lang==='ru'?/USD|US\$|€/:['de','fr'].includes(lang)?/USD|US\$|₽/:/₽|€/;
    assert.doesNotMatch(await page.innerText('.sm-order-box'),foreign,lang+' other currency');
  };
  const sample=async(where)=>{
    const copy=require('../src/locales/cabinet/team-sample/'+locale+'.json');
    const before=calls.length;
    const demo=page.locator('.team-demo');
    const layout=async()=>{
      const bad=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.team-demo,.team-demo *')]
        .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2)
        .map(e=>[e.className,e.clientWidth,e.scrollWidth]));
      assert.deepEqual(bad,[],[engine,width,locale,JSON.stringify(bad)].join(' '));
    };
    assert.equal(await count('dialog[open]'),0);
    assert.equal(await demo.count(),1);
    assert.equal(await demo.getAttribute('aria-label'),copy.title);
    assert.equal(await demo.locator('.sm-result strong').textContent(),'78');
    assert.equal(await demo.locator('.sm-open:visible').count(),5);
    assert(await demo.locator('.sm-friction').isVisible());
    assert(await demo.locator('.sm-plan').isVisible());
    assert.equal(await demo.locator('.sm-suggestion').textContent(),copy.suggestion.replace('{CD}','CD'));
    assert.deepEqual(await demo.locator('.sm-avatar').allTextContents(),['D','C','I','S','S']);
    assert.deepEqual(await demo.locator('.sm-name').allTextContents(),copy.people.map(p=>p.name));
    assert.equal(await demo.locator('.sm-measure').count(),20);
    assert.equal(await demo.locator('.sm-detail:visible').count(),0);
    assert.doesNotMatch(await demo.innerText(),/undefined|\[object Object\]|\{CD\}|Саша|@\d|NaN/);
    await layout();
    if(process.env.SHOTS&&['ru','de','ar','ja'].includes(locale))
      await demo.screenshot({path:path.join(process.env.SHOTS,locale+'-'+width+'-'+where+'-sample.png')});
    for (const id of ['criteria','guide','separate']){
      const btn=demo.locator('[aria-controls=td-'+id+']');
      await btn.click();
      assert(await demo.locator('#td-'+id).isVisible());
    }
    const slider=demo.locator('input[type=range]').nth(2);
    assert.equal(await slider.evaluate(el=>getComputedStyle(el).appearance),'auto');
    await slider.press('End');
    assert.equal(await demo.locator('[role=meter]').getAttribute('aria-valuenow'),'89');
    assert.equal(await demo.locator('.sm-result strong').textContent(),'89');
    await slider.press('Home');
    assert.equal(await demo.locator('.sm-result strong').textContent(),'64');
    for(const [i,p] of copy.people.entries()){
      const row=demo.locator('.sm-person').nth(i);
      await row.locator('.sm-open').click();
      assert.equal(await row.locator('blockquote').innerText(),p.brief);
      await row.locator('[data-talk=dispute]').click();
      assert.equal(await row.locator('blockquote').innerText(),p.dispute);
      await row.locator('[data-talk=brief]').click();
      assert.equal(await row.locator('blockquote').innerText(),p.brief);
    }
    await layout();
    assert.equal(await count('dialog[open]'),0);
    assert.equal(calls.length,before,'the sample must not use company data');
  };
  const atSample=async()=>{
    await ready('.team-demo .sm-person');
    await page.waitForFunction(()=>{
      const top=document.querySelector('.team-demo').closest('.sm-package,.sm-sample').getBoundingClientRect().top;
      const bar=document.querySelector('.account-site').getBoundingClientRect();
      const end=scrollY+innerHeight>=document.documentElement.scrollHeight-2;
      return top>=bar.bottom-1&&top>=0&&(top<110||end&&top<innerHeight/2);
    },null,{timeout:3500});
    assert.equal(await count('dialog[open]'),0);
  };
  const check=async label=>{
    if(label==='owner'||label==='guest'){
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.equal(await page.evaluate(()=>window.scrollY),0,engine+' '+width+' '+locale+' '+label+' unexpected scroll');
      if(label==='owner')assert(await page.evaluate(()=>document.querySelector('.company-nav').getBoundingClientRect().top>=document.querySelector('.account-site').getBoundingClientRect().bottom-1));
    }
    const bad=await page.evaluate(()=>{
      const broken=[document.documentElement,...document.querySelectorAll('.sign-panel,.sign-code,.sign-fields,.sign-links,.sign-panel button,.sm-advantages,.sm-benefit,.sm-work,.sm-box,.sm-work button,.sm-work h1,.sm-work h2,.sm-work b,.sm-work .sm-total,.sm-work .sm-example,.sm-work .sm-amounts,.sm-work .sm-figure,.sm-work .sm-score')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2);
      return broken.map(e=>[e.className,e.scrollWidth,e.clientWidth,e.textContent.slice(0,32)]);
    });
    if(process.env.SHOTS&&['ru','ar','de','fr'].includes(locale))await page.screenshot({fullPage:true,path:path.join(process.env.SHOTS,locale+'-'+width+'-'+label+'.png')});
    assert.deepEqual(bad,[],[engine,width,locale,label,JSON.stringify(bad)].join(' '));
    assert(!/undefined|\[object Object\]|NaN/.test(await page.innerText('main')),locale+' '+label);
    assert.deepEqual(errors,[]);
  };
  try{
    for(locale of locales){
      await go('guest','.sm-order-box');
      await check('guest');
      const sign=page.locator('.sign-panel');
      assert(await sign.locator('form[data-op=register]').isVisible());
      assert(await sign.locator('[data-a=auth][data-v=login]').isVisible());
      assert(await page.evaluate(()=>document.querySelector('.sign-panel').getBoundingClientRect().bottom<=document.querySelector('.sm-advantages').getBoundingClientRect().top));
      assert.equal(await count('.sm-benefit'),3);
      assert.equal(await count('.sm-benefit .sm-materials button'),2);
      assert.equal(await count('.sm-benefit a[href$="#demo=customer"]'),1);
      const base=pathFor(locale).replace(/business\/account\/$/,'');
      for(const url of await page.locator('.sm-benefit a').evaluateAll(as=>as.map(a=>a.href))){
        const pathName=new URL(url).pathname;
        assert(pathName.startsWith(base)||pathName==='/loyalty-ui/'+locale+'-customer.pdf',url);
        assert(fs.existsSync(path.join(docs,pathName,pathName.endsWith('/')?'index.html':'')),url);
      }
      await click('.sm-benefit summary');
      assert((await page.innerText('.sm-benefit details')).includes('60 − 15 = +45'));
      await click('.sm-benefit summary');
      await act('ws-sample');await atSample();
      await act('ws-entry');
      await theme('dark','.sign-panel');
      await theme('dark','.sm-order-box');
      await materials();
      await theme('light','.sm-order-box');
      const {standard,bfTen}=tariffs[locale];
      await publicPrice(locale,10*standard[0]);
      if(width<700){
        const jump=page.locator('.sm-order-shortcut');
        assert(await jump.isVisible());
        assert(clean(await jump.textContent()).includes(catalogPrice(locale,10*standard[0])));
        assert(await page.evaluate(()=>document.querySelector('.sign-switch').getBoundingClientRect().bottom<innerHeight));
        await jump.click();
        assert(await page.locator('.sm-order-box').evaluate(el=>{
          const rect=el.getBoundingClientRect();
          return el===document.activeElement&&rect.top>=document.querySelector('.account-site').getBoundingClientRect().bottom-1&&rect.bottom<=innerHeight+1;
        }));
        await act('ws-count',25);
        assert(clean(await jump.textContent()).includes(catalogPrice(locale,25*standard[0])));
        await act('ws-count',10);
      }
      await sample('guest');
      assert.equal(await count('.sm-intent'),3);
      assert.equal(await page.getAttribute('html','dir'),locale==='ar'?'rtl':'ltr');
      for(const url of await page.locator('.sm-foot a').evaluateAll(as=>as.map(a=>a.href))){
        const file=path.join(docs,new URL(url).pathname,'index.html');
        assert(fs.existsSync(file),url);
      }
      const tabsPosition=()=>page.locator('.sm-example-tabs').evaluate(el=>el.getBoundingClientRect().top+scrollY);
      const initialTop=await tabsPosition();
      await act('ws-tab',1);assert.equal(await count('.sm-score'),4);assert.equal(await count('.team-demo'),0);
      if(width<700)assert(Math.abs(initialTop-await tabsPosition())<2);
      await act('ws-tab',0);assert.equal(await page.textContent('.sm-result strong'),'78');
      await click('.sm-open');assert.equal(await count('.sm-detail:visible'),1);
      await act('ws-kind',1);assert.equal(await count('.sm-score'),5);
      await publicPrice(locale,10*bfTen);
      await act('ws-kind',2);assert.equal(await count('.sm-score'),6);
      await act('ws-count',25);await check('career');
      const packagePrice=50*standard[1];
      await publicPrice(locale,packagePrice);
      await act('ws-rates');await ready('dialog table');
      const table=await page.locator('dialog tbody tr:first-child td').allTextContents();
      assert.deepEqual(table.slice(1).map(clean),standard.map(n=>catalogPrice(locale,n)));
      assert.doesNotMatch(await page.innerText('dialog'),/\bRUB\b|\{date\}|undefined/);
      await act('close');
      await act('ws-buy');await ready('form[data-op=register]');
      assert(clean(await page.textContent('.sm-saved')).includes(catalogPrice(locale,packagePrice)));
      assert(!('region' in await page.evaluate(()=>JSON.parse(sessionStorage.getItem('selfmio.company.choice')))));
      await act('ws-dismiss');assert.equal(await count('.sm-saved'),0);
      assert.equal(await page.inputValue('[name=ws-count]'),'25');
      await page.goto(new URL('../#map-example',host+pathFor(locale)).href);
      const map=page.locator('#map-example');
      await map.waitFor();
      if(await count('#consent button'))await click('#consent button');
      assert.deepEqual(await map.locator('.ws-bar b').allTextContents(),['1','1','2','1']);
      assert.equal(await map.locator('#team-sample .team-demo').count(),1);
      const total=await page.textContent('#bizTotal');
      assert(await map.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
      await sample('business');
      assert.equal(await page.textContent('#bizTotal'),total);
      await click('.ws-choice[data-n="25"]');assert.equal(await page.inputValue('#bizQty'),'25');
      await go('owner','.sm-draft');await check('owner');
      await theme('dark','#company-controls');
      await materials();
      assert.equal(await count('.sm-sample .sm-open:visible'),5);
      const loyalty=page.locator('main > [data-a=go][data-v=loyalty]');
      if(await loyalty.count())assert(await loyalty.evaluate(el=>
        el.getBoundingClientRect().bottom+12<=document.querySelector('.sm-sample').getBoundingClientRect().top));
      await click('.sm-open');assert.equal(await count('.sm-detail:visible'),1);
      assert(clean(await page.innerText('.sm-draft')).includes(catalogPrice(locale,8*standard[0])),locale+' signed-in price');
      assert.equal(await page.getAttribute('[role=progressbar]','aria-valuenow'),'80');
      assert.equal(await page.getAttribute('[data-a=open]','data-v'),'P');
      await act('ws-refill');await ready('#price [data-a=order]');
      assert.equal(await page.inputValue('[name=qty]'),'8');
      assert.equal(calls.filter(x=>x.op==='reprice').length,2);
      assert.equal(clean(await page.textContent('#price .bill h2')),catalogPrice(locale,8*standard[0]));
      assert(!calls.some(x=>x.op==='order'));
      await check('payments');
      await theme('light','#company-controls');
    }
    locale='ru';
    await go('guest','.sm-order-box','#register');
    const signup='form[data-op=register]';
    await page.fill(signup+' [name=name]','QA');
    await page.fill(signup+' [name=email]','qa@example.invalid');
    await page.fill(signup+' [name=password]','password-1234');
    await act('pin');await ready('#notice:not(:empty)');
    assert.equal(calls.find(x=>x.op==='pin').b.purpose,'register');
    await page.fill(signup+' [name=pin]','1234');
    await page.check(signup+' [name=terms]');
    await act('ws-buy');
    assert.equal(await page.inputValue(signup+' [name=pin]'),'1234');
    assert.equal(await page.inputValue(signup+' [name=name]'),'QA');
    await act('ws-dismiss');
    await click(signup+' button[type=submit]');await ready('[data-op=company]');
    assert.equal(calls.find(x=>x.op==='register').b.terms,true);
    await go('guest','.sm-order-box','#login');
    await ready('form[data-op=login]');
    await act('auth','register');await page.fill('[name=email]','qa@example.invalid');
    await page.fill('[name=name]','QA');
    for(const to of ['ar','ru']){
      await click('#language summary');await click('#language a[data-lang='+to+']');
      await ready('html[data-locale="'+to+'"] .sign-in');
      assert.equal(await page.inputValue('[name=name]'),'QA');
      assert.equal(await page.inputValue('[name=email]'),'qa@example.invalid');
    }
    await act('ws-invite');await ready('form[data-op=login]');
    assert.equal(await page.inputValue('[name=email]'),'qa@example.invalid');
    await act('auth','reset');await ready('form[data-op=reset]');
    assert.equal(await page.inputValue('[name=email]'),'qa@example.invalid');
    await act('auth','login');await ready('.sm-order-box');
    await act('auth','register');
    const field='[name=ws-count]';
    await page.fill(field,'0');assert.equal(await count('[data-a=ws-buy]'),0);
    await page.fill(field,'1');assert((await page.innerText('.sm-total')).includes('2 ×'));
    await page.fill(field,'49');assert.equal(await count('.sm-total [data-a=ws-count]'),1);
    await act('ws-step',1);assert.equal(await page.inputValue(field),'50');
    await act('ws-kind',2);
    for(const lang of ['fr','de','en','es','id','zh','zh-hant','ru','ar']){
      await click('#language summary');await click('#language a[data-lang='+lang+']');
      await ready('html[data-locale="'+lang+'"] .sm-total');
      assert.equal(await page.inputValue(field),'50');
      assert.equal(await page.getAttribute('[data-a=ws-kind][data-v="2"]','aria-pressed'),'true');
      await publicPrice(lang,100*tariffs[lang].standard[2]);
    }
    await act('ws-kind',0);
    await act('ws-count',10);
    await act('ws-buy');await act('auth','login');
    await page.fill('[name=email]','qa@example.invalid');await page.fill('[name=password]','test-pass-12345');
    await click('form[data-op=login] button[type=submit]');await ready('.sm-saved');
    await act('ws-buy');await ready('#price [data-a=order]');
    assert.equal(await page.inputValue('[name=qty]'),'8');
    await act('order');await ready('dialog a.primary');assert.equal(calls.filter(x=>x.op==='order').length,1);
    await go('owner','.sm-draft');await act('ws-repeat');await ready('#price [data-a=order]');
    assert.equal(await page.inputValue('[name=qty]'),'12');
    await go('owner','.sm-draft');await act('ws-copy');await ready('dialog #amount');
    assert.equal(await page.innerText('#amount'),'0');await act('close');
    await act('invite');await ready('[data-op=preview]');await act('close');
    await act('assign','D');await ready('dialog #amount');assert.equal(await page.innerText('#amount'),'10');await act('close');
    await act('ws-archive');await ready('[data-a=download]');await act('open');await ready('dialog iframe');await act('close');
    stock=10;large=true;history='LOY_C100';
    await go('owner','.sm-draft');assert.equal(await count('[data-a=ws-repeat],[data-a=ws-refill],[role=progressbar]'),0);
    stock=2;large=false;history='DISC';
    await go('hr','.sm-draft');await materials();assert(!calls.some(x=>['reprice','payments'].includes(x.op)));
    assert.equal(await count('[data-a=ws-repeat],[data-a=ws-refill]'),0);
    await go('360','[data-a=project360]');assert(!calls.some(x=>x.op==='reprice'));
    await page.goto('about:blank');
    await go('guest','.team-demo','#team-sample');await atSample();
    await act('ws-kind',1);await act('ws-count',25);
    await go('guest','.team-demo','#team-sample');await atSample();
    assert.equal(await page.inputValue(field),'25');
    await page.goto('about:blank');
    await go('owner','.sm-sample','#team-sample');await atSample();
    await go('fresh','.sm-choice');await materials();
    assert.equal(await count('.sm-example .sm-open:visible'),5);
    assert.equal(await count('.team-demo'),1);
    await act('ws-kind',2);await act('ws-buy');await ready('[data-a=order]');
    for(const k of ['BF','CAREER'])assert.equal(await page.inputValue('[name=qty_'+k+']'),'10');
    for(const [m,s,sub] of [['member','footer',''],['blocked','[data-a=refresh]',''],['new','[data-op=company]',''],['guest','[data-op=login]','tests/'],
      ['guest','[data-op=register]','#invite=demo'],['guest','[data-op=consult]','#consult'],
      ['guest','[data-confirmed]','#confirm=register.example']]){
      await go(m,s,sub);assert.equal(await count('.sm-draft,.sm-order-box,.team-demo,.sm-materials'),0);
      assert(!calls.some(x=>['overview','groups','payments','tasks'].includes(x.op)));
    }
    assert.deepEqual(errors,[]);
    console.log(engine,width,locales.length,'locales, entry forms, benefits, configurator, roles, stock, drafts, reports, checkout and entry links OK');
  }catch(e){console.error({locale,mode,engine,width,errors,calls:calls.map(x=>x.op)});throw e;}
  finally{await browser.close();}
}
(async()=>{
  compare();
  await Promise.all(process.env.NARROW?[run('chromium',320),run('webkit',768)]:[run('chromium',1366),run('webkit',390)]);
})().catch(err=>{console.error(err);process.exitCode=1;});
