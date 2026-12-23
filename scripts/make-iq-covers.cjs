'use strict';
// Rebuild the static 1200 x 630 previews when the localized IQ heading changes.
// Requires Playwright with Chromium, not needed by build.js.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const cfg=require('../site.config.json');
const out=path.resolve(__dirname,'../src/assets/og/iq');

async function run(){
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1200,height:630}});
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}
    body{margin:0;display:grid;grid-template-columns:1fr 452px;gap:40px;padding:70px;
      background:#f3f4f8;color:#1b2030;font:600 32px/1.3 "Helvetica Neue",Arial,sans-serif}
    section{height:490px;display:flex;flex-direction:column;justify-content:space-between}
    header{display:flex;align-items:center;gap:8px;font-size:34px}
    i{display:block;width:17px;height:17px;border-radius:50%}
    b{margin-left:8px}
    h1{font-size:76px;letter-spacing:-.03em;line-height:1.13;margin:0;text-wrap:balance}
    :lang(ar) h1{letter-spacing:normal;line-height:1.36}
    footer{font-weight:500;letter-spacing:.015em;font-size:30px;color:#575c70}
    aside{align-self:center;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;
      border-radius:36px;padding:18px;background:#dcdaf6}
    div{display:grid;place-items:center;aspect-ratio:1;border-radius:21px;background:white;color:#5045be;font-size:80px}
    div:last-child{background:#5045be;color:white}
    svg{width:93px;height:93px;stroke:currentColor;stroke-width:6;stroke-linejoin:round}
    </style>
    <section><header dir="ltr"><i style="background:#c9453d"></i><i style="background:#d6961f"></i><i style="background:#3a9a69"></i><i style="background:#3b6fb6"></i><b>DISC Test</b></header>
    <h1></h1><footer dir="ltr"></footer></section><aside dir="ltr"></aside>`);
    for(const lang of cfg.languages){
      const L=require('../src/locales/'+lang+'.json');
      const fit=await page.evaluate(({heading,locale,dir,domain})=>{
        const el=document.querySelector('h1');
        document.documentElement.lang=locale;
        document.documentElement.dir=dir;
        document.querySelector('footer').textContent=domain;
        el.textContent=heading;
        const shapes=['<circle cx="50" cy="50" r="36"/>','<path d="M50 10 L91 84 H9 Z"/>','<rect x="16" y="16" width="68" height="68" rx="3"/>'];
        document.querySelector('aside').innerHTML=Array.from({length:9},(_,i)=>'<div>'+(i===8?'?':'<svg viewBox="0 0 100 100" fill="'+(i%2?'none':'currentColor')+'">'+shapes[(Math.floor(i/3)+i%3)%3]+'</svg>')+'</div>').join('');
        for(let px=76;px>=44;px-=2){
          el.style.fontSize=px+'px';
          if(el.offsetHeight<=300&&el.scrollWidth<=568&&document.documentElement.scrollWidth===1200)return px;
        }
      },{heading:L.content.tests.iqGuide.seo.test.h1,locale:[].concat(cfg.hreflang[lang]||lang)[0],dir:L.dir,domain:new URL(cfg.siteUrl).hostname});
      assert(fit,'Long IQ heading '+lang);
      await page.screenshot({path:path.join(out,lang+'.png')});
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
