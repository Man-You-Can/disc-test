'use strict';
const {escFull,hl,flag,flagSprite}=require('./languages');
const fs=require('node:fs'),path=require('node:path');

// This function is bundled into both account clients. Personal links navigate
// normally, the company app swaps locales in place to keep work in progress.
function initAccountLanguage(picker,onChange){
  const trigger=picker.querySelector('summary'),links=[...picker.querySelectorAll('a[data-lang]')];
  for(const link of links)link.addEventListener('click',e=>{
    const code=link.dataset.lang;
    try{localStorage.setItem('disc.lang',JSON.stringify(code))}catch{}
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const current=link.hasAttribute('aria-current');
    if(current||onChange){
      e.preventDefault();picker.open=false;trigger.focus({preventScroll:true});
      if(!current)onChange(code);
    }
  });
  function closePicker(e){if(picker.open&&!picker.contains(e.target))picker.open=false}
  document.addEventListener('click',closePicker);
  document.addEventListener('focusin',closePicker);
  picker.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&picker.open){
      e.preventDefault();picker.open=false;trigger.focus();return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();picker.open=true;
    const i=links.indexOf(document.activeElement),n=links.length;
    if(e.key==='Home')links[0].focus();
    else if(e.key==='End')links[n-1].focus();
    else if(i<0)picker.querySelector('[aria-current]').focus();
    else links[(i+(e.key==='ArrowDown'?1:n-1))%n].focus();
  });
}

module.exports=function accountLanguage(locales){
  // The standalone cabinet build supplies just the language codes.
  const names=new Map(locales.map(x=>[x.lang,x.name||require('../locales/'+x.lang+'.json').name]));
  const sprite=flagSprite(locales.map(x=>x.lang));
  const css=fs.readFileSync(path.join(__dirname,'account-language.css'),'utf8');
  function render(L,href,label=L.ui.langLabel){
    const options=locales.map(x=>`<a href="${href(x.lang)}" hreflang="${hl(x.lang)}" lang="${hl(x.lang)}" data-lang="${x.lang}"${L.lang===x.lang?' aria-current="page"':''}>${flag(x.lang)}<bdi>${escFull(names.get(x.lang))}</bdi></a>`).join('');
    return `<details id="language" name="account-menu">
    <summary class="langbtn" aria-label="${escFull(label)} · ${escFull(names.get(L.lang))}">${flag(L.lang)}<span class="langcode" dir="ltr">${L.lang==='zh-hant'?'繁中':L.lang.toUpperCase()}</span>
      <svg class="chevron chev" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3.5 6 4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </summary>
    <div class="languages langmenu" style="--language-rows:${Math.ceil(locales.length/2)}">${options}</div>
  </details>`;
  }
  return {sprite,render,css,script:initAccountLanguage.toString()};
};
