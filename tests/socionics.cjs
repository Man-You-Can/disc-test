'use strict';
// node tests/socionics.cjs [--browser [--all]]. No real API, analytics, bank or email requests.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {classifySocionics:classify,pairSides,resolveSocionics,evaluateSocionics:evaluate}=require('../src/socionics/model');
const {profiles}=require('../src/socionics/content'),items=require('../src/socionics/items.json');
const meta=require('../src/socionics').descriptor(),summary=require('../src/result-email/summary');
const docs=path.resolve('docs'),base='https://disc-test.org';
assert.equal(new Set(profiles.map(p=>p.slug)).size,16);
assert.equal(new Set(items.map(a=>a[2])).size,32);
for(let axis=0;axis<4;axis++)for(const d of [1,-1])assert.equal(items.filter(([k,v])=>k===axis&&v===d).length,4);
for(let id=0;id<16;id++){
 const sides=pairSides(id);
 const scores=evaluate(items,items.map(([a,d])=>4*Number(sides[a]===(d===1?1:0))));
 assert.deepEqual(classify(scores),{sides,id,ids:[id]});
 assert.equal(summary(meta,scores).title,meta.names[id]);
 assert(fs.existsSync('docs/ru/socionics/types/'+profiles[id].slug+'/index.html'));
}
assert.equal(classify([13,19,19,17]).id,7);
assert.equal(resolveSocionics([16,16,16,16],[1,1,1]),null);
for(let id=0;id<16;id++)for(let mask=0;mask<16;mask++){
 const sides=pairSides(id);
 const sums=sides.map((v,i)=>mask&(1<<i)?16:v?17:15);
 const scores=resolveSocionics(sums,sides);
 assert.deepEqual(scores.slice(0,4),sums);
 assert.equal(classify(scores).id,id);
 assert.equal(summary(meta,scores).title,meta.names[id]);
 assert.equal(summary(meta,scores).labels.length,4);
}
for(const bad of [[1,2,3,4,0],[16,2,3,4,1],[16,16,16,16,16],[1,2,3],[1,2,3,33],[1,-1,2,3],[16.4,1,2,3]]){assert.throws(()=>classify(bad));assert.equal(summary(meta,bad),null)}
assert.throws(()=>evaluate(items,Array(32).fill(null)));
console.log('16 profiles, boundaries, email summaries, sample links OK');
const cfg=require('../site.config.json'),copy=require('../src/socionics/copy');
const root=l=>l===cfg.defaultLang?'/':'/'+l+'/';
const slugs=['','method/','types/',...profiles.map(p=>'types/'+p.slug+'/')];
for(const l of cfg.languages){
 const rows=copy.get(l),d=require('../src/socionics').descriptor(l),url=root(l)+'socionics/';
 const read=sub=>fs.readFileSync(path.join(docs,sub,'index.html'),'utf8');
 const sitemap=fs.readFileSync(path.join(docs,'sitemap-'+l+'.xml'),'utf8');
 assert.equal(new Set(l==='ru'?items.map(i=>i[2]):rows.questions).size,32);
 assert.deepEqual(rows.profiles.map(p=>p.slug),profiles.map(p=>p.slug));
 for(const slug of slugs){
   const page=read(url+slug);
   assert(page.includes('rel="canonical" href="'+base+url+slug+'"'),l+slug);
   assert(sitemap.includes('<loc>'+base+url+slug+'</loc>'),l+slug);
   for(const to of cfg.languages)assert(page.includes('href="'+base+root(to)+'socionics/'+slug+'"'),l+' to '+to+slug);
   if(l!=='ru')assert(!/[а-яА-Я]|undefined|NaN/.test(page.match(/<article class="sc">([\s\S]*?)<\/article>/)[1]),l+slug);
 }
 for(let id=0;id<16;id++)assert.equal(summary(d,pairSides(id).map(v=>32*v)).title,d.names[id]);
 assert.equal(summary(d,[16,16,16,16]).title,d.names[0]);
 assert.equal(summary(d,[24,25,16,23]).title,d.names[13]);
 for(const p of Object.values(rows.products)){
   assert(fs.readFileSync(path.join(docs,url,p.file)).equals(fs.readFileSync('src/socionics/samples/'+p.file)));
   assert(read(url).includes(p.money));
 }
 for(const sub of ['offer','refund','services','privacy','consent','how-reports-are-made'])assert(read(root(l)+sub).includes('id="socionics"'),l+sub);
}
console.log('All language links, summaries, samples, prices and policy links OK');
async function browser(){
 const b=await require(process.env.PLAYWRIGHT||'playwright').chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 const tasks=(process.argv.includes('--all')?cfg.languages:['ru']).flatMap(lang=>[320,390,1280].map(width=>({lang,width})));
 const worker=async()=>{while(tasks.length){
  const {lang,width}=tasks.shift(),url=root(lang)+'socionics/',home=base+url,local=copy.get(lang),products=local.products;
  const prices=Object.fromEntries(Object.entries(products).map(([k,p])=>[k,p.price]));
  console.log('checking',lang,width);
  const errors=[],orders=[],status=[],p=await b.newPage({reducedMotion:'reduce',viewport:{width,height:844},serviceWorkers:'block',colorScheme:width===390?'dark':'light'});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.setDefaultTimeout(4500);
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
  let offer=true;
  await p.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
    if(req.method()==='GET'&&u.origin===base){
      const f=path.resolve(docs,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if(f.startsWith(docs+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
    }
    const json=data=>r.fulfill({headers,json:data});
    if(['api','api1','api2'].some(h=>u.origin==='https://'+h+'.disc-test.org')){
      if(u.pathname==='/pay/offer')return json({ok:true,prices:{},offer:false,socionicsReports:offer&&prices,socionicsIntl:offer&&{[lang]:prices}});
      if(req.method()==='POST'){
        const data=req.postDataJSON();
        if(/^\/pay\/(socionics|socduo)\/order$/.test(u.pathname)){
          orders.push(data);
          const order=data.code.slice(0,2)+'-'+(lang==='ru'?'':lang.toUpperCase()+'-')+'261225-ABCDEF';
          return json({ok:true,order,key:'T'.repeat(24),url:home+'?order='+order+'&pay=ok'});
        }
        if(u.pathname==='/pay/status'){status.push(data);return json({ok:true,status:'sent',reportReady:true})}
        if(u.pathname==='/pay/report')return r.fulfill({headers,contentType:'application/pdf',body:fs.readFileSync('docs'+url+products[data.order.startsWith('SC')?'socionics':'socduo'].file)});
        errors.push('Unexpected request '+u.pathname);
      }
    }
    return r.fulfill({headers,contentType:'text/javascript',body:''});
  });
  const shot=async label=>{
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' '+width);
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/sc-'+lang+'-'+width+'-'+label+'.png'});
  };
  await p.goto(home);await shot('start');await p.click('#sc-start');
  const progress=async n=>{
    assert.equal(await p.locator('#sc-stage progress').evaluate(el=>el.value),n);
    assert.equal(await p.locator('#sc-percent').innerText(),Math.round(100*n/32)+'%');
  };
  await progress(0);
  assert.equal(await p.locator('#sc-stage > p').innerText(),local.hint);
  assert.equal(await p.locator('#sc-back').count(),0);
  await p.click('#sc-stage [type=submit]');assert(await p.locator('#sc-stage [role=alert]').innerText());
  await p.locator('#sc-stage fieldset').first().locator('label').last().click();
  await progress(1);
  await p.reload();await p.click('#sc-resume');assert(await p.isChecked('[name=q0][value="4"]'));
  await progress(1);
  await shot('form');
  for(let i=0;i<8;i++){
    if(i===0||i===1||i===7){
      const form=await p.locator('#sc-stage form').boundingBox();
      const next=await p.locator('#sc-stage [type=submit]').boundingBox();
      const rtl=lang==='ar';
      assert(Math.abs(rtl?next.x-form.x:next.x+next.width-form.x-form.width)<1,'next alignment');
      if(i){
        const back=await p.locator('#sc-back').boundingBox();
        assert(Math.abs(rtl?back.x+back.width-form.x-form.width:back.x-form.x)<1,'back alignment');
        assert(Math.abs(back.y+back.height/2-next.y-next.height/2)<1,'buttons share one row');
      }
    }
    if(i===1){
      await p.click('#sc-back');await progress(4);
      await p.click('#sc-stage [type=submit]');await progress(4);
    }
    await p.evaluate(([i,width,items])=>{
      for(let j=0;j<4;j++){
        const k=i*4+j,[axis,d]=items[k];
        const v=width===320||(width===390&&axis===1)?2:d===1?4:0;
        document.querySelector('#sc-stage [name=q'+k+'][value="'+v+'"]').click();
      }
    },[i,width,items]);
    await progress((i+1)*4);
    await p.locator('#sc-stage [type=submit]').evaluate(el=>el.click());
  }
  for(let n=0;n<(width===320?4:width===390?1:0);n++){
   assert.equal(await p.locator('#esSkip').count(),0);
   if(n===1)await p.reload();
   await p.click('[data-pole="1"]');
  }
  await p.click('#esSkip');await p.waitForSelector('.sc-print');
  assert.equal(await p.locator('.sc-print h1').count(),1);
  assert.equal(await p.locator('.sc-print .axis').count(),4);await shot('result');
  assert.equal(await p.locator('.sc-print h1').innerText(),local.profiles[15].alias);
  assert((await p.locator('.basis').textContent()).includes(local.profiles[15].alias));
  await p.click('.explain');await p.click('#sc-see-axes');
  await p.click('#sc-pair');
  await p.selectOption('#sc-pair-view select','7');
  assert((await p.locator('.related').innerText()).includes(local.profiles[7].code));
  await p.click('#sc-pair-view .secondary');
  assert.equal(await p.inputValue('#sc-first'),'15');
  assert.equal(await p.inputValue('#sc-second'),'7');
  await p.click('[data-scene="2"]');
  assert.equal(await p.locator('[data-scene="2"]').getAttribute('aria-pressed'),'true');
  await p.click('.sr .papers');await p.click('#preview .next');
  assert.equal(await p.locator('#preview .pages bdi').textContent(),'2 / 6');
  await p.click('#preview .close');
  const free=await p.pdf({format:'A4',printBackground:true});
  if(process.env.SHOTS)fs.writeFileSync(process.env.SHOTS+'/sc-'+lang+'-'+width+'-free.pdf',free);
  assert.equal((free.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,lang+' print '+width);
  const buy=async id=>{
    const box=p.locator('#sc-'+id),product=products[id];
    if(id==='socionics')await p.click('.product .cta');else await box.locator('summary').click();
    await box.locator('input[type=email]').fill('qa@example.invalid');
    await box.locator('button[type=submit]').click();assert.equal(orders.length,status.length);
    await box.locator('input[name=consent]').check();await box.locator('input[name=terms]').check();
    await shot('buy-'+id);
    await box.locator('button[type=submit]').click();
    await p.waitForURL(/pay=ok/);
    const btn=p.locator('#sc-order button.btn');await btn.waitFor();
    assert.equal(orders.at(-1).price,product.price);assert.equal(orders.at(-1).currency,local.payment.currency);assert.equal(orders.at(-1).lang,lang);
    assert.match(orders.at(-1).proof,/^[a-f0-9]{48}$/);assert.equal(status.at(-1).proof,orders.at(-1).proof);
    assert.deepEqual(Object.keys(orders.at(-1)).sort(),['code','consent','currency','email','from','lang','price','proof','terms']);
    const [download]=await Promise.all([p.waitForEvent('download'),btn.click()]);
    assert.equal(download.suggestedFilename(),product.file);
    assert(fs.readFileSync(await download.path()).equals(fs.readFileSync('docs'+url+product.file)));
  };
  await buy('socionics');
  assert.equal(orders[0].code,width===320?'SC2.1616161615':width===390?'SC2.3216323215':'SC1.32323232');
  const spacing=await p.locator('#compare').evaluate(section=>{
    const rect=sel=>section.querySelector(sel).getBoundingClientRect();
    const a=rect('#sc-compare'),b=rect('.sc-text');
    const arrows=Array.from(section.querySelectorAll('select'),select=>{
      const arrow=getComputedStyle(select.parentElement,'::after');
      return parseFloat(getComputedStyle(select).paddingInlineEnd)>=36&&parseFloat(arrow.marginInlineEnd)>=14&&arrow.pointerEvents==='none';
    });
    return {arrows,overflow:section.scrollWidth-section.clientWidth,stack:b.top>=a.bottom,
      gap:b.top>=a.bottom?b.top-a.bottom:Math.max(a.left-b.right,b.left-a.right)};
  });
  assert.deepEqual(spacing.arrows,[true,true]);
  assert(spacing.overflow<=1&&spacing.gap>=(spacing.stack?9:20),lang+' comparison spacing '+width);
  if(width<=620)assert(spacing.stack);
  await p.selectOption('#sc-first','0');await p.selectOption('#sc-second','0');await p.click('#sc-compare');
  assert((await p.locator('#sc-comparison').textContent()).includes(local.profiles[0].label+local.and+local.profiles[0].label));
  await p.selectOption('#sc-second','15');assert(!await p.isVisible('#sc-socduo'));
  await p.click('#sc-compare');await shot('compare');await buy('socduo');
  assert.equal(orders[1].code,'SD1.0015');
  offer=false;await p.goto(home);await p.click('.product .cta');assert(await p.isDisabled('#sc-socionics button[type=submit]'));
  const saved=()=>p.evaluate(()=>Object.fromEntries(Object.entries(sessionStorage).filter(([k])=>/^disc\.socionics\.v1|^selfmio\./.test(k))));
  const before=await saved(),link=base+root(lang)+'my-result/#v1.socionics.';
  const checkLink=async(scores,id)=>{
    await p.locator('#sc-stage .sr .hero').waitFor();
    assert.equal(p.url(),home);
    assert.equal(await p.locator('.sr .hero h1').innerText(),local.profiles[id].alias);
    assert.equal(await p.locator('.sr .hero .code').innerText(),local.profiles[id].code);
    assert.deepEqual(await p.locator('.axis h3 bdi').allTextContents(),scores.map(n=>n+' / 32'));
    assert.equal(await p.inputValue('#sc-first'),String(id));
    assert.equal(await p.locator('#result-email').count(),0);
    assert.equal(await p.evaluate(()=>!!(window.ym||window.DISC_VISIT)),false);
    assert.deepEqual(await saved(),before);
  };
  await p.goto(link+'13.19.19.17');
  await checkLink([13,19,19,17],7);
  await p.reload();await checkLink([13,19,19,17],7);
  await p.goto(link+'16.16.16.16.15');
  await checkLink([16,16,16,16],15);
  await p.goto(link+'16.16.16.16');
  await checkLink([16,16,16,16],0);
  await p.goto(link+'13.19.19.17.15');
  assert.equal(await p.locator('main').innerText(),'');
  await p.goto(link+'13.19.19.17');
  await p.click('#sc-again');await p.reload();
  assert(await p.isVisible('#sc-resume'));
  assert.equal(await p.locator('.sr').count(),0);
  assert.deepEqual(errors,[]);await p.close();console.log(lang,width,'passed');
 }};
 await Promise.all([worker(),worker(),worker()]);
 }finally{await b.close()}
}
if(process.argv.includes('--browser'))browser().catch(e=>{console.error(e);process.exitCode=1});
