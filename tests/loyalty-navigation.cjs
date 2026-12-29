'use strict';
// Exercise both public menus. No sessions, analytics or submissions. Stub the unrelated home page counter even in online checks.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {languages,siteUrl}=require('../site.config.json');
const root=path.resolve(__dirname,'../docs');
const engine=process.argv.includes('--webkit')?'webkit':'chromium',live=process.argv.includes('--online');
const shotDir=process.env.MENU_SHOTS;
async function run(browser,lang){
  const t=require('../src/locales/loyalty/'+lang+'.json');
  const home=siteUrl+t.prefix,errors=[];
  const p=await browser.newPage({locale:lang,serviceWorkers:'block',colorScheme:'light'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(live?20000:8000);
  await p.addInitScript(lang=>{
    localStorage.setItem('disc.lang',JSON.stringify(lang));
    localStorage.setItem('disc.consent','"noted"');
  },lang);
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(r.request().method()!=='GET')return r.abort();
    if(/^https:\/\/api[12]?\.disc-test\.org\/stats$/.test(u.href)){
      return r.fulfill({json:{},headers:{'access-control-allow-origin':siteUrl}});
    }
    if(u.origin!==siteUrl)return r.abort();
    if(live)return r.continue();
    const f=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
    return fs.existsSync(f)?r.fulfill({path:f}):r.abort();
  });
  const click=selector=>p.locator(selector).click();
  async function shot(selector,name){
    if(!shotDir||lang!=='ru'||engine!=='chromium')return;
    fs.mkdirSync(shotDir,{recursive:true});
    await p.mouse.move(1,1);
    await p.locator(selector).screenshot({path:path.join(shotDir,name+'.png')});
  }
  async function fit(selector){
    await p.evaluate(()=>document.fonts.ready);
    assert(await p.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.x>=-1&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1;
    }),lang+' '+selector);
  }
  try{
    for(const kind of ['customer','employee']){
      const id=kind+'s',group='.'+id+'-menu',page=home+'business/loyalty/'+id+'/';
      const width=(kind==='customer')===(engine==='chromium')?1280:375;
      await p.setViewportSize({width,height:812});
      assert.equal((await p.goto(home)).status(),200);
      await click('.nav-catalog>summary');
      await fit('.nav-catalog .nav-panel');
      if(width===1280)await shot('.nav-catalog .nav-panel','catalog');
      await click('.nav-list a:has(.nav-i-'+id+')');
      await p.waitForURL(page);
      assert.equal(await p.locator('main h1').textContent(),t[kind].title);
      async function expand(){
        await click('.nav-library>summary');
        if(width===375)await click('.nav-materials');
        if(width===1280&&p.url()===page)await shot('.nav-library .nav-panel','materials');
        await click(group+'>summary');
        await p.locator(group+' .navdrop').waitFor();
        await fit('.nav-library .nav-panel');
        return p.locator(group+' .navdrop a');
      }
      const links=await expand();
      assert.deepEqual(await links.evaluateAll(xs=>xs.map(a=>a.href)),[
        page,home+'loyalty/respond/#demo='+kind,page+'#calculation',
        siteUrl+'/loyalty-ui/'+lang+'-'+kind+'.pdf',page+'#prices'
      ],lang+' '+kind);
      assert.equal(await links.nth(3).evaluate(async a=>{
        const r=await fetch(a.href);
        return r.ok&&new TextDecoder().decode((await r.arrayBuffer()).slice(0,5))==='%PDF-';
      }),true);
      await links.nth(2).click();
      await p.waitForURL(page+'#calculation');
      assert.equal(await p.locator('#calculation h2').first().textContent(),t.how);
      await (await expand()).nth(4).click();
      await p.waitForURL(page+'#prices');
      assert.equal(await p.locator('#prices h2').textContent(),t.sales.priceTitle);
      assert.equal(await p.locator('#prices [data-package]').count(),3);
      await (await expand()).nth(0).click();
      await p.waitForURL(page);
      await (await expand()).nth(1).click();
      await p.locator('#lo-language').waitFor();
      assert.equal(await p.locator('#lo-language').inputValue(),lang);
      assert.equal(await p.title(),t[kind].title);
      assert.equal(await p.locator('.lo-scale label').count(),11);
      assert.deepEqual(errors,[]);
      console.log(engine,lang,kind,width,'catalog, survey, demo, method, sample PDF, price PASS');
    }
  }catch(e){console.error(engine,lang,p.url(),errors);throw e;}
  finally{await p.close();}
}
(async()=>{
  const b=await require('playwright')[engine].launch();
  try{
    const langs=process.env.LANGS?.split(',')||languages;
    for(let i=0;i<langs.length;i+=3)await Promise.all(langs.slice(i,i+3).map(l=>run(b,l)));
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
