'use strict';
// Run after build. --browser exercises the actual pages without sending traffic to the site.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const t = require('../src/locales/ru.json').content.careerTest;
const {keys, order, profile, valid, pairKey, directions} = require('../src/career-test/model')();
const byGroup = scores => order.map(([k]) => scores[k] || 0);
const names = order.map(k => t.groups[k[0]].items[k[1]]);
assert.equal(keys.join(''), 'RIASEC');
assert.equal(order.length,30);
assert.equal(new Set(names).size,30);
assert.ok(names.every(s=>s && s.trim()));
for (let i=0;i<30;i+=6) assert.deepEqual(order.slice(i,i+6).map(k=>k[0]).sort(),keys.slice().sort());
for(const bad of [{},null,[0,5],['1'],[-1],[1.1],Array(31).fill(1),Array(30)]) assert.equal(valid(bad),false);
assert.throws(()=>profile([]));
for (const n of [0,1,2,3,4]) {
  const x = profile(Array(30).fill(n));
  assert.equal(x.mode,'flat');
  assert.deepEqual(Object.values(x.scores),Array(6).fill(n*5));
}
for(const [scores,mode] of [[{R:2},'weak'],[{E:4,C:2},'single'],[{S:4,A:3,I:3},'single'],[{R:3,A:3,S:3},'many']])
  assert.equal(profile(byGroup(scores)).mode,mode);
const pairs=keys.flatMap((x,i)=>keys.slice(i+1).map(y=>x+y));
assert.equal(pairs.length,15);
assert.deepEqual(directions(profile(byGroup({E:4,C:3,S:3}))),[['E'],['S','C']]);
assert.deepEqual(directions(profile(byGroup({A:4,I:4,S:4}))),[['I','A','S'],['I','A','S']]);
assert.deepEqual(directions(profile(byGroup({}))),[keys, keys]);
assert.deepEqual(Object.keys(t.pairs).sort(),pairs.slice().sort());
for(const key of pairs) {
  const [a,b]=key;
  assert.equal(pairKey(b,a), key);
  for(const [x,y] of [[a,b],[b,a]]) {
    const p=profile(byGroup({[x]:4,[y]:3}));
    assert.equal(p.mode,'pair');
    assert.deepEqual(directions(p),[[x],[y]]);
    assert.deepEqual(p.rank.slice(0,2),[x,y]);
    assert.deepEqual(Object.values(p.scores).sort((a,b)=>b-a),[20,15,0,0,0,0]);
  }
  assert.ok(t.insights[key] && t.pairs[key][0] && t.pairs[key][4]);
  for (const role of t.pairs[key].slice(1,4)) assert.ok(role[0] && role[1]);
}
const docs=path.resolve(__dirname,'../docs');
const read=f=>fs.readFileSync(path.join(docs,f),'utf8');
const item=read('ru/career-test/index.html');
const link='https://disc-test.org/ru/career-test/';
assert.ok(item.includes('rel="canonical" href="'+link+'"'));
assert.ok(item.includes('webvisor:false,clickmap:false'));
for (const n of [1,4,13]) assert.ok(read('ru/career-test/report-'+n+'.webp').startsWith('RIFF'));
assert.match(item,/"@type":"WebApplication"/);
assert.equal((read('sitemap-ru.xml').split('<loc>'+link+'</loc>').length-1),1);
for(const f of fs.readdirSync(docs).filter(f=>/^sitemap-.+\.xml$/.test(f) && f!=='sitemap-ru.xml'))
  assert.ok(read(f).includes('career-test/'),f);
for(const sub of ['','tests/','about/','faq/','services/','big-five/','temperament/'])
  assert.match(read('ru/'+sub+'index.html'),/href="[^"]*career-test\/"/,sub);
assert.ok(fs.existsSync(path.join(docs,'career-test/index.html')));
assert.ok(read('index.html').includes('href="./career-test/"'));
console.log('Career scoring, 15 pairs, 30 questions, Russian navigation, sitemap and privacy OK');

async function browserRun() {
  const browser=await require('playwright').chromium.launch();
  const origin='http://127.0.0.1:49142/', home=origin+'ru/', url=home+'career-test/';
  const key='disc.career.interests.v2', goals=[], errors=[];
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
    page.setDefaultTimeout(4000);
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>{
      const req=r.request(), u=new URL(req.url());
      const f=path.resolve(docs,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
      if (u.href.startsWith(origin) && f.startsWith(docs+path.sep) && fs.existsSync(f) && req.method()==='GET') return r.fulfill({path:f});
      return r.abort();
    });
    await page.exposeFunction('captureGoal',k=>goals.push(k));
    await page.addInitScript(()=>{
      localStorage.setItem('disc.consent','"noted"');
      localStorage.setItem('disc.lang','"ru"');
      Object.defineProperty(window,'discTrack',{configurable:true,get:()=>window.captureGoal,set:()=>{}});
    });
    const set=a=>page.evaluate(([k,a])=>{
      localStorage.setItem(k,JSON.stringify(a));
      localStorage.removeItem(k+'.choice');
    },[key,a]);
    const get=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const fit=async name=>{
      const overflow=await page.evaluate(async()=>{await document.fonts.ready;return document.documentElement.scrollWidth-innerWidth});
      assert.ok(overflow<=1,name+' overflow '+overflow);
    };
    const click=sel=>page.locator(sel).click();
    const checkResult=async k=>{
      assert.equal(await page.locator('#ct-jobs select').count(),0);
      assert.deepEqual(await page.locator('.ct-roles strong').allTextContents(), t.pairs[k].slice(1,4).map(r=>r[0]));
      assert.equal(await page.locator('.ct-task').count(),1);
      assert.equal(await page.locator('.ct-task p').first().textContent(),t.pairs[k][4]);
      // A personal result inserts the test journey here. The example has no journey.
      const trail=await page.locator('.ct-sample').count() ? '' : '+ .sm-trail ';
      await page.locator('#ct-jobs '+trail+'+ #ct-offer:not([hidden]) ~ .ct-bf').waitFor();
      assert.equal(await page.locator('#ct-buy').textContent(), t.report.buy.replace('{price}',t.report.price+'\u00a0₽'));
      assert.ok(await page.locator('#ct-order').isHidden());
    };
    const answer=n=>page.locator('.ct-choice').nth(n).evaluate(b=>b.click());
    await page.goto(home);
    await click('[data-goal="home-career"]');
    await page.waitForURL(url);
    await click('#ct-start');
    await page.keyboard.press('1');
    await answer(2);
    await click('#ct-back');
    assert.equal(await page.locator('[aria-pressed=true].ct-choice').getAttribute('data-value'),'2');
    await answer(1);
    const third=t.question.replace('{n}',3);
    assert.equal(await page.locator('.test-counter').textContent(),third);
    await click('#ct-pause');
    assert(await page.locator('.foot').isVisible());
    await page.reload();
    await click('#ct-demo');
    assert.equal(await page.locator('.ct-bars [data-dir=I] strong').innerText(),'19 из 20');
    assert.deepEqual(await get(),[0,1]);
    await click('#ct-try-test');
    const actual=[0,1];
    await page.reload();
    assert.equal(await page.locator('.test-counter').textContent(),third);
    for(let i=2;i<30;i++) {
      assert.equal(await page.locator('#ct-item').textContent(),names[i]);
      const n=order[i][0]==='I'?4:order[i][0]==='A'?3:1;
      actual.push(n);
      await answer(n);
    }
    await click('#esSkip');
    assert.deepEqual(await get(),actual);
    assert.deepEqual(await page.locator('.ct-bars strong').evaluateAll(nodes=>nodes.map(el=>parseInt(el.textContent))),[16,13,5,5,5,5]);
    assert.equal(await page.locator('.ct-result h1').innerText(),t.pairs.IA[0]);
    await checkResult('IA');
    await click('#ct-preview');
    for (const caption of t.report.samples) {
      assert.equal(await page.locator('#ct-caption').textContent(),caption);
      await page.locator('#ct-page').evaluate(img=>img.decode());
      await click('#ct-next-page');
    }
    await page.keyboard.press('Escape');
    await click('#ct-buy');
    assert.equal(await page.locator('#ct-order .ct-total strong').textContent(),t.report.price+'\u00a0₽');
    assert.equal(await page.locator('#ct-payment input').count(),4);
    assert.ok(!await page.locator('#ct-consent').isChecked());
    assert.ok(await page.locator('#ct-submit').isDisabled()); // static copy, no live payments
    await page.keyboard.press('Escape');
    await page.emulateMedia({media:'print'});
    assert.ok(await page.locator('#ct-offer').isHidden());
    assert.ok(await page.locator('.ct-bf').isHidden());
    assert.ok(await page.locator('.ct-task').isVisible());
    await page.emulateMedia({media:'screen'});
    assert.deepEqual(await get(),actual);
    await click('#ct-review');
    assert.equal(await page.locator('.ct-review li').count(),30);
    await page.locator('.ct-review li button').first().click();
    await answer(4);
    actual[0]=4;
    assert.deepEqual(await get(),actual);
    await page.goto(url+'#example');
    await click('#ct-buy');
    assert.equal(await page.locator('#ct-order :is(form,input)').count(),0);
    await page.keyboard.press('Escape');
    await click('#ct-try-test');
    assert.equal(await page.locator('.ct-bars [data-dir=I] strong').innerText(),'20 из 20');
    await page.reload();
    await click('#ct-bf');
    await page.waitForURL(home+'big-five/');
    await page.locator('#bfStart').waitFor();
    assert.deepEqual(goals.filter(k=>k.startsWith('career-')),['career-start','career-finish','career-estep-show','career-estep-skip','career-report-preview','career-report-click','career-bf-click','career-bf-open']);
    await page.goto(url+'#result');
    page.once('dialog',d=>d.accept());
    await click('#ct-forget');
    assert.equal(await get(),null);
    await click('#ct-start');
    await set([4]);
    await answer(1);
    await page.locator('#ct-reload').waitFor();
    assert.deepEqual(await get(),[4]);
    await set([5]);
    await page.goto(url+'#result');
    await page.reload();
    assert.equal(await page.locator('#ct-start').innerText(),t.start);
    for (const k of pairs) {
      await set(byGroup({[k[0]]:4,[k[1]]:3}));
      await page.goto(url+'#result');
      await page.reload();
      await checkResult(k);
      await fit(k);
    }
    for(const [scores,x,y] of [[{},'A','E'],[{R:2},'R','C'],[{I:4,E:3,S:3},'I','E'],[{A:4,I:4,S:4},'A','S'],[{E:4},'E','A']]) {
      await set(byGroup(scores));
      await page.goto(url+'#result');
      await page.reload();
      assert.equal(await page.locator('.ct-roles li').count(),0);
      assert.ok(await page.locator('#ct-confirm').isDisabled());
      assert.ok(await page.locator('#ct-offer').isHidden());
      if(await page.locator('#ct-s0').isEnabled()) await page.selectOption('#ct-s0',x);
      else assert.equal(await page.inputValue('#ct-s0'),x);
      await page.selectOption('#ct-s1',y);
      assert.equal(await page.locator('.ct-task').count(),0);
      await click('#ct-confirm');
      await checkResult(pairKey(x,y));
      await page.reload();
      await checkResult(pairKey(x,y));
      await click('#ct-review');
      await click('#ct-return');
      await checkResult(pairKey(x,y));
    }
    page.once('dialog',d=>d.accept());
    await click('#ct-forget');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k+'.choice'),key),null);
    await set([]);
    for(const width of [320,360,390,540,720,768,900,1280]) {
      await page.setViewportSize({width,height:800});
      await page.goto(home+'tests/');
      await fit('catalog '+width);
      await click('button[data-choose="career"]');
      await click('a.btn[data-goal="tests-career"]');
      await fit('home '+width);
      await click('#ct-demo');
      await checkResult('IA');
      await click('#ct-buy');
      await fit('order '+width);
      await click('#ct-see');
      await fit('sample '+width);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await fit('example '+width);
      await click('#ct-try-test');
      await fit('question '+width);
    }
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw new Error('Storage disabled')}}));
    await page.goto(url);
    await click('#ct-start');
    for(let i=0;i<30;i++)await answer(2);
    await click('#esSkip');
    assert.equal(await page.locator('.ct-result h1').textContent(),t.flat);
    assert.equal(await page.locator('#ct-alert').textContent(),t.storageOff);
    await page.selectOption('#ct-s0','I');
    await page.selectOption('#ct-s1','S');
    await click('#ct-confirm');
    await checkResult('IS');
    assert.deepEqual(errors,[]);
    console.log('Navigation, 30 answers, editing, goals, all pairs, ambiguous profiles, storage and 8 widths OK');
  } finally {await browser.close()}
}
if(process.argv.includes('--browser')) browserRun().catch(e=>{console.error(e);process.exitCode=1});
