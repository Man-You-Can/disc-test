'use strict';
// No outbound requests: intercept the public site, the account API and payment navigation.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const cfg=require('../site.config.json'), {quote,tariffs,kits,money}=require('../src/services/pricing');
const root=path.resolve(__dirname,'../docs');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const languages=process.env.SERVICES_LANGS?.split(',')||cfg.languages;
const payment='https://checkout.invalid/';
function mock(){
  let user,orgs=[],changePrice=false;
  const response=async(op,b)=>{
    switch(op){
      case 'session':return user?{user,orgs,invites:[]}:{error:'session'};
      case 'pin':return {};
      case 'register':case 'reset':case 'login':
        if(op!=='login'&&b.pin!=='0123')return {error:'pin'};
        if(op==='login'&&b.password==='wrongpassword')return {error:'credentials'};
        user={email:b.email,id:'owner',name:'Alex'};
        if(b.email==='staff@example.invalid')orgs=[{country:'RU',role:'hr',status:'active'}];
        if(b.email==='two@example.invalid')orgs=['RU','GB'].map(country=>({id:country,country,legal:country,role:'owner',status:'active'}));
        return {};
      case 'company':
        orgs=[{id:'one',country:b.country,legal:b.legal,status:'active',role:'owner'}];return {id:'one'};
      case 'logout':user=null;return {};
      case 'price':{
        const currency=orgs.find(o=>o.id===b.org).country==='RU'?'RUB':'USD';
        const n=b.cart[0].qty;
        const p=quote(b.cart.map(x=>x.sku),n,tariffs[currency]);
        const cart=p.lines.map(({sku,unit})=>({sku,qty:n,unit:unit+(changePrice?100:0)}));
        return {currency,qty:p.count,unit:cart.length===1?cart[0].unit:null,amount:cart.reduce((s,x)=>s+x.qty*x.unit,0),cart};
      }
      case 'order':return {payment_url:payment+'test'};
      default:return {error:'unavailable'};
    }
  };
  return {pin:()=> '0123',response,reprice:()=>changePrice=true};
}
async function run(browser,lang,backend=mock()){
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:390,height:844}});
  page.setDefaultTimeout(6000);
  const errors=[],calls=[];
  if(process.env.DEBUG_CO){
    page.on('console',m=>console.log(m.text().slice(0,200)));
    page.on('request',req=>console.log(req.method(),req.url().slice(0,90)));
    page.on('requestfailed',req=>console.log('failed',req.failure()));
  }
  page.on('pageerror',err=>errors.push(err.message));
  const service=cfg.siteUrl+(lang===cfg.defaultLang?'/':'/'+lang+'/')+'services/';
  await page.addInitScript(()=>localStorage.setItem('disc.nostat','1'));
  await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin===cfg.siteUrl&&req.method()==='GET'){
      const file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(file.startsWith(root+path.sep)&&fs.existsSync(file))return r.fulfill({path:file});
    }
    if(req.url().startsWith(payment))return r.fulfill({contentType:'text/html',body:'<p>OK</p>'});
    if(req.url().startsWith(cfg.payEndpoint+'/business/v1/')){
      const headers={'access-control-allow-origin':cfg.siteUrl,'access-control-allow-credentials':'true',
        'access-control-allow-headers':'Content-Type,X-DISC-Account','access-control-allow-methods':'POST, OPTIONS'};
      if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
      const op=url.pathname.split('/').pop(),b=req.postDataJSON();
      calls.push({op,b});
      if(b.lang!==lang||req.headers()['x-disc-account']!=='1')errors.push('bad request '+op);
      try{
        const data=await backend.response(op,b,req);
        return r.fulfill({status:data.error?400:200,headers:{...headers,...backend.headers?.()},json:{ok:!data.error,...data}});
      }catch(e){errors.push(e.message);return r.abort()}
    }
    return r.abort();
  });
  const $=s=>page.locator('#checkout '+s);
  const act=a=>$('[data-co="'+a+'"]:visible').click();
  const fill=(k,v)=>$('[name="'+k+'"]').fill(v);
  const submit=()=>$('[type=submit]').click();
  const stage=async s=>page.locator('#checkout[data-stage="'+s+'"]:not([aria-busy])').waitFor();
  const open=async (selector='[data-buy=calc]',s='choose')=>{
    await page.locator(selector).click();await stage(s);
  };
  const error=()=> $('[data-error]').waitFor();
  const stepCount=op=>calls.filter(x=>x.op===op).length;
  async function fit(view){
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:width<600?844:920});
      await page.evaluate(()=>document.fonts.ready);
      const issues=await page.evaluate(()=>Array.from(document.querySelectorAll('#checkout,#checkout :is(div,label,button,fieldset,form)'))
        .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.tagName,el.className,el.querySelector('input,select')?.name,el.scrollWidth,el.clientWidth]));
      if(issues.length)errors.push([view,width,issues.slice(0,4)]);
      if(process.env.CHECKOUT_SCREENSHOTS&&[390,1280].includes(width)){
        await page.locator('#checkout').evaluate(el=>el.scrollTop=0);
        await page.screenshot({path:path.join(process.env.CHECKOUT_SCREENSHOTS,lang+'-'+view+'-'+width+'.png')});
      }
    }
    await page.setViewportSize({width:390,height:844});
  }
  const email=lang+'@example.invalid',password='Example12345!';
  const country=lang==='ru'?'RU':'US';
  const copy=require('../src/locales/services/checkout.json')[lang];
  const codeNote=async key=>{
    const note=$('[data-code-note]');
    assert(await note.isVisible());
    assert.equal(await note.textContent(),copy[key].replace('{email}',email));
    assert.equal(await $('[data-code-note] bdi').textContent(),email);
    assert.equal(await $('[name=pin]').getAttribute('aria-describedby'),await note.getAttribute('id'));
  };
  try{
    await page.goto(service+'#calc-careerKit');
    const market=page.locator('#svc-market');
    const defaultMarket=await market.inputValue();
    await market.selectOption(defaultMarket==='RUB'?'USD':'RUB');
    await page.locator('#calc a[href="#catalog"]').click();
    await page.locator('#workKit > summary').click();
    await open('#workKit [data-buy]');
    if(defaultMarket){
      const L=require('../src/locales/'+lang+'.json');
      const expected=money(L.dateLocale,defaultMarket,quote(kits.workKit,10,tariffs[defaultMarket]).amount);
      assert.equal(await $('[data-amount]').textContent(),expected);
    }else assert(!await $('.co-total').isVisible());
    await page.keyboard.press('Escape');
    await page.locator('#workKit a[href="#calc-workKit"]').click();
    await page.locator('[data-bundle=careerKit]').click();
    await market.selectOption(defaultMarket||'USD');
    await page.fill('#quantity','25');
    await open();
    assert.equal(await $('[name=orderItem]').inputValue(),'careerKit');
    assert.equal(await $('[name=n]').inputValue(),'25');
    await fit('choice');
    await act('signup');await fill('email',email);
    assert(!await $('[data-code-note]').isVisible());
    await submit();await stage('register');await codeNote('signupCode');
    await fill('pin','1234');await act('resend');await stage('register');
    assert.equal(stepCount('pin'),2);assert.equal(await $('[name=pin]').inputValue(),'');
    await codeNote('signupCode');
    if(country==='RU')assert.equal(await $('[name=country]').inputValue(),'RU');
    await fit('registration');
    await fill('name','Alex');await fill('password',password);await fill('pin',(await backend.pin(email))==='0000'?'1111':'0000');
    await fill('position','Director');
    await $('[name=country]').selectOption(country);
    await fill('registration',country==='RU'?'1234567890':'test-'+lang);
    await fill('legal','Test Company');
    await $('[name=accountTerms]').check();await $('[name=authorized]').check();
    if(country==='RU'){
      await submit();assert.equal(stepCount('register'),0);
      await fill('registration','7707083893');
    }
    await submit();await error();
    assert.equal(stepCount('company'),0);
    await fill('pin',await backend.pin(email));
    await submit();await page.waitForURL(payment+'*');
    assert.equal(stepCount('company'),1);assert.equal(stepCount('order'),1);
    const order=calls.find(x=>x.op==='order').b;
    assert.equal(order.currency,country==='RU'?'RUB':'USD');
    assert.equal(order.amount,quote(kits.careerKit,25,tariffs[order.currency]).amount);
    assert.deepEqual(order.cart.map(({qty,sku})=>[qty,sku]),[[25,'BF'],[25,'CAREER']]);
    await backend.paid?.(order);
    if(backend.paid){
      await page.goto(service.replace('services/','business/account/#payments'));
      await page.locator('form[data-op=quote]').waitFor();
      assert.equal(stepCount('payments'),1);
    }
    await page.goto(service+'#workKit');
    await open('#workKit [data-buy]','owner');
    await fit('owner');await act('logout');await stage('choose');
    await act('login');await fill('email',email);await fill('password','wrongpassword');await submit();await error();
    await fill('password',password);await submit();await stage('owner');
    await fill('n','1');assert(await $('[type=submit]').isDisabled());
    await act('plus');assert.equal(await $('[name=n]').inputValue(),'2');
    await submit();await page.waitForURL(payment+'*');
    assert.equal(stepCount('order'),2);
    await page.goto(service+'#single');await open('#single [data-buy]','owner');
    assert.equal(await $('[name=orderItem]').inputValue(),'DISC');
    await act('logout');await stage('choose');await act('login');await act('forgot');
    await fill('email',email);await submit();await stage('reset');
    await codeNote('received');
    await fill('pin',await backend.pin(email));await fill('password','AnotherPass123!');await submit();await stage('owner');
    await page.keyboard.press('Escape');
    assert.equal(await $('[name=password]').inputValue(),'');
    assert.equal(await $('[name=email]').inputValue(),'');
    await open('#single [data-buy]','owner');
    await $('[name=orderItem]').selectOption('BF_PLUS');
    if(backend.reprice){
      await act('logout');await stage('choose');await act('login');
      await fill('email','staff@example.invalid');await fill('password',password);await submit();await stage('limited');
      assert(!await $('[type=submit]').isVisible());
      await act('logout');await stage('choose');await act('login');
      await fill('email','two@example.invalid');await fill('password',password);await submit();await stage('owner');
      await $('[name=org]').selectOption('GB');backend.reprice();await submit();await error();
      assert.equal(stepCount('order'),2);
    }
    await submit();await page.waitForURL(payment+'*');
    assert.equal(stepCount('order'),3);
    const last=calls.filter(x=>x.op==='order').at(-1).b;
    assert.equal(last.cart[0].sku,'BF_PLUS');
    if(backend.reprice)assert.equal(last.org,'GB');
    assert.deepEqual(errors,[]);
    console.log(lang,'OK');
  }catch(e){
    console.log(await page.evaluate(()=>[location.href,document.querySelector('#checkout')?.outerHTML.slice(0,240)]));
    console.log(lang,await page.locator('#checkout').getAttribute('data-stage',{timeout:400}).catch(()=>''),calls.map(x=>x.op),errors.slice(0,6));
    console.log(await $('[data-error]').innerText({timeout:400}).catch(()=>''));
    throw e;
  }finally{await page.close()}
}
module.exports=run;
if(require.main===module)(async()=>{
  const browser=await require('playwright')[engine].launch();
  try{
    for(let i=0;i<languages.length;i+=3)await Promise.all(languages.slice(i,i+3).map(lang=>run(browser,lang)));
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
