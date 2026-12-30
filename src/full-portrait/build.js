'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const icon=require('./icons');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const icons=s=>s.replace(/@@(\w+)@@/g,(_,name)=>icon(name));
function build(out,{endpoint,blocks,canonical,fonts}){
 fs.mkdirSync(out,{recursive:true});
 const sheets=type=>Array.from({length:10},(_,i)=>type+'-'+String(i+1).padStart(2,'0')+'.webp');
 const pages=sheets('page'),thumbs=sheets('preview');
 for(const name of [...pages,...thumbs,'anna.webp'])fs.copyFileSync(path.join(__dirname,'assets',name),path.join(out,name));
 const copy=read('sample.txt').split('\f').filter(p=>p.trim()).map(p=>p.trim().split('\n').slice(1,-1).join('\n').trim().replace(/ +/g,' ').replace(/\n{3,}/g,'\n\n'));
 if(copy.length!==10||copy.some(text=>!text))throw Error('Missing sample transcript');
 const resource=(ext,data)=>{
   const file='landing.'+ext;
   fs.writeFileSync(path.join(out,file),data);
   return file+'?v='+crypto.createHash('sha256').update(data).digest('hex').slice(0,12);
 };
 const script=['(()=>{"use strict";','const {endpoint,pages,thumbs,copy}='+JSON.stringify({endpoint,pages,thumbs,copy})+';','const blocks='+blocks+';',
   read('../portrait/model.js'),read('../bigfive.js').split('function initBigFive(')[0],read('../career-test/model.js').split('module.exports')[0],
   read('../portrait/disc.js').split('function discChartScores')[0],read('../portrait/local.js'),
   ...['reader','steps','intro','events','progress'].map(name=>icons(read(name+'.js'))), '})();'].join('\n');
 new vm.Script(script);
 const data={apiOrigin:endpoint?new URL(endpoint,canonical).origin:'',canonical,fonts,
   css:resource('css',read('landing.css')+'\n'+read('gallery.css')),js:resource('js',script),
   brand:read('brand.svg').trim().replace('width="48" height="48"','aria-hidden="true"')+'Selfmio'};
 const html=icons(read('landing.html')).replace(/\{\{(\w+)\}\}/g,(_,name)=>data[name]);
 fs.writeFileSync(path.join(out,'index.html'),html);
 return read('landing.html')+read('sample.txt')+read('reader.js');
}
const price=require('../portrait/model')().price;
function offer(kind){
 const base=(kind==='thanks'?'../../':'../')+'full-portrait/';
 const images=['08','10','04'].map(n=>'<img alt="" loading="lazy" src="'+base+'preview-'+n+'.webp">').join('');
 const stack='<a class="pfStack" href="'+base+'#sample" aria-label="Полистать пример полного портрета">'+images+'<span>@@book@@ Пример отчёта</span></a>';
 return icons(read(kind+'.html').replace('{{stack}}',stack).replaceAll('{{base}}',base).replace('{{images}}',images)
   .replace('{{price}}',new Intl.NumberFormat('ru-RU').format(price/100)+' ₽')).trim();
}
function forDisc(script){
 const key='price:price || 0, edition:f.edition';
 if(!script.includes(key))throw Error('Missing DISC receipt');
 return script.replace(key,"price:price || 0, currency:'RUB', edition:f.edition");
}
const account=read('account.js').replace('/*__ACCOUNT_OFFER__*/',()=>JSON.stringify(offer('account')));
const receipt=read('receipt.js').replace('/*__PRICE__*/',String(price));
module.exports={build,offer,account,forDisc,receipt,css:read('offers.css')};
