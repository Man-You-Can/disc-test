'use strict';
const fs=require('node:fs'),path=require('node:path');
const selfmio=require('../selfmio');

// Company locale changes replace the contents of the navigation, so attach
// listeners only once, on the persistent header. No public page analytics here.
function initAccountHeader(){
  const bar=document.querySelector('.topbar');
  function closeOutside(e){
    for(const section of document.querySelectorAll('.topbar .nav-section[open],#company-controls .user[open]')){
      if(!section.contains(e.target))section.open=false;
    }
  }
  document.addEventListener('focusin',closeOutside);
  document.addEventListener('click',closeOutside);
  bar.addEventListener('toggle',e=>{
    const d=e.target;
    if(d.matches('.nav-section')){
      if(d.open){
        closeOutside(e);
        d.querySelector('.nav-panel').scrollTop=0;
      }else for(const item of d.querySelectorAll('details[open]'))item.open=false;
    }else if(d.matches('.navmenu[open]')){
      const panel=d.closest('.nav-panel');
      for(const other of panel.querySelectorAll('.navmenu[open]'))if(other!==d)other.open=false;
      panel.scrollTop=d.offsetTop-panel.querySelector('.nav-caption').offsetHeight;
    }
  },true);
  function close(d){
    d.open=false;
    d.querySelector('summary').focus({preventScroll:true});
  }
  bar.addEventListener('click',e=>{
    const section=e.target.closest('.nav-section');
    if(!section)return;
    if(e.target.closest('.nav-dismiss'))close(section);
    if(e.target.closest('a'))section.open=false;
  });
  document.addEventListener('keydown',e=>{
    const current=e.target.closest('.sitenav details[open],#company-controls .user[open]');
    if(current&&e.key==='Escape'){e.preventDefault();close(current)}
  });
}

module.exports=function accountHeader(locales,{nav,fonts,mobileTag=''}={}){
  const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
  const language=require('./account-language')(locales);
  const template=read('../template.html');
  const brand=template.match(/<a class="brand" id="brand".*?<\/a>/)?.[0];
  const base=template.match(/^\.topbar\{[^\n]+\}\n(?:\.brand[^\n]+\n)+\.tools\{[^\n]+\}/m)?.[0];
  if(!brand||!base)throw Error('Missing site logo or topbar styles');
  const typography=Object.entries(fonts||{}).map(([code,f])=>
    '.account-site'+(code==='default'?'':':lang('+code+')')+
    '{--font-head:'+f.head+';--font-body:'+f.body+'}').join('\n');
  const css=[base,typography,read('account-header.css'),language.css,read('style.css')].join('\n');
  const script=initAccountHeader.toString()+'\n'+language.script;
  // Use the prepared site locales, including translated Big Five article menus.
  const menus=new Map();
  function navigation(code){
    if(menus.has(code))return menus.get(code);
    const L=locales.find(x=>x.lang===code&&x.content)||require('../locales/'+code+'.json');
    const home=code==='en'?'/':'/'+code+'/';
    const logo=brand.replace('href="./"','href="'+home+'"').replace('__SELFMIO__',selfmio);
    const markup=logo+'<nav class="sitenav no-print" id="sitenav">'+(nav?nav(L):'')+'</nav>';
    menus.set(code,markup);
    return markup;
  }
  // Both headers render before JS loads. Switching locale in the company app
  // reuses the markup shipped with the next locale, without fetching a page.
  function render(L,href,kind,label){
    return language.sprite+'<div class="wrap account-site" id="app"><header class="topbar" data-account="'+kind+'" data-lang="'+L.lang+'">'+
      navigation(L.lang)+'<div class="tools">'+language.render(L,href,label)+'</div>'+mobileTag+'</header></div>';
  }
  return {css,script,navigation,render};
};
