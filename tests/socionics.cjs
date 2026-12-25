'use strict';
// node tests/socionics.cjs [--browser]. No real API, analytics, bank or email requests.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {classifySocionics:classify,pairSides,evaluateSocionics:evaluate}=require('../src/socionics/model');
const {profiles,products}=require('../src/socionics/content'),items=require('../src/socionics/items.json');
const meta=require('../src/socionics').descriptor(),summary=require('../src/result-email/summary');
const docs=path.resolve('docs'),base='https://disc-test.org',home=base+'/ru/socionics/';
assert.equal(new Set(profiles.map(p=>p.slug)).size,16);
assert.equal(new Set(items.map(a=>a[2])).size,32);
for(let axis=0;axis<4;axis++)for(const d of [1,-1])assert.equal(items.filter(([k,v])=>k===axis&&v===d).length,4);
for(let id=0;id<16;id++){
 const sides=pairSides(id);
 const scores=evaluate(items,items.map(([a,d])=>4*Number(sides[a]===(d===1?1:0))));
 assert.deepEqual(classify(scores),{sides,ids:[id]});
 assert.equal(summary(meta,scores).title,meta.names[id]);
 assert(fs.existsSync('docs/ru/socionics/types/'+profiles[id].slug+'/index.html'));
}
for(let n=0;n<256;n++){
 const scores=[0,1,2,3].map(i=>[13,14,18,19][(n>>(2*i))&3]);
 const {ids}=classify(scores),k=scores.filter(v=>v>=14&&v<=18).length;
 assert.equal(ids.length,k>=2?0:k+1);
 assert.equal(summary(meta,scores).title,ids.map(i=>meta.names[i]).join(' / ')||'Смешанный профиль');
}
for(const bad of [[1,2,3],[1,2,3,33],[1,-1,2,3],[16.4,1,2,3]]){assert.throws(()=>classify(bad));assert.equal(summary(meta,bad),null)}
assert.throws(()=>evaluate(items,Array(32).fill(null)));
for(const p of Object.values(products))assert(fs.readFileSync('docs/ru/socionics/'+p.file).equals(fs.readFileSync('src/socionics/samples/'+p.file)));
console.log('16 profiles, boundaries, email summaries, sample links OK');
async function browser(){
 const b=await require(process.env.PLAYWRIGHT||'playwright').chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 for(const width of [320,390,1280]){
  const errors=[],orders=[],status=[],p=await b.newPage({viewport:{width,height:844},serviceWorkers:'block',colorScheme:width===390?'dark':'light'});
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
      if(u.pathname==='/pay/offer')return json({ok:true,prices:{},offer:false,socionicsReports:offer&&{socionics:490,socduo:690}});
      if(req.method()==='POST'){
        const data=req.postDataJSON();
        if(/^\/pay\/(socionics|socduo)\/order$/.test(u.pathname)){
          orders.push(data);
          const order=data.code.slice(0,2)+'-261225-ABCDEF';
          return json({ok:true,order,key:'T'.repeat(24),url:home+'?order='+order+'&pay=ok'});
        }
        if(u.pathname==='/pay/status'){status.push(data);return json({ok:true,status:'sent',reportReady:true})}
        if(u.pathname==='/pay/report')return r.fulfill({headers,contentType:'application/pdf',body:fs.readFileSync('docs/ru/socionics/'+products[data.order.startsWith('SC')?'socionics':'socduo'].file)});
        errors.push('Unexpected request '+u.pathname);
      }
    }
    return r.fulfill({headers,contentType:'text/javascript',body:''});
  });
  const shot=async label=>{
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' '+width);
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/sc-'+width+'-'+label+'.png'});
  };
  await p.goto(home);await shot('start');await p.click('#sc-start');
  await p.click('#sc-stage [type=submit]');assert(await p.locator('#sc-stage [role=alert]').innerText());
  await p.locator('#sc-stage fieldset').first().locator('label').last().click();
  await p.reload();await p.click('#sc-resume');assert(await p.isChecked('[name=q0][value="4"]'));
  await shot('form');
  for(let i=0;i<8;i++){
    await p.evaluate(([i,width,items])=>{
      for(let j=0;j<4;j++){
        const k=i*4+j,[axis,d]=items[k];
        const v=width===320||(width===390&&axis===1)?2:d===1?4:0;
        document.querySelector('#sc-stage [name=q'+k+'][value="'+v+'"]').click();
      }
      document.querySelector('#sc-stage [type=submit]').click();
    },[i,width,items]);
  }
  await p.click('#esSkip');await p.waitForSelector('.sc-print');
  assert.equal(await p.locator('.sc-print section').count(),width===320?0:width===390?2:1);
  assert.equal(await p.locator('.sc-print .sc-axis').count(),4);await shot('result');
  const free=await p.pdf({format:'A4',printBackground:true});
  if(process.env.SHOTS)fs.writeFileSync(process.env.SHOTS+'/sc-'+width+'-free.pdf',free);
  assert.equal((free.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1);
  const buy=async id=>{
    const box=p.locator('#sc-'+id),product=products[id];
    await box.locator('summary').click();
    await box.locator('input[type=email]').fill('qa@example.invalid');
    await box.locator('button[type=submit]').click();assert.equal(orders.length,status.length);
    await box.locator('input[name=consent]').check();await box.locator('input[name=terms]').check();
    await shot('buy-'+id);
    await box.locator('button[type=submit]').click();
    await p.waitForURL(/pay=ok/);
    const btn=p.locator('#sc-order button.btn');await btn.waitFor();
    assert.equal(orders.at(-1).price,product.price);assert.equal(orders.at(-1).currency,'RUB');
    assert.match(orders.at(-1).proof,/^[a-f0-9]{48}$/);assert.equal(status.at(-1).proof,orders.at(-1).proof);
    assert.deepEqual(Object.keys(orders.at(-1)).sort(),['code','consent','currency','email','from','lang','price','proof','terms']);
    const [download]=await Promise.all([p.waitForEvent('download'),btn.click()]);
    assert.equal(download.suggestedFilename(),product.file);
    assert(fs.readFileSync(await download.path()).equals(fs.readFileSync('docs/ru/socionics/'+product.file)));
  };
  await buy('socionics');
  assert.equal(orders[0].code,'SC1.'+(width===320?'16161616':width===390?'32163232':'32323232'));
  await p.selectOption('#sc-first','0');await p.selectOption('#sc-second','0');await p.click('#sc-compare');
  assert((await p.locator('#sc-comparison').textContent()).includes('ЭСИ и ЭСИ'));
  await p.selectOption('#sc-second','15');assert(!await p.isVisible('#sc-socduo'));
  await p.click('#sc-compare');await shot('compare');await buy('socduo');
  assert.equal(orders[1].code,'SD1.0015');
  offer=false;await p.goto(home);await p.click('#sc-socionics summary');assert(await p.isDisabled('#sc-socionics button[type=submit]'));
  await p.goto(base+'/ru/my-result/#v1.socionics.32.32.32.32');
  assert((await p.locator('body').innerText()).includes('ИЛЭ'));
  assert.deepEqual(errors,[]);await p.close();console.log(width,'passed');
 }
 }finally{await b.close()}
}
if(process.argv.includes('--browser'))browser().catch(e=>{console.error(e);process.exitCode=1});
