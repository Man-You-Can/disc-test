'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright-core'),langs=require('../site.config.json').languages;
const root=process.env.F360_DOCS||path.resolve(__dirname,'../docs'),out=process.env.F360_PROOF;
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
(async()=>{
 const browser=await pw[engine].launch({executablePath:engine==='webkit'?process.env.WEBKIT_PATH:process.env.CHROME_PATH});
 try{
 for(const lang of langs){
  const prefix=(lang==='en'?'/':'/'+lang+'/')+'360-feedback/';
  const base='https://disc-test.org'+prefix,errors=[];
  const page=await browser.newPage();
  page.setDefaultTimeout(4500);page.on('dialog',d=>d.accept());
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.href==='https://api.disc-test.org/pay/feedback360/v1/measure'){
      const req=r.request();
      const headers={'access-control-allow-origin':'https://disc-test.org','access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'};
      if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
      assert.equal(req.method(),'POST');
      assert(!req.headers().cookie&&!req.headers().referer);
      const event=req.postDataJSON();
      assert.deepEqual(Object.keys(event).sort(),['action','lang','scope']);
      assert(['landing','self_start','self_complete'].includes(event.action));
      assert(langs.includes(event.lang)&&/^[a-f0-9-]{36}$/.test(event.scope));
      return r.fulfill({status:200,headers,json:{ok:true}});
    }
    if(url.hostname!=='disc-test.org'){errors.push(url.hostname);return r.abort()}
    const f=path.join(root,url.pathname,url.pathname.endsWith('/')?'index.html':'');
    if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
    await r.fulfill({path:f});
  });
  const click=id=>page.locator('[data-action="'+id+'"]').click({timeout:4000});
  const fit=async loc=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+' '+loc);
  for(const w of [320,390,768,1280]){
    await page.setViewportSize({width:w,height:820});
    for(const s of ['','example/','start/']){
      await page.goto(base+s);await fit(w+s);
      if(!s){
        await page.locator('#audience button').last().click();
        assert(await page.locator('#for-company a.btn').isVisible());
        await fit('business '+w);await page.locator('#audience button').first().click();
      }
      if(out&&['ru','de','ar','ja'].includes(lang)&&[390,1280].includes(w)&&!s)await page.screenshot({path:path.join(out,engine+'-'+lang+'-'+w+'.png')});
    }
  }
  await page.setViewportSize({width:375,height:820});
  await click('begin');
  await fit('question');
  await page.evaluate(()=>{for(let i=0;i<24;i++)document.querySelector('[data-action=a3]').click()});
  await page.waitForSelector('[data-action=finish]');
  await fit('self');
  await click('back');await click('a1');
  await click('remove');await page.selectOption('#form','manager');await click('begin');
  await page.locator('[data-action=a5]').press('Enter');await page.reload();
  const next=lang==='ar'?'de':'ar';
  for(const l of [next,lang]){
    await page.locator('#language summary').click();
    await page.locator('#language a[data-lang="'+l+'"]').click();
    await page.waitForURL('**'+(l==='en'?'':'/'+l)+'/360-feedback/start/');
    await page.locator('.stat').waitFor();
    assert.match(await page.locator('.stat').innerText(),/2 \/ 36/);
    assert.equal(await page.locator('html').getAttribute('dir'),l==='ar'?'rtl':'ltr');
  }
  await click('back');await click('a4');
  await page.addStyleTag({content:'html, body {font-size:200%!important}'});
  await fit('zoom');
  await page.reload();
  assert.match(await page.locator('.stat').innerText(),/2 \/ 36/);
  await page.evaluate(()=>{for(let i=1;i<36;i++)document.querySelector('[data-action=a2]').click()});
  await page.waitForSelector('[data-action=finish]');
  await fit('manager');
  const saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('f360.guest')));
  assert.equal(saved.answers.length,36);assert.equal(saved.answers[0].value,5);
  assert.deepEqual(errors,[]);
  console.log(engine,lang,'OK');
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
