'use strict';
// Run after a full build. Inspect the HTML a client gets before executing JavaScript.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cfg=require('../site.config.json');
const {prefix,slugs}=require('../src/eq');
const docs=path.resolve(__dirname,'../docs');
const read=f=>fs.readFileSync(path.join(docs,f),'utf8');
const langPath=l=>l===cfg.defaultLang?'':l+'/';
const tags=l=>[].concat(cfg.hreflang[l]||l);
const titles=new Set(),descriptions=new Set(),urls=new Set();
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xmlIndex=read('sitemap.xml');
let alternates=0;
for(const lang of cfg.languages){
  const sitemap=read('sitemap-'+lang+'.xml');
  assert(xmlIndex.includes('<loc>'+cfg.siteUrl+'/sitemap-'+lang+'.xml</loc>'),lang);
  const local=require('../src/typo')(require('../src/locales/'+lang+'.json'));
  const d=local.content.eqSearch;
  const img='/og/eq/'+lang+'.png',bytes=fs.readFileSync(path.join(docs,img));
  assert.equal(bytes.readUInt32BE(16),1200);
  assert.equal(bytes.readUInt32BE(20),630);
  assert(fs.readFileSync(path.resolve(docs,'../src/assets'+img)).equals(bytes),lang);
  const sale=require('../src/eq/product').product(lang);
  const slots=[...sitemap.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([\d-]+)<\/lastmod>(.*?)<\/url>/gs)]
    .filter(m=>m[1].includes('/'+prefix));
  assert.equal(slots.length,1+slugs.length,lang);
  for(const key of ['test',...slugs]){
    const sub=prefix+(key==='test'?'':key+'/'), file=langPath(lang)+sub+'index.html';
    const urlFor=l=>cfg.siteUrl+'/'+langPath(l)+sub, url=urlFor(lang);
    const html=read(file),head=html.slice(0,html.indexOf('</head>'));
    const body=html.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
    const one=(input,rx)=>{
      const matches=[...input.matchAll(rx)];
      assert.equal(matches.length,1,file+' '+rx);return matches[0][1]
    };
    const meta=name=>one(head,new RegExp('<meta (?:name|property)="'+name+'" content="([^"]*)"','g'));
    const title=one(head,/<title>(.*?)<\/title>/g),description=meta('description');
    const heading=one(body,/<h1\b[^>]*>(.*?)<\/h1>/g);
    const seo=d[key];
    assert.equal(title,escape(seo.title),file);
    assert.equal(description,escape(seo.description),file);
    if(key!=='test')assert.equal(heading,title,file);
    assert(one(body,/<p class="lead" id="summary">([^<]+)<\/p>/g).length>20,file);
    assert(!/[\uFFFD]|undefined|NaN/.test(title+description+heading),file);
    assert(body.includes('rel="author"'),file);
    assert(!titles.has(title)&&!descriptions.has(description),file);
    titles.add(title);descriptions.add(description);urls.add(url);
    assert.equal(one(head,/<link rel="canonical" href="([^"]+)"/g),url);
    assert.equal(meta('robots'),'index, follow, max-image-preview:large',file);
    assert.equal(meta('og:title'),title);
    assert.equal(meta('og:description'),description);
    assert.equal(meta('og:url'),url);
    assert.equal(meta('og:image'),cfg.siteUrl+img);
    assert(meta('og:image:alt').includes('30'),file);
    assert.equal(meta('og:image:width'),'1200');
    assert.equal(meta('og:image:height'),'630');
    assert.equal(meta('twitter:card'),'summary_large_image');
    assert.equal(meta('twitter:image'),cfg.siteUrl+img);
    const entry=slots.find(m=>m[1]===url);
    assert(entry,file);
    const expected=cfg.languages.flatMap(l=>tags(l).map(tag=>[tag,urlFor(l)]));
    expected.push(['x-default',urlFor(cfg.defaultLang)]);
    for(const input of [head,entry[3]]){
      const attrs=[...input.matchAll(/<(?:xhtml:)?link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]);
      assert.deepEqual(attrs,expected,file);
    }
    alternates+=expected.length;
    const ld=JSON.parse(one(head,/<script type="application\/ld\+json">([^<]+)<\/script>/g));
    const page=ld[0];
    assert.equal(page.url,url);
    assert.equal(page.description,seo.description);
    assert.equal(page.inLanguage,tags(lang)[0]);
    assert.equal(page.isAccessibleForFree,true);
    const crumbs=ld.find(x=>x['@type']==='BreadcrumbList');
    assert.equal(crumbs.itemListElement.at(-1).item,url);
    if(key==='test'){
      assert.equal(page['@type'],'WebApplication');
      assert.equal(page.hasPart.length,slugs.length);
      assert.equal(page.image,cfg.siteUrl+img);
      assert.equal(page['@id'],url+'#test');
      assert.deepEqual(page.hasPart.map(x=>x.url),slugs.map(x=>url+x+'/'));
      assert.equal(page.offers.price,0);
      assert.equal(page.offers.priceCurrency,sale.currency);
      assert(body.includes(escape(d.example.answer))&&body.includes(escape(d.cost.answer)),file);
      const scores=[...body.matchAll(/<dd><bdi dir="ltr">(\d) \/ 4<\/bdi><\/dd>/g)].map(m=>Number(m[1]));
      assert.deepEqual(scores,[4,1,3,4,2],file);
      for(const id of ['eq-order','eq-buy','eq-runner'])assert(body.includes('id="'+id+'" data-nosnippet hidden'),file);
    }else{
      assert.equal(page.about['@id'],url.slice(0,-(key.length+1))+'#test');
      if(key==='what'){
        assert(body.includes(escape(d.compare.answer))&&body.includes('href="../../iq-pilot/"'),file);
        assert(body.includes(escape(d.method)),file);
        assert.equal(page.citation.length,2);
        for(const href of page.citation)assert(body.includes('href="'+href+'"'),file);
      }
      if(['report','faq'].includes(key)){
        assert(body.includes(escape(sale.once)),file);
        assert.equal(page.primaryImageOfPage.url,cfg.siteUrl+img);
      }
      if(key==='faq'){
        assert.equal(page['@type'],'FAQPage');
        assert.equal(page.mainEntity.length,9);
        for(const q of page.mainEntity)assert(body.includes('<summary>'+escape(q.name)+'</summary><p>'+escape(q.acceptedAnswer.text)+'</p>'),file);
      }else if(key==='report'){
        assert.equal(page['@type'],'WebPage');
        assert.equal(page.hasPart.length,2);
        for(const pdf of page.hasPart){
          const fileName=new URL(pdf.url).pathname.split('/').pop();
          assert.equal(pdf.url,new URL('../'+fileName,url).href);
          assert.equal(pdf.encodingFormat,'application/pdf');
          assert(body.includes('href="../'+fileName+'"'),file);
        }
      }else{
        assert.equal(page['@type'],'Article');
        assert.equal(page.mainEntityOfPage,url);
        assert.equal(page.dateModified,entry[2]);
        assert(page.datePublished<=page.dateModified);
        assert(ld.some(x=>x['@type']==='Organization'&&x['@id']===page.author['@id']));
        assert.equal(page.image,cfg.siteUrl+img);
        if(key==='results')assert(body.includes('id="eq-score"'),file);
      }
    }
  }
}
assert.equal(urls.size,cfg.languages.length*(slugs.length+1));
console.log(urls.size,'EQ URLs, titles, descriptions, static summaries, structured data and sitemap entries OK,',alternates,'alternate links per format');
