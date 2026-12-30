'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const icon=require('./icons'),intl=require('./international');
const socialLinks=require('../navigation/social-links');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const icons=s=>s.replace(/@@(\w+)@@/g,(_,name)=>icon(name));
const price=require('../portrait/model')().price;
function build(out,{L,endpoint,blocks,canonical,fonts,typography,alternates,languageLinks,hl,original}){
 const {lang,dir,dateLocale:locale}=L,ru=lang==='ru';
 fs.mkdirSync(out,{recursive:true});
 const sheets=type=>Array.from({length:10},(_,i)=>type+'-'+String(i+1).padStart(2,'0')+'.webp');
 const pages=sheets('page'),thumbs=sheets('preview');
 for(const name of [...pages,...thumbs,'anna.webp',...(ru?[]:['sample.pdf'])]){
   const src=ru||name==='anna.webp'?'assets':'samples/'+lang;
   fs.copyFileSync(path.join(__dirname,src,name),path.join(out,name));
 }
 const localized=ru?{data:intl.strings(lang),U:{minutes:'{n} мин'}}:intl.content(L,price,original);
 const labels=localized.data;
 const copy=ru?read('sample.txt').split('\f').filter(p=>p.trim()).map(p=>p.trim().split('\n').slice(1,-1).join('\n').trim().replace(/ +/g,' ').replace(/\n{3,}/g,'\n\n')):localized.copy;
 if(copy.length!==10||copy.some(text=>!text))throw Error('Missing sample transcript '+lang);
 const resource=(ext,data)=>{
   const file='landing.'+ext;
   fs.writeFileSync(path.join(out,file),data);
   return file+'?v='+crypto.createHash('sha256').update(data).digest('hex').slice(0,12);
 };
 const U={...localized.U};
 for(const k of ['page','number','pageName','text','sheet','zoom','shrink','done','saved'])U[k]=labels[k];
 const config={lang,locale,endpoint,pages,thumbs,copy,U,sheetNames:ru?labels.sheets:localized.sheets,cases:ru?labels.cases.map(item=>({...item,icon:icons(item.icon)})):localized.cases};
 const script=['(()=>{"use strict";','const {lang,locale,endpoint,pages,thumbs,copy,U,sheetNames,cases}='+JSON.stringify(config)+';','const blocks='+blocks+';',
   read('../portrait/model.js'),read('../bigfive.js').split('function initBigFive(')[0],read('../career-test/model.js').split('module.exports')[0],
   read('../portrait/disc.js').split('function discChartScores')[0],read('../portrait/local.js'),read('reader.js'),read('progress.js'),
   ru?read('steps.js')+'\n'+read('intro.js')+'\n'+read('price-ru.js'):'const tests='+JSON.stringify(localized.tests)+';\n'+read('price.js'),
   read('events.js'),'startProgress();})();'].map(icons).join('\n');
 new vm.Script(script);
 const style=[read('landing.css'),read('gallery.css'),':root{--head:'+typography.head+';font-family:'+typography.body+'}',read('languages.css')].join('\n');
 const data={...labels,hl,dir,alternates,languageLinks,apiOrigin:endpoint?new URL(endpoint,canonical).origin:'',canonical,fonts,
   css:resource('css',style),js:resource('js',script),socials:socialLinks(lang).html,
   brand:read('brand.svg').trim().replace('width="48" height="48"','aria-hidden="true"')+'Selfmio'};
 const html=icons(read('landing.html')).replace(/\{\{(\w+)\}\}/g,(_,name)=>{
   if(typeof data[name]!=='string')throw Error('Missing '+name+' for '+lang);
   return data[name];
 });
 if(!ru&&/[А-Яа-яЁё]/.test(html.replace(languageLinks,'')))throw Error('Unexpected Russian text in '+lang);
 fs.writeFileSync(path.join(out,'index.html'),html);
 return JSON.stringify([labels,copy]);
}
function offer(kind,lang){
 const base=(kind==='thanks'?'../../':'../')+'full-portrait/';
 const images=['08','10','04'].map(n=>'<img alt="" loading="lazy" src="'+base+'preview-'+n+'.webp">').join('');
 const t=intl.strings(lang);
 const stack='<a class="pfStack" href="'+base+'#sample" aria-label="'+t.gallery+'">'+images+'<span>'+icon('book')+' '+t.sample+'</span></a>';
 if(lang!=='ru')return intl.offer(kind,lang,base,stack,images);
 return icons(read(kind+'.html').replace('{{stack}}',stack).replaceAll('{{base}}',base).replace('{{images}}',images)
   .replace('{{price}}',new Intl.NumberFormat('ru-RU').format(price/100)+' ₽')).trim();
}
function forDisc(script){
 const key='price:price || 0, edition:f.edition';
 if(!script.includes(key))throw Error('Missing DISC receipt');
 return script.replace(key,"price:price || 0, currency:'RUB', edition:f.edition");
}
function account(lang){
 const {savedAll,left,catalog,credit}=intl.strings(lang);
 return read(lang==='ru'?'account.js':'account-intl.js').replace('/*__ACCOUNT_TEXT__*/',()=>JSON.stringify({savedAll,left,catalog,credit}))
   .replace('/*__ACCOUNT_OFFER__*/',()=>JSON.stringify(offer('account',lang)));
}
const receipt=lang=>lang==='ru'?read('receipt.js').replace('/*__PRICE__*/',String(price)):
 "function showPortraitReceipt(status){document.getElementById('afterDiscPortrait').hidden=!['paid','sent'].includes(status)}";
module.exports={build,offer,account,forDisc,receipt,css:read('offers.css')};
