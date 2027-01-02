'use strict';
const prices=require('./prices.json');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const selling=()=>process.env.LOYALTY_PUBLIC_SALES!=='0';
const kinds=['customer','employee'];
function table(t,kind){
 const fmt=n=>n.toLocaleString(t.lang);
 const rows=[100,500,2000].map(n=>{
   const code='LOY_'+(kind==='customer'?'C':'E')+n;
   const {RUB,USD}=prices[code];
   if(![RUB,USD].every(v=>Number.isSafeInteger(v)&&v>0))throw Error(code);
   return `<tr data-package="${code}"><th scope="row">${fmt(n)}</th><td><bdi>${fmt(RUB/100)} ₽</bdi></td><td><bdi>${fmt(USD/100)} $</bdi></td></tr>`;
 }).join('');
 return `<table class="lo-prices" style="width:100%;table-layout:fixed;text-align:start;overflow-wrap:anywhere">
  <caption>${esc(t[kind].title)}</caption><thead><tr><th scope="col">${esc(t.capacity)}</th><th scope="col">RUB</th><th scope="col">USD</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function links(t,skip=''){
 return [['offer',t.sales.offer],['refund',t.sales.returns],['privacy',t.sales.policy]].filter(([k])=>k!==skip)
  .map(([k,label])=>`<a href="${t.prefix}${k}/#loyalty">${esc(label)}</a>`).join(' · ');
}
function priceBlock(t,kind){
 const s=t.sales;
 return `<section class="lo-card" id="prices"><h2>${esc(s.priceTitle)}</h2>
  ${(kind?[kind]:kinds).map(k=>table(t,k)).join('')}<p>${esc(s.currency)}</p>
  <p>${esc(s.deal)}</p><p>${esc(s.delivery)}</p><details><summary>${esc(s.returns)}</summary>
  <p>${esc(s.refund)}</p></details><p>${links(t)}</p></section>`;
}
// Amend the rendered documents before the site calculates modification dates.
function amend(L,sub,opts){
 const t=require('../locales/loyalty/'+L.lang+'.json'),s=t.sales,page=sub.slice(0,-1);
 const paragraphs=(...keys)=>keys.map(k=>'<p>'+esc(s[k])+'</p>').join('');
 const contact=`<p>${esc(s.seller)} · <a href="mailto:${s.contact}">${s.contact}</a></p>`;
 const head=`<section id="loyalty"><h2>${esc(t.section)}</h2><p>${esc(s.method)} · <time datetime="${s.version}">${s.version}</time></p>`;
 let body=page==='offer'?paragraphs('deal','currency')+kinds.map(k=>table(t,k)).join('')+
   paragraphs('delivery','refund','purpose','processing','private','retention'):
   '<p>'+kinds.map(k=>esc(t[k].title)).join(' · ')+'</p>'+(page==='refund'?paragraphs('refund','delivery'):paragraphs('purpose','private','processing','retention'));
 if(page==='privacy'&&L.lang==='ru'){
   body+='<p>В рамках поручения применяются сбор, запись, систематизация, хранение, уточнение, извлечение, использование, ограниченное предоставление, обезличивание, блокирование и удаление. Организатор отвечает за основания обработки и выбор получателей. Исполнитель соблюдает конфиденциальность, требования к локализации и защите данных, в том числе по статьям 18, 18.1 и 19 закона № 152-ФЗ. Направить запрос о доступе, исправлении, прекращении обработки или удалении можно организатору либо исполнителю. Не пересылайте секретную ссылку.</p>';
 }
 const block=head+paragraphs('scope')+body+contact+'<p>'+links(t,page)+'</p></section>';
 let content=opts.content;
 if(page==='offer'){
   opts={...opts,css:(opts.css||'')+`
    #loyalty .lo-prices{min-width:0}
    #loyalty .lo-prices thead th{white-space:normal}
    @media(max-width:480px){
      #loyalty .lo-prices :is(th,td){padding-inline:5px}
      #loyalty .lo-prices thead th:first-child{width:40%}
    }`};
   const old=esc(L.content.offer.edition);
   if(!content.includes(old))throw Error('Missing edition '+L.lang);
   content=content.replace(old,()=>esc(s.method)+' · '+s.version);
 }
 // Place the special terms ahead of the generic rules for individual reports.
 const marker=page==='offer'?'</h1><p class="muted">':null;
 const pos=marker?content.indexOf('</p>',content.indexOf(marker))+4:content.indexOf('</h1>')+5;
 if(pos<6||content.includes('id="loyalty"'))throw Error('Invalid document '+sub);
 content=content.slice(0,pos)+block+content.slice(pos);
 return {...opts,content,description:opts.description+' · '+t.section};
}
module.exports={selling,amend,priceBlock};
