'use strict';
// Run from the site root after build.js. All traffic including orders is intercepted.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const site='https://disc-test.org',root=path.resolve('docs');
const languages=require('../site.config.json').languages,career=require('../src/career-test/model')();
const model=require('../src/attachment/model')(),interpret=require('../src/attachment/interpret');
const aliases=require('../src/socionics/aliases.json'),old=require('../src/career-test/legacy.json');
for(const lang of languages){
 const copy=require('../src/attachment/reading.'+lang+'.json');
 assert.equal(copy.scenes.length,12);
 assert(copy.scenes.every(row=>row.length===4&&row.every(s=>s.trim()&&!/[?？؟]/.test(s))));
 assert.equal(new Set(Object.values(aliases[lang])).size,16);
 for(const p of require('../src/socionics/copy').get(lang).profiles){
  assert.equal(p.label,p.code+' ('+aliases[lang][p.slug]+')');
  assert(fs.readFileSync(path.join(root,lang==='en'?'':lang,'socionics/types',p.slug,'index.html'),'utf8').includes(p.label));
 }
 const t=require('../src/locales/'+lang+'.json').content.careerTest;
 assert.equal(t.groups.R.items.filter((s,i)=>s!==old[lang].items[i]).length,3);
 assert.equal(new Set(Object.values(t.pairs).flatMap(p=>p.slice(1,4).map(j=>j[0]))).size,45);
}
const kind=process.argv[2];if(!kind){console.log('13 locales, 156 situations, 208 type labels, 585 occupations');process.exit(0)}
const out=process.env.QA_DIR;
const pw=require('playwright');
async function pageFor(browser,lang,route,width,legacy){
 const p=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce',colorScheme:lang==='ru'?'dark':'light'});
 const c=require('../src/locales/'+lang+'.json').content;
 const errors=[],orders=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 await p.addInitScript(({lang,legacy})=>{
  localStorage.setItem('disc.consent','"noted"');
  localStorage.setItem('disc.lang',JSON.stringify(lang));
  if(legacy)localStorage.setItem('disc.career.interests.v1',JSON.stringify(legacy));
 },{lang,legacy});
 await p.route('**/*',r=>{
  const q=r.request(),u=new URL(q.url()),f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
  if(q.method()==='GET'&&u.origin===site&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  if(!/^api[12]?\.disc-test\.org$/.test(u.hostname))return r.abort();
  if(q.method()==='POST'&&u.pathname.endsWith('/order'))orders.push(q.postDataJSON());
  return r.fulfill({headers:{'access-control-allow-origin':'*'},json:u.pathname==='/pay/offer'?{ok:true,offer:true,minutes:120,prices:{[c.services.currency]:{regular:23,offer:13}},careerReport:true,careerReportIntl:true,attachmentReport:true,attachmentReportIntl:true}:{ok:false,error:'pending'}});
 });
 await p.goto(site+'/'+(lang==='en'?'':lang+'/')+route+'/',{waitUntil:'domcontentloaded'});
 async function checkout(){
  await p.locator('#ct-buy').click();
  await p.evaluate(()=>{for(const [id,value] of [['name','Anna'],['email','qa@example.invalid'],['email-again','qa@example.invalid']])document.querySelector('#ct-'+id).value=value;document.querySelector('#ct-consent').click()});
  await p.click('#ct-submit');
  for(let i=0;i<30&&!orders.length;i++)await p.waitForTimeout(50);
  assert.equal(orders.length,1);return orders[0].code;
 }
 async function fits(){
  const dx=await p.evaluate(async()=>{await document.fonts.ready;return document.documentElement.scrollWidth-innerWidth});
  assert(dx<=1,lang+' '+route+' overflow '+dx);
  assert.deepEqual(errors,[]);
 }
 return {p,checkout,fits};
}
async function run(b,lang){
 const width=kind==='webkit'?320:390;
 const {p,fits,checkout}=await pageFor(b,lang,'attachment',width);
 const d=require('../src/attachment/reading.'+lang+'.json');
 const a=require('../src/attachment/examples.json').LL.slice();a[0]=null;a[12]=a[13]=5;a[14]=a[15]=3;
 const score=interpret(model,a);
 await p.evaluate(a=>{
  const click=s=>document.querySelector(s).click();click('#at-start');
  for(let j=0;j<12;j++){
   for(let i=0;i<2;i++)click('[name=at'+i+'][value="'+(a[2*j+i]??6)+'"]');
   click('[data-at=next]');
  }
  click('#esSkip');
 },a);
 await p.waitForSelector('.at-detail');await fits();
 for(let i=0;i<12;i++){
  await p.selectOption('#at-select',String(i));
  const row=score.rows[i],r=d.scenes[i],value=await p.locator('.at-reading').innerText();
  if(i===0)assert.equal(value,d.missing);
  else if(i===7)assert.equal(value,d.middle);
  else {
   assert(value.includes(row.anxiety===3?d.midAnxiety:r[+(row.anxiety>3)]));
   assert(value.includes(row.avoidance===3?d.midAvoidance:r[2+Number(row.avoidance>3)]));
  }
  assert(!await p.isVisible('.at-given'));assert(!(await p.innerText('#at-offer')).includes(value));
  await p.locator('.at-answers summary').evaluate(n=>n.click());
  assert(await p.isVisible('.at-given'));await fits();
 }
 await p.selectOption('#at-select','6');assert.equal(await p.inputValue('#at-focus'),'6');
 if(out&&kind==='chromium'){
  if(['ru','ar','ja','de'].includes(lang)){
   for(const cls of ['.at-detail','#at-offer'])await p.locator(cls).screenshot({style:'.topbar, .consent, nav, [class*=bottom-nav]{visibility:hidden!important}',path:path.join(out,'at-'+lang+'-'+cls.slice(1)+'.png')});
  }
  const bytes=await p.pdf({preferCSSPageSize:true,printBackground:true});
  fs.writeFileSync(path.join(out,'attachment-'+lang+'.pdf'),bytes);
  assert.equal((bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,lang+' memo');
 }
 await p.selectOption('#at-focus','1');await p.selectOption('#at-mode','self');
 await p.locator('[data-at=next-scene]').evaluate(e=>e.click());
 assert.equal(await p.inputValue('#at-focus'),'1');
 assert((await checkout()).startsWith('AT1.'+a.map(n=>n??0).join('')+'.1.s.'));
 await fits();await p.close();
 const answers=career.order.map(k=>k[0]==='R'?4:k[0]==='A'?3:1);
 for(const legacy of [false,true]){
  const {p,fits,checkout}=await pageFor(b,lang,'career-test',width,legacy?answers.slice(0,4):null);
  const items=legacy?old[lang].items:require('../src/locales/'+lang+'.json').content.careerTest.groups.R.items;
  const prompts=await p.evaluate(([a,start])=>{
   const click=s=>document.querySelector(s).click();click('#ct-start');
   const prompts=[];
   for(let i=start;i<30;i++){prompts[i]=document.querySelector('#ct-item').innerText;click('[data-value="'+a[i]+'"]')}
   click('#esSkip');return prompts;
  },[answers,legacy?4:0]);
  for(let i=1;i<=3;i++)assert.equal(prompts[career.order.indexOf('R'+i)],items[i]);
  await fits();
  assert((await p.innerText('#ct-jobs')).includes((legacy?old[lang]:require('../src/locales/'+lang+'.json').content.careerTest).pairs.RA[3][0]));
  if(out&&!legacy&&lang==='ru'&&kind==='chromium')await p.locator('#ct-jobs').screenshot({style:'.topbar,.consent,nav{visibility:hidden!important}',path:path.join(out,'career-ru.png')});
  assert((await checkout()).startsWith((legacy?'CR1.':'CR2.')+answers.join('')+'.RA.'));
  await fits();await p.close();
 }
 console.log('OK',kind,lang);
}
(async()=>{const browser=await pw[kind].launch();try{
 const queue=process.argv.length>3?process.argv.slice(3):['ru',...languages.filter(l=>l!=='ru')];
 await Promise.all([0,1].map(async()=>{while(queue.length)await run(browser,queue.shift())}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
