'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../docs'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const lang=require('../src/locales/ru.json');
const entries=require('../src/career-test/guide')(lang).menu('Пройти тест');
const site='https://disc-test.org',home=site+'/ru/',test=home+'career-test/';
const sitemap=read('sitemap-ru.xml'), titles=new Set();
assert.equal(entries.length,16);
for (const [,sub,label] of entries) {
  const html=read('ru/'+sub+'index.html');
  assert.match(html,/class="navmenu ct-menu"><summary class="cur"><span class="nav-mark"><svg class="nav-icon nav-i-job".*?<\/svg><\/span>Профориентация/);
  const links=html.split('class="navmenu ct-menu"')[1].split('</details>')[0];
  assert.equal((links.match(/<a /g)||[]).length,entries.length);
  assert.ok(links.includes('aria-current="page">'+label+'</a>'),sub);
  assert.equal(links.split('aria-current=').length,2);
  assert.ok(html.includes('rel="canonical" href="'+home+sub+'"'));
  assert.ok(sitemap.includes('<loc>'+home+sub+'</loc>'));
  const title=html.match(/<title>(.+?)<\/title>/)[1];
  assert.ok(!titles.has(title));titles.add(title);
  if(sub!=='career-test/') assert.ok(html.includes('data-goal="career-article-start"'));
}
assert.ok(read('index.html').includes('class="navmenu ct-menu"'));
assert.ok(!fs.existsSync(path.join(root,'pdf/career-test-ru.pdf')));
assert.ok(read('ru/tests/index.html').includes('href="../career-test/pdf/"'));
assert.ok(read('ru/career-test/pdf/index.html').includes('webvisor:false,clickmap:false'));
console.log('Career menu, article links, Russian metadata and questionnaire form OK');
async function run(){
 const browser=await require('playwright').chromium.launch();
 const shots=process.env.CAREER_MENU_SHOTS;
 try{
  const page=await browser.newPage({viewport:{width:1280,height:940},serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  const errors=[], requests=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>{localStorage.setItem('disc.consent','"noted"');localStorage.setItem('disc.lang','"ru"')});
  await page.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url());
    const p=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(url.origin===site && req.method()==='GET' && p.startsWith(root+path.sep) && fs.existsSync(p))return r.fulfill({path:p});
    if(/^api[12]?\.disc-test\.org$/.test(url.hostname)){
      const headers={'access-control-allow-origin':'*'};
      if(req.method()==='POST' && ['/', '/paper/download'].includes(url.pathname)){
        const body=JSON.parse(req.postData());
        if (body.product==='career'){
          requests.push(body);
          if(url.pathname==='/paper/download')return r.fulfill({contentType:'application/pdf',headers,body:Buffer.from('%PDF-1.4')});
        }
      }
      return r.fulfill({headers,json:{ok:true}});
    }
    return r.abort();
  });
  const click=sel=>page.locator(sel).click();
  const menu=page.locator('details.ct-menu'),toggle=menu.locator('summary'),box=menu.locator('.navdrop');
  async function openTopic(){
    if(!await page.locator('.nav-library').evaluate(el=>el.open))await page.locator('.nav-library>summary').click();
    if(await page.locator('.nav-materials').isVisible())await page.locator('.nav-materials').click();
    await toggle.click();
  }
  async function fit(width,id){
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow '+width);
    if(await box.isVisible()){
      const r=await box.boundingBox();
      assert.ok(r.x>=0 && r.x+r.width<=width+1,id+' '+width+' '+JSON.stringify(r));
    }
  }
  for(const [sub,widths] of [['',[320,360,390,540,640,641,670,700,740,741,768,820,980,1280]],['career-test/',[320,641,740,768,820,1024,1280]],['career-test/research/',[320,641,740,768,1024,1280]]]){
    await page.goto(home+sub);
    for(const width of widths){
      await page.setViewportSize({width,height:width<600?844:1060});
      // Let responsive navigation finish handling matchMedia changes before opening the topic.
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      await openTopic();
      await box.waitFor();
      await fit(width,sub);
      assert.equal(await menu.locator('a').first().innerText(),'Пройти тест');
      if(shots && sub==='' && [390,1280].includes(width)) {
        await page.mouse.move(3,3);
        await page.screenshot({path:path.join(shots,'menu-'+width+'.png')});
        await page.emulateMedia({colorScheme:'dark'});
        await page.screenshot({path:path.join(shots,'menu-dark-'+width+'.png')});
        await page.emulateMedia({colorScheme:'light'});
      }
      await page.keyboard.press('Escape');
      assert.ok(!await box.isVisible());
    }
  }
  await openTopic();
  await page.locator('.navmenu summary').filter({hasText:'Большая пятёрка'}).click();
  assert.ok(!await box.isVisible());
  await openTopic();
  await page.mouse.click(10,10);
  assert.ok(!await box.isVisible());
  await click('.nav-library>summary');await toggle.focus();await page.keyboard.press('Enter');await box.waitFor();
  await menu.locator('a').first().click();await page.waitForURL(test);
  await click('#ct-start');
  await page.locator('.ct-choice').first().click();
  const stored=()=>page.evaluate(()=>localStorage.getItem('disc.career.interests.v2'));
  const prior=await stored();
  assert.equal(prior,'[0]');
  await click('#ct-pause');
  await page.setViewportSize({width:360,height:800});
  for(const [,sub,label] of entries.slice(1)){
    await openTopic();
    await menu.getByRole('link',{name:label,exact:true}).click();
    await page.waitForURL(home+sub);
    await fit(360,label);
    assert.equal(await menu.locator('[aria-current]').textContent(),label);
    if (sub.endsWith('/interests/'))assert.equal(await page.locator('.cg-grid a').count(),6);
    if (sub.endsWith('/faq/'))assert.ok(await page.locator('.cg-guide details').count()>=10);
    if (sub.endsWith('/report/'))assert.equal(await page.locator('.cg-pages img').count(),3);
    if (sub.endsWith('/big-five/'))assert.equal(await page.locator('[data-goal=career-guide-bf]').getAttribute('href'),'../../big-five/');
  }
  await click('[data-goal=career-article-start]');
  await page.waitForURL(test);
  assert.equal(await stored(),prior);
  await click('.ct-groups a[href="research/"]');
  await page.waitForURL(test+'research/');
  assert.equal(await page.locator('.cg-roles li').count(),5);
  if(shots) {
    await page.setViewportSize({width:1180,height:920});
    for(const sub of ['research','interests','pdf','report']){
      await page.goto(test+sub+'/');
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:path.join(shots,sub+'.png')});
    }
  }
  await page.goto(test+'pdf/');
  assert.ok(!await page.locator('#pmNl').isChecked());
  await page.fill('#pmEm','sample@example.invalid');
  await page.selectOption('#pmRole','coach');
  await page.check('#pmPd');
  await click('#pmSend');
  await page.locator('#pmStatus.ok').waitFor();
  assert.equal(requests[0].subscribe,false);
  assert.equal(requests[0].action,'paperMail');
  await page.goto(test+'pdf/#t=0.'+'A'.repeat(43));
  await page.locator('#pmGet').waitFor();
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:5000}),click('#pmGet')]);
  assert.equal(file.suggestedFilename(),'career-test-ru.pdf');
  assert.equal(requests[1].confirm,false);
  assert.equal(await stored(),prior);
  assert.deepEqual(errors,[]);
  console.log('Career menu on desktop and mobile, keyboard, 15 pages, saved progress, PDF request and link OK');
 } finally {await browser.close()}
}
if(process.argv.includes('--browser'))run().catch(e=>{console.error(e);process.exitCode=1});
