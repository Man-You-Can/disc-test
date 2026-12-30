'use strict';
// After node build.js. Use the same avatar IDs as the settings API. No network calls.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require('playwright'),{languages,defaultLang,siteUrl}=require('../site.config.json');
const settings=require('../src/locales/portrait/settings.json');
const docs=path.resolve(__dirname,'../docs');
const ids={letters:'initials',bear:'peaks',fox:'dunes',raccoon:'forest',owl:'city',cat:'sail',rabbit:'bridge',panda:'lighthouse'};
const headers={'Access-Control-Allow-Origin':siteUrl,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};

async function check(browser,lang,width,initial,choice){
 const mobile=width<600;
 const page=await browser.newPage({viewport:{width,height:820},hasTouch:mobile,isMobile:mobile});
 page.setDefaultTimeout(5000);
 const errors=[],saved=[];
 page.on('pageerror',e=>errors.push(e.message));
 const data={ok:true,sessionId:'fixture',email:'profile@example.invalid',orders:[],rows:[],due:299000,credit:0,
  preferences:{first:'',last:'',focus:'',avatar:initial,language:lang,months:0,kind:'',version:'1',tips:false,news:false,offers:false}};
 try{
  await page.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url());
   const file=path.resolve(docs,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
   if(url.origin===siteUrl&&file.startsWith(docs+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   if(req.method()==='OPTIONS')return r.fulfill({headers,status:204});
   if(url.pathname==='/pay/portrait/me')return r.fulfill({json:data,headers});
   if(url.pathname==='/pay/portrait/devices')return r.fulfill({json:{ok:true,devices:[]},headers});
   if(url.pathname==='/pay/portrait/settings'){
    data.preferences=req.postDataJSON().preferences;
    saved.push(data.preferences.avatar);
    return r.fulfill({json:{ok:true,preferences:data.preferences},headers});
   }
   return r.fulfill({status:204});
  });
  const url=siteUrl+(lang===defaultLang?'/':'/'+lang+'/')+'portrait/#settings';
  const checked=page.locator('.avatar-choice input:checked');
  const preview=page.locator('.badge-art svg');
  const art=el=>el.innerHTML();
  await page.goto(url);
  assert.equal(await checked.inputValue(),initial);
  const items=await page.locator('.avatar-choice').evaluateAll(nodes=>nodes.map(el=>{
   const input=el.querySelector('input'),svg=el.querySelector('svg');
   return [input.value,input.getAttribute('aria-label'),el.title,svg.innerHTML];
  }));
  assert.deepEqual(items.map(item=>item[0]).sort(),Object.keys(ids).sort());
  assert.equal(items[0][0],'letters');
  assert.equal(new Set(items.map(item=>item[3])).size,8);
  for(const [id,label,title] of items){
   assert.equal(label,settings[lang].avatarNames[ids[id]]);
   assert.equal(title,label);
  }
  assert.equal(await art(preview),items.find(([id])=>id===initial)[3]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(await page.locator('.avatar-choice text').count(),0);
  await page.locator('#preferences [name=first]').fill('Анна');
  await page.locator('#preferences [name=last]').fill('Миронова');
  assert.equal(await page.locator('.avatar-choice text').textContent(),'АМ');
  for(const id of [...Object.keys(ids),choice]){
   const radio=page.locator('.avatar-choice input[value="'+id+'"]');
   if(mobile)await radio.tap();
   else if(id==='letters')await radio.press('Space');
   else await radio.click();
   assert.equal(await checked.inputValue(),id);
   assert.equal(await art(preview),await art(page.locator('.avatar-choice input:checked + .crop svg')));
  }
  const expected=await art(preview);
  assert.deepEqual(saved,[]);
  await page.locator('#preferences button[type=submit]').click();
  assert.equal(await art(page.locator('.open-settings svg.user-avatar')),expected);
  assert.equal(await art(page.locator('nav [data-a=settings] svg.user-avatar').first()),expected);
  assert.deepEqual(saved,[choice]);
  await page.reload();
  const entry=page.locator(mobile?'nav [data-a=settings]:visible':'.open-settings:visible');
  assert.equal(await art(entry.locator('svg.user-avatar')),expected);
  if(mobile)await entry.tap();else await entry.click();
  assert.equal(await checked.inputValue(),choice);
  assert.equal(await art(preview),expected);
  assert.deepEqual(errors,[]);
  console.log(lang,width,initial,'->',choice,'OK');
 }finally{await page.close()}
}

(async()=>{
 const browser=await (process.argv.includes('--webkit')?pw.webkit:pw.chromium).launch();
 const keys=Object.keys(ids);
 try{
  for(const [i,lang] of languages.entries()){
   await check(browser,lang,[1440,375,1024,390,1280,320][i%6],keys[i%8],keys[(i+3)%8]);
  }
  await check(browser,'ru',375,'bear','letters');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
