'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {languages}=require('../site.config.json'),content=require('../src/feedback360/content'),spec=require('../src/feedback360/form.json');
const root=process.env.F360_DOCS||path.resolve(__dirname,'../docs');
let forms=0,pairs=0;
for(const lang of languages){
 const t=content(lang);
 assert.equal(t.items.length,36);
 // A mail template must never overwrite a competency name.
 const original=fs.readFileSync(path.join(__dirname,'../src/feedback360',lang+'.txt'),'utf8').split(/\r?\n/)[3].split('|');
 assert.deepEqual(spec.skills.map(k=>t[k]),original);
 assert(t.developmentInvite&&!original.includes(t.developmentInvite));
 for(const item of t.items){
   assert(item.self!==item.other&&item.self.includes(item.action)&&item.other.includes(item.action));
   assert(!item.self.includes('{')&&!item.other.includes('{'));pairs++;
 }
 for(const n of Object.values(spec.forms))for(const side of ['self','other']){
   const items=t.items.slice(0,n*3);assert.equal(new Set(items.map(x=>x[side])).size,n*3);forms++;
 }
 const prefix=(lang==='en'?'':lang+'/')+'360-feedback/';
 const map=fs.readFileSync(path.join(root,'sitemap-'+lang+'.xml'),'utf8');
 const services=path.join(root,lang==='en'?'':lang,'services/index.html');
 if(fs.existsSync(services)&&map.includes('360-feedback/')){
   const html=fs.readFileSync(services,'utf8');
   const card=html.split('id="feedback360-team"')[1]?.split('</details>')[0];
   assert(card&&card.includes('3–1 000')&&card.includes('1–9')&&card.includes('10–49')&&card.includes('50–1 000'));
   for(const [currency,prices] of Object.entries({USD:[14.99,9.90,6.98],RUB:[990,790,598]})){
     for(const price of prices)assert(card.includes(new Intl.NumberFormat(t.locale,{style:'currency',currency}).format(price)));
   }
   assert(html.includes('start/#bundle'));
 }
 for(const stage of ['','example/','start/','respond/']){
   const page=fs.readFileSync(path.join(root,prefix,stage,'index.html'),'utf8');
   assert(page.includes('dir="'+t.dir+'"'));
   if(['start/','respond/'].includes(stage)){
     assert(page.includes('noindex,nofollow')&&page.includes('no-referrer'));
     assert(!page.includes('mc.yandex')&&!map.includes(prefix+stage));
   }else if(map.includes('360-feedback/')){
     assert(page.includes('hreflang="x-default"')&&page.includes('hreflang="zh-Hant"')&&page.includes('rel="canonical"'));
   }
 }
}
console.log(languages.length,forms,pairs);
