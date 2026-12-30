'use strict';
// Run after node build.js. Nothing is sent to analytics or the API.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const config=require('../site.config.json');
const root=path.resolve(__dirname,'../docs'), origin=config.siteUrl;
const shots=process.env.HEADER_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const errors=[];
async function run(browser,lang){
  const prefix=lang===config.defaultLang?'':'/'+lang;
  const page=await browser.newPage({locale:lang,serviceWorkers:'block',colorScheme:'dark'});
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>errors.push([lang,e.message]));
  await page.addInitScript(lang=>{
    localStorage.setItem('disc.lang',JSON.stringify(lang));
    localStorage.setItem('disc.consent','"noted"');
  },lang);
  await page.route('**/*',r=>{
    const url=new URL(r.request().url()), file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(/^https:\/\/api[12]?\.disc-test\.org\/stats$/.test(url.href)){
      return r.fulfill({json:{},headers:{'access-control-allow-origin':origin}});
    }
    if(url.origin===origin&&file.startsWith(root+path.sep)&&fs.existsSync(file))return r.fulfill({path:file});
    return r.abort();
  });
  const click=s=>page.locator(s).click();
  const screenshot=async(name,height=0)=>{
    if(!shots)return;
    const clip=height?{x:0,y:0,width:page.viewportSize().width,height}:undefined;
    await page.mouse.move(1,1);
    await page.screenshot({path:path.join(shots,lang+'-'+name+'.png'),clip,animations:'disabled'});
  };
  const measure=async(width,sub)=>{
    await page.setViewportSize({width,height:800});
    const result=await page.evaluate(async()=>{
      await document.fonts.ready;
      const nav=document.querySelector('.topbar');
      const items=Array.from(nav.querySelectorAll('.brand,.nav-section>summary,.nav-pages>.nav-wide a,.nav-accounts a,.langbtn')).filter(el=>el.offsetWidth);
      const issues=[];
      for(const [i,el] of items.entries()){
        const a=el.getBoundingClientRect();
        if(a.x<0||a.right>innerWidth+.5||el.scrollWidth>el.clientWidth+1)issues.push([el.className,'overflow',a.x,a.right]);
        for(const other of items.slice(i+1)){
          const b=other.getBoundingClientRect();
          if(Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1)issues.push([el.className,other.className,'overlap']);
        }
      }
      const mobile=innerWidth<=724;
      const about=nav.querySelector('.nav-pages>.nav-wide .nav-about');
      if(!about||!!about.offsetWidth!==(innerWidth>=1100))issues.push('company link visibility');
      if(mobile){
        const icon=nav.querySelector('.nav-i-hamburger').getBoundingClientRect();
        const button=nav.querySelector('.nav-library>summary').getBoundingClientRect();
        if(icon.width!==24||icon.height!==24)issues.push(['menu icon',icon.width,icon.height]);
        if(button.width!==44||button.height!==44)issues.push(['menu button',button.width,button.height]);
      }
      if(!mobile){
        const header=nav.getBoundingClientRect();
        const target=Math.min(1150,document.documentElement.clientWidth-(innerWidth>=925?48:32));
        if(Math.abs(header.width-target)>1)issues.push(['header width',header.width,target]);
        for(const el of document.querySelectorAll('main,footer.foot,footer.shell,.f-main footer')){
          const box=el.getBoundingClientRect(),css=getComputedStyle(el);
          const left=box.left+parseFloat(css.paddingLeft),right=box.right-parseFloat(css.paddingRight);
          // The portrait journey uses its compact panel inset through 760px
          // (src/portrait/journey/layout.css), even when the header is already wide.
          const inset=innerWidth<=760 && el.matches('main.shell:has(#profile .sm-trail)') ? 12 : 0;
          if(inset && (Math.abs(box.left-header.left)>1||Math.abs(box.right-header.right)>1))issues.push(['portrait shell',box.left,box.right]);
          if(Math.abs(left-header.left-inset)>1||Math.abs(right-header.right+inset)>1)issues.push([el.tagName,'edges',left,right,header.left,header.right]);
        }
        if(document.documentElement.scrollWidth>document.documentElement.clientWidth)issues.push('horizontal overflow');
      }
      const accounts=items.filter(a=>a.closest('.nav-accounts'));
      if(accounts.length!==(mobile?0:1))issues.push('account buttons');
      if(!mobile){
        const account=accounts[0]?.getBoundingClientRect();
        const language=nav.querySelector('.langbtn').getBoundingClientRect();
        const rtl=getComputedStyle(nav).direction==='rtl';
        if(!account||(rtl?language.left<account.right:language.right>account.left))issues.push('language before personal account');
      }
      if(items.filter(el=>el.closest('.nav-audience')).length!==(innerWidth>=790?2:0))issues.push('audience dropdowns');
      if(nav.offsetHeight>(mobile?65:90))issues.push(['tall',nav.offsetHeight]);
      return issues;
    });
    if(result.length)errors.push([lang,sub,width,result]);
  };
  const fit=async(selector,width)=>{
    const box=await page.locator(selector).boundingBox();
    if(!box||box.x<-.5||box.x+box.width>width+.5||box.y+box.height>801) errors.push([lang,width,selector,box]);
  };
  const checkScroll=async()=>{
    await page.waitForFunction(()=>document.documentElement.scrollHeight>innerHeight);
    const state=await page.evaluate(async()=>{
      await document.fonts.ready;
      window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
      const bar=document.querySelector('.topbar').getBoundingClientRect();
      return {y:scrollY,top:bar.top,height:bar.height,padding:parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)};
    });
    const mobile=page.viewportSize().width<=724;
    const where=lang+' '+page.url()+' '+page.viewportSize().width;
    assert(state.y>0,where+' must scroll');
    assert(Math.abs(state.top+(mobile?0:state.y))<1,where+' header position');
    if(mobile)assert(state.padding>=state.height,where+' anchor clearance');
  };
  const home=origin+prefix+'/';
  const checkCurrentAccount=async kind=>{
    const links=page.locator('.sitenav :is(.nav-accounts,.nav-mobile-accounts) a:visible');
    const state=await links.evaluateAll(as=>as.map(a=>{
      const {backgroundColor,color}=getComputedStyle(a);
      return {link:a.className,current:a.getAttribute('aria-current'),backgroundColor,color};
    }));
    const where=lang+' '+page.url()+' '+page.viewportSize().width;
    if(page.viewportSize().width>724){
      assert.deepEqual(state.map(a=>[a.link,a.current]),[['personal-link',kind==='personal'?'page':null]],where);
      assert.equal(await page.locator('.nav-audience .company-link[aria-current="page"]').count(),kind==='company'?1:0,where);
      return;
    }
    assert.equal(state.length,2,where);
    assert.deepEqual(state.filter(a=>a.current==='page').map(a=>a.link),[kind+'-link'],where);
    assert.notEqual(state[0].backgroundColor,state[1].backgroundColor,where);
  };
  const currentMenuColors=async()=>{
    const colors={};
    for(const colorScheme of ['light','dark']){
      await page.emulateMedia({colorScheme});
      colors[colorScheme]=await page.locator('.nav-compact a[aria-current="page"]:visible').evaluate(a=>{
        const {backgroundColor,color}=getComputedStyle(a);
        return {backgroundColor,color};
      });
    }
    return colors;
  };
  const checkAccounts=async(panel='.nav-library .nav-panel')=>{
    const links=page.locator(panel+' a:visible');
    const accounts=page.locator('.nav-mobile-accounts a:visible');
    assert.equal(await accounts.count(),2,lang+' mobile accounts');
    assert.deepEqual(await links.evaluateAll(as=>as.slice(0,2).map(a=>a.href)),[home+'portrait/',home+'business/account/'],lang);
    assert(await accounts.evaluateAll(as=>as.every(a=>{
      const r=a.getBoundingClientRect();
      return r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&a.scrollWidth<=a.clientWidth+1&&
        a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })),lang+' tappable account rows');
  };
  await page.goto(home);
  for (const w of [320,354,355,360,375,386,390,412,446,600,724,725,765,791,850,925,1024,1099,1100,1200,1366]){
    await measure(w,'home');
    if([320,390,791,1366].includes(w))await screenshot('header-'+w,150);
    if([320,724,725,1366].includes(w)){
      await checkScroll();
      await page.evaluate(()=>window.scrollTo(0,0));
    }
  }
  for(const w of [320,390,724,725,789,790,924,925,1024,1100,1366]){
    await page.setViewportSize({width:w,height:800});
    const compact=w<790;
    if(compact)await click('.nav-library>summary');
    for(const kind of ['personal','business']){
      const menu=(compact?'.nav-choice':'.nav-audience')+'.nav-'+kind;
      const title=require('../src/locales/navigation/audiences.json')[lang][kind];
      await click(menu+'>summary');
      const panel=(compact?'.nav-library':menu)+' .nav-panel';
      await fit(panel,w);
      if(compact){
        assert.equal(await page.locator('.nav-title').innerText(),title);
        assert(await page.locator(menu+'>summary').isHidden(),lang+' duplicate heading');
      }
      const items=page.locator(panel+' .nav-products a:visible');
      assert.equal(await items.count(),7,lang+' '+w+' '+kind);
      await page.locator(panel).evaluate(el=>Promise.allSettled(el.getAnimations({subtree:true}).map(a=>a.finished)));
      const invalid=await items.evaluateAll(links=>links.flatMap(a=>{
        const r=a.getBoundingClientRect();
        return r.left>=0&&r.right<=innerWidth+.5&&r.height>=43&&a.scrollWidth<=a.clientWidth+1?[]:
          [[a.textContent,r.left,r.right,r.height,a.scrollWidth,a.clientWidth]];
      }));
      assert.deepEqual(invalid,[],lang+' '+w+' '+kind+' row size');
      if(kind==='business'){
        await page.mouse.move(1,1);
        const colors=await items.evaluateAll(links=>links.map(a=>getComputedStyle(a).backgroundColor));
        assert.equal(colors[0],colors.at(-1),lang+' '+w+' company account and catalog highlight');
        assert.notEqual(colors[0],colors[1],lang+' '+w+' highlighted company account');
      }
      if(w===390||w===1366)await screenshot(kind+'-'+w);
      if(compact){
        await click('.nav-return');
        assert(await page.locator(menu+'>summary').isVisible());
      }else await click(menu+' .nav-dismiss');
    }
    if(compact)await page.keyboard.press('Escape');
  }
  // Use real links on the same document, including the return from a personal
  // catalog to the company view with no fragment.
  for(const w of [390,1366]){
    await page.setViewportSize({width:w,height:800});
    for(const [kind,dest,visible] of [['personal','services/#home','#home'],['business','services/','#org'],
        ['personal','services/#pdf','#pdf'],['business','services/#team','#team'],['business','business/account/','#language']]){
      if(w===390)await click('.nav-library>summary');
      const menu=(w===390?'.nav-choice':'.nav-audience')+'.nav-'+kind;
      await click(menu+'>summary');
      await click(menu+' .nav-products a[href$="/'+dest+'"]');
      await page.waitForURL(home+dest);
      await page.locator(visible).waitFor();
      assert.equal(await page.locator('.nav-section[open]').count(),0);
    }
    await page.goto(home);
  }
  for(const w of [390,1024,1280]){
    await measure(w,'home');
    if(w===390)await checkScroll();
    await click('.nav-catalog>summary');
    await fit('.nav-catalog .nav-panel',w);
    assert.equal(await page.locator('.nav-list a:visible').count(),15);
    const labels=require('../src/locales/navigation/header.json')[lang];
    for(const id of ['grid','types','anxiety','enneagram','socionics']){
      const hint=await page.locator('.nav-list a:has(.nav-i-'+id+') small').innerText();
      assert.equal(hint,labels[id==='grid'?'format':id],lang+' '+id+' menu hint');
    }
    const mutedIcons=await page.locator('.nav-list a').evaluateAll(links=>links
      .filter(a=>getComputedStyle(a.querySelector('.nav-mark svg')).color===getComputedStyle(a.querySelector('small')).color)
      .map(a=>a.pathname));
    assert.deepEqual(mutedIcons,[],lang+' '+w+' muted test icons');
    for(const slug of ['anxiety','enneagram','socionics']){
      assert.equal(await page.locator('.nav-list a:has(.nav-i-'+slug+')').evaluate(a=>a.pathname),prefix+'/'+slug+'/');
    }
    assert.equal(await page.locator('.nav-list a:has(.nav-i-circle)').evaluate(a=>a.pathname),prefix+'/360-feedback/');
    const comparison=await page.locator('.nav-list a:first-child').evaluate(a=>{
      const list=a.parentElement, box=a.getBoundingClientRect(), style=getComputedStyle(a);
      return {path:a.pathname, full:a.offsetWidth===list.clientWidth,
        first:box.bottom<=a.nextElementSibling.getBoundingClientRect().top,
        visible:box.top>=list.closest('.nav-panel').querySelector('.nav-caption').getBoundingClientRect().bottom-1,
        highlighted:style.backgroundColor!==getComputedStyle(a.nextElementSibling).backgroundColor};
    });
    assert.deepEqual(comparison,{path:prefix+'/tests/',full:true,first:true,visible:true,highlighted:true},lang+' '+w);
    const cards=await page.locator('#otherTests').evaluate(section=>{
      const menu=new Map(Array.from(document.querySelectorAll('.nav-list a'),a=>[a.href,a]));
      const tests=Array.from(section.querySelectorAll('.otest'));
      const comparison=section.querySelector('.otest-compare');
      const icon=a=>a.querySelector('.nav-mark svg').outerHTML;
      const color=a=>getComputedStyle(a.querySelector('.nav-mark')).color;
      return {count:tests.length,columns:new Set(tests.map(a=>a.offsetLeft)).size,
        matches:tests.every(a=>icon(a)===icon(menu.get(a.href))&&color(a)===color(menu.get(a.href))),
        compare:comparison.pathname,full:comparison.offsetWidth===section.querySelector('.otest-grid').offsetWidth,
        label:comparison.textContent===menu.get(comparison.href).textContent&&icon(comparison)===icon(menu.get(comparison.href))};
    });
    assert.deepEqual(cards,{count:10,columns:w===390?1:2,matches:true,compare:prefix+'/tests/',full:true,label:true},lang+' '+w);
    const t=require('../src/locales/loyalty/'+lang+'.json');
    for(const kind of ['customer','employee']){
      const card=page.locator('.nav-list a:has(.nav-i-'+kind+'s)');
      assert.equal(await card.locator('b').textContent(),t[kind].title);
      assert.equal(await card.evaluate(a=>a.pathname),prefix+'/business/loyalty/'+kind+'s/');
      assert((await card.locator('small').textContent()).trim());
    }
    await screenshot('catalog-'+w);
    await click('.nav-library>summary');
    assert(await page.locator('.nav-catalog .nav-panel').isHidden());
    if(w<1100){
      const mode=w===390?'mobile':'more';
      if(w===390)await checkAccounts();
      else {
        assert(await page.locator('.nav-medium').isVisible());
        assert(await page.locator('.nav-mobile-accounts').isHidden());
        assert(await page.locator('.nav-library .nav-dismiss').isVisible());
        assert.equal(await page.locator('.nav-compact>a:visible').count(),2);
        assert.equal((await page.locator('.nav-library .nav-panel').boundingBox()).width,382);
        // A click over the dimmed page goes to the header backdrop, even over links.
        assert(await page.evaluate(()=>document.elementFromPoint(90,420).matches('.topbar')));
      }
      await screenshot(mode+'-menu');
      const about=page.locator('.nav-library .nav-about');
      assert.equal(await about.innerText(),labels.about);
      assert.equal(await about.evaluate(a=>a.href),home+'about/');
      assert(await about.isVisible());
      const [materials,hint]=require('../src/locales/navigation/mobile.json')[lang];
      assert.equal(await page.locator('.nav-materials small').innerText(),hint);
      assert.equal(await page.locator('.navmenu summary:visible').count(),0);
      assert.equal(await page.locator('.nav-library .nav-i-close:visible').count(),1);
      await click('.nav-materials');
      assert.equal(await page.locator('.nav-title').innerText(),materials);
      assert.equal(await page.locator('.navmenu summary:visible').count(),14);
      await screenshot(mode+'-topics');
    }else assert(await page.locator('.nav-mobile-accounts').isHidden());
    const mismatches=await page.locator('.navmenu>summary:visible').evaluateAll(rows=>{
      const catalog=[...document.querySelectorAll('.nav-list .nav-mark')].slice(1);
      const same=(a,b)=>a.querySelector('svg').outerHTML===b.querySelector('svg').outerHTML&&
        ['color','backgroundColor'].every(k=>getComputedStyle(a)[k]===getComputedStyle(b)[k]);
      return rows.length!==catalog.length?['count']:rows.filter((row,i)=>{
        const marks=row.querySelectorAll('.nav-mark');
        return marks.length!==1||!marks[0].offsetWidth||!same(marks[0],catalog[i])||row.scrollWidth>row.clientWidth+1;
      }).map(row=>row.textContent);
    });
    assert.deepEqual(mismatches,[],lang+' '+w+' material icons');
    if(w>=1100)await screenshot('materials-'+w);
    await click('.f360-menu summary');
    assert(await page.locator('.f360-menu .navdrop').isVisible());
    assert.equal(await page.locator('.f360-menu a').count(),5);
    for(const kind of ['customer','employee']){
      if(w<1100)await click('.nav-return');
      const group=page.locator('.'+kind+'s-menu');
      await group.locator('summary').click();
      await group.locator('.navdrop').waitFor();
      assert.equal(await group.locator('a').count(),5);
      assert.equal(await group.locator('summary').textContent(),t[kind].title);
      assert.equal(await page.locator('.navmenu[open]').count(),1);
      assert(await group.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await screenshot(kind+'-materials-'+w);
    }
    if(w<1100)await click('.nav-return');
    await click('.eq-menu summary');
    await fit('.nav-library .nav-panel',w);
    assert(await page.locator('.eq-menu .navdrop').isVisible());
    await screenshot('library-'+w);
    await page.keyboard.press('Escape');
    assert(await page.locator('.eq-menu .navdrop').isHidden());
    if(w<1100){
      assert(await page.locator('.eq-menu summary').isVisible());
      await page.keyboard.press('Escape');
      assert(await page.locator('.nav-materials').isVisible());
    }
    await page.keyboard.press('Escape');
    assert(await page.locator('.nav-library .nav-panel').isHidden());
    await click('#langBtn');
    await fit('#langMenu',w);
    await page.keyboard.press('Escape');
    await page.locator('.nav-catalog>summary').press('Enter');
    await click('.nav-catalog .nav-dismiss');
    assert(await page.locator('.nav-catalog .nav-panel').isHidden());
    await page.evaluate(()=>window.scrollTo(0,0));
  }
  for(const w of [320,725,791,925,1099,1100,1366]){
    await page.setViewportSize({width:w,height:800});
    if(w<1100){
      await click('.nav-library>summary');
      assert(await page.locator('.nav-materials').isVisible());
      await fit('.nav-library .nav-panel',w);
      if(w>724){
        await click('.nav-library .nav-dismiss');
        assert(await page.locator('.nav-library .nav-panel').isHidden());
        await click('.nav-library>summary');
      }
    }
    assert.equal(await page.locator('.nav-about:visible').count(),1);
    await click('.nav-about:visible');
    await page.waitForURL(home+'about/');
    await measure(w,'about');
    assert(await page.locator('.topbar .sitenav .nav-about[aria-current="page"]').count()===2);
    assert(await page.locator('footer.foot .footlinks').isVisible());
    assert.equal(await page.locator('header,footer').count(),2);
    await page.goto(home);
  }
  await measure(320,'home');
  await click('.nav-catalog>summary');
  await click('.nav-list a:has(.nav-i-big)');
  await page.waitForURL(home+'big-five/');
  await page.emulateMedia({colorScheme:'light'});
  await measure(320,'big-five');
  await click('.nav-library>summary');
  await checkAccounts();
  await click('.nav-materials');
  await click('.ct-menu summary');
  await click('.ct-menu a:nth-child(3)');
  await page.waitForURL(home+'career-test/what/');
  await measure(791,'career-test/what');
  await screenshot('article-791',210);
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto(home+'career-test/');
  await measure(390,'career');
  await screenshot('career-390',200);
  for(const sub of ['help/','contact/','career-test/','attachment/','services/','portrait/','business/account/','360-feedback/','business/loyalty/customers/','offer/']){
    await page.goto(home+sub);
    assert.equal(await page.locator('.topbar .sitenav a[href$="/help/"]').count(),2,lang+' '+sub);
    for(const width of (sub==='portrait/'?[725,760,761,1024,1440]:[725,1024,1440]))await measure(width,sub);
    if(sub==='portrait/'||sub==='business/account/')await checkCurrentAccount(sub==='portrait/'?'personal':'company');
    else assert.equal(await page.locator('.sitenav :is(.personal-link,.company-link)[aria-current]').count(),0,lang+' '+sub);
  }
  await page.goto(home);
  await measure(390,'home');
  await click('.nav-library>summary');
  await click('.nav-materials');
  await click('.tp-menu summary');
  await click('.nav-return');
  await click('.ct-menu summary');
  assert(await page.locator('.tp-menu .navdrop').isHidden(),lang);
  await page.mouse.click(1,1);
  assert(await page.locator('.nav-library .nav-panel').isHidden(),lang);
  await click('#start');
  assert(await page.locator('.nav-accounts').isHidden(),lang);
  assert(await page.locator('#step').isVisible(),lang);
  await page.goto(home);
  await click('.nav-library>summary');
  await click('.nav-mobile-accounts .personal-link');
  await page.waitForURL(home+'portrait/');
  await checkScroll();
  await click('.nav-library>summary');
  await checkAccounts();
  await checkCurrentAccount('personal');
  const personalColors=await currentMenuColors();
  // The fixed account tabs must not intercept taps at the bottom of the list.
  await click('.nav-materials');
  const panel=page.locator('.nav-library .nav-panel');
  const saved=await panel.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop});
  assert(saved>0);
  await click('.employees-menu summary');
  assert(await page.locator('.employees-menu .navdrop').isVisible());
  await click('.nav-return');
  assert.equal(await panel.evaluate(el=>el.scrollTop),saved,lang+' restore materials scroll');
  await click('.nav-return');
  await click('.nav-mobile-accounts .company-link');
  await page.waitForURL(home+'business/account/');
  await click('.nav-library>summary');
  await checkAccounts();
  await checkCurrentAccount('company');
  const companyColors=await currentMenuColors();
  for(const sub of ['business/loyalty/customers/','about/']){
    await page.goto(home+sub);
    await checkScroll();
  }
  await click('.nav-library>summary');
  await checkAccounts();
  const aboutColors=await currentMenuColors();
  assert.deepEqual(personalColors,aboutColors,lang+' personal menu colors');
  assert.deepEqual(companyColors,aboutColors,lang+' company menu colors');
  await page.keyboard.press('Escape');
  await click('#langBtn');
  assert(await page.locator('#langMenu').isVisible());
  await page.keyboard.press('Escape');
  await click('.topbar .brand');
  await page.waitForURL(home);
  await page.close();
  console.log(lang,'OK');
}
(async()=>{
  const browser=await require('playwright')[process.env.WEBKIT?'webkit':'chromium'].launch();
  try{
    const langs=process.env.LANGS?.split(',')||config.languages;
    for(let i=0;i<langs.length;i+=3)await Promise.all(langs.slice(i,i+3).map(l=>run(browser,l)));
  }finally{await browser.close();console.log(JSON.stringify(errors))}
  assert.equal(errors.length,0);
})().catch(err=>{console.error(err);process.exitCode=1});
