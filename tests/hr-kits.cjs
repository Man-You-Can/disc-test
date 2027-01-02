'use strict';
// Run after build.js. --browser exercises buyer flows entirely with local, intercepted pages and fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../docs'),cfg=require('../site.config.json'),site='https://disc-test.org/';
const prefix=l=>l===cfg.defaultLang?'':l+'/';
const raw=p=>fs.readFileSync(path.join(root,p,'index.html'),'utf8');
const lang=l=>require('../src/locales/'+l+'.json');
const products=[
 ['career-test','career-kit','CTK','Career-kit','career','bfCareer'],
 ['temperament','temperament-kit','TPK','Temperament-kit','tempo','bfFacilitator']
];
const href=(l,f)=>prefix(l)+f+'/facilitator-kit/';
const escape=s=>s.replaceAll('&','&amp;').replaceAll("'",'&#39;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function amount(l,p){
 const cur=lang(l).content.services.currency;
 return cfg[p+'LangPrices']?.[l]??cfg[p+'Price'+{RUB:'Rub',EUR:'Eur',USD:'Usd'}[cur]];
}
for(const l of cfg.languages){
 const loc=lang(l).content,base=prefix(l);
 const sitemap=fs.readFileSync(path.join(root,'sitemap-'+l+'.xml'),'utf8');
 for(const [folder,sku,code,file,k,tier] of products){
  const u=href(l,folder),html=raw(u),t=loc.hrKits[k],price=amount(l,tier);
  const c=loc.services.currency;
  const data=JSON.parse(html.match(/initFacilitatorKit\((\{"endpoint":[^\n]+?\})\);/)[1]);
  assert.deepEqual([data.lang,data.currency,data.price,data.sku,data.prefix,data.filename],[l,c,price,sku,code,file],u);
  assert(html.includes('rel="canonical" href="'+site+u+'"') && sitemap.includes('<loc>'+site+u+'</loc>'),u);
  assert(html.includes('<h1>'+escape(t.name)+'</h1>')&&html.includes('id="ckForm"')&&html.includes('id="ckGet"'),u);
  assert(!html.includes('{cost}')&&!html.includes('undefined/'),u);
  assert(html.includes('href="../../offer/"')&&html.includes('href="../../refund/"')&&html.includes('href="../../privacy/"'),u);
  assert(raw(base+folder).includes('href="facilitator-kit/"'),u);
  for(const slug of ['services','offer','refund','privacy'])assert(raw(base+slug).includes(escape(t.name)),u+' '+slug);
  assert(raw(base+'services').includes('href="../'+folder+'/facilitator-kit/"'),u);
  assert(raw(base+'offer').includes(escape(t.terms)),u);
  for(const other of cfg.languages)assert(html.includes(site+href(other,folder)),u+' alternate '+other);
 }
}
console.log('Kit catalog, tests, prices, terms, sitemap, languages and product IDs OK');
if(process.argv.includes('--browser'))run().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1});
async function run(){
 const {chromium}=require('playwright');
 const b=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
 for(const l of cfg.languages){
  const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5200);
  await p.addInitScript(l=>{localStorage.setItem('disc.consent','"noted"');localStorage.setItem('disc.lang',JSON.stringify(l))},l);
  let u,sku,order,record,phase,submitted;
  const key='T'.repeat(24);
  await p.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url()),f=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(url.origin+'/'===site&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f))return r.fulfill({path:f});
    if(url.hostname==='demo.invalid')return r.fulfill({contentType:'text/html',body:'<p>Bank simulator</p>'});
    if(/^api[12]?\.disc-test\.org$/.test(url.hostname)){
      const headers={'access-control-allow-origin':'*'};
      if(url.pathname==='/pay/'+sku+'/order'){
        submitted=JSON.parse(req.postData());
        return r.fulfill({headers,json:{ok:true,key,order,url:'https://demo.invalid/checkout'}});
      }
      if(url.pathname==='/pay/status')return r.fulfill({headers,json:{ok:true,status:phase}});
      if(url.pathname==='/pay/'+sku+'/file'){
        record=JSON.parse(req.postData());
        return r.fulfill({headers,contentType:'application/zip',body:Buffer.from('local archive fixture')});
      }
      return r.fulfill({headers,json:{ok:false}});
    }
    return r.abort();
  });
  const click=s=>p.locator(s).click();
  const fit=async width=>{
    await p.setViewportSize({width,height:width<600?840:975});
    const bad=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.hrkit, .hr-files section, #buy, .ck-row button, .service')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(e=>[e.id,e.tagName,e.scrollWidth,e.clientWidth]));
    assert.deepEqual(bad,[],u+' '+width+' '+JSON.stringify(bad));
  };
  for(const [folder,id,code,file,k,tier] of products.concat([['big-five','bf-facilitator','BFF','Big-Five-facilitator','bf','bfFacilitator']])){
   u=site+href(l,folder);order=code+'-261222-LANG01';sku=id;phase='paid';submitted=null;record=null;
   await p.goto(site+prefix(l)+'services/');
   await fit(320);
   await click('#org [data-cat="training"]');
   await click('section.service:has(a[href="../'+folder+'/facilitator-kit/"]) > details > summary');
   await click('section.service a[href="../'+folder+'/facilitator-kit/"]');
   await p.waitForURL(u);await p.evaluate(()=>document.fonts.ready);
   for(const width of [320,390,1280]){
    await fit(width);
    if(k!=='bf'&&process.env.VIEWS&&['ru','de','ar','ja'].includes(l)&&width!==320)await p.screenshot({path:path.join(process.env.VIEWS,l+k+width+'.png')});
   }
   if(k!=='bf')await click('.hr-demo summary');
   await click('.ck-cta');await fit(390);
   await p.fill('#ckEmail','buyer@example.invalid');
   await click('#ckForm button');await p.waitForURL('https://demo.invalid/checkout');
   assert.equal(submitted.lang,l);assert.equal(submitted.price,amount(l,tier));assert.equal(submitted.currency,lang(l).content.services.currency);
   const back=u+'?order='+order+'&pay=ok';
   await p.goto(back);await p.waitForSelector('#ckGet');
   const [download]=await Promise.all([p.waitForEvent('download'),click('#ckGet')]);
   assert.equal(download.suggestedFilename(),file+'-'+l+'.zip');assert.deepEqual(record,{order,key});
   phase='refunded';await p.goto(back);
   await p.waitForFunction(t=>document.getElementById('ckState').textContent===t,(k==='tempo' && require('../src/temperament/copy').wording(lang(l)).shop?.status?.refunded) || lang(l).content.bigfive.facilitatorKit.status.refunded);
   assert(!await p.isVisible('#ckGet'));
   await p.goto(u+'?access=expired');assert(!await p.isVisible('#ckGet'));
  }
  console.log('Chrome',l,'3 kits OK');await p.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
}
