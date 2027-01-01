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
    if(slug==='pdf/')assert.ok(page.includes('id="pmForm"')&&!page.includes('tp-worksheet')&&!/<a\b[^>]*href="(?!\/loyalty-ui\/)[^"]*\.pdf"/i.test(page),url);
  }
  assert.ok(read(prefix+'index.html').includes('data-goal="home-temperament"'));
  const catalog=read(prefix+'tests/index.html'), locale=require('../src/locales/'+l+'.json').content;
  const tp=locale.temperament||require('../src/temperament/lang/'+l+'.json');
  const scope=locale.consentDoc.paperForm.split(/[.。]/)[0];
  const about=read(prefix+'about/index.html').split('<div class="df-products">')[1].split('</section>')[0];
  const items=JSON.parse(catalog.match(/<script type="application\/ld\+json">([^<]*"@type":"ItemList"[^<]*)<\/script>/)[1]);
  const list=[items].flat().find(x=>x['@type']==='ItemList');
  assert.equal(list.itemListElement.length,11,l);
  const links=[...about.matchAll(/class="df-product" href="([^"]+)"/g)].map(m=>new URL(m[1],base+prefix+'about/').href);
  assert.deepEqual(links.sort(),list.itemListElement.map(item=>item.url).sort(),l+' About links');
  for(const path of ['iq-pilot/','emotional-intelligence/'])
    assert.ok(list.itemListElement.some(x=>x.url===base+prefix+path),l+path);
  for(const [key,slug] of [['disc',''],['temperament','temperament/'],['bigfive','big-five/'],['career','career-test/'],['attachment','attachment/']]){
    assert.ok(catalog.includes('data-goal="tests-'+key+'"'),l+key);
    assert.ok(catalog.includes('href="../'+slug+'pdf/"'),l+slug);
    const name=key==='temperament'?tp.name:key==='career'?locale.careerTest.name:key==='attachment'?require('../src/attachment/lang/'+l+'.json').names[1]:locale.tests.items.find(x=>x.test===key).name;
    assert.equal(list.itemListElement.find(x=>x.name===name)?.url,base+prefix+slug,l+slug);
    for(const html of [about,...['services','faq'].map(sub=>read(prefix+sub+'/index.html').split('<section class="free-tests">')[1].split('</section>')[0])])
      assert.ok(html.includes('href="../'+slug+'"'),l+slug);
  }
  for(const sub of ['consent','privacy'])assert.ok(read(prefix+sub+'/index.html').includes(scope),l+sub);
  assert.ok(read(prefix+'privacy/index.html').includes(tp.name),l+' privacy');
  const faq=locale.bigfive.articles.find(x=>x.slug==='mbti').faq;
  assert.ok(read(prefix+'big-five/mbti/index.html').includes(faq[1].a.slice(0,20)),l+' mbti');
}
console.log('SEO OK',urls.size,'URLs, metadata, canonical, hreflang, sitemap, JSON-LD');
async function checkProfiles(page,lang,url,fit){
  const copy=require('../src/locales/'+lang+'.json');
  require('../src/temperament/build').prepare(copy);
  const {profiles,texts,aspectCopy}=require('../src/typo')(copy).content.temperament;
  assert.equal(new Set(Object.values(profiles).map(p=>p[1])).size,9,lang);
  await page.setViewportSize({width:320,height:800});
  async function showAnswers(sums){
    const answers=bf.ORDER.map(id=>{
      const k=id.slice(0,2),i=+id.slice(2);
      if(!sums[k])return 0;
      const score=Math.floor(sums[k]/10)+(i<=sums[k]%10?1:0);
      return i<=bf.POS[k]?score:6-score;
    }).join('');
    await page.evaluate(a=>localStorage.setItem('disc.temperament.v1',JSON.stringify({v:1,a,done:true})),answers);
  }
  for(const [x,EN,AS] of [['L',31,29],['M',36,32],['H',40,36]]){
    for(const [y,VO,WI] of [['L',32,33],['M',28,28],['H',23,24]]){
      const sums={EN,AS,VO,WI}, profile=profiles[x+y];
      await showAnswers(sums);
      await page.goto(url+'?profile='+x+y+'#result');
      await page.locator('#tp-heading').waitFor();
      assert.equal(await page.locator('#tp-heading').textContent(),profile[0]);
      const middle=x==='M'&&y!=='M'?texts.result11:y==='M'&&x!=='M'?texts.result12:'';
      const reason=middle?(['ja','zh','zh-hant'].includes(lang)?'':' ')+require('../src/result-copy')(lang).middle.replace('{axis}',middle):'';
      assert.equal(await page.locator('#tp-lead').textContent(),profile[1]+reason);
      for(let j=0;j<3;j++){
        await page.locator('.tp-tabs button').nth(j).click();
        assert.equal(await page.locator('#tp-tiptext').textContent(),profile[j+2][2]);
        assert.ok((await page.locator('#tp-cp').textContent()).trim().length>4);
      }
      assert.doesNotMatch(await page.locator('#tp-result').innerText(),/undefined|\{\w+\}/);
      await fit('profile '+x+y);
    }
  }
  // The larger of two very different aspect scores can still be in the middle band.
  // Russian has separate comparisons instead of reusing individual aspect descriptions.
  if(lang!=='ru'){
    for(const [k,n] of Object.entries({AS:33,EN:35,VO:27,WI:29})){
      await showAnswers({AS:24,EN:26,VO:17,WI:19,[k]:n});
      await page.goto(url+'?aspect='+k+'#result');
      await page.locator('#tp-heading').waitFor();
      const selector=['AS','EN'].includes(k)?'#tp-extext':'#tp-sttext';
      assert.equal(await page.locator(selector).textContent(),aspectCopy[k].M,lang+' '+k);
      await fit('middle '+k);
    }
  }
}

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
      await page.addInitScript(lang=>{try{localStorage.setItem('disc.consent','"noted"');localStorage.setItem('disc.lang',JSON.stringify(lang))}catch{}},lang);
      const goals=[];
      await page.exposeFunction('captureGoal',key=>goals.push(key));
      await page.addInitScript(()=>Object.defineProperty(window,'discTrack',{
        configurable:true, get:()=>window.captureGoal, set:()=>{}
      }));
      const steps=()=>goals.filter(k=>/^tp-(?:start|finish|bf-(?:start|finish))$/.test(k));
      const expected=['tp-start','tp-finish','tp-bf-start','tp-bf-finish'];
      const fit=async name=>{
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(overflow>1) errors.push([lang,name,overflow]);
      };
      await page.goto(start+'about/');
      for(const width of [320,768,920,1280]){
        await page.setViewportSize({width,height:810});
        await fit('about '+width);
        await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame)});
        await fit('about ready '+width);
      }
      const section=page.locator('.df-products');
      if(process.env.SHOTS&&['ru','de','ar'].includes(lang))
        await section.screenshot({path:path.join(process.env.SHOTS,'about-'+lang+'.png')});
      await section.locator('a[href="../temperament/"]').click();
      await page.waitForURL(t);
      await page.setViewportSize({width:360,height:800});
      await page.goto(start+'tests/');await fit('tests');
      await page.goto(start);
      const card=page.locator('[data-goal="home-temperament"]');
      assert.equal(await card.evaluate(a=>a.href),t);
      await card.click();await page.waitForURL(t);await fit('home');
      const menu=page.locator('.tp-menu');
      assert.equal(await menu.locator('a').count(),14);
      await page.locator('.nav-library>summary').click();
      await page.locator('.nav-materials').click();
      await menu.locator('summary').click();
      for(const w of [320,390,641,720,768,920,1280]){
        await page.setViewportSize({width:w,height:812});
        const a=await menu.locator('.navdrop').boundingBox();
        if(!a||a.x< -1||a.x+a.width>w+1)errors.push([lang,'menu',w,a?.x,a?.width]);
      }
      await page.keyboard.press('Escape');
      await page.locator('.topbar details[open]').evaluateAll(nodes=>nodes.forEach(node=>node.open=false));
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
        if(i===3||i===9)await page.click('#esSkip');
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
          if(lang!=='ru'){
            const w=require('../src/temperament/lang/'+lang+'.json');
            assert.ok((await page.locator('#tp-next').textContent()).includes(w.continue));
          }
          await page.locator('#tp-next').click();await page.waitForURL(b+'#temperament');
          await page.locator('.tp-test .bf-q').first().waitFor();
          await page.reload();
          if(lang!=='ru')assert.equal(await page.locator('.tp-test .bf-hint').textContent(),require('../src/temperament/lang/'+lang+'.json').counted);
          assert.match(await page.locator('.tp-test .bf-q').first().innerText(),/^41\./);
        }
      }
      assert.equal(answered.size,100);
      await page.locator('#bfTitle').waitFor();
      await page.goto(b+'#temperament');
      await page.locator('#bfTitle').waitFor();
      assert.deepEqual(steps(),expected,lang+' saved result must not count twice');
      await page.goto(t+'pdf/');
      await page.locator('#pmForm').waitFor();await fit('form');
      assert.equal(await page.locator('#pmNl').isChecked(),false);
      await checkProfiles(page,lang,t,fit);
      if(lang==='ru'){
        goals.length=0;
        await page.addInitScript(()=>{
          for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw Error('Storage disabled')}});
        });
        await page.goto(t);
        await page.locator('#tp-actions .btn').click();
        for(let i=0;i<10;i++){
          await page.locator('.tp-test .bf-item').evaluateAll(rows=>rows.forEach((li,j)=>li.querySelectorAll('input')[j%5].click()));
          await page.locator('#tp-forward').click();
          if(i===3||i===9)await page.click('#esSkip');
          if(i===3){
            await page.locator('#tp-next').click();
            await page.locator('.tp-stay').click();
            await page.locator('#tp-next').click();
          }
        }
        await page.locator('#tp-questions h1').waitFor();
        assert.deepEqual(steps(),expected,'same-page continuation counts once');
      }
      await page.close();console.log(lang,'40 + 60, 9 profiles and 27 situations OK');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
if(process.argv.includes('--browser'))browserRun().catch(e=>{console.error(e);process.exitCode=1});
