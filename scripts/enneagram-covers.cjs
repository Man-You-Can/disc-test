'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const {read,wheel}=require('../src/enneagram');
const dir=path.join(__dirname,'../src/enneagram/covers');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage({viewport:{width:1200,height:630}});
 for(const l of require('../site.config.json').languages){
 const {u}=read(l);
 // Keep each half of a CJK headline together. In German, keep the count with its noun.
 const heading=['ja','zh','zh-hant'].includes(l)?u[0].split('｜'):l==='de'?u[0].split(' – ').flatMap((t,i)=>i?[t]:t.split(' ')):[u[0]];
 const title=heading.length>1?heading.map(t=>'<span style="display:block;white-space:nowrap;font:inherit">'+t+'</span>').join(''):u[0];
 await page.setContent('<!doctype html><html lang="'+l+'" dir="'+(l==='ar'?'rtl':'ltr')+'"><style>*{box-sizing:border-box}body{margin:0;padding:64px;background:#f4f8f6;height:630px;border-top:16px solid #216b60;display:flex;align-items:center;justify-content:space-between;font:600 36px Arial,sans-serif;color:#216b60}svg{width:412px;height:412px}main{width:620px}h1{font-size:68px;line-height:1.13;color:#142f3a;letter-spacing:-.7px;margin:36px 0;overflow-wrap:anywhere}span{font-size:30px;font-weight:450}</style><main><b dir="ltr">Selfmio</b><h1>'+title+'</h1><span>'+u[8]+'</span></main>'+wheel()+'</html>');
 await page.evaluate(()=>{let n=68;const h=document.querySelector('h1');while((h.offsetHeight>312||h.scrollWidth>h.clientWidth)&&n>40)h.style.fontSize=--n+'px';
 if(h.scrollWidth>h.clientWidth||h.offsetHeight>312)throw Error('Enneagram cover overflow')});
 await page.screenshot({path:path.join(dir,l+'.png')});
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
