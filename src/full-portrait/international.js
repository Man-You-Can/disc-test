'use strict';
const icon=require('./icons');
const strings=lang=>require('../locales/full-portrait/'+lang+'.json');
const account=lang=>require('../locales/portrait/'+lang+'.json');
const sample=lang=>require('./samples/'+lang+'/sample.json');
const number=(n,locale)=>new Intl.NumberFormat(locale,{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100);
function content(L,price,original){
 const {lang,ui,dateLocale}=L,t=strings(lang),a=account(lang),d=sample(lang);
 if(d.lang!==lang||d.pages.length!==10)throw Error('Missing sample '+lang);
 for(const key of Object.keys(strings('en')))if(typeof t[key]!=='string'||!t[key]||/[<>"]/.test(t[key]))throw Error(lang+' '+key);
 const [name,chip]=d.name.split(' · '),full=a.full;
 const sheets=Array.from({length:10},(_,i)=>t['s'+(i+1)]);
 const cases=[4,6,8,10].map((page,i)=>{
   const p=d.pages[page-1];
   const item={page,tag:[t.negotiate,t.work,t.love,t.plan][i],title:t['q'+i],desc:t['a'+i],label:p.tag,
     color:['#214dba','#8a4e02','#006c58','#75479a'][i],shade:['#eef3ff','#fff5df','#e9f7f1','#f5effd'][i],icon:icon(['chat','work','heart','plan'][i])};
   if(i===3)return {...item,weeks:p.blocks.map(x=>x.text)};
   const reply=p.blocks[i===1?2:1],max=i===2?5:100;
   return {...item,bars:p.bars.map(([title,fraction])=>[title,max===5?1+4*fraction:Math.round(fraction*100),max]),advice:reply.title,reply:reply.text};
 });
 const copy=d.pages.map((p,i)=>[p.title,i===0?d.name:p.tag,p.lead,p.bars.map(([text,,value])=>text+'  '+value).join('\n'),
    ...p.blocks.map(b=>b.title+'\n'+b.text),p.prompt,d.practice+'\n'+p.exercise].filter(Boolean).join('\n\n'));
 const titles=[lang==='de'?'DISG':'DISC',ui['nav.bigfive'],L.content.careerTest.nav,require('../attachment/lang/'+lang+'.json').names[0]];
 const tests=['disc','bf','career','at'].map((id,i)=>({id,title:titles[i],desc:t[id],time:[10,15,5,5][i],cls:['red','blue','amber','green'][i],icon:icon(['chat','layers','compass','heart'][i])}));
 const data={...t,title:full+' — Selfmio',ogTitle:full+' — Selfmio',description:t.catalog+' '+t.language,navLabel:t.menu,account:a.title,personAlt:name,
   zoomCase:t.page.replace('{n}','4'),chip,back:t.prev,forward:t.next,shelf:t.gallery,filename:'Selfmio-'+lang+'.pdf',pdf:'sample.pdf',
   examples:t.inside,openAll:t.read,go:a.go,full,initial:t.thanks,faqTitle:t.faq,extra3:'',extra6:'',
   offer:ui['nav.offer'],privacy:ui['nav.privacy'],help:require('../locales/help/'+lang+'.json').nav,
   reader:t.gallery,profile:name,mark:'· '+chip,downloadLabel:t.download,basePrice:number(price,dateLocale),notice:t.buy,
   originalLink:'<a class="full-pdf" href="'+original+'" hreflang="ru">'+t.original+' '+icon('up')+'</a>',
   pageName:t.page,number:'{n} / 10'};
 const U={...Object.fromEntries(['credited','due','noCharge','reports','snapshot','retention','minutes','offline'].map(k=>[k,a[k]])),
   ...Object.fromEntries('cost once buy credit calc save order thanks done saved progress left resume complete savedAll owned duration check start full price'.split(' ').map(k=>[k,data[k]]))};
 return {data,U,tests,cases,copy,sheets};
}
function offer(kind,lang,base,stack,images){
 const t=strings(lang),a=account(lang);
 const link='<a class="pfMain" href="'+base+'">'+t.more+' '+icon('go')+'</a>';
 const label='<div class="pfLabel">'+icon('layers')+' '+t.label+'</div>';
 if(kind==='account')return label+'<h2>'+a.full+'</h2>{{progress}}<a class="pfPreview" href="'+base+'#sample"><span class="pfSmallFan">'+images+'</span><span>'+t.panel+' '+icon('up')+'</span></a><p>{{hint}}</p>{{line}}'+link+'{{action}}<small>{{note}}</small>';
 if(kind==='catalog')return '<article class="pfPromo pfCatalog"><div class="pfCopy">'+label+'<h2>'+a.full+'</h2><p>'+t.catalog+'</p><div class="pfActions">'+link+'</div></div>'+stack+'</article>';
 return '<aside id="afterDiscPortrait" class="pfPromo pfThanks no-print" aria-labelledby="afterDiscPortraitTitle" hidden><div class="pfCopy"><div class="pfLabel">'+icon('layers')+' '+a.full+'</div><h2 id="afterDiscPortraitTitle">'+t.thanksTitle+'</h2><p>'+t.thanksDesc+'</p><div class="pfActions"><dl class="pfPrices"><div><dt>'+t.freeItems+'</dt><dd>'+t.free+'</dd></div><div><dt>'+t.paidItems+'</dt><dd><a href="../../portrait/#full">'+t.calc+'</a></dd></div></dl>'+link+'</div></div>'+stack+'<div class="pfRule">'+icon('file')+'<span>'+t.buy+'</span></div></aside>';
}
module.exports={content,offer,strings};
