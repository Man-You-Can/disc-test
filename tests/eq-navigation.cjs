'use strict';
// Run after the standard full build. Check HTML before any JS executes.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const cfg=require('../site.config.json'),g=require('../src/eq');
const stage=path.join(__dirname,'../docs');
const read=(file,root=stage)=>fs.readFileSync(path.join(root,file),'utf8');
const ld=html=>[...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].flatMap(m=>JSON.parse(m[1]));
const site=new URL(cfg.siteUrl);
const prefix=l=>l===cfg.defaultLang?'':l+'/';
const slugs=['','what','self-awareness','pause','assumptions','support','feelings','results','practice','report','faq'];
assert.deepEqual(g.slugs,slugs.slice(1));
const base=(l,k='')=>prefix(l)+'emotional-intelligence/'+(k?k+'/':'');
const route=(l,k)=>new URL(base(l,k),site).href;
let menus=0,articles=0,links=0,papers=0;
for(const f of fs.readdirSync(stage,{recursive:true}).filter(s=>path.basename(s)==='index.html')){
 const s=read(f),nav=s.match(/<nav class="sitenav\b[^>]*>(.*?)<\/nav>/s);
 if(!nav)continue;
 const l=cfg.languages.includes(f.split('/')[0])?f.split('/')[0]:cfg.defaultLang;
 const box=nav[1].match(/<details class="navmenu eq-menu"><summary(.*?)><span class="nav-mark"><svg class="nav-icon nav-i-eq".*?<\/svg><\/span>([^<]+)<svg.*?<\/summary><div class="navdrop">(.*?)<\/div><\/details>/s);
 assert(box,f);assert.equal(box[1].includes('cur'),f.startsWith(base(l)),f);
 const targets=[...box[3].matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
 assert.equal(targets.length,11,f);assert.equal(new Set(targets.map(x=>x[3])).size,11,f);
 const at=new URL(f,site);
 // Private accounts share the header but have a separate legal footer.
 if(!s.includes('class="wrap account-site"')){
  const foot=s.match(/<nav class="materials"[^>]*>(.*?)<\/nav>/s);
  assert(foot,f);
  const fl=[...foot[1].matchAll(/<a href="([^"]*emotional-intelligence\/)"[^>]*>([^<]+)<\/a>/g)];
  if(f===base(l)+'index.html')assert(foot[1].includes('<span aria-current="page">'+box[2]+'</span>'),f);
  else{
   assert.equal(fl.length,1,f);assert.equal(fl[0][2],box[2]);assert.equal(new URL(fl[0][1],at).href,route(l));
  }
 }
 targets.forEach(([,href,attrs],i)=>{
  assert.equal(new URL(href,at).href,route(l,slugs[i]),f);
  assert.equal(attrs.includes('aria-current="page"'),base(l,slugs[i])+'index.html'===f,f);
 });
 menus++;
}
const product=require('../src/eq/product').product;
for(const lang of cfg.languages){
 const home=prefix(lang),map=read('sitemap-'+lang+'.xml');
 const titles=new Set(),descriptions=new Set();
 const tag=lang==='en'?'':lang+'/';
 const title=read(home+'emotional-intelligence/index.html').match(/<h1>(.*?)<\/h1>/s)[1];
 for(const [sub,goal,count] of [['','home-eq',1],['tests/','tests-eq',2]]){
  const f=home+sub+'index.html',s=read(f);
  const main=s.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const cards=[...main.matchAll(/<a [^>]*href="([^"]+)" data-goal="([^"]+)"[^>]*>(.*?)<\/a>/gs)].filter(m=>m[2]===goal);
  assert.equal(cards.length,count,f);
  for(const [,href] of cards)assert.equal(new URL(href,new URL(f,site)).href,route(lang),f);
  if(sub){
    const collect=ld(s).find(t=>t['@type']==='ItemList').itemListElement;
    assert.equal(collect.length,11,f);assert.equal(collect.filter(o=>o.url===route(lang)).length,1,f);
    assert(main.includes('href="../emotional-intelligence/what/"'),f);
  }
 }
 for(const k of slugs){
  const f=base(lang,k)+'index.html',url=route(lang,k);
  const s=read(f),guide=s.match(/<article class="eq-guide"[^>]*>(.*?)<\/article>/s)[1];

  assert.equal((guide.match(/<h1>/g)||[]).length,1,f);
  assert(!/(undefined|\bNaN\b|\[object Object\]|__\w+__)/.test(guide),f);
  if(k==='what')assert(guide.includes('id="eq-vs-iq"')&&guide.includes('href="../../iq-pilot/"'),f);
  else assert(!/\bIQ\b|iq-pilot\//.test(guide),f);
  titles.add(s.match(/<title>(.*?)<\/title>/s)[1]);descriptions.add(s.match(/<meta name="description" content="(.*?)">/)[1]);
  assert(map.includes('<loc>'+url+'</loc>'),url);
  assert(s.includes('<link rel="canonical" href="'+url+'">'),url);
  for(const to of cfg.languages)assert(s.includes('href="'+route(to,k)+'"'),url+' '+to);
  if(!k){
   const x=product(lang);
   assert(s.includes("post('eq/order',body)") && s.includes('webvisor:false,clickmap:false'));
   for(const name of ['services','offer','privacy','consent','refund']){
    const doc=read(home+name+'/index.html');
    assert.equal(doc.split('id="eq"').length,2);
    if(['services','offer'].includes(name))assert(doc.includes(x.once),lang+' '+name);
   }
   assert(s.includes(x.once)&&s.includes(x.consent)&&s.includes(x.terms),lang);
  }
  links+=(guide.match(/<a /g)||[]).length;
  const graph=ld(s);
  if(!k)assert.equal(graph.find(q=>q['@type']==='WebApplication').hasPart.length,10,f);
  else{
   assert(guide.includes('href="../"'),f);
   for(const to of slugs.slice(1))if(k!==to)assert(guide.includes('href="../'+to+'/"'),f+' '+to);
   if(k==='faq')assert.equal(graph.find(q=>q['@type']==='FAQPage').mainEntity.length,9);
   else if(k==='report'){
    assert.equal((guide.match(/<details/g)||[]).length,10,f);
    const files=[...guide.matchAll(/href="\.\.\/([^"]+\.pdf)"/g)];
    assert.equal(files.length,2);
    for(const [,file] of files){
      const src=path.resolve(__dirname,'../src/eq/samples',file);
      assert(fs.readFileSync(src).equals(fs.readFileSync(path.join(stage,base(lang),file))),file);papers++;
    }
   }else assert(graph.some(q=>q['@type']==='Article'),f);
  }
  articles++;
 }
 assert.equal(titles.size,11,lang);assert.equal(descriptions.size,11,lang);
}
console.log({menus,articles,links,papers,languages:cfg.languages.length});
