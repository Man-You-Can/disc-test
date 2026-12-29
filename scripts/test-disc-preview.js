// Test every locale and every profile against built files. Block ALL external requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const cfg=require('../site.config.json'),arm=require('../src/disc-preview/arm');
const root=path.resolve(__dirname,'../docs'), release=process.env.PREVIEW_DIR&&path.resolve(process.env.PREVIEW_DIR);
const blocks=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../src/template.html'),'utf8').match(/var BLOCK_KEYS = (\[.*?\]);/)[1].replace(/'/g,'"'));
function code(key,at){
  const rest=[...'DISC'].filter(k=>!key.includes(k));
  const m=blocks.map((s,i)=>s.indexOf(key==='flat'?'DISC'[i%4]:key.length===2 && i>=15?key[1]:key[0]));
  const l=blocks.map((s,i)=>s.indexOf(key==='flat'?'DISC'[(i+1)%4]:rest[i%rest.length]));
  return 'DISC1.'+Buffer.from(JSON.stringify({n:'',p:'',e:'',t:new Date(at).toISOString(),m:m.join(''),l:l.join('')})).toString('base64url');
}
const tasks=cfg.languages.flatMap(lang=>Object.keys(require('../src/disc-preview/data/'+lang+'.json').profiles).map((key,i)=>({lang,key,width:[320,390,768,1140][i%4]})));
let checked=0;
const prices={RUB:{regular:cfg.servicePriceRub,offer:cfg.offerPriceRub},USD:{regular:cfg.servicePriceUsd,offer:cfg.offerPriceUsd},EUR:{regular:cfg.servicePriceEur,offer:cfg.offerPriceEur}};
const langs=Object.fromEntries(Object.entries(cfg.langPrices).map(([k,[regular,offer]])=>[k,{regular,offer}]));
const offer={ok:true,offer:true,prices,langs,minutes:cfg.offerMinutes};
const atFor=variant=>{let at=Date.now()-500;while(arm(at)!==variant)at--;return at;};
const urlFor=lang=>cfg.siteUrl+(lang==='en'?'/':'/'+lang+'/');
async function run(browser){
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  const errors=[],packs=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>{if(location.protocol==='https:')localStorage.setItem('disc.consent',JSON.stringify('essential'));});
  await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(req.method()==='POST' && (/\"action\":\"stat\"/.test(req.postData()||'') || u.pathname.endsWith('/order')))errors.push('unexpected stat/order on shared result');
    if(u.origin===cfg.siteUrl){
      const file=u.pathname+(u.pathname.endsWith('/')?'index.html':'');
      const pack=/\/disc-(pages|brief)-/.test(file);
      if(pack)packs.push([file,req.headers()['referer'],u.search]);
      const full=(release && (pack||file.endsWith('index.html'))?release:root)+file;
      if(fs.existsSync(full))return r.fulfill({path:full});
      if(pack||file.endsWith('index.html'))errors.push('Missing '+file);
    }
    if(u.pathname.endsWith('/offer'))return r.fulfill({json:offer});
    if(req.resourceType()==='script')return r.fulfill({body:'',contentType:'text/javascript'});
    return r.fulfill({json:{ok:true}});
  });
  while(tasks.length){
    const {lang,key,width}=tasks.shift(),url=urlFor(lang);
    const data=require('../src/disc-preview/data/'+lang+'.json'),p=data.profiles[key];
    await page.setViewportSize({width,height:890});
    let fullLength;
    for(const variant of ['A','B']){
      const at=atFor(variant),hash='#r='+code(key,at),context=[lang,key,variant].join(' ');
      try{
        await page.goto('about:blank');
        packs.length=0;
        await page.goto(url+'?ref=share'+hash,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>document.querySelectorAll('.dp-leaf .dp-copy').length===4);
        assert.equal(await page.locator('.dp-preview').getAttribute('data-preview-arm'),variant);
        assert.equal(packs.length,1);
        assert(!packs[0][1]&&!packs[0][2] && packs[0][0].startsWith('/disc-'+(variant==='A'?'pages':'brief')+'-'+lang+'-'));
        assert.equal(await page.locator('.rtitle h1').innerText(),p.name);
        assert.equal(await page.locator('#secCard, .plan .dr-eye').count(),0);
        const info=await page.evaluate(()=>{
          const find=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
          const leaves=all('.dp-leaf .dp-copy').map(x=>x.textContent);
          find('.dp-cards button:last-child').click();
          const copies=all('dialog[open] .dp-tab').map(btn=>{
            btn.click();
            const t=find('.dp-view .dp-copy').textContent;
            find('.dp-pdf').click();
            const same=find('.dp-view .dp-sheet').textContent===t;
            find('.dp-text').click();
            const overflow=find('.dp-view').scrollWidth>find('.dp-view').clientWidth+2;
            return {t,same,overflow,notes:all('.dp-view .dp-note').length,items:all('.dp-view li').length};
          });
          return {leaves,copies};
        });
        assert.equal(info.copies.length,4);
        let length=0;
        for(const [index,c] of info.copies.entries()){
          assert(c.same && !c.overflow && c.t.length>55 && !/%%|undefined|\bnull\b|\{\w+\}/.test(c.t),JSON.stringify({...c,t:c.t.slice(-120)}));
          assert(info.leaves[index].endsWith(c.t.slice(-30)));
          if(variant==='B'){assert.equal(c.notes,1);assert.equal(c.items,0);}
          else if(index===1)assert.equal(c.items,5);
          length+=c.t.length;
        }
        if(variant==='A')fullLength=length;
        else assert(length<fullLength*.6,context+' '+length+'/'+fullLength);
        if(key==='S'){
          await page.locator('.dp-pick').click();
          assert(await page.locator('#choice input[value=premium]').isChecked());
          await page.goto(url+'extended-report/?v=2'+hash);
          assert.equal(await page.locator('#sample.dp-preview').getAttribute('data-preview-arm'),variant);
          await page.goto(urlFor(lang==='ru'?'en':'ru')+hash);
          assert.equal(await page.locator('.dp-preview').getAttribute('data-preview-arm'),variant);
        }
        assert.deepEqual(errors,[]);
        checked++;
      }catch(e){throw new Error(context+' '+errors.join(' ')+' '+e.stack);}
    }
  }
  await page.goto(urlFor('ru')+'#r='+code('flat',atFor('B')));
  await page.waitForSelector('.dp-leaf .dp-copy',{state:'attached'});
  assert((await page.locator('.dp-leaf').first().textContent()).includes('Профиль сбалансированный'));
  let past=Date.parse('2026-12-01T10:00:00Z');while(arm(past)!=='B')past++;
  await page.goto(urlFor('en')+'#r='+code('D',past));
  assert.equal(await page.locator('.dp-preview').getAttribute('data-preview-arm'),'A');
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  try{await Promise.all(Array.from({length:4},()=>run(browser)));assert.equal(checked,416);console.log('PASS',checked,'profile/locale/arm combinations, text, PDF, thumbnails, privacy, shared links, product, premium, language switch, old and balanced results');}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
