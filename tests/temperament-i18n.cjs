'use strict';
// Run after build. Pass --browser to exercise the questionnaires without contacting any real services.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const cfg=require('../site.config.json'),bf=require('../src/bigfive')();
const slugs=['',...require('../src/temperament/guide.ru.json').articles.map(a=>a.slug+'/')];
const root=path.resolve(__dirname,'../docs'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const langPath=l=>l===cfg.defaultLang?'':l+'/';
const base=cfg.siteUrl.replace(/\/+$/,'')+'/';
const langs=cfg.languages;
const titles=new Set(),descriptions=new Set(),urls=new Set();
for(const l of langs){
  const prefix=langPath(l), map=read('sitemap-'+l+'.xml');
  for(const slug of slugs){
    const sub='temperament/'+slug,url=base+prefix+sub,h=read(prefix+sub+'index.html');
    const page=h.replaceAll('Русский','').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
    assert.equal((page.match(/<h1\b/g)||[]).length,1,url);
    assert.ok(!page.includes('undefined')&&!/\{\{|\{\w+\}/.test(page),url);
    if(l!=='ru')assert.ok(!/[А-Яа-яЁё]/.test(page),url+' foreign text '+page.match(/.{0,22}[А-Яа-яЁё].{0,30}/)?.[0]);
    const title=h.match(/<title>(.+?)<\/title>/)[1],desc=h.match(/name="description" content="([^"]+)"/)[1];
    assert.ok(title&&desc&&!titles.has(title)&&!descriptions.has(desc),url+' duplicate metadata '+title);
    titles.add(title);descriptions.add(desc);urls.add(url);
    assert.ok(h.includes('rel="canonical" href="'+url+'"') && h.includes('name="robots" content="index, follow') && h.includes('property="og:url" content="'+url+'"'),url);
    const row=map.split('\n').find(x=>x.includes('<loc>'+url+'</loc>'));
    assert.ok(row,url);
    for(const k of [...langs,'x-default']){
      for(const hl of [cfg.hreflang?.[k]||k].flat()){
        const alt='hreflang="'+hl+'" href="'+base+langPath(k==='x-default'?cfg.defaultLang:k)+sub+'"';
        assert.ok(h.includes(alt)&&row.includes(alt),url+' '+alt);
      }
    }
    const ld=JSON.parse(h.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(ld[0].url,url);
    assert.equal(ld[0]['@type'],slug===''?'WebApplication':slug==='pdf/'?'WebPage':'Article');
    const crumbs=ld.find(x=>x['@type']==='BreadcrumbList').itemListElement;
    assert.equal(crumbs.at(-1).item,url);
    assert.equal(crumbs.at(-2).item,base+prefix+(slug?'temperament/':'tests/'));
    if(slug==='faq/')assert.equal(ld.find(x=>x['@type']==='FAQPage').mainEntity.length,(page.match(/class="tp-answer"/g)||[]).length);
    if(slug==='pdf/')assert.ok(page.includes('id="pmForm"')&&!page.includes('tp-worksheet')&&!page.includes('.pdf"'),url);
  }
  assert.ok(read(prefix+'index.html').includes('data-goal="home-temperament"'));
  assert.ok(read(prefix+'tests/index.html').includes('data-goal="tests-temperament"'));
}
console.log('SEO OK',urls.size,'URLs, metadata, canonical, hreflang, sitemap, JSON-LD');
async function browserRun(){
  const {chromium}=require('playwright'),browser=await chromium.launch();
  const origin='http://127.0.0.1:49142/', errors=[];
  try {
    for(const lang of langs){
      const prefix=langPath(lang),start=origin+prefix, t=start+'temperament/',b=start+'big-five/';
      const page=await browser.newPage({viewport:{width:360,height:800},reducedMotion:'reduce',serviceWorkers:'block'});
      page.on('pageerror',err=>errors.push([lang,err.message]));
      page.setDefaultTimeout(4500);
      await page.route('**/*',r=>{
        const url=new URL(r.request().url()), p=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
        if(url.href.startsWith(origin)&&p.startsWith(root+path.sep)&&fs.existsSync(p)&&r.request().method()==='GET')return r.fulfill({path:p});
        return r.abort();
      });
      await page.addInitScript(lang=>{localStorage.setItem('disc.consent','"noted"');localStorage.setItem('disc.lang',JSON.stringify(lang))},lang);
      const fit=async name=>{
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(overflow>1) errors.push([lang,name,overflow]);
      };
      await page.goto(start);
      const card=page.locator('[data-goal="home-temperament"]');
      assert.equal(await card.evaluate(a=>a.href),t);
      await card.click();await page.waitForURL(t);await fit('home');
      const menu=page.locator('.tp-menu');
      assert.equal(await menu.locator('a').count(),14);
      await menu.locator('summary').click();
      for(const w of [320,390,641,720,768,920,1280]){
        await page.setViewportSize({width:w,height:812});
        const a=await menu.locator('.navdrop').boundingBox();
        if(!a||a.x< -1||a.x+a.width>w+1)errors.push([lang,'menu',w,a?.x,a?.width]);
      }
      await page.keyboard.press('Escape');
      await page.setViewportSize({width:360,height:800});
      await page.locator('#tp-actions .btn').click();
      const answered=new Set(),items=require('../src/locales/'+lang+'.json').content.bigfive.items;
      const normalize=x=>x.replace(/[\s\u200e\u200f\u061c]/g,'');
      for(let i=0;i<10;i++){
        const visible=await page.locator('.tp-test .bf-item').evaluateAll(rows=>rows.map(li=>{
          const id=+li.querySelector('input').name.slice(2);
          li.querySelectorAll('input')[id%5].click();
          return [id,li.querySelector('.bf-q').textContent];
        }));
        assert.equal(visible.length,10,lang+' step '+i);
        for(const [id,q] of visible){
          assert.equal(/^(EN|AS|VO|WI)/.test(bf.ORDER[id]),i<4);
          assert.ok(normalize(q).endsWith(normalize(items[bf.ORDER[id]])),lang+' '+q);
          answered.add(id);
        }
        await fit('questions');
        await page.locator('#tp-forward').click();
        if(i===3){
          assert.equal(answered.size,40);await page.locator('#tp-heading').waitFor();
          await page.locator('#tp-about').click();
          assert.equal(await page.locator('#tp-details strong').count(),4);
          assert.match(await page.locator('#tp-cap').innerText(),/60/);
          for(const w of [320,390,1280]){
            await page.setViewportSize({width:w,height:844});await fit('result '+w);
            if(w===390&&process.env.SHOTS)await page.screenshot({fullPage:true,path:path.join(process.env.SHOTS,lang+'.png')});
          }
          await page.setViewportSize({width:360,height:800});
          await page.locator('#tp-next').click();await page.waitForURL(b+'#temperament');
          await page.locator('.tp-test .bf-q').first().waitFor();
          assert.match(await page.locator('.tp-test .bf-q').first().innerText(),/^41\./);
        }
      }
      assert.equal(answered.size,100);
      await page.locator('#bfTitle').waitFor();
      await page.goto(t+'pdf/');
      await page.locator('#pmForm').waitFor();await fit('form');
      assert.equal(await page.locator('#pmNl').isChecked(),false);
      await page.close();console.log(lang,'40 + 60 OK');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
if(process.argv.includes('--browser'))browserRun().catch(e=>{console.error(e);process.exitCode=1});
