'use strict';
const labels=require('../locales/navigation/header.json');
const audiences=require('../locales/navigation/audiences.json');
const iconPaths = {
  back:'<path d="m14.5 5-7 7 7 7"/>',
  book:'<path d="M12 6C8.5 3.8 5 4 2 4.8V20c3.5-.9 6.6-1 10 1 3.4-2 6.5-1.9 10-1V4.8C19 4 15.5 3.8 12 6Zm0 0v15"/>',
  services:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/><path d="M17.5 3v7M14 6.5h7"/>',
  about:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9h.01"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 0 1 5.5.6c0 2.1-2.8 2.4-2.8 4.2M12 17h.01"/>',
  user:'<circle cx="12" cy="7.5" r="3.7"/><path d="M4.6 20v-1a6.1 6.1 0 0 1 6.1-5.8h2.6a6.1 6.1 0 0 1 6.1 5.8v1"/>',
  company:'<path d="M2 21H22M4 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17m0-12h5v12M8 7h.2M11.5 7h.2M8 11h.2m3.3 0h.2M8 15h.2m3.3 0h.2M9.8 21v-2"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  hamburger:'<path d="M3 5.5h18M3 12h18M3 18.5h18"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  disc:'<path d="M5 19v-8m5 8V4m5 15v-5m5 5V7" stroke-width="2.6"/>',
  big:'<path d="m12 2 9.5 7-3.6 11H6.1L2.5 9Z"/><path d="m12 8 4 3-1.5 4.5h-5L8 11Z"/>',
  job:'<rect x="2.5" y="7" width="19" height="13.5" rx="2.4"/><path d="M8 7V5a1.8 1.8 0 0 1 2-1.8h4A1.8 1.8 0 0 1 16 5v2M3 12.5c5 2 13 2 18 0M12 13v3"/>',
  heart:'<path d="M12 20 4.2 12.4C-1 6.7 6.4.8 11 5.4l1 1.1 1-1.1c4.6-4.6 12 1.3 6.8 7Z"/>',
  wave:'<path d="M2 12h4l3-9 5 18 3-9h5"/>',
  iq:'<path d="M12 2 21 7v10l-9 5-9-5V7Z M3 7l9 5 9-5M12 12v10"/>',
  customers:'<path d="M20.5 10.5c0 4.1-3.8 7.5-8.5 7.5a10 10 0 0 1-3.4-.6L3 20l1.5-5A7 7 0 0 1 3.5 10.5C3.5 6.4 7.3 3 12 3s8.5 3.4 8.5 7.5Z"/><path d="m9 10.5 2 2 4-4"/>',
  employees:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5V20M15.5 4.8a3.5 3.5 0 0 1 0 6.6M18 14a5 5 0 0 1 3.5 4.8V20"/>',
  circle:'<circle cx="12" cy="12" r="3"/><path d="M3 11a9 9 0 0 1 16-4l1 2m.5-5L20 9l-5-1M21 13a9 9 0 0 1-16 4l-1-2m-.5 5L4 15l5 1"/>',
  anxiety:'<path d="M2 12h4l3-7 5 14 3-7h5"/><path d="M3 17q8 9 18 0"/>',
  enneagram:'<circle cx="12" cy="12" r="10"/><path d="M12 2l8.7 15H3.3zM18.4 4.3L8.6 21.4 2.2 10.3h19.6l-6.4 11.1L5.6 4.3z"/>',
  socionics:'<circle cx="7" cy="8" r="4"/><circle cx="17" cy="16" r="4"/><path d="M14 4h6v6M4 14v6h6"/>',
  types:'<circle cx="6.5" cy="6.5" r="4"/><path d="M14 3h7v7h-7zM3 21l4-8 4 8zm14.5-8 4.5 4.5-4.5 4.5-4.5-4.5z"/>',
  eq:'<path d="M20 14a8 8 0 0 1-8 6c-1.6 0-3.3-.3-4.5-1.2L3 20.4 4.3 16A9 9 0 1 1 20 14Z"/><path d="M9 10h.2m5.6 0h.2m-6.3 3.5a4.4 4.4 0 0 0 6.6 0"/>',
};
function icon(name){
  return '<svg class="nav-icon nav-i-'+name+'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+iconPaths[name]+'</svg>';
}

function accountLinks({L,base,company,esc}){
  const personal=labels[L.lang]?.account;
  if(!personal)throw Error('Missing header label: '+L.lang+' / account');
  const link=(kind,sub,mark,title)=>'<a href="'+base+sub+'" class="'+kind+'-link">'+icon(mark)+'<span>'+esc(title)+'</span></a>';
  return {personal:link('personal','portrait/','user',personal),
    business:company.map(([,sub,title])=>link('company',sub,'company',title)).join('')};
}

// The same ordered groups drive both the shortcuts and the full, crawlable article index.
module.exports=function navigation({L,base,cur,page,groups,services,company,extra,esc}){
  const copy=labels[L.lang];
  function text(key){
    if(!copy?.[key]) throw Error('Missing header label: '+L.lang+' / '+key);
    return esc(copy[key]);
  }
  const link=([key,sub,label])=>'<a href="'+(sub.startsWith('/')?sub:base+sub)+'"'+(key==='nav.about'?' class="nav-about"':'')+(key===cur?' aria-current="page"':'')+'>'+esc(label||L.ui[key])+'</a>';
  const down=icon('down');
  const topic=([id,title,items,cls=''])=>'<details class="navmenu'+cls+'"><summary'+
    (items.some(([k])=>k===cur)?' class="cur"':'')+'>'+esc(title)+down+'</summary><div class="navdrop">'+items.map(link).join('')+'</div></details>';
  function shortcut(id,title,href,hint,current){
    return '<a href="'+href+'" class="nav-item"'+(current?' aria-current="page"':'')+'>'+
      '<span class="nav-mark">'+icon(id)+'</span><span><b>'+esc(title)+'</b><small>'+(id==='circle'?esc(require('../feedback360/search').text[L.lang].hint):text(hint))+'</small></span>'+
      icon(id==='grid'?'arrow':'right')+'</a>';
  }
  const choices=groups.map(([id,title,[[key,sub]]])=>shortcut(id,title,base+sub,id,key===cur||(!sub&&cur==='nav.home')));
  choices.unshift(shortcut('grid',copy.compare,base+'tests/','format',cur==='nav.tests'));
  const all=esc(L.ui['nav.tests']);
  const panel=(name,summary,heading,content)=>'<details class="nav-section '+name+'"><summary>'+summary+'</summary><div class="nav-panel">'+
    '<div class="nav-caption"><strong>'+heading+'</strong><button type="button" class="nav-dismiss" aria-label="'+esc(L.ui['share.close'])+'">'+icon('close')+'</button></div>'+content+'</div></details>';
  const label=copy.short?'<span class="nav-long">'+all+'</span><span class="nav-short">'+text('short')+'</span>':all;
  const catalog=panel('nav-catalog',icon('grid')+label+down,all,'<div class="nav-list">'+choices.join('')+'</div>');
  const resources='<span class="nav-wide">'+text('resources')+'</span>';
  const misc=extra.map(link).join('');
  const {personal,business}=accountLinks({L,base,company,esc});
  // Both layouts include real, localized links even without the mobile enhancement.
  const offers=audiences[L.lang];
  function offer(key){
    if(!offers?.[key]) throw Error('Missing service menu label: '+L.lang+' / '+key);
    return esc(offers[key]);
  }
  const product=(key,sub)=>'<a href="'+base+sub+'"'+(page===sub&&page!=='services/'?' aria-current="page"':'')+'>'+offer(key)+'</a>';
  const optional=(id,key,sub)=>groups.some(g=>g[0]===id)?product(key,sub):'';
  const lists=services?[
    ['personal','services',product('portrait','full-portrait/')+product('disc','extended-report/')+
      product('pair','pair/')+product('career','career-test/report/')+product('gift','gift/')+
      product('pdf','services/#pdf')+product('allPersonal','services/#home')],
    ['business','job',business+product('team',business?'services/#team':'services/#codes')+
      optional('circle','feedback','360-feedback/companies/')+
      optional('employees','employees','business/loyalty/employees/')+
      optional('customers','customers','business/loyalty/customers/')+
      product('training','business/')+product('allBusiness','services/')]
  ]:[];
  const products=links=>'<div class="nav-products">'+links+'</div>';
  const desktop=lists.map(([kind,,links])=>panel('nav-audience nav-'+kind,offer(kind)+down,offer(kind),products(links))).join('');
  const compact=lists.map(([kind,mark,links])=>'<details class="nav-choice nav-'+kind+'"><summary>'+
    '<span class="nav-mark">'+icon(mark)+'</span>'+offer(kind)+icon('down')+'</summary>'+products(links)+'</details>').join('');
  const library=panel('nav-library',resources+'<span class="nav-medium">'+text('more')+'</span>'+down+
    '<span class="nav-narrow" aria-label="'+text('menu')+'" role="img">'+icon('hamburger')+'</span>',
    resources+'<span class="nav-compact">'+text('menu')+'</span>',
    '<div class="nav-compact"><div class="nav-mobile-accounts">'+personal+business+'</div>'+compact+misc+'<strong>'+text('resources')+'</strong></div>'+groups.map(topic).join(''));
  return '<div class="nav-pages">'+catalog+library+desktop+'<div class="nav-wide">'+misc+'</div></div>'+
    '<div class="nav-accounts">'+personal+(services?'':business)+'</div>';
};
module.exports.icon=icon;
module.exports.accountLinks=accountLinks;

// Share the menu's SVGs and comparison labels with both renders of the home page.
module.exports.homeTests=function homeTests(lang,base){
  const {compare,format}=labels[lang];
  const icons={anxiety:icon('anxiety'),enneagram:icon('enneagram'),iq:icon('iq'),eq:icon('eq'),types:icon('types'),attachment:icon('heart'),
    career:icon('job'),temperament:icon('wave'),bigfive:icon('big'),grid:icon('grid'),arrow:icon('arrow')};
  icons.socionics=icon('socionics');
  return {compare,format,href:base+'tests/',icons};
};

// Cache one optional enhancement across the public site and both accounts.
module.exports.mobile = function mobile() {
  const css = require('node:fs').readFileSync(require.resolve('./mobile.css'),'utf8');
  const icons = Object.fromEntries(['back','book','services','about','help','close','arrow'].map(k=>[k,icon(k)]));
  const strings = require('../locales/navigation/mobile.json');
  for (const lang of Object.keys(labels)) {
    if (strings[lang]?.length !== 3 || !strings[lang].every(Boolean)) throw Error('Missing mobile menu labels: '+lang);
  }
  return '(' + require('./mobile') + ')(' + [css, icons, strings].map(x=>JSON.stringify(x)).join(',') + ');\n';
};
