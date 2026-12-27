'use strict';
// node tests/cabinet-workspace.cjs after build.js. All traffic stays inside Playwright.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright'),config=require('../site.config.json'),estimate=require('../src/cabinet/estimate').bind(null,require('../src/services/pricing').tariffs);
const docs=path.resolve(__dirname,'../docs'),host=new URL(config.siteUrl).origin;
const now='2026-03-04T10:00:00Z';
const pathFor=lang=>(lang==='en'?'':'/'+lang)+'/business/account/';
const locales=process.env.SMOKE?['ru','ar','de']:config.languages;
const reference=require('../src/cabinet/eur-reference.json');
const clean=text=>text.replace(/[\u00a0\u202f]/g,' ');
function catalogPrice(lang,amount){
  const {dateLocale,content}=require('../src/locales/'+lang+'.json');
  const cur=content.services.currency;
  const n=cur==='EUR'?Math.round(amount/reference.usdPerEuro):amount;
  const digits=cur==='RUB'?0:2;
  const number=(n/100).toLocaleString(dateLocale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  return clean((cur==='EUR'?'≈ ':'')+content.business.buy.money.replace('{n}',number));
}
function compare(){
  const {parse}=require('../src/cabinet/eur-reference');
  assert.deepEqual(parse("<Cube time='2025-01-03'><Cube currency='USD' rate='1.0234'/></Cube>"),{date:'2025-01-03',usdPerEuro:1.0234});
  assert.throws(()=>parse("<Cube time='2025-01-03'><Cube currency='USD' rate='0'/></Cube>"));

  if(process.env.CABINET_CATALOG){
    const catalog=require(path.resolve(process.env.CABINET_CATALOG));
    for(const country of ['RU','BR'])for(const kind of [0,1,2])for(let n=1;n<=(kind===2?500:1000);n++)for(const stock of [0,2,47,51,100]){
      const skus=[['DISC'],['BF'],['BF','CAREER']][kind];
      const available=sku=>sku==='CAREER'?Math.floor(stock/2):stock;
      const bill=catalog.shortage(skus.map(sku=>({sku,qty:n-available(sku)})).filter(x=>x.qty>0),country);
      const local=estimate(kind,n,country==='RU'?'RUB':'USD',Object.fromEntries(skus.map(sku=>[sku,{available:available(sku)}])));
      assert.deepEqual(local.cart,bill?.cart||[]);
      assert.equal(local.amount,bill?.amount||0);
      assert.equal(local.extra,bill?.extra||0);
    }
    console.log('25000 server comparisons passed');
  }
  for(const currency of ['RUB','USD'])for(const kind of [0,1,2]){
    assert.equal(estimate(kind,0,currency),null);
    assert.equal(estimate(kind,kind===2?501:1001,currency),null);
    assert.equal(estimate(kind,1.3,currency),null);
    for(const n of [1,2,3,5,9,10,24,25,49,50,99,100,500]){
      const q=estimate(kind,n,currency);
      const qty=Math.max(3,kind===2?n*2:n);
      const base=(currency==='RUB'?[59000,49000,39000]:[349,299,249])[qty>=100?2:qty>=50?1:0];
      assert.equal(q.qty,qty);
      assert.equal(q.amount,qty*base-(kind&&n>=10&&qty<50?n*(currency==='RUB'?10000:50):0));
    }
  }
  assert.equal(estimate(2,7,'USD',{BF:{available:7},CAREER:{available:7}}).amount,0);
  assert.equal(estimate(0,10,'RUB',{DISC:{available:2}}).amount,472000);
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
    switch(op){
      case 'session':return mode==='guest'?{error:'session'}:{orgs:mode==='new'?[]:[org()],invites:[],user:{name:'Алексей',email:'qa@example.invalid'}};
      case 'login':mode='owner';return {};
      case 'overview':return {balance:balance(),people:12,counts:fresh?{}:{completed:8,assigned:2}};
      case 'groups':return {items:fresh?[]:[
        {id:'D',title:'Отдел продаж',purpose:'Test',products:mode==='360'?['F360']:['DISC'],draft:Array.from({length:10},(_,i)=>'id'+i)},
        {id:'G',title:'Продуктовая команда',purpose:'Test',products:['DISC'],total:large?80:10,shared:6,report:'ready'}]};
      case 'tasks':return {items:Array.from({length:large?51:10},(_,i)=>({state:i<8?'completed':'assigned',sku:'DISC'}))};
      case 'details':return {company:org(),items:[]};
      case 'people':case 'mine':case 'loyaltyMine':case 'feedbackTasks':return {items:[],tasks:[],pools:[]};
      case 'archive':return {items:[{id:'P',title:'Поддержка',state:'ready',revision:2,created:now,language:locale}]};
      case 'reprice':return {offer:stock===10?null:{count:8,qty:8,amount:472000,cart:[{sku:'DISC',qty:8,unit:59000}],currency:'RUB'}};
      case 'payments':return {balance:balance(),currency:'RUB',rates:Object.fromEntries(prices.map(k=>[k,[59000,59000,49000,39000]])),
        requests:[],items:fresh?[]:[{order_no:'demo',status:'paid',account_cart:[{sku:history,qty:12,unit:59000}],amount:708000,currency:'RUB',created_at:now}]};
      case 'price':return {...estimate(0,b.cart[0].qty,'RUB'),cart:b.cart.map(x=>({...x,unit:59000}))};
      case 'order':return {payment_url:'https://example.invalid/test',pay_until:now};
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
  const publicPrice=async (lang,amount)=>{
    assert.equal(await count('.sm-order-box select,[name=ws-region]'),0);
    const value=clean(await page.textContent('.sm-price-row .sm-price'));
    assert.equal(value,catalogPrice(lang,amount),lang+' total');
    const foreign=lang==='ru'?/USD|US\$|€/:['de','fr'].includes(lang)?/USD|US\$|₽/:/₽|€/;
    assert.doesNotMatch(await page.innerText('.sm-order-box'),foreign,lang+' other currency');
  };
  const check=async label=>{
    if(label==='owner'||label==='guest'){
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.equal(await page.evaluate(()=>window.scrollY),0,engine+' '+width+' '+locale+' '+label+' unexpected scroll');
      if(label==='owner')assert(await page.evaluate(()=>document.querySelector('.company-nav').getBoundingClientRect().top>=document.querySelector('.account-site').getBoundingClientRect().bottom-1));
    }
    const bad=await page.evaluate(()=>{
      const broken=[document.documentElement,...document.querySelectorAll('.sm-work,.sm-box,.sm-work button,.sm-work h1,.sm-work h2,.sm-work b,.sm-work .sm-total,.sm-work .sm-example,.sm-work .sm-amounts,.sm-work .sm-figure,.sm-work .sm-score')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2);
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
      const ru=locale==='ru';
      await publicPrice(locale,ru?590000:3490);
      assert.equal(await count('.sm-intent'),3);
      assert.equal(await page.getAttribute('html','dir'),locale==='ar'?'rtl':'ltr');
      for(const url of await page.locator('.sm-foot a').evaluateAll(as=>as.map(a=>a.href))){
        const file=path.join(docs,new URL(url).pathname,'index.html');
        assert(fs.existsSync(file),url);
      }
      await act('ws-tab',1);assert.equal(await count('.sm-score'),4);
      await act('ws-kind',1);assert.equal(await count('.sm-score'),5);
      await publicPrice(locale,ru?490000:2990);
      await act('ws-kind',2);assert.equal(await count('.sm-score'),6);
      await act('ws-count',25);await check('career');
      const packagePrice=ru?2450000:14950;
      await publicPrice(locale,packagePrice);
      await act('ws-rates');await ready('dialog table');
      const table=await page.locator('dialog tbody tr:first-child td').allTextContents();
      assert.deepEqual(table.slice(1).map(clean),(ru?[59000,49000,39000]:[349,299,249]).map(n=>catalogPrice(locale,n)));
      assert.doesNotMatch(await page.innerText('dialog'),/\bRUB\b|\{date\}|undefined/);
      await act('close');
      await act('ws-buy');await ready('form[data-op=register]');
      assert(clean(await page.textContent('.sm-saved')).includes(catalogPrice(locale,packagePrice)));
      assert(!('region' in await page.evaluate(()=>JSON.parse(sessionStorage.getItem('selfmio.company.choice')))));
      await act('ws-welcome');await ready('.sm-intent');
      await go('owner','.sm-draft');await check('owner');
      assert((await page.innerText('.sm-draft')).includes('₽'),locale+' registered company must keep its actual billing currency');
      assert.equal(await page.getAttribute('[role=progressbar]','aria-valuenow'),'80');
      assert.equal(await page.getAttribute('[data-a=open]','data-v'),'P');
      await act('ws-refill');await ready('#price [data-a=order]');
      assert.equal(await page.inputValue('[name=qty]'),'8');
      assert.equal(calls.filter(x=>x.op==='reprice').length,2);
      assert(!calls.some(x=>x.op==='order'));
      await check('payments');
    }
    locale='ru';
    await go('guest','.sm-order-box');
    await act('ws-invite');await ready('form[data-op=login]');
    await act('auth','reset');await ready('form[data-op=reset]');
    await act('ws-welcome');await ready('.sm-order-box');
    const field='[name=ws-count]';
    await page.fill(field,'0');assert.equal(await count('[data-a=ws-buy]'),0);
    await page.fill(field,'1');assert((await page.innerText('.sm-total')).includes('2 ×'));
    await page.fill(field,'49');assert.equal(await count('.sm-total [data-a=ws-count]'),1);
    await act('ws-step',1);assert.equal(await page.inputValue(field),'50');
    await act('ws-kind',2);
    for(const lang of ['fr','de','en','ru','ar']){
      await click('#language summary');await click('#language a[data-lang='+lang+']');
      await ready('html[data-locale="'+lang+'"] .sm-total');
      assert.equal(await page.inputValue(field),'50');
      assert.equal(await page.getAttribute('[data-a=ws-kind][data-v="2"]','aria-pressed'),'true');
      await publicPrice(lang,lang==='ru'?3900000:24900);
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
    await go('hr','.sm-draft');assert(!calls.some(x=>['reprice','payments'].includes(x.op)));
    assert.equal(await count('[data-a=ws-repeat],[data-a=ws-refill]'),0);
    await go('360','[data-a=project360]');assert(!calls.some(x=>x.op==='reprice'));
    await go('fresh','.sm-choice');await act('ws-kind',2);await act('ws-buy');await ready('[data-a=order]');
    for(const k of ['BF','CAREER'])assert.equal(await page.inputValue('[name=qty_'+k+']'),'10');
    for(const [m,s,sub] of [['member','footer',''],['blocked','[data-a=refresh]',''],['new','[data-op=company]',''],['guest','[data-op=login]','tests/'],
      ['guest','[data-op=login]','#login'],['guest','[data-op=register]','#invite=demo'],['guest','[data-op=consult]','#consult'],
      ['guest','[data-confirmed]','#confirm=register.example']]){
      await go(m,s,sub);assert.equal(await count('.sm-draft,.sm-order-box'),0);
      assert(!calls.some(x=>['overview','groups','payments','tasks'].includes(x.op)));
    }
    assert.deepEqual(errors,[]);
    console.log(engine,width,locales.length,'locales, configurator, roles, stock, drafts, reports, checkout and entry links OK');
  }catch(e){console.error({locale,mode,engine,width,errors,calls:calls.map(x=>x.op)});throw e;}
  finally{await browser.close();}
}
(async()=>{
  compare();
  await Promise.all(process.env.NARROW?[run('chromium',320),run('webkit',768)]:[run('chromium',1366),run('webkit',390)]);
})().catch(err=>{console.error(err);process.exitCode=1;});
