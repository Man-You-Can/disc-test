'use strict';
// Run after build.js. Browser tests intercept requests before any network access.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cfg=require('../site.config.json'),origin=cfg.siteUrl,root=path.resolve(__dirname,'../docs');
const webkit=process.argv.includes('--webkit'),browserTest=webkit||process.argv.includes('--browser');
const home=lang=>origin+(lang==='en'?'/':'/'+lang+'/');
const resolve=url=>path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
const read=(lang,sub)=>fs.readFileSync(resolve(new URL(sub,home(lang))),'utf8');
const texts=lang=>require('../src/locales/help/'+lang+'.json');
const ids=new Set();
for(const lang of cfg.languages){
  const help=read(lang,'help/'),page=help.split('<main')[1].split('</main>')[0],h=texts(lang);
  const items=[...page.matchAll(/<details id="([^"]+)" data-topic="([^"]+)"><summary>(.*?)<\/summary>/g)];
  assert.equal(items.length,49,lang);
  assert.equal(new Set(items.map(x=>x[2])).size,8);
  assert.equal(new Set(items.map(x=>x[1])).size,49);
  assert.equal(new Set(items.map(x=>x[3])).size,49);
  for(const [,id] of items){
    if(lang===cfg.defaultLang)ids.add(id);
    assert(ids.has(id)&&page.includes('href="../contact/#help-'+id+'"'),lang+' '+id);
  }
  assert(!/\{\w+\}|\bundefined\b|\[object Object\]/.test(page),lang);
  assert(help.includes('webvisor:false,clickmap:false'));
  assert(help.includes('rel="canonical" href="'+home(lang)+'help/"'));
  assert(fs.readFileSync(path.join(root,'sitemap-'+lang+'.xml'),'utf8').includes('<loc>'+home(lang)+'help/</loc>'));
  for(const other of cfg.languages)assert(help.includes('href="'+home(other)+'help/"'));
  for(const [,href] of page.matchAll(/href="([^"]+)"/g)){
    const u=new URL(href,home(lang)+'help/');
    if(u.protocol==='mailto:')continue;
    assert.equal(u.origin,origin);
    assert(u.href.startsWith(home(lang)),lang+' '+href);
    assert(fs.existsSync(resolve(u)),u.href);
    const anchor=u.hash.slice(1);
    if(!anchor||anchor.startsWith('help-')||anchor==='login'||anchor==='consult')continue;
    const target=u.pathname.endsWith('/portrait/')?read(lang,'portrait/portrait.js'):fs.readFileSync(resolve(u),'utf8');
    assert(target.includes('id="'+anchor+'"'),u.href);
  }
  for(const s of ['','help/','business/account/','portrait/','360-feedback/','business/loyalty/','extended-report/','tests/']){
    const html=read(lang,s);
    const nav=html.match(/<nav class="sitenav[^>]*>(.*?)<\/nav>/s)[1];
    assert.equal(nav.replaceAll(' aria-current="page"','').split('help/">'+h.nav+'</a>').length,3,lang+' '+s);
    assert(!nav.includes('contact/'),lang+' '+s);
  }
  for(const s of ['','help/','portrait/','360-feedback/','about/','iq-pilot/']){
    const footer=read(lang,s).match(/<footer[^>]*>(.*?)<\/footer>/s)[1];
    assert(footer.includes('help/')&&footer.includes('contact/'),lang+' '+s);
  }
  for(const [sub,id] of [['thanks','missing'],['failed','charged']])assert(read(lang,'extended-report/'+sub+'/').includes('help/#'+id));
  for(const item of Object.keys(texts('en').answers))assert(h.answers[item]?.every(s=>s.trim()&&!/[<>]/.test(s)),lang+' '+item);
}
console.log('Help: 13 languages, 637 answers, localized links, anchors, menus, forms and sitemaps OK');
async function check(browser,lang){
 const base=home(lang),h=texts(lang),errors=[],messages=[];
 const p=await browser.newPage({locale:lang,viewport:{width:webkit?390:1280,height:840},colorScheme:webkit?'dark':'light',serviceWorkers:'block'});
 p.setDefaultTimeout(5000);
 p.on('pageerror',err=>errors.push(err.message));
 await p.addInitScript(lang=>{
   localStorage.setItem('disc.lang',JSON.stringify(lang));
   localStorage.setItem('disc.consent','"analytics"');
   window.calls=[];window.ym=(...args)=>window.calls.push(args);
 },lang);
 await p.route('**/*',async r=>{
   const req=r.request(),url=new URL(req.url()),file=resolve(url);
   if(url.origin===origin&&file.startsWith(root+path.sep)&&fs.existsSync(file))return r.fulfill({path:file});
   if(!/^api[12]?\.disc-test\.org$/.test(url.hostname))return r.abort();
   const headers={'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'Content-Type,X-DISC-Account'};
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
   let body;
   try{body=req.postDataJSON()}catch{}
   if(body?.action==='contact')messages.push(body);
   const json=url.pathname.endsWith('/me')?{ok:true,guest:true}:url.pathname.endsWith('/session')?{ok:false,error:'session'}:{ok:true};
   return r.fulfill({headers,json});
 });
 const go=sub=>p.goto(base+sub,{waitUntil:'domcontentloaded'});
 const visible=selector=>p.locator(selector).waitFor({state:'visible'});
 const click=selector=>p.locator(selector).click();
 const fit=async name=>{
   const issues=await p.evaluate(async()=>{
     await document.fonts.ready;
     return [...document.querySelectorAll('html,#hc,.hc-card,#hc details,.hc-answer,.hc-links,.hc-support,.hc-vote')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]);
   });
   assert.deepEqual(issues,[],lang+' '+name);
 };
 try{
   await go('help/');
   await visible('#hc-query');
   assert.equal(await p.locator('#hc-popular details:visible').count(),5);
   assert.equal(await p.locator('.hc-card:visible').count(),8);
   await fit('start');
   await p.setViewportSize({width:webkit?360:320,height:780});
   await fit('phone');
   await click('#missing summary');
   await visible('#missing .hc-answer');
   await click('#missing [data-vote=no]');
   await visible('#missing .hc-ack');
   await click('.hc-card[href="#company"]');
   await visible('#company h2');
   await click('#password summary');
   await visible('#password .hc-answer');
   assert((await p.locator('#password .hc-answer p').textContent()).includes(require('../src/locales/cabinet/'+lang+'.json').reset));
   await click('.hc-back');await visible('#hc-topics');
   const search=p.locator('#hc-query');
   await search.fill('Qzxx9qzxx');
   await visible('#hc-results');
   assert.equal(await p.locator('#hc-results h2').textContent(),h.empty);
   await click('.hc-search button');
   await search.fill(h.answers.missing[0]);
   assert.equal(await p.locator('#hc-results details').first().getAttribute('id'),'missing',lang);
   for(const [id,words] of Object.entries(h.keywords)){
     await search.fill(words);
     assert.equal(await p.locator('#hc-results details').first().getAttribute('id'),id,lang+' '+words);
   }
   await search.fill('PDF');
   assert(await p.locator('#hc-results #pdf').isVisible());
   await click('#pdf summary');await click('#pdf [data-vote=yes]');
   await visible('#pdf .hc-ack');
   await p.evaluate(()=>{for(const d of document.querySelectorAll('#hc-results details'))d.open=true});
   await fit('answers');
   assert(await p.evaluate(()=>window.calls.some(a=>a[1]==='params'&&a[2].Help?.no==='missing')&&window.calls.some(a=>a[1]==='params'&&a[2].Help?.yes==='pdf')&&!JSON.stringify(window.calls).includes('Qzxx9qzxx')));
   await go('help/#missing');await visible('#missing .hc-answer');
   assert.equal(await p.locator('#missing [data-action=find]').evaluate(a=>a.href),base+'portrait/#reports');
   await click('#missing .hc-contact');await visible('#cSubj');
   assert.equal(await p.locator('#cSubj').inputValue(),h.answers.missing[0]);
   await p.fill('#cName','Local Test');await p.fill('#cEmail','help@example.test');await p.fill('#cMsg','Synthetic message');
   await p.setInputFiles('#cFiles',{name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from('QA')});
   if(await p.locator('#cPd').count())await p.check('#cPd');
   await click('#cSend');await visible('#cStatus.ok');
   assert.equal(messages.length,1);assert.equal(messages[0].subject,h.answers.missing[0]);assert.equal(messages[0].files.length,1);
   assert(await p.evaluate(()=>window.calls.some(a=>a[1]==='params'&&a[2].Help?.sent==='missing')&&!JSON.stringify(window.calls).includes('help@example.test')));
   await go('portrait/#reports');await visible('#reports');
   await click('#reports [data-do=login]');await visible('#modal a[href$="help/#code"]');
   await go('business/account/#login');await visible('form[data-op=login]');
   await visible('.auth a[href$="help/#password"]');
   await go('gift/');await visible('#giftOrder .selfmio-help');
   await go('services/#pdf');await visible('#pdf [data-sheet]:first-child');
   await go('extended-report/#sample');await visible('#sample');
   await go('help/#company');
   await p.evaluate(()=>{for(const el of document.querySelectorAll('#hc details')){document.querySelector('#company .hc-list').append(el);el.open=true}});
   await fit('all');
   assert.deepEqual(errors,[],lang);
   console.log(lang,'OK');
 }finally{await p.close()}
}
if(browserTest)(async()=>{
 const browser=await require('playwright')[webkit?'webkit':'chromium'].launch();
 try{
   const langs=process.env.LANGS?.split(',')||cfg.languages;
   for(let i=0;i<langs.length;i+=3)await Promise.all(langs.slice(i,i+3).map(l=>check(browser,l)));
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
