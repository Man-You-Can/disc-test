'use strict';
// A reproducible local transfer model. No browser request leaves the route.
// Per request latency + gzip transfer, separate parallel streams, not a real carrier.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright-core'),zlib=require('node:zlib');
const active=process.env.F360_DOCS,old=process.env.F360_BASE;
assert(active&&old&&active!==old);
const location='https://disc-test.org';
const gzip=b=>zlib.gzipSync(b).length;
(async()=>{
 for(const lang of require('../site.config.json').languages){
   const f=(lang==='en'?'':lang+'/')+'index.html';
   const html=fs.readFileSync(path.join(active,f));
   assert(html.equals(fs.readFileSync(path.join(old,f))),lang);
   assert(!html.includes('/360-feedback/ui.js'));
   console.log(lang,'home identical',html.length,'bytes',gzip(html),'gzip');
 }
 const browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const [root,route] of [[old,'/ru/'],[active,'/ru/'],[active,'/ru/360-feedback/start/'],[active,'/ar/360-feedback/start/']]){
   const times=[];
   for(let i=0;i<3;i++){
     const p=await browser.newPage({viewport:{width:375,height:812}});
     await p.route('**/*',async r=>{
       const u=new URL(r.request().url());
       if(u.origin!==location)return r.abort();
       const f=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
       if(!f.startsWith(root+'/')||!fs.existsSync(f))return r.abort();
       const bytes=fs.readFileSync(f);
       const size=/\.(css|js|html|svg)$/.test(f)?gzip(bytes):bytes.length;
       await new Promise(resolve=>setTimeout(resolve,150+size/200));
       return r.fulfill({path:f});
     });
     const now=performance.now();
     await p.goto(location+route,{waitUntil:'domcontentloaded'});
     if(route.endsWith('start/')){
       await p.locator('[data-action=begin]').click();
       await p.locator('[data-action=a1]').waitFor();
     }
     times.push(Math.round(performance.now()-now));
     await p.close();
   }
   console.log(root===old?'baseline':'enabled',route,'ms',times.join(', '),'median',times.sort((a,b)=>a-b)[1]);
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
