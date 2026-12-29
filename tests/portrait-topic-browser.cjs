'use strict';
// Run after node build.js. Exercise real touch coordinates without Playwright's automatic scrolling.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require('playwright'),{languages,defaultLang,siteUrl}=require('../site.config.json');
const docs=path.resolve(__dirname,'../docs');
const bf={id:'one',kind:'bf',at:Date.now()-86400000,v:[77,65,58,68,72,81,56,52,79,85,32,72,66,79,59]};
const disc={id:'two',kind:'disc',at:bf.at+1000,v:[1,10,-4,-7]};
async function check(browser,lang,width,mode){
 const height=width===430?758:812;
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},colorScheme:'dark'});
 const errors=[];
 page.setDefaultTimeout(5400);
 page.on('pageerror',e=>errors.push(e.message));
 const data=mode==='guest'?{ok:true,guest:true}:{ok:true,email:'example@example.invalid',sessionId:'fixture',
  preferences:{first:'',last:'',focus:['saved','focus','empty'].includes(mode)?'career':'',avatar:'letters'},orders:[],due:299000,credit:0,
  rows:mode==='saved'?[disc,bf]:mode==='empty'?[]:[bf]};
 try{
  await page.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url());
   const file=path.resolve(docs,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
   if(url.origin===siteUrl&&file.startsWith(docs+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   if(url.pathname==='/pay/portrait/me')return r.fulfill({json:data,headers:{'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
   return r.fulfill({status:204});
  });
  await page.goto(siteUrl+(lang===defaultLang?'/':'/'+lang+'/')+'portrait/');
  const pills=page.locator('.choose-topic .pills');
  await pills.waitFor();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const buttons=document.querySelector('.choose-topic .pills');
    window.scrollBy(0,buttons.getBoundingClientRect().top-230);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  for(const key of ['at','disc','career','career']){
   const selector='.pills [data-do="topic:'+key+'"]';
   const before=await page.evaluate(sel=>{
    const button=document.querySelector(sel);
    const b=button.getBoundingClientRect();
    window.testButton=button;
    window.testFrames=[];
    window.collectPosition=()=>{
     window.testFrames.push([scrollY,document.querySelector(sel).getBoundingClientRect().top]);
     window.trackTopic=requestAnimationFrame(window.collectPosition);
    };
    window.collectPosition();
    return {top:b.top,y:scrollY,x:b.x+b.width/2,tap:b.top+b.height/2};
   },selector);
   await page.touchscreen.tap(before.x,before.tap);
   await page.waitForFunction(sel=>document.querySelector(sel)?.getAttribute('aria-pressed')==='true',selector);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const status=await page.evaluate(sel=>{
    cancelAnimationFrame(window.trackTopic);
    const b=document.querySelector(sel);
    return {same:b===window.testButton,positions:window.testFrames,question:document.querySelector('.topic-info h3').textContent,
     active:document.querySelectorAll('.pills [aria-pressed=true]').length,
     pin:document.querySelector('.sm-trail')?.shadowRoot.querySelector('.next-pin')?.dataset.a,
     first:document.querySelector('.sm-pending')?.getAttribute('href'),
     href:document.querySelector('.topic-info .controls a')?.getAttribute('href')};
   },selector);
   const shift=Math.max(...status.positions.flatMap(([y,t])=>[Math.abs(y-before.y),Math.abs(t-before.top)]));
   const info=[lang,width,mode,key,before.y,status.positions.at(-1),shift,status.same].join(' ');
   if(process.env.TRACE_TOPIC)console.log(info);
   assert(shift<=1,info);
   assert(status.same,info);
   assert.equal(status.active,1);
   const t=require('../src/locales/portrait/'+lang+'.json');
   assert.equal(status.question,t[{disc:'talkQuestion',career:'careerQuestion',at:'pairQuestion'}[key]]);
   const links={at:'../attachment/',disc:'../',career:'../career-test/'};
   const completed=key==='disc'&&mode==='saved';
   const next=completed?'career':key;
   assert.equal(status.href,completed?'#result-disc':links[key],info);
   assert.equal(status.first,links[data.rows?.length?next:'disc'],info);
   if(data.preferences?.focus)assert.equal(status.pin,'test:'+{at:5,disc:1,career:4}[next],info);
  }
  assert.deepEqual(errors,[]);
 }finally{await page.close()}
}
(async()=>{
 const langs=process.argv.length>2?process.argv.slice(2):languages;
 const cases=langs.flatMap(l=>[[l,430,'guest'],[l,390,'partial'],[l,320,'saved'],[l,375,'saved'],
  [l,430,'saved'],[l,390,'focus'],[l,414,'empty']]);
 for(const engine of ['webkit','chromium']){
  const browser=await pw[engine].launch();
  const bad=[];
  try{
   for(let i=0;i<cases.length;i+=4)await Promise.all(cases.slice(i,i+4).map(async x=>{
    try{await check(browser,...x)}catch(e){bad.push([x,e.message.slice(0,290)])}
   }));
  }finally{await browser.close()}
  console.log(engine,cases.length-bad.length,'passed,',bad.length,'failed',bad.slice(0,5));
  if(bad.length)process.exitCode=1;
 }
})().catch(err=>{console.error(err);process.exitCode=1});
