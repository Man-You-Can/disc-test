'use strict';
// A fresh offline browser context per language. Never create an order or contact a mail service.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../docs'),site='https://disc-test.org/';
const {order}=require('../src/career-test/model')();
const config=require('../site.config.json'),langs=process.env.LANGS?.split(',')||config.languages;
const rel=l=>l==='en'?'':l+'/';
const slugs=['',...require('../src/career-test/guide.ru.json').articles.map(a=>a.slug+'/')];
const html=s=>fs.readFileSync(path.join(root,s,'index.html'),'utf8');
const texts=l=>require('../src/locales/'+l+'.json').content;
const titleSet=new Set(),short=[];
for(const l of langs){
 const c=texts(l),t=c.careerTest,base=rel(l)+'career-test/';
 const sitemap=fs.readFileSync(path.join(root,'sitemap-'+l+'.xml'),'utf8');
 assert.equal(t.options.length,5);assert.equal(new Set(t.options).size,5);
 assert.equal(new Set(order.map(([k,i])=>t.groups[k].items[i])).size,30);
 assert.equal(new Set(Object.values(t.pairs).flatMap(v=>v.slice(1,4).map(r=>r[0]))).size,45,l+' duplicate careers');
 assert.equal(t.report.samples.length,3);
 const catalog=html(rel(l)+'tests/'),services=html(rel(l)+'services/');
 assert.ok(catalog.includes('data-goal="tests-career"') && catalog.includes('href="../career-test/pdf/"'),l);
 const card=services.match(/<section class="service">[\s\S]*?<\/section>/g).find(s=>s.includes('href="../career-test/report/"'));
 assert.ok(card && card.includes('href="../career-test/"') && card.includes('class="price"'),l);
 assert.ok(html(rel(l)+'how-reports-are-made/').includes('href="../career-test/report/"'),l);
 assert(!fs.existsSync(path.join(root,'pdf/career-test-'+l+'.pdf')));
 if(process.env.PRIVATE_PDF) assert.equal(fs.statSync(path.join(__dirname,'../src/assets/pdf/career-test-'+l+'.pdf')).size,require('../src/paper-files.json')['career-test-'+l+'.pdf'].size);
 for(const sub of slugs){
  const u=base+sub,s=html(u),url=site+u;
  assert.ok(s.includes('rel="canonical" href="'+url+'"'),url);
  assert.ok(sitemap.includes('<loc>'+url+'</loc>'),url);
  const links=[...s.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>m[2]);
  for(const other of langs)assert(links.includes(site+rel(other)+'career-test/'+sub),url+' '+other);
  assert(!/name="robots"[^>]+noindex/.test(s));
  assert.equal((s.replace(/<script[\s\S]*?<\/script>/g,'').match(/<h1[\s>]/g)||[]).length,1,url);
  const head=s.match(/<title>(.+?)<\/title>/)[1],desc=s.match(/<meta name="description" content="(.+?)"/)[1];
  assert(head.length>5 && desc.length>12 && !titleSet.has(l+' '+head),url+' '+head);
  titleSet.add(l+' '+head);
  if(desc.length>195 || head.length>84 || desc.length<38)short.push([l,sub,head.length,desc.length]);
  const structured=[...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>JSON.parse(m[1]));
  assert(structured.some(o=>o['@type']==='BreadcrumbList'),url);
  if(sub==='faq/')assert(structured.some(o=>o['@type']==='FAQPage'));
  if(!sub)assert(structured.some(o=>o['@type']==='WebApplication'));
  if(!sub||sub==='pdf/')assert(s.includes('webvisor:false,clickmap:false'));
  if(l!=='ru')assert(!/\p{Script=Cyrillic}/u.test(head+desc+JSON.stringify(t)),url);
  assert(!/\{\{[\w]+\}\}|__CAREER/.test(s),url);
 }
}
console.log('SEO',titleSet.size,'career pages, canonical, reciprocal alternates, sitemap, breadcrumbs and schema OK. Review lengths:',JSON.stringify(short));
async function run(){
 const browser=await require('playwright').chromium.launch();
 const shots=process.env.CAREER_MENU_SHOTS;
 try{
 for(const lang of langs){
  const c=texts(lang),t=c.careerTest,home=site+rel(lang),url=home+'career-test/', errors=[],sent=[];
  const page=await browser.newPage({viewport:{width:390,height:850},reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(5200);
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(l=>{localStorage.setItem('disc.consent','"noted"');localStorage.setItem('disc.lang',JSON.stringify(l))},lang);
  await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url()),f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    if(u.origin+'/'===site && req.method()==='GET' && f.startsWith(root+path.sep) && fs.existsSync(f))return r.fulfill({path:f});
    if(/^api[12]?\.disc-test\.org$/.test(u.hostname)){
      const headers={'access-control-allow-origin':'*'};
      if(req.method()==='POST' && ['/pay/career/order','/'].includes(u.pathname))sent.push(JSON.parse(req.postData()));
      return r.fulfill({headers,json:u.pathname==='/pay/offer'?{ok:true,offer:true,careerReport:true,careerReportIntl:true,minutes:120,prices:{[c.services.currency]:{regular:23,offer:13}}}:u.pathname==='/pay/career/order'?{ok:false,error:'pending'}:{ok:true}});
    }
    return r.abort();
  });
  const click=sel=>page.locator(sel).click();
  const fit=async label=>{
   const dx=await page.evaluate(async()=>{await document.fonts.ready;return Math.max(document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('dialog[open]'),e=>e.scrollWidth-e.clientWidth))});
   assert(dx<=1,[lang,label,dx].join('/'));
  };
  const shot=async label=>{if(shots)await page.screenshot({path:path.join(shots,lang+'-'+label+'.png')})};
  await page.goto(home);
  assert.equal(await page.locator('.ct-menu a').count(),16);
  for(const width of [320,390,640,641,741,768,1024,1280]){
   await page.setViewportSize({width,height:870});
   if(!await page.locator('.nav-library').evaluate(el=>el.open))await page.locator('.nav-library>summary').click();
   if(await page.locator('.nav-materials').isVisible())await page.locator('.nav-materials').click();
   await click('.ct-menu summary');await fit('menu'+width);
   const b=await page.locator('.ct-menu .navdrop').boundingBox();
   assert(b.x>=-1 && b.x+b.width<=width+1,lang+' clipped nav '+width);
   await page.keyboard.press('Escape');
  }
  await click('[data-goal=home-career]');await page.waitForURL(url);await fit('landing');await shot('desktop');
  await page.setViewportSize({width:360,height:800});
  await fit('mobile');await shot('phone');await click('#ct-start');
  for(const [i,[k,j]] of order.entries()){
    assert.equal(await page.locator('#ct-item').textContent(),t.groups[k].items[j]);
    if(i===2){await fit('question');await shot('question')}
    const n=k==='I'?4:k==='A'?3:1;
    await page.locator('.ct-choice').nth(n).evaluate(b=>b.click());
  }
  await click('#esSkip');
  await fit('results');await shot('result');
  assert.deepEqual(await page.locator('.ct-roles strong').allTextContents(),t.pairs.IA.slice(1,4).map(r=>r[0]));
  assert.equal(await page.locator('#ct-bf').getAttribute('href'),'../big-five/#from-career');
  await click('#ct-preview');
  for(let i=0;i<3;i++){await fit('preview');await page.locator('#ct-page').evaluate(img=>img.decode());await click('#ct-next-page')}
  await page.keyboard.press('Escape');
  await click('#ct-buy'); await fit('order');await page.locator('#ct-order img').evaluate(img=>img.decode());await shot('order');
  await page.fill('#ct-name',t.checkout.t50);
  for(const id of ['#ct-email','#ct-email-again'])await page.fill(id,'reader@example.invalid');
  await page.check('#ct-consent');await click('#ct-submit');
  await page.locator('#ct-problem').filter({hasText:t.checkout.t15}).waitFor();
  assert(sent.some(x=>x.lang===lang&&x.price===13&&x.code.includes('.IA.')&&x.consent===true),lang);
  for(const sub of slugs.slice(1)){
    await page.goto(url+sub);await fit(sub);
    const copy=await page.locator('.cg-guide').innerText();
    if(lang!=='ru')assert(!/\p{Script=Cyrillic}/u.test(copy),lang+' '+sub);
    if(sub==='pdf/'){
      assert(!await page.locator('#pmNl').isChecked());
      await page.fill('#pmEm','reader@example.invalid');await page.selectOption('#pmRole','coach');
      await page.check('#pmPd');await click('#pmSend');await page.locator('#pmStatus.ok').waitFor();
      assert(sent.some(x=>x.lang===lang&&x.product==='career'&&!x.subscribe));
    }
  }
  assert.deepEqual(errors,[]);await page.close();console.log(lang,'menu, 30 answers, profile, preview, checkout, 15 articles, blank OK');
 }
 } finally{await browser.close()}
}
if(process.argv.includes('--browser'))run().catch(e=>{console.error(e);process.exitCode=1});
