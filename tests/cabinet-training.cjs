'use strict';
// Exercise generated cabinet pages without allowing any external requests.
// Optional local server fixture can replace the fake API below.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require('playwright'),cfg=require('../site.config.json'),{tariffs}=require('../src/services/pricing');
const docs=path.resolve(__dirname,'../docs'),host=new URL(cfg.siteUrl).origin;
const clean=v=>v.replace(/\s+/g,'');
const id='61111111-1234-4321-8765-123456789012';
async function run(engine,width,fixture){
 const browser=await pw[engine].launch({headless:true});
 const context=await browser.newContext({viewport:{width,height:860},hasTouch:width<600});
 const page=await context.newPage();
 const errors=[],calls=[];
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('dialog',d=>d.accept());
 let user=null,plan;
 function fake(op,b){
  switch(op){
  case 'session':return user?{orgs:user==='new'?[]:[{role:'owner',id,zone:'Europe/Moscow',status:'active',brand:'QA',lang:b.lang}],user:{email:'qa@example.invalid',name:'QA'},invites:[]}:{error:'session'};
  case 'overview':return {balance:{products:{DISC:{available:2}}}};
  case 'trainingList':return {items:plan?[plan]:[]};
  case 'trainingSave':plan={id,revision:(plan?.revision||0)+1,data:b.data};return {id};
  case 'trainingGet':return plan;
  case 'trainingDelete':plan=null;return {id};
  case 'login':user='owner';return {};
  case 'confirm':return {purpose:'register',email:'qa@example.invalid'};
  case 'pin':return {};
  case 'register':user='new';return {};
  case 'people':return {items:[]};
  default:throw Error(op);
  }
 }
 await page.context().route('**/*',async r=>{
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
  try{
   const json=fixture?await fixture.request(op,b):fake(op,b);
   return r.fulfill({headers,status:json.error?401:200,json});
  }catch(e){errors.push(e.message);console.error(e.message);return r.abort()}
 });
 const loc=s=>page.locator(s),act=(a,v)=>loc((a==='step'?'.tr-steps ':a==='stage'?'.tr-list ':'')+'[data-a="tr-'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).click();
 const ready=s=>loc(s).first().waitFor({state:'visible'});
 const fit=async()=>{
  await page.evaluate(()=>document.fonts.ready);
  const bad=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#training,#training button,#training section,.tr-row,.tr-topics,.tr-fields,.tr-info,.tr-option,.tr-steps,.tr-entry')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.textContent.trim().slice(0,30),e.scrollWidth,e.clientWidth]));
  assert.deepEqual(bad,[],await page.getAttribute('html','lang')+' '+width+' '+JSON.stringify(bad));
  assert.doesNotMatch(await page.innerText('main'),/undefined|NaN|\{price\}|\[object Object\]/);
  assert.deepEqual(errors,[]);
 };
 const views=fixture?['ru']:process.env.LANGS?.split(',')||cfg.languages;
 try{
 for(const lang of views){
  user=null;plan=null;calls.length=0;
  const url=host+(lang==='en'?'':'/'+lang)+'/business/account/';
  await page.goto(url);await ready('[data-a=tr-open]');await act('open');await ready('#tr-count');
  await fit();
  if(process.env.SHOTS&&['ru','de','ar'].includes(lang))await page.screenshot({path:process.env.SHOTS+'/'+lang+width+'-planner.png',fullPage:true});
  const price=n=>{const {currency,price}=require('../src/locales/'+lang+'.json').content.services;
   const digits=currency==='RUB'?0:2;
   return clean(price.replace('{price}',(n/100).toLocaleString(require('../src/locales/'+lang+'.json').dateLocale,{minimumFractionDigits:digits,maximumFractionDigits:digits})))};
  const checkTotal=async n=>assert.equal(clean(await loc('.tr-total strong').innerText()),price(n),lang+' total');
  const unit=tariffs[lang].standard[0],fee=Math.round(cfg['kitPrice'+({RUB:'Rub',EUR:'Eur',USD:'Usd'})[tariffs[lang].currency]]*100);
  await checkTotal(10*unit);await act('topic',2);await act('duration',90);await act('remote',1);
  await loc('#tr-count').fill('31');await act('save');assert(await loc('#tr-count').isVisible());
  await loc('#tr-count').fill('5');await act('less');await checkTotal(4*unit);
  await loc('[name=tr-paper][value="1"]').check();await checkTotal(0);
  await loc('[name=tr-kit]').check();await checkTotal(fee);
  await page.emulateMedia({colorScheme:'dark'});await fit();
  await loc('[name=tr-paper][value="0"]').check();await checkTotal(4*unit+fee);
  assert(!calls.some(c=>c.op.startsWith('training')));
  await act('save');await ready('.tr-reminder');
  const register=fixture||lang==='ru'&&width>600;
  if(!register)await loc('[data-a=auth][data-v=login]').click();
  const f='form[data-op='+(register?'register':'login')+'] ';
  await loc(f+'[name=email]').fill(fixture?.email||'qa@example.invalid');
  await loc(f+'[name=password]').fill(fixture?.password||'sample-pass-12345');
  if(register){
    await loc(f+'[name=name]').fill('QA');
    await loc(f+'[data-a=pin]').click();await ready('#notice:not(:empty)');
    if(fixture)await loc(f+'[name=pin]').fill(fixture.pin());
    else{
      const confirm=await page.context().newPage();
      await confirm.goto(url+'#confirm=register.example');
      await confirm.locator('.tr-reminder').waitFor({state:'visible',timeout:5000});
      assert.match(await confirm.innerText('.tr-reminder'),/90/);
      await confirm.close();await ready('[data-confirmed]');
    }
    await loc(f+'[name=terms]').check();
  }
  await loc(f+'button[type=submit]').click();await ready('[name=tr-date]');await fit();
  assert.equal(calls.find(c=>c.op==='trainingSave').b.data.topic,2);
  assert.equal(calls.filter(c=>c.op==='trainingSave').length,1);
  assert.equal(calls.find(c=>c.op==='trainingSave').b.data.duration,90);
  assert.equal(await loc('#training a[href$="/kit/"]').count(),1);
  if(!register){await checkTotal(3*unit);await act('assign');await ready('#pick');await page.keyboard.press('Escape')}
  await act('step',2);await fit();await act('stage',1);await loc('#training details:has(> .sm-work)>summary').click();await ready('.team-demo');await fit();
  await act('stage',2);await act('stage',3);await act('step',3);
  await loc('[name=tr-lead]').fill('HR');await act('agreement');await ready('[name=tr-score]');await fit();
  await loc('[name=tr-score]').fill('0');await act('score');
  await page.waitForFunction(()=>document.querySelector('[name=tr-score]')?.getAttribute('value')==='0');
  await page.goto(url+'#training');await ready('#tr-count');await act('saved');await ready('[data-a=tr-load]');
  await act('load');await ready('[name=tr-score]');assert.equal(await loc('[name=tr-score]').inputValue(),'0');
  await act('saved');await act('remove');await ready('.empty');
  assert(!calls.some(c=>['order','assign','invite'].includes(c.op)));
  await page.emulateMedia({colorScheme:'light'});assert.deepEqual(errors,[]);
  console.log(engine,width,lang,'OK');
 }
 }catch(e){console.error(page.url(),calls.slice(-6).map(c=>c.op),(await page.textContent('#notice').catch(()=>'')));throw e}
 finally{await browser.close()}
}
module.exports=run;
if(require.main===module)run(process.env.ENGINE||'chromium',Number(process.env.WIDTH)||1280).catch(e=>{console.error(e);process.exitCode=1});
