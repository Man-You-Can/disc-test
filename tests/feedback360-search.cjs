'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {languages,siteUrl}=require('../site.config.json'),{publicKinds,text}=require('../src/feedback360/search');
const engine=process.argv.includes('--webkit')?'webkit':'chromium',web=process.argv.includes('--online');
const root=path.join(__dirname,'../docs');
(async()=>{
 const b=await require('playwright-core')[engine].launch({executablePath:engine==='webkit'?process.env.WEBKIT_PATH:process.env.CHROME_PATH});
 try{
 for(const lang of languages){
 const prefix=(lang==='en'?'/':'/'+lang+'/'),base=prefix+'360-feedback/';
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:engine==='webkit'?1280:375,height:820}});
 const p=await c.newPage(),errors=[],tracking=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(web?16000:5400);
 await c.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin===siteUrl&&r.request().method()==='GET'){
    if(web)return r.continue();
    const f=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
    return fs.existsSync(f)?r.fulfill({path:f}):r.abort();
  }
  if(!web&&u.pathname==='/pay/feedback360/v1/measure'){
    if(r.request().method()==='POST')tracking.push(r.request().postDataJSON());
    return r.fulfill({headers:{'access-control-allow-origin':siteUrl,'access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'},json:{ok:true}});
  }
  if(u.pathname.endsWith('/measure'))errors.push('unexpected measurement');
  return r.abort();
 });
 const titles=new Set(),descs=new Set(),map=fs.readFileSync(path.join(root,'sitemap-'+lang+'.xml'),'utf8');
 for(const k of publicKinds){
  const url=siteUrl+base+(k?k+'/':'');
  if(!k){
   await p.goto(siteUrl+prefix);
   await p.click('.nav-catalog > summary');
   await p.click('.nav-list a:has(.nav-i-circle)');
   await p.waitForURL(url);
  }else{
   await p.click('.nav-library > summary');
   if(p.viewportSize().width<1100)await p.click('.nav-materials');
   await p.click('.f360-menu > summary');
   await p.click('.f360-menu a[href$="/360-feedback/'+k+'/"]');
   await p.waitForURL(url);
  }
  await p.waitForLoadState('load');
  const data=await p.evaluate(async()=>{
    await document.fonts.ready;
    const one=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
    return {title:document.title,desc:one('[name=description]').content,canonical:one('[rel=canonical]').href,alt:all('link[hreflang]').map(a=>a.href),
      ld:JSON.parse(one('[type="application/ld+json"]').textContent)['@graph'],og:one('[property="og:image"]').content,h:one('h1').innerText,
      overflow:document.documentElement.scrollWidth-innerWidth,wrong:/undefined|\[object Object\]/.test(document.querySelector('main').textContent)};
  });
  assert.equal(data.canonical,url);assert(map.includes('<loc>'+url+'</loc>'));
  assert.equal(data.ld[1].url,url);assert.equal(data.ld[0].itemListElement.at(-1).item,url);
  assert.equal(new Set(data.alt).size,13);assert.equal(data.wrong,false,lang+' '+k);
  assert(data.overflow<=1,lang+' '+k+' overflow '+data.overflow);
  assert.equal(data.h,text[lang][k||'title']);assert(fs.existsSync(path.join(root,new URL(data.og).pathname)));
  if(k==='questions')assert.equal(await p.locator('.pair360').count(),36);
  titles.add(data.title);descs.add(data.desc);
  if(lang==='ru'&&k==='method'&&process.env.SEARCH_SHOTS){
   await p.screenshot({path:process.env.SEARCH_SHOTS+'/'+engine+'-method.png'});
   await p.click('.nav-library > summary');
   if(p.viewportSize().width<1100)await p.click('.nav-materials');
   await p.click('.f360-menu > summary');
   await p.screenshot({path:process.env.SEARCH_SHOTS+'/'+engine+'-menu.png'});await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  }
 }
 assert.equal(titles.size,5);assert.equal(descs.size,5);assert.equal(tracking.length,0);
 if(!web){
  await p.goto(siteUrl+base+'method/?utm_source=chatgpt.com&test=nope');
  const measured=()=>p.waitForResponse(r=>r.url().endsWith('/measure')&&r.request().method()==='POST');
  await Promise.all([measured(),p.check('#allow360')]);
  assert.equal(tracking[0].origin,'chatgpt');assert.equal(tracking[0].action,'method');
  assert.deepEqual(Object.keys(tracking[0]).sort(),['action','lang','origin','scope']);
  await p.uncheck('#allow360');await p.reload();assert.equal(tracking.length,1);
 }
 assert.deepEqual(errors,[]);await c.close();console.log(engine,lang,'5 pages, two menus, metadata, fit OK');
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
