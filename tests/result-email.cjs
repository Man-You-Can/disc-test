'use strict';
// Browser acceptance. Every request is fulfilled from the release directory or mocked.
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const docs=path.resolve(process.env.DOCS||'docs'),base='https://disc-test.org/';
const paths={anxiety:'anxiety/',enneagram:'enneagram/',socionics:'socionics/',types:'personality-types/',disc:'',bigfive:'big-five/',temperament:'temperament/',career:'career-test/',attachment:'attachment/',eq:'emotional-intelligence/',iq:'iq-pilot/'};
const langList=process.argv.slice(2);
const languages=langList.length?langList:require('../site.config.json').languages;
function buttonContrast(button){
 const style=getComputedStyle(button);
 const luminance=rgb=>{
   const [r,g,b]=rgb.match(/\d+/g).map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   return .2126*r+.7152*g+.0722*b;
 };
 const text=luminance(style.color),bg=luminance(style.backgroundColor);
 return (Math.max(text,bg)+.05)/(Math.min(text,bg)+.05);
}
function complete(test){
 const click=(s,r=document)=>{const n=r.querySelector(s);if(!n)throw Error('Missing '+s);n.click()};
 if(test==='anxiety'){
   click('#ax-start');
   for(let j=0;j<8;j++)click('[data-ax="ans1"]');
 }else if(test==='enneagram'){
   click('#ty-start');
   for(let i=0;i<15;i++){document.querySelectorAll('#ty-form fieldset').forEach(el=>click('input',el));click('#ty-form [type=submit]')}
 }else if(test==='socionics'){
   click('#sc-start');
   for(let i=0;i<8;i++){document.querySelectorAll('#sc-stage fieldset').forEach(el=>click('input',el));click('#sc-stage [type=submit]')}
   for(let i=0;i<4;i++)click('[data-pole="1"]');
 }else if(test==='types'){
   click('#ty-start');
   for(let i=0;i<20;i++){click('#ty-form input');click('#ty-form [type=submit]')}
 }else if(test==='disc'){
   click('#start');
   for(let i=0;i<24;i++){click('.pick.most[data-j="0"]');click('.pick.least[data-j="1"]');click('#next')}
 }else if(test==='bigfive'||test==='temperament'){
   const bf=test==='bigfive';click(bf?'#bfStart':'#tp-actions .btn');
   for(let i=0;i<15&&!document.querySelector('#esEm');i++){
     document.querySelectorAll('.bf-item').forEach((el,j)=>el.querySelectorAll('input')[j%5].click());
     click(bf?'#bfNext':'#tp-forward');
   }
 }else if(test==='attachment'){
   click('#at-start');
   for(let i=0;i<12;i++){
     click('[name=at0][value="2"]');click('[name=at1][value="4"]');click('[data-at=next]');
   }
 }else if(test==='career'){
   click('#ct-start');
   for(let i=0;i<30;i++)click('.ct-choice[data-value="'+(i%5)+'"]');
 }else if(test==='eq'){
   click('#eq-start');
   const r=document.querySelector('#eq-runner').shadowRoot;
   for(let i=0;i<15;i++){
     r.querySelectorAll('fieldset').forEach((row,j)=>row.querySelectorAll('input')[j%3].click());
     click('button[type=submit]',r);
   }
 }else if(test==='iq'){
   click('[data-go=begin]');
   for(let i=0;i<32;i++){
     click('[data-option="0"]');
     if(document.querySelector('[data-go=verify]'))click('[data-go=verify]');
     click('[data-go=next]');
   }
   click('[data-go=finish]');
 }
}
async function run(b,lang,test,mode){
 const errors=[],posts=[],activity=[],prefix=lang==='en'?'':lang+'/';
 const counted=['anxiety','enneagram','types','socionics','iq','eq'].includes(test);
 const c=await b.newContext({locale:'en',serviceWorkers:'block',viewport:{width:mode==='skip'?1366:390,height:844},isMobile:mode!=='skip'});
 const p=await c.newPage();
 p.setDefaultTimeout(2500);p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
 try{
   // Only in this fully mocked context, exercise the counters as a regular browser.
   if(counted)await p.addInitScript(()=>Object.defineProperty(navigator,'webdriver',{get:()=>false}));
   await c.route('**/*',async r=>{
     const q=r.request(),u=new URL(q.url());
     if(q.method()==='GET'&&u.origin+'/'===base){
       const f=path.resolve(docs,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
       if(f.startsWith(docs+'/')&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
     }
     let data={ok:true};
     if(q.method()==='POST'){
       let a={};try{a=JSON.parse(q.postData())}catch{}
       if(a.action==='testActivity')activity.push(a);
       if(a.to||a.action==='testResult'){
         posts.push(a);data={ok:true,subscribed:!!a.subscribe,pdf:true};
         if(mode==='retry'&&posts.length===1)data={ok:false};
       }
     }
     const script=q.resourceType()==='script';
     return r.fulfill({contentType:script?'text/javascript':'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:script?'':JSON.stringify(data)});
   });
   await p.goto(base+prefix+paths[test],{waitUntil:'domcontentloaded'});
   assert.equal(await p.evaluate(()=>typeof window.resultEmailStep),'function');
   await p.evaluate(complete,test);
   const form=p.locator('#result-email');
   await form.waitFor();
   assert.equal(await p.isChecked('#esSub'),false);assert.equal(await p.isChecked('#esPd'),false);
   assert.equal(await p.getAttribute('#esSub','required'),null);
   assert.equal(await form.locator('a').count(),2);
   await p.evaluate(()=>document.fonts.ready);
   assert(await form.locator('.hook .es-test-name').innerText());
   assert.equal((await form.locator('.ehead .brand').innerText()).trim(),'Selfmio');
   assert.equal(await p.inputValue('#esEm'),'');
   const spacing=await form.evaluate(el=>{
     const row=id=>el.querySelector(id).closest('label').getBoundingClientRect();
     return row('#esSub').top-row('#esPd').bottom;
   });
   assert(spacing>=9&&spacing<=13,'spacing '+spacing);
   if(test==='anxiety'){
     assert.equal(await form.locator('a[href$="#anxiety-email"]').count(),2);
     assert.equal(await p.locator('#ax-run .ax-level').count(),0);
   }
   const copy=await form.innerText();
   assert(!/undefined|\[object Object\]|\{[a-z]+\}/.test(copy),copy.slice(0,200));
   if(lang==='ru')assert(copy.includes('Хочу получать советы, новые тесты и спецпредложения'));
   assert(await form.evaluate(x=>x.scrollWidth<=x.clientWidth+1),'width');
   if(process.env.SHOTS&&['ru','ar'].includes(lang))await p.screenshot({path:process.env.SHOTS+'/'+lang+'-'+test+'-'+mode+'.png'});
   if(mode==='skip'){
     const primary=form.locator('button.primary');
     await primary.hover();
     for(const colorScheme of ['light','dark']){
       await p.emulateMedia({colorScheme});
       assert(await primary.evaluate(buttonContrast)>=4.5,'PDF button hover contrast in '+colorScheme+' mode');
     }
     await p.click('#esSkip');assert.equal(posts.length,0);
     if(test==='anxiety')assert.match(await p.locator('#ax-run h2').first().innerText(),/7 \/ 21/);
     if(counted)await p.reload({waitUntil:'domcontentloaded'});
   }else{
     await p.fill('#esEm','invalid');await p.click('#esForm button');
     await p.fill('#esEm','qa@example.invalid');await p.click('#esForm button');assert.equal(posts.length,0);
     await p.check('#esPd');
     if(mode!=='plain')await p.check('#esSub');
     await p.click('#esForm button');
     if(mode==='retry'){
       await p.waitForSelector('#result-email .err:not(:empty)');await p.click('#esForm button');
     }
     await form.waitFor({state:'detached'});
     await p.waitForTimeout(80);
     assert.equal(posts.length,mode==='retry'?2:1);
     const a=posts.at(-1);
     assert.equal(a.lang,lang);assert.equal(a.to,'qa@example.invalid');assert.equal(a.consent,true);
     assert.equal(a.consentV,test==='anxiety'?require('../src/anxiety/mail').version:require('../src/result-email/build').VERSION);assert.equal(!!a.subscribe,mode!=='plain');
     await p.waitForFunction(()=>JSON.parse(localStorage.getItem('selfmio.resultContact.v1'))?.email==='qa@example.invalid');
     const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('selfmio.resultContact.v1')));
     if(mode==='plain')assert(!saved.proof);
     else {
       const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
       const code=a.code||'SUMMARY1.'+hash([a.requestId,test,lang,a.to].join('/'));
       assert.equal(saved.proof,hash('selfmio:result-contact:v1:'+code));
     }
     if(test==='disc'){assert(a.code.startsWith('DISC1.'));assert.equal(a.resultForm,a.consentV)}
     else if(test==='anxiety'){
       assert.equal(a.test,'anxiety');assert.equal(a.action,'testResult');
       assert.deepEqual(Object.keys(a).sort(),'action consent consentV lang requestId subscribe test to token'.split(' '));
       if(mode==='retry')assert.deepEqual(posts[0],a);
       assert.match(await p.locator('#ax-run h2').first().innerText(),/7 \/ 21/);
       assert(await p.locator('#ax-run [data-ax="print"]').isVisible());
     }else{
       assert.equal(a.test,test);assert.equal(a.action,'testResult');
       assert.deepEqual(Object.keys(a).sort(),'action consent consentV lang requestId scores subscribe test to token'.split(' '));
       assert(a.scores.every(Number.isSafeInteger));
       if(mode==='retry')assert.equal(posts[0].requestId,a.requestId);
       const link=base+prefix+'my-result/#v1.'+test+'.'+a.scores.join('.');
       if(test==='socionics'){
         const original=await p.locator('#sc-stage .main-grid').innerText();
         // Fresh tab with no session answers. Compare the full result, not just its type.
         const view=await c.newPage();
         view.setDefaultTimeout(4500);
         view.on('pageerror',e=>errors.push(e.message));
         await view.goto(link);
         await view.locator('#sc-stage .main-grid').waitFor();
         assert.equal(view.url(),base+prefix+paths[test]);
         assert.equal(await view.locator('#sc-stage .main-grid').innerText(),original);
         assert.equal(await view.locator('#result-email').count(),0);
         assert.equal(await view.evaluate(()=>sessionStorage.getItem('selfmio.pending.socionics')),null);
         assert.equal(posts.length,mode==='retry'?2:1);
         await view.close();
       }else{
         await p.goto(link);
         assert.equal(await p.locator('main tr').count(),a.scores.length);
       }
       assert(!/undefined|\[object Object\]|\{[a-z]+\}/.test(await p.locator('main').innerText()));
     }
   }
   assert.equal(await form.count(),0);assert.deepEqual(errors,[]);
   assert.deepEqual(activity.map(a=>[a.test,a.step,a.again]),counted?[[test,'start',false],[test,'finish',false]]:[]);
   for(const a of activity)assert.deepEqual(Object.keys(a).sort(),['action','again','step','test','token']);
   if(counted&&mode==='skip'){
     if(test==='eq'){
       await p.evaluate(()=>document.querySelector('#eq-sample').click());
       assert.equal(activity.length,2);
       await p.reload({waitUntil:'domcontentloaded'});
     }
     if(test==='types'||test==='enneagram')await p.evaluate(()=>document.querySelector('#ty-restart').click());
     if(test==='iq')await p.evaluate(()=>{for(const go of ['reset','restart'])document.querySelector('[data-go='+go+']').click()});
     await p.evaluate(complete,test);
     await p.click('#esSkip');
     assert.deepEqual(activity.slice(2).map(a=>[a.step,a.again]),[['start',true],['finish',true]]);
   }
 }catch(e){console.error(lang,test,mode,String(e.message).slice(0,205),errors.slice(0,2));process.exitCode=1}
 finally{await c.close()}
}
module.exports={complete,paths};
if(require.main===module)(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
 try{
   for(const l of languages){
     const jobs=Object.keys(paths).filter(t=>!process.env.ONLY_TEST||t===process.env.ONLY_TEST).flatMap(t=>(process.env.FULL?['skip','plain',t==='disc'?'sub':'retry']:['sub']).map(m=>[t,m]));
     const worker=async()=>{while(jobs.length)await run(b,l,...jobs.shift())};
     await Promise.all([worker(),worker(),worker()]);console.log(l,process.exitCode?'check failures':'ok');
     if(process.exitCode)break;
   }
 }finally{await b.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1});
