'use strict';
// A keyboard and semantic tree check. Does not emulate human screen-reader or localization review.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright-core'),langs=require('../site.config.json').languages;
const root=process.env.F360_DOCS,old=process.env.F360_BASE;
function compare(){
 const allowed=new Set(['tests','services','business','business/account','business/account/tests','extended-report','portrait'].map(f=>f+'/index.html'));
 if(process.env.F360_OFFER==='1')allowed.add('extended-report/thanks/index.html');
 const changed=new Set();let same=0;
 for(const f of fs.readdirSync(old,{recursive:true}).filter(x=>x.endsWith('.html'))){
   const after=path.join(root,f);
   assert(fs.existsSync(after),'missing '+f);
   if(fs.readFileSync(after).equals(fs.readFileSync(path.join(old,f)))){same++;continue}
   const [first,...rest]=f.split('/'),local=langs.includes(first)?rest.join('/'):f;
   assert(allowed.has(local),f);changed.add(f);
 }
 assert.equal(changed.size,allowed.size*langs.length);
 console.log('Baseline',same,'old HTML files unchanged,',changed.size,'integrations in',allowed.size,'routes, no missing pages OK');
}
async function run(engine){
 const browser=await pw[engine].launch({executablePath:engine==='webkit'?process.env.WEBKIT_PATH:process.env.CHROME_PATH});
 try{
 for(const lang of langs){
   const t=require('../src/feedback360/content')(lang);
   const p=await browser.newPage({viewport:{width:375,height:815}});
   p.setDefaultTimeout(4500);
   p.on('dialog',d=>d.accept());
   await p.route('**/*',async r=>{
     const u=new URL(r.request().url());
     if(u.hostname!=='disc-test.org')return r.abort();
     const f=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
     return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});
   });
   const base='https://disc-test.org/'+(lang==='en'?'':lang+'/')+'360-feedback/start/';
   for(const form of ['specialist','manager']){
     await p.goto(base);
     const view=p.locator('#view');
     await view.locator('select#form').selectOption(form);
     await view.locator('button[data-action=begin]').press('Enter');
     const n=form==='specialist'?24:36;
     await view.locator('.choices').waitFor();
     const small=await p.evaluate(()=>Array.from(document.querySelectorAll('.topbar a,.topbar summary,.choices button,footer a')).filter(el=>{
       const b=el.getBoundingClientRect();
       return el.checkVisibility()&&b.width&&b.height&&(b.height<43.9||b.width<43.9);
     }).map(el=>[el.className,el.offsetWidth,el.offsetHeight]));
     assert.deepEqual(small,[],engine+' '+lang+' '+JSON.stringify(small));
     for(let i=0;i<n;i++){
       const head=view.getByRole('heading',{level:2});
       assert.equal(await head.innerText(),t.items[i].self);
       assert(await head.evaluate(x=>x===document.activeElement));
       const buttons=view.locator('.choices').getByRole('button');
       assert.equal(await buttons.count(),6);
       if(i===0||i===n-1){
         const tree=await view.ariaSnapshot();
         assert.equal((tree.match(/- button /g)||[]).length>=6,true);
         for(const label of [t.never,t.rarely,t.sometimes,t.often,t.always,t.absent])assert(tree.includes(label),engine+' '+lang+' '+label);
       }
       await p.keyboard.press('Tab');
       assert(await buttons.first().evaluate(x=>x===document.activeElement),engine+' focus '+lang);
       if(i%2)await p.keyboard.press('Tab');
       await p.keyboard.press('Enter');
     }
     await view.locator('button[data-action=finish]').waitFor();
     assert.equal(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('f360.guest')).answers.length),n);
     await view.locator('[data-action=remove]').press('Enter');
   }
   console.log(engine,lang,'keyboard, question focus, 24 + 36, targets 44px+, six readable choices OK');
   await p.close();
 }
 }finally{await browser.close()}
}
(async()=>{if(old)compare();for(const name of ['chromium','webkit'])await run(name)})().catch(err=>{console.error(err);process.exitCode=1});
