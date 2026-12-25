'use strict';
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../src/feedback360'),data=require(dir+'/search.json');
(async()=>{
 const b=await require('playwright-core').chromium.launch({executablePath:process.env.CHROME_PATH});
 fs.mkdirSync(dir+'/cards',{recursive:true});
 try{
 const p=await b.newPage({viewport:{width:1200,height:630}});
 for(const [l,s] of Object.entries(data)){
  const t=require(dir+'/content')(l);
  await p.setContent(`<!doctype html><html lang="${t.locale}" dir="${t.dir}"><style>*{box-sizing:border-box}body{background:#eff4fc;color:#122844;font:26px Arial,sans-serif;margin:0;padding:62px 66px}header{font-weight:bold;font-size:34px;color:#195eb4}section{display:flex;align-items:center;justify-content:space-between;gap:42px;height:423px}main{width:685px}h1{font-size:66px;line-height:1.12;letter-spacing:${l==='ar'?'0':'-2px'};margin:0 0 30px}b{color:#1963bd}aside{width:330px;background:white;box-shadow:0 15px 40px #214a7a10;border-radius:32px;padding:34px}i{height:16px;border-radius:9px;display:block;margin:10px 0 22px}</style>
   <header dir="ltr">DISC <span style="font-weight:400;color:#637c99"> / 360°</span></header>
   <section><main><h1>${s.title}</h1><b>${s.hint}</b></main><aside>${[t.self,t.peers,t.reports].map((r,i)=>r+'<i style="background:'+['#3068ca','#169477','#db8247'][i]+';width:'+ [94,80,54][i]+'%"></i>').join('')}</aside></section></html>`);
  await p.evaluate(()=>{for(const [el,h] of [[document.querySelector('h1'),320],[document.querySelector('aside'),420]])while(el.offsetHeight>h&&parseInt(getComputedStyle(el).fontSize)>18)el.style.fontSize=parseInt(getComputedStyle(el).fontSize)-1+'px'});
  await p.screenshot({path:dir+'/cards/'+l+'.png'});
 }
 }finally{await b.close()}
})();
