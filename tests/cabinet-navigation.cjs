'use strict';
// Run after a standard build. Navigation is intentionally absent from standalone test pages.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {languages,defaultLang,siteUrl}=require('../site.config.json');
const copy=require('../src/locales/cabinet/public.json');
const root=path.resolve(__dirname,'../docs');
const prefix=l=>l===defaultLang?'':l+'/';
let menus=0;
for(const file of fs.readdirSync(root,{recursive:true}).filter(x=>path.basename(x)==='index.html')){
  const html=fs.readFileSync(path.join(root,file),'utf8');
  const menu=html.match(/<nav class="sitenav\b[^>]*>(.*?)<\/nav>/s);
  if(!menu)continue;
  const first=file.split('/')[0],lang=languages.includes(first)?first:defaultLang;
  const at=new URL(file,siteUrl),body=menu[1];
  const desktop=body.match(/<div class="nav-accounts">(.*?)<\/div>/s)?.[1];
  const mobile=body.match(/<div class="nav-compact"><div class="nav-mobile-accounts">(.*?)<\/div>/s)?.[1];
  assert(desktop&&mobile?.startsWith(desktop),file+' personal account');
  assert(!desktop.includes('company-link'),file+' single desktop account');
  const offers=require('../src/locales/navigation/audiences.json')[lang];
  for(const [kind,destinations] of [
    ['personal',['full-portrait/','extended-report/','pair/','career-test/report/','gift/','services/#pdf','services/#home']],
    ['business',['business/account/','services/#team','360-feedback/companies/','business/loyalty/employees/','business/loyalty/customers/','business/','services/']]
  ]){
    const panels=['nav-choice','nav-section nav-audience'].map(cls=>body.split('class="'+cls+' nav-'+kind+'">')[1]?.split('</details>')[0]);
    const [compact,wide]=panels.map(panel=>{
      assert(panel?.includes(offers[kind]),file+' '+kind);
      return panel.split('<div class="nav-products">')[1]?.split('</div>')[0];
    });
    assert(compact&&compact===wide,file+' same service links in both layouts');
    assert.deepEqual([...wide.matchAll(/<a href="([^"]+)"/g)].map(m=>new URL(m[1],at).href),
      destinations.map(dest=>new URL('/'+prefix(lang)+dest,siteUrl).href),file+' '+kind);
    if(kind==='business')assert(wide.startsWith(mobile.slice(desktop.length)),file+' company account first');
  }
  const links=[...mobile.matchAll(/<a href="([^"]*)" class="(personal|company)-link"([^>]*)>.*?<span>([^<]+)<\/span>(.*?)<\/a>/g)];
  assert.deepEqual(links.map(m=>m[2]),['personal','company'],file);
  assert.equal(links[0][4],require('../src/locales/navigation/header.json')[lang].account,file);
  assert.equal(links[0][3]+links[0][5],'',file);
  assert.equal(new URL(links[0][1],at).pathname,'/'+prefix(lang)+'portrait/',file);
  assert.equal(links[1][4],copy[lang][0],file);
  assert.equal(new URL(links[1][1],at).pathname,'/'+prefix(lang)+'business/account/',file);
  const about=[...body.matchAll(/<a href="([^"]*)" class="nav-about"( aria-current="page")?>([^<]+)<\/a>/g)];
  assert.equal(about.length,2,file);
  for(const [,href,current,text] of about){
    assert.equal(!!current,file===prefix(lang)+'about/index.html',file);
    assert.equal(new URL(href,at).pathname,'/'+prefix(lang)+'about/',file);
    assert.equal(text,require('../src/locales/navigation/header.json')[lang].about,file);
  }
  const items=[...body.matchAll(/<a href="([^"]*)" class="nav-item"/g)];
  const tests=['','big-five/','career-test/','attachment/','temperament/','iq-pilot/','personality-types/','anxiety/','enneagram/',
    'socionics/','emotional-intelligence/','360-feedback/','business/loyalty/customers/','business/loyalty/employees/'];
  assert.deepEqual(items.map(m=>new URL(m[1],at).pathname),['tests/',...tests].map(s=>'/'+prefix(lang)+s),file);
  assert.equal((body.match(/class="navmenu\b/g)||[]).length,tests.length,file);
  const marks=section=>[...section.matchAll(/<span class="nav-mark">(<svg .*?<\/svg>)<\/span>/g)].map(m=>m[1]);
  const catalog=marks(body.split('<div class="nav-list">')[1].split('</details>')[0]).slice(1);
  const materials=[...body.matchAll(/<details class="navmenu[^"]*"><summary[^>]*>(.*?)<\/summary>/g)].flatMap(m=>marks(m[1]));
  assert.equal(catalog.length,tests.length,file);
  assert.deepEqual(materials,catalog,file+' material icons match the catalog before JavaScript');
  const t=require('../src/locales/loyalty/'+lang+'.json');
  for(const kind of ['customer','employee']){
    const sub='/'+prefix(lang)+'business/loyalty/'+kind+'s/';
    const group=body.split('class="navmenu '+kind+'s-menu">')[1]?.split('</details>')[0];
    assert(group?.includes(t[kind].title),file);
    assert.deepEqual([...group.matchAll(/<a href="([^"]+)"/g)].map(m=>new URL(m[1],at).href),
      [sub,'/'+prefix(lang)+'loyalty/respond/#demo='+kind,sub+'#calculation','/loyalty-ui/'+lang+'-'+kind+'.pdf',sub+'#prices'].map(path=>new URL(path,siteUrl).href),file);
  }
  assert(!body.includes('Мой портрет')&&!body.includes('undefined'),file);
  menus++;
}
assert(menus>=languages.length);
for(const lang of languages){
  const read=s=>fs.readFileSync(path.join(root,prefix(lang),s,'index.html'),'utf8');
  const entry=read('business').match(/<aside id="cabinet"[\s\S]*?<\/aside>/)?.[0];
  assert(entry&&!/RUB|USD|EUR/.test(entry),lang);
  const personal=read('portrait');
  // The company app swaps this same navigation in place when the language changes.
  const top=html=>html.match(/<a class="brand" id="brand".*?<\/nav>/s)?.[0];
  const pack=fs.readFileSync(path.join(root,'cabinet','locale-'+lang+'.js'),'utf8');
  const {navigation:companyNav,materials}=JSON.parse(pack.slice(pack.indexOf('=')+1,-1));
  const service=read('services');
  const kits=['kit','big-five/facilitator-kit','big-five/career-kit','career-test/facilitator-kit','temperament/facilitator-kit'];
  const papers=['pdf','big-five/pdf','career-test/pdf','temperament/pdf','attachment/pdf'];
  for(const [items,paths,fragment] of [[materials.kits,kits,''],[materials.papers,papers,'#paper-request']]){
    assert.deepEqual(items.map(row=>row.href).sort(),paths.map(p=>'/'+prefix(lang)+p+'/'+fragment).sort(),lang);
    for(const row of items){
      const sub=row.href.slice(prefix(lang).length+1).split('#')[0];
      const page=read(sub);
      assert(row.name&&service.includes('href="../'+sub+fragment+'"'),lang+' '+sub);
      if(fragment){
        assert(page.includes('id="paper-request"')&&page.includes('id="pmForm"')&&!row.price,lang+' '+sub);
      }else{
        assert(page.includes('id="buy"')&&/id="(kitBuy|ckForm)"/.test(page),lang+' '+sub);
        const card=service.split('<section class="service">').find(part=>part.includes('href="../'+sub+'"'));
        assert(row.info&&card.includes('<bdi class="price">'+row.price+'</bdi>'),lang+' '+sub+' price');
      }
    }
  }
  assert.equal(companyNav,top(personal),lang+' account menus');
  const normalize=(html,page)=>top(html).replace(/href="([^"]*)"/g,(_,url)=>'href="'+new URL(url,new URL(page,siteUrl)).pathname+'"')
    .replaceAll(' aria-current="page"','').replace(/>\s+</g,'><');
  assert.equal(normalize(personal,prefix(lang)+'portrait/'),normalize(read(''),prefix(lang)),lang+' home header');
  assert(personal.includes('data-account="personal"')&&personal.includes('id="brand" href="/'+prefix(lang)+'"'),lang);
  const picker=html=>html.match(/<details id="language"[\s\S]*?<\/details>/)?.[0];
  const appearance=html=>picker(html).replace(/aria-label="[^"]+"| href="[^"]*\/"/g,'');
  for(const sub of ['business/account','business/account/tests']){
    const html=read(sub);
    assert(html.includes('noindex')&&html.includes('/cabinet/locale-'+lang+'.js?v='),lang);
    assert(html.includes('data-account="company"')&&html.includes('id="company-controls"'),lang);
    assert.equal(top(html),companyNav,lang+' '+sub+' static header');
    assert.equal(appearance(html),appearance(personal),lang+' '+sub);
    const options=[...picker(html).matchAll(/<a href="([^"]+)" [^>]+data-lang="([^"]+)"( aria-current="page")?>/g)];
    assert.deepEqual(options.map(x=>x[2]),languages);
    for(const [,url,code,current] of options){
      assert.equal(url,'/'+prefix(code)+sub+'/');
      assert.equal(!!current,code===lang);
      assert(html.includes('<symbol id="flag-'+code+'"'));
    }
  }
}
console.log(menus,'direct company links and',languages.length,'localized account entry points OK');
