'use strict';
// Run with the multilingual build. No page requests are forwarded to real services.
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'), {chromium,webkit}=require('playwright');
const bf=require('../src/bigfive.js')();
const root=path.resolve(process.argv[2]||'docs'),shots=process.argv[3]&&path.resolve(process.argv[3]);
const preview=process.env.TEST_PREVIEW==='1';
const origin=preview?'http://127.0.0.1:49826':'http://127.0.0.1:49142',start=origin+'/ru/',temp=start+'temperament/',big=start+'big-five/';
const entry=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../src/locales/ru.json'))).content.bigfive;
const key='disc.temperament.v1',short=k=>['EN','AS','VO','WI'].includes(k.slice(0,2));
const target={EN:40,AS:36,VO:23,WI:24,CO:30,PO:33,IT:39,OP:35,IN:40,OR:37};
function answers(sums){
  return bf.ORDER.map(id=>{
    const k=id.slice(0,2),i=+id.slice(2),n=Math.floor(sums[k]/10)+(i<=sums[k]%10?1:0);
    return i<=bf.POS[k]?n:6-n;
  }).join('');
}
const sample=answers(target), errors=[];
if(shots)fs.mkdirSync(shots,{recursive:true});
async function open(browser,width=390,setup={}){
  const page=await browser.newPage({locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce',viewport:{width,height:width>600?950:844}});
  page.setDefaultTimeout(4800);
  page.on('pageerror',err=>{errors.push(err.stack);console.error(err.message)});
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url()),f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(preview&&u.origin===origin&&r.request().method()==='GET')return r.continue();
    if(u.origin===origin&&r.request().method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
    return r.abort();
  });
  await page.addInitScript(setup=>{
    if(!sessionStorage.getItem('primed')){
      sessionStorage.setItem('primed','1');
      for(const [k,v] of Object.entries({'disc.consent':'noted','disc.lang':'ru',...setup}))localStorage.setItem(k,JSON.stringify(v));
    }
  },setup);
  return page;
}
const read=(p,k)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),k);
const nav=p=>p.locator('.sitenav .navmenu').filter({has:p.locator('summary',{hasText:'Темперамент'})});
async function openTopic(p){
  const toggle=nav(p).locator('summary');
  if(!await p.locator('.nav-library').evaluate(el=>el.open))await p.locator('.nav-library>summary').click();
  if(await p.locator('.nav-materials').isVisible())await p.locator('.nav-materials').click();
  await toggle.click();
}
async function shot(p,n,sel,full=false){
  await p.evaluate(()=>document.fonts.ready);
  const size=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
  assert.equal(size[0],size[1],n+' overflow '+size.join('/'));
  if(!shots)return;
  if(sel)await p.locator(sel).first().evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-12));
  await p.screenshot({path:path.join(shots,n+'-'+size[0]+'.png'),animations:'disabled',fullPage:full});
}
async function answer(p,a=sample) {
  const values=await p.locator('.tp-test .bf-item').evaluateAll((els,a)=>els.map(li=>{
    const input=li.querySelector('input'),i=+input.name.slice(2);
    li.querySelector('input[value="'+a[i]+'"]').click();return [i,li.querySelector('.bf-q').textContent];
  }),a);
  assert.equal(values.length,10);
  for(const [i,t] of values)assert.ok(t.endsWith(entry.items[bf.ORDER[i]]),t);
  return values.map(v=>v[0]);
}
async function normal(browser,w){
  const p=await open(browser,w);
  await p.goto(start);
  await shot(p,'01-home');
  await openTopic(p);
  await p.mouse.move(1,1);
  await shot(p,'01-menu');
  await nav(p).locator('a').first().click();
  await p.waitForURL(temp);
  await p.goto(start);
  await shot(p,'02-card','#otherTests');
  await p.locator('.nav-catalog>summary').click();
  await p.locator('.sitenav [href$="tests/"]').click();
  await shot(p,'03-catalog');
  await p.locator('a.btn[data-goal=tests-temperament]').click();
  await p.waitForURL(temp);await shot(p,'04-intro');
  await shot(p,'04-directory','.tp-types');
  await p.locator('#tp-actions .btn').click();
  await shot(p,'05-quiz','.tp-test');
  await p.locator('#tp-forward').click();
  assert.ok(await p.locator('.tp-test [role=alert]').innerText());
  const ids=[];
  for(let i=0;i<4;i++){
    ids.push(...await answer(p));
    if(i===1){
      await p.reload();assert.equal(await p.locator('.tp-test input:checked').count(),0);
      await p.locator('#tp-back').click();assert.equal(await p.locator('.tp-test input:checked').count(),10);
      await shot(p,'06-resume','.tp-test');
    }
    if(i===3)await shot(p,'06-finish','.tp-test .bf-item:nth-last-child(3)');
    await p.locator('#tp-forward').click();
  }
  await p.click('#esSkip');
  assert.equal(new Set(ids).size,40);
  assert.ok(ids.every(i=>short(bf.ORDER[i])));
  assert.equal(await p.locator('#tp-heading').innerText(),'Сангвиник');
  assert.equal(await p.locator('#tp-ex').innerText(),'76');assert.equal(await p.locator('#tp-st').innerText(),'75');
  await shot(p,'07-result',null,true);
  await p.locator('.tp-tabs button').nth(1).click();
  assert.equal(await p.locator('#tp-prompts li').count(),3);
  assert.equal(await p.locator('#tp-prompts li span').first().textContent(),entry.situations.load.question);
  assert.equal(await p.locator('#tp-earned-bar').evaluate(e=>e.style.width),'40%');
  assert.match(await p.locator('#tp-cap').innerText(),/60 вопросов/);
  assert.match(await p.locator('#tp-next').innerText(),/Пройти «Большую пятёрку»/);
  await shot(p,'08-details','#tp-callout');
  if(shots)await p.locator('#tp-callout').screenshot({path:path.join(shots,'08-invite-'+w+'.png')});
  await p.locator('#tp-about').click();
  assert.equal(await p.locator('#tp-details strong').count(),4);
  await p.locator('#tp-next').click();await p.waitForURL(big+'#temperament');
  await p.evaluate(()=>localStorage.setItem('disc.bf',JSON.stringify({v:1,p:0,a:'12'+'0'.repeat(98)})));
  assert.equal(await p.locator('.tp-test .bf-q').first().textContent(),'41. '+entry.items[bf.ORDER.find(k=>!short(k))]);
  await shot(p,'09-transfer','.tp-test');
  assert.equal(await read(p,'disc.bfLast'),null);
  for(let i=0;i<6;i++){
    ids.push(...await answer(p));
    if(i===0){
      await p.reload();
      assert.match(await p.locator('#tp-count').textContent(),/50/);
      await p.locator('.tp-stay').click();await p.waitForURL(temp+'#result');
      assert.equal(await p.locator('#tp-earned-bar').evaluate(e=>e.style.width),'50%');
      assert.match(await p.locator('#tp-cap').innerText(),/50 вопросов/);
      assert.match(await p.locator('#tp-next').innerText(),/Продолжить/);
      await p.locator('#tp-next').click();await p.waitForURL(big+'#temperament');
      await p.locator('#tp-back').click();
    }
    await p.locator('#tp-forward').click();
  }
  await p.click('#esSkip');
  assert.equal(ids.length,100);assert.equal(new Set(ids).size,100);
  const last=await read(p,'disc.bfLast');
  assert.equal(last.a,sample);
  assert.equal((await read(p,'disc.bf')).a,'12'+'0'.repeat(98));
  assert.equal(bf.bfCode(last),last.code);
  await p.locator('#bfTitle').waitFor();
  await shot(p,'10-bigfive');
  await p.goto(temp);await p.locator('#tp-actions .btn').click();
  await p.locator('#tp-next').click();await p.waitForURL(big+'#last');
  await p.locator('#bfTitle').waitFor();
  await p.goto(big);await p.locator('#bfResume').click();assert.equal(await p.locator('#bfApp input:checked').count(),2);
  await p.close();console.log('PASS 40+60',w);
}
async function variants(browser){
  for(const [r,w] of [[{a:sample,d:1700000000000},320],[{s:target,d:1700000000000},768]]){
    const p=await open(browser,w,{'disc.bfLast':r});
    await p.goto(start);await p.locator('#otherTests [data-goal=home-temperament]').click();
    await shot(p,'11-saved');await p.locator('#tp-actions .btn').click();
    assert.equal(await p.locator('#tp-ex').innerText(),'76');
    assert.ok(await p.locator('#tp-prompts').isHidden());
    assert.ok(await p.locator('#tp-credit').isHidden());
    assert.match(await p.locator('#tp-next').innerText(),/Открыть/);
    await p.locator('#tp-next').click();await p.waitForURL(big+'#last');
    await p.locator('#bfTitle').waitFor();await p.close();
  }
  const p=await open(browser,390);await p.goto(temp);await p.locator('#tp-actions .btn').click();
  await p.locator('.tp-test input').first().check({force:true});
  await p.goto(temp);await shot(p,'12-continue');
  await p.locator('#tp-actions .btn').click();assert.equal(await p.locator('.tp-test input:checked').count(),1);
  for(let i=0;i<4;i++){await answer(p,'3'.repeat(100));await p.locator('#tp-forward').click()}
  assert.ok(await p.locator('.tp-test [role=alert]').innerText());assert.equal((await read(p,key)).done,false);
  await p.close();console.log('PASS saved online, paper, return, uniform');
}
async function invitation(browser){
  const p=await open(browser,320);
  await p.emulateMedia({colorScheme:'dark'});
  const other=bf.ORDER.map((id,i)=>short(id)?-1:i).filter(i=>i>=0);
  for(const [left,copy] of [[60,'60 вопросов'],[11,'11 вопросов'],[2,'2 вопроса'],[1,'1 вопрос'],[0,'Вы ответили на все 100 вопросов']]){
    const masked=other.slice(60-left);
    const a=sample.split('').map((v,i)=>masked.includes(i)?'0':v).join('');
    await p.goto(temp);
    await p.evaluate(([k,a])=>localStorage.setItem(k,JSON.stringify({v:1,a,done:true})),[key,a]);
    await p.goto(temp+'#result');await p.reload();
    assert.ok((await p.locator('#tp-cap').innerText()).includes(copy));
    assert.equal(await p.locator('#tp-credit').isVisible(),left>0);
    if(left===60)await shot(p,'08-dark','#tp-callout');
    assert.ok(await p.locator('#tp-callout').evaluate(el=>el.scrollWidth===el.clientWidth));
  }
  await p.close();console.log('PASS small screen, dark theme and remaining questions');
}
async function profiles(browser){
  const p=await open(browser);
  const texts=require('../src/locales/ru.json').content.temperament.profiles;
  const seen=new Set();
  for(const [a,EN,AS] of [['L',31,29],['M',36,32],['H',40,36]]){
    for(const [b,VO,WI] of [['L',32,33],['M',28,28],['H',23,24]]){
      const sums={...target,EN,AS,VO,WI}, id=a+b;
      const partial=answers(sums).split('').map((v,i)=>short(bf.ORDER[i])?v:'0').join('');
      await p.goto(temp);
      await p.evaluate(([k,a])=>localStorage.setItem(k,JSON.stringify({v:1,a,done:true})),[key,partial]);
      await p.goto(temp+'#result');await p.reload();
      const ref=bf.score({s:sums}).tr;
      assert.equal(+(await p.locator('#tp-ex').innerText()),ref.E);
      assert.equal(+(await p.locator('#tp-st').innerText()),100-ref.N);
      assert.equal(await p.locator('#tp-heading').innerText(),texts[id][0]);
      if(id==='MH'||id==='MM')await shot(p,'13-'+id,null,true);
      for(let j=0;j<3;j++){
        await p.locator('.tp-tabs button').nth(j).click();
        const title=await p.locator('#tp-ct').textContent();
        assert.equal(title,texts[id][j+2][0]);seen.add(title);
        assert.equal(await p.locator('#tp-tiptext').textContent(),texts[id][j+2][2]);
      }
    }
  }
  assert.equal(seen.size,27);
  await p.close();console.log('PASS 9 profiles and 27 situations');
}
function checkKey(){
  const {key,ids,ranges}=require('../src/temperament/paper');
  assert.deepEqual(ids,bf.ORDER.filter(short));
  const all=[];
  for(let i=0;i<2;i++){
    const bins=ranges(i);
    for(let n=20;n<=100;n++){
      const value=i?100-bf.pctl('N',(120-n)/20):bf.pctl('E',n/20);
      const [lo,hi]=bins[value<=35?'L':value>=65?'H':'M'].split(' - ').map(Number);
      assert.ok(n>=lo&&n<=hi);
    }
    for(const reverse of [false,true])for(const j of key(i,reverse)){
      const id=ids[j-1],aspect=id.slice(0,2);
      assert.equal(['VO','WI'].includes(aspect),i===1);
      assert.equal(+id.slice(2)<=bf.POS[aspect],i===1?reverse:!reverse);
      all.push(j);
    }
  }
  assert.deepEqual(all.sort((a,b)=>a-b),ids.map((_,i)=>i+1));
}
async function checkGuide(browser){
  checkKey();
  const articles=require('../src/temperament/guide.ru.json').articles;
  const p=await open(browser,1280);
  await p.goto(start);
  const drop=nav(p),toggle=drop.locator('summary');
  await openTopic(p);
  assert.equal(await drop.locator('a').first().textContent(),'Пройти тест');
  assert.deepEqual(await drop.locator('a').evaluateAll(as=>as.map(a=>a.href)),[temp,...articles.map(a=>temp+a.slug+'/')]);
  await p.keyboard.press('Escape');
  assert.equal(await drop.locator('.navdrop').isVisible(),false);
  await toggle.press('Enter');
  await p.locator('.navmenu summary').filter({hasText:'Большая пятёрка'}).click();
  assert.equal(await drop.locator('.navdrop').isVisible(),false);
  await p.mouse.click(2,2);
  await openTopic(p);
  await p.mouse.move(1,1);
  if(shots)await p.locator('.sitenav').evaluate(el=>el.scrollIntoView({block:'start'}));
  if(shots)await p.screenshot({path:path.join(shots,'menu.png'),clip:{x:261,y:0,width:756,height:612}});
  for(const a of articles){
    if(!await drop.locator('.navdrop').isVisible())await openTopic(p);
    await drop.locator('[href$="temperament/'+a.slug+'/"]').click();
    await p.waitForURL(temp+a.slug+'/');
    assert.equal(await p.locator('.tp-guide h1').innerText(),a.title);
    assert.equal(await drop.locator('a[aria-current=page]').textContent(),a.label);
    assert.equal(await drop.locator('summary.cur').count(),1);
    assert.equal(await p.locator('.tp-guide .bf-cta a').evaluate(e=>e.href),temp);
    if(a.slug==='pdf'){
      assert.equal(await p.locator('#tp-worksheet,#tp-print,a[href$=".pdf"]:not([href="/loyalty-ui/ru-customer.pdf"]):not([href="/loyalty-ui/ru-employee.pdf"])').count(),0);
      assert.equal(await p.locator('#pmForm [required]').count(),3);
      assert.equal(await p.locator('#pmNl:checked,#pmNl[required]').count(),0);
      assert.ok(await p.locator('#pmFile').isHidden());
      assert.equal(await p.locator('#pmForm a[href$="consent/"]').evaluate(e=>e.href),start+'consent/');
      assert.ok(!fs.existsSync(path.join(root,'pdf','temperament-test-ru.pdf')));
    }
    if(a.slug==='faq'){
      await p.locator('.tp-answer summary').first().click();
      assert.ok(await p.locator('.tp-answer p').first().isVisible());
    }
    for(const w of [1280,390,320]){
      await p.setViewportSize({width:w,height:w===1280?950:844});
      await p.evaluate(()=>window.scrollTo(0,0));
      if(w>320&&['sanguine','faq','pdf'].includes(a.slug))await shot(p,'01-'+a.slug);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth),a.slug+' overflow '+w);
    }
    await p.setViewportSize({width:1280,height:950});
  }
  await p.locator('.tp-guide .bf-cta a').click();await p.waitForURL(temp);
  assert.equal(await drop.locator('a[aria-current=page]').textContent(),'Пройти тест');
  await openTopic(p);
  for(const w of [320,360,390,540,640,641,680,720,768,820,960,1280]){
    await p.setViewportSize({width:w,height:750});
    const rect=await drop.locator('.navdrop').boundingBox();
    assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=w,'menu outside '+w+' '+JSON.stringify(rect));
  }
  await p.close();console.log('PASS menu, all pages, FAQ, return to test, paper key');
}
(async()=>{
  const browser=await (process.env.WEBKIT?webkit:chromium).launch({headless:true,executablePath:process.env.TEST_BROWSER_PATH});
  try {await checkGuide(browser);
    if(process.env.GUIDE_ONLY){assert.deepEqual(errors,[]);return}
    for(const w of (process.env.WEBKIT?[390]:[390,1280]))await normal(browser,w);
    await variants(browser);await invitation(browser);await profiles(browser);assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
