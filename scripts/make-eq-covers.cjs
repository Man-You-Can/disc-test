'use strict';
// Recreate local share cards from the same artwork and translations as the test.
// Run with Playwright and a browser with fonts for all 13 languages installed.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cfg=require('../site.config.json');
const out=path.resolve(__dirname,'../src/assets/og/eq');
const svg=fs.readFileSync(path.resolve(__dirname,'../src/eq/portrait.svg'),'utf8');
async function render(){
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--disable-background-networking','--disable-sync','--no-first-run']});
 try{
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1200,height:630}});
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  body{margin:0;display:grid;grid-template-columns:610px 438px;gap:24px;padding:64px;
    background:#e4f4ec;color:#182f3b;font:600 32px/1.26 "Helvetica Neue",Arial,sans-serif}
  main{height:502px;display:flex;flex-direction:column;justify-content:space-between}
  header{display:flex;align-items:center;gap:8px;align-self:flex-start;letter-spacing:-.02em}
  i{display:block;width:17px;height:17px;border-radius:50%} b{margin-left:7px}
  span{margin-left:13px;border-left:2px solid #9bb9b0;padding-left:22px;color:#00695e;font-weight:700}
  h1{font-size:82px;letter-spacing:-.035em;line-height:1.13;margin:0;text-wrap:balance}
  :lang(ar) h1{letter-spacing:normal;line-height:1.42}
  :is(:lang(zh),:lang(ja)) h1{line-height:1.35;word-break:keep-all;overflow-wrap:anywhere}
  footer{display:flex;flex-wrap:wrap;gap:12px}
  em{background:white;border-radius:13px;font:600 25px/1.3 "Helvetica Neue",Arial,sans-serif;padding:13px 15px;color:#00695e}
  aside{display:grid;align-self:center;justify-content:center;align-content:center;border-radius:50%;height:438px;background:#cae8dc}
  svg{width:472px;height:auto}
  </style><main><header dir="ltr"><i style="background:#c9453d"></i><i style="background:#d6961f"></i><i style="background:#3a9a69"></i><i style="background:#3b6fb6"></i><b>DISC Test</b><span>EQ</span></header>
  <h1></h1><footer><em></em><em></em></footer></main><aside dir="ltr">${svg}</aside>`);
  for(const lang of cfg.languages){
   const title=fs.readFileSync(path.resolve(__dirname,'../src/eq/copy/'+lang+'.txt'),'utf8').split('|')[1].trim();
   const {ui}=require('../src/eq/data/'+lang+'.json');
   const size=await page.evaluate(async({lang,title,facts})=>{
    document.documentElement.lang=lang;
    document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    const h=document.querySelector('h1');
    h.textContent=title;
    document.querySelectorAll('em').forEach((el,i)=>el.textContent=facts[i]);
    await document.fonts.ready;
    for(let n=82;n>=46;n-=2){
     h.style.fontSize=n+'px';
     if(h.scrollWidth<=h.clientWidth && h.clientHeight<=294 && document.body.scrollWidth<=1200)return n;
    }
   },{lang,title,facts:[ui.items,ui.minutes]});
   assert(size,lang);
   await page.screenshot({path:path.join(out,lang+'.png')});
   console.log(lang,size);
  }
 }finally{await browser.close()}
}
render().catch(e=>{console.error(e);process.exitCode=1});
