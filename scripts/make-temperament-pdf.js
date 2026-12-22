'use strict';
// Run separately from the public build. Files stay in the private blanks directory.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const paper=require('../src/temperament/paper'), {prepare}=require('../src/temperament/build');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const assets=path.resolve(__dirname,'../src/assets');
const dest=path.join(assets,'pdf');
const fontCss=fs.readFileSync(path.join(assets,'fonts/fonts.css'),'utf8').replaceAll('__FONTS__','https://fonts.invalid/');
async function run(){
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:680,height:1100}});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=='fonts.invalid') return route.abort();
    return route.fulfill({path:path.join(assets,'fonts',path.basename(url.pathname)),headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.emulateMedia({media:'print'});
  for(const lang of require('../site.config.json').languages){
    const L=require('../src/locales/'+lang+'.json');
    prepare(L);
    const title=esc(L.content.temperament.name);
    await page.setContent('<!doctype html><html lang="'+lang+'" dir="'+(L.dir||'ltr')+'"><meta charset="utf-8"><title>'+title+'</title><style>'+
      fontCss+paper.css+'*{box-sizing:border-box}#tp-worksheet{font-family:"Golos Text","IBM Plex Sans Arabic",sans-serif}html[dir=rtl] #tp-worksheet h3{font-family:inherit}</style>'+
      '<body><div id="app"><main>'+paper.render(L.content,esc,lang)+'</main></div></body></html>');
    const layout=await page.evaluate(async()=>{
      await document.fonts.ready;
      return [...document.querySelectorAll('.tp-sheet')].map(sheet=>{
        const footer=sheet.querySelector('footer');
        const space=footer.getBoundingClientRect().top-footer.previousElementSibling.getBoundingClientRect().bottom;
        return [Math.floor(space),sheet.scrollWidth-sheet.clientWidth,sheet.querySelectorAll('.tp-rows tr').length];
      });
    });
    console.log(lang,JSON.stringify(layout));
    assert.deepEqual(layout.map(a=>a[2]),[20,20,0]);
    assert.ok(layout.every(([space,overflow])=>space>3&&overflow<=1),lang);
    const data=await page.pdf({preferCSSPageSize:true,printBackground:true});
    assert.equal((data.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,3,lang);
    fs.writeFileSync(path.join(dest,'temperament-test-'+lang+'.pdf'),data);
  }
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
