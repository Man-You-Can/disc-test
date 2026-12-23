'use strict';
// Run after node src/attachment/build.js with Playwright available via NODE_PATH.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const engines=require('playwright');
const {example,make}=require('./attachment.cjs');
const profiles=require('../src/attachment/profiles.ru.json');
const url=name=>pathToFileURL(path.resolve(__dirname,'../private/attachment/'+name+'.html')).href;
const out=process.argv[2];
async function run(browser,engine,width,theme){
 const p=await browser.newPage({viewport:{width,height:width>800?960:850},colorScheme:theme,locale:'ru-RU',serviceWorkers:'block'});
 p.setDefaultTimeout(3200);
 const errors=[];
 await p.route(/^https?:/,r=>{errors.push('Network: '+r.request().url());r.abort()});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const action=a=>p.locator('[data-action="'+a+'"]').first().click();
 const choose=(i,v)=>p.locator('input[data-item="'+i+'"][value="'+(v??6)+'"] + span').click();
 const snap=async label=>{
  await p.evaluate(()=>document.fonts.ready);
  const clipped=await p.evaluate(()=>[...document.querySelectorAll('h1,h2,main,body,.options label,.zone,.zone small,.axis,.legend,button,fieldset,.hero,.row')].filter(e=>e.scrollWidth-e.clientWidth>2&&e.clientWidth>0).map(e=>[e.tagName,e.className,e.innerText.substring(0,20),e.scrollWidth,e.clientWidth]));
  assert.deepEqual(clipped,[],engine+' '+width+' '+label+' '+JSON.stringify(clipped));
  if(out&&engine==='chromium'&&[390,1160].includes(width))await p.screenshot({path:path.join(out,label+'-'+width+'.png'),fullPage:true});
 };
 async function answer(list){
  for(let i=0;i<12;i++){
   await choose(2*i,list[2*i]);await choose(2*i+1,list[2*i+1]);
   if(i===0&&list===example)await snap('first');
   await action('next');
  }
 }
 await p.goto(url('index'));await snap('home');
 await action('start');
 assert.ok(await p.locator('[data-action=next]').isDisabled());
 await choose(0,3);
 assert.ok(await p.locator('[data-action=next]').isDisabled());
 await choose(1,null);await action('next');await action('back');
 assert.equal(await p.locator('input:checked').count(),2);
 await answer(example);
 await snap('result');
 assert.equal(await p.textContent('#reading h1'),profiles.HL.title);
 assert.deepEqual(await p.locator('.metric b').allTextContents(),['71 из 100','29 из 100']);
 assert.equal(await p.locator('#scene').inputValue(),'0');
 for(let i=0;i<12;i++){
   await p.selectOption('#scene',String(i));
   assert.equal(await p.locator('.given strong').count(),2);
 }
 await action('gallery');
 for(const id of Object.keys(profiles)){
   await p.click('[data-profile="'+id+'"]');
   assert.equal(await p.textContent('#reading h1'),profiles[id].title);
   assert.equal(await p.locator('.zone[aria-pressed=true]').count(),1);
   const before=await p.locator('.metric b').allTextContents();
   await action('sample');
   assert.equal(await p.textContent('#reading h1'),profiles[id].title);
   assert.deepEqual(await p.locator('.metric b').allTextContents(),before);
   assert.match(await p.textContent('#reading .kicker'),/вымышленные/);
   assert.equal(await p.locator('[data-action=review]').count(),0);
   await snap('demo-'+id);
   await action('close-example');
   assert.equal(await p.textContent('#reading h1'),profiles[id].title);
 }
 await action('next-profile');assert.equal(await p.textContent('#reading h1'),profiles.LL.title);
 await action('prev-profile');assert.equal(await p.textContent('#reading h1'),profiles.HH.title);
 await action('sample');await action('close-example');await action('return');
 assert.equal(await p.textContent('#reading h1'),profiles.HL.title);
 await action('review');
 await p.click('[data-page="0"]');await choose(0,2);await action('review');await action('finish');
 assert.equal(await p.locator('.anxiety b').textContent(),'65 из 100');
 await p.goto(url('profiles'));await snap('map');
 await action('sample');await snap('sample');await action('close-example');
 assert.ok(await p.locator('[data-profile=HL]').isVisible());
 if(width===390){
  await p.goto(url('index'));await action('start');await answer(Array(24).fill(3));
  assert.match(await p.textContent('.review'),/один вариант/);
  await p.click('[data-page="0"]');await choose(0,4);await action('review');await action('finish');
  assert.equal(await p.textContent('#reading h1'),profiles.MM.title);
  await action('review');p.once('dialog',d=>d.accept());await action('end');await action('start');
  assert.equal(await p.locator('input:checked').count(),0);
  const missing=make(60,12,12);
  for(const item of [0,3,7])missing[item]=null;
  await answer(missing);
  assert.equal(await p.locator('.warn').count(),3);
  assert.equal(await p.locator('.map').count(),0);
  await action('continue');await choose(0,5);await action('review');await action('finish');
  assert.deepEqual(await p.locator('.metric b').allTextContents(),['100 из 100','0 из 100']);
  await p.selectOption('#scene','1');
  assert.equal(await p.locator('#insight blockquote').count(),0);
  await snap('edge');
 }
 assert.deepEqual(errors,[]);
 console.log(engine,width,theme,'OK');
 await p.close();
}
(async()=>{
 for(const engine of ['chromium','webkit']){
   const browser=await engines[engine].launch({headless:true});
   try{
    for(const [w,t] of (engine==='chromium'?[[1160,'light'],[390,'light'],[320,'dark'],[744,'light']]:[[390,'dark'],[1024,'light']])) await run(browser,engine,w,t);
   }finally{await browser.close()}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
