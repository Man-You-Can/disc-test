'use strict';
// Run after build.js. The browser only sees local assets. No real email, purchase or analytics.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {paths}=require('./result-email.cjs'),cfg=require('../site.config.json');
const engine=process.env.ENGINE||'chromium',browserType=require(process.env.PLAYWRIGHT||'playwright')[engine];
const root=path.resolve(process.env.DOCS||'docs'),base=cfg.siteUrl+'/';
const starts={disc:'#start',bigfive:'#bfStart',temperament:'#tp-actions .btn',attachment:'#at-start',
  career:'#ct-start',eq:'#eq-start',anxiety:'#ax-start',socionics:'#sc-start',types:'#ty-start',
  enneagram:'#ty-start',iq:'[data-go=begin]'};
const results={disc:'#view h1',bigfive:'#bfTitle',temperament:'#tp-heading',career:'.ct-result',
  attachment:'.at-summary',eq:'#eq-runner #details',iq:'.scorevalue',socionics:'.sr .axis',
  anxiety:'.ax-level',enneagram:'#ty-restart',types:'#ty-restart'};
const steps={disc:24,bigfive:10,temperament:4,attachment:12,career:30,eq:15,
  anxiety:8,socionics:8,types:20,enneagram:15,iq:32};
const prefix=lang=>lang===cfg.defaultLang?'':lang+'/';

function checkStep(){
  const q=s=>document.querySelector(s),bar=q('.topbar');
  const box=s=>bar.querySelector(s).getBoundingClientRect();
  const fail=msg=>{throw Error(msg+' '+innerWidth+' '+bar.innerText)};
  if(q('.sitenav:not([hidden])')||q('.crumbs')?.offsetHeight||q('.foot')?.offsetHeight||q('.iq-more')?.offsetHeight)fail('navigation');
  const rects=['.brand','.step:not(.bf-step)','.langbtn'].map(box);
  for(const [i,r] of rects.entries()){
    if(r.left< -1||r.right>innerWidth+1||r.width<=0||r.height<=0||r.top< -1||r.bottom>bar.getBoundingClientRect().bottom+1)fail('bounds '+i);
    for(const b of rects.slice(i+1)){
      if(Math.min(r.right,b.right)>Math.max(r.left,b.left)+1&&Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top)+1)fail('overlap');
    }
  }
  if(document.documentElement.scrollWidth>innerWidth+1)fail('horizontal scroll '+document.documentElement.scrollWidth);
  const label=bar.querySelector('.step:not(.bf-step)').textContent;
  if(!/\d/.test(label)||/undefined|\{|NaN/.test(label)||bar.querySelector('.brand').innerText.trim()!=='Selfmio')fail('label');
  return label;
}
function advance(test){
  const root=test==='eq'?document.querySelector('#eq-runner').shadowRoot:document;
  const click=(sel,parent=root)=>parent.querySelector(sel).click();
  switch(test){
    case 'disc':click('.pick.most[data-j="0"]');click('.pick.least[data-j="1"]');click('#next');break;
    case 'bigfive':case 'temperament':
      document.querySelectorAll('.bf-item').forEach((el,j)=>el.querySelectorAll('input')[j%5].click());
      click(test==='bigfive'?'#bfNext':'#tp-forward');break;
    case 'attachment':click('[name=at0][value="2"]');click('[name=at1][value="4"]');click('[data-at=next]');break;
    case 'anxiety':click('[data-ax=ans1]');break;
    case 'career':click('.ct-choice[data-value="2"]');break;
    case 'socionics':case 'enneagram':case 'types':case 'eq':{
      const form=root.querySelector(test==='eq'?'form':test==='socionics'?'#sc-stage form':'#ty-form');
      if(test==='types')click('input',form);
      else form.querySelectorAll('fieldset').forEach((el,i)=>el.querySelectorAll('input')[i%3].click());
      click('[type=submit]',form);
      if(test==='socionics')for(let j=0;j<4&&!document.getElementById('esSkip')&&document.querySelector('[data-pole]');j++)click('[data-pole]');
      break;
    }
    case 'iq':
      click('[data-option="0"]');
      if(document.querySelector('[data-go=verify]'))click('[data-go=verify]');
      click('[data-go=next]');break;
  }
}
async function run(browser,lang,test,mobile){
  const width=mobile?390:1366,issues=[];
  const c=await browser.newContext({locale:lang,viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
  try{
    await c.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      const file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(req.method()==='GET'&&url.origin===cfg.siteUrl&&file.startsWith(root+'/')&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
      const script=req.resourceType()==='script';
      return r.fulfill({contentType:script?'text/javascript':'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:script?'':'{"ok":true}'});
    });
    const p=await c.newPage();
    p.setDefaultTimeout(4000);
    p.on('pageerror',err=>issues.push(err.message.slice(0,120)));
    await p.goto(base+prefix(lang)+paths[test],{waitUntil:'load'});
    const click=sel=>mobile?p.tap(sel):p.click(sel);
    if(await p.locator('.consent button.btn').first().isVisible())await click('.consent button.btn');
    async function intro(){
      assert(await p.locator(test==='iq'?'.iq-more':'.foot').isVisible(),'intro footer');
      assert(await p.locator(test==='iq'?'.iq-directory':'.sitenav .nav-catalog>summary').isVisible(),'intro navigation');
      assert(!await p.locator('.test-counter').count(),'intro counter');
    }
    await intro();
    await click(starts[test]);
    await p.evaluate(()=>document.fonts.ready);
    const first=await p.evaluate(checkStep);
    if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,lang+'-'+test+'-'+width+'.png')});
    await click('#langBtn');
    const menu=p.locator('#langMenu'),bounds=await menu.boundingBox();
    assert(bounds&&bounds.x>=-1&&bounds.x+bounds.width<=width+1&&bounds.y>=-1&&bounds.y+bounds.height<=845,'menu '+JSON.stringify(bounds));
    const links=await menu.locator('a[data-lang]').evaluateAll(els=>els.map(a=>[a.dataset.lang,new URL(a.href).pathname]));
    assert.deepEqual(links,cfg.languages.map(l=>[l,'/'+prefix(l)+paths[test]]));
    await p.keyboard.press('Escape');
    assert(await menu.isHidden(),'close languages');
    for(const w of (mobile?[320,360,430]:[768,1024])){
      await p.setViewportSize({width:w,height:844});
      await p.evaluate(checkStep);
    }
    await p.setViewportSize({width,height:844});
    if(test==='iq'){
      await click('[data-go=pause]');assert(await p.locator('.topbar').isHidden());
      await click('[data-go=resume]');
    }else if(test==='eq'){
      await click('#eq-runner header button');await intro();
      await click('#eq-runner header button');
    }else if(test==='socionics'){
      assert.equal(await p.locator('#sc-stop').count(),0);
      await p.evaluate(advance,test);
      assert.notEqual(await p.evaluate(checkStep),first);
      await click('#sc-back');
    }else if(test==='career'||test==='temperament'){
      const stop={career:'#ct-pause',temperament:'.tp-stay'};
      await click(stop[test]);await intro();
      await click(starts[test]);
    }
    assert.equal(await p.evaluate(checkStep),first);
    let previous='';
    for(let i=0;i<steps[test];i++){
      const label=await p.evaluate(checkStep);
      assert.notEqual(label,previous,'counter unchanged on step '+(i+1)+' '+label);
      previous=label;
      await p.evaluate(advance,test);
    }
    if(test==='iq')await click('[data-go=finish]');
    await click('#esSkip');
    await p.locator(results[test]).first().waitFor({state:'visible'});
    assert.equal(await p.locator('.test-counter,.taking-test').count(),0,'result counter');
    if(test==='iq')assert(await p.locator('.topbar').isHidden());
    else {
      assert(await p.locator('footer.foot').isVisible(),'result footer');
      if(!['disc','bigfive','temperament'].includes(test))await intro();
    }
    assert.deepEqual(issues,[]);
  }catch(err){
    console.error(lang,test,width,err.message.slice(0,270),issues);
    process.exitCode=1;
  }finally{await c.close()}
}
(async()=>{
  const langs=process.argv.slice(2),browser=await browserType.launch();
  try{
    for(const lang of langs.length?langs:cfg.languages){
      const jobs=Object.keys(paths).filter(t=>!process.env.ONLY_TEST||t===process.env.ONLY_TEST).flatMap(t=>[true,false].map(m=>[t,m]));
      const worker=async()=>{while(jobs.length)await run(browser,lang,...jobs.shift())};
      await Promise.all(Array.from({length:4},worker));
      console.log(engine,lang,process.exitCode?'check failures':'OK');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
