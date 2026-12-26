'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {enOrder,classify,evaluate}=require('../src/enneagram/model');
const {read,samples}=require('../src/enneagram');
const {languages,siteUrl}=require('../site.config.json');
const root=l=>siteUrl+'/'+(l==='en'?'':l+'/')+'enneagram/';
const answers=ids=>enOrder.flatMap(row=>row.map(i=>ids.includes(i)?4:1));
assert.deepEqual(classify([13,11,10,5,4,0,0,6,6]),[0,1]);
assert.deepEqual(classify([12,10,8,2,2,2,0,0,0]),[]);
for(const a of [[],[1,2,3],[0,1,2,3,4,5,6,7,8]])assert.deepEqual(evaluate(answers(a)).ids,[]);
for(const v of [-1,5,1.5,null,'3',true,NaN])assert.throws(()=>evaluate(Array(45).fill(v)));
assert.throws(()=>evaluate(Array(44).fill(0)));
for(let i=0;i<9;i++){
 assert.deepEqual(evaluate(answers([i])).ids,[i]);
 for(let j=i+1;j<9;j++)assert.deepEqual(evaluate(answers([i,j])).ids,[i,j]);
}
const docs=path.resolve(__dirname,'../docs'),file=url=>path.join(docs,new URL(url).pathname);
for(const l of languages){
 const data=read(l),base=root(l);
 const sitemap=fs.readFileSync(path.join(docs,'sitemap-'+l+'.xml'),'utf8'),titles=new Set();
 for(const sub of ['','method/',...data.types.map((_,i)=>'type-'+(i+1)+'/')]){
  const url=base+sub,html=fs.readFileSync(file(url)+'index.html','utf8');
  assert(html.includes('rel="canonical" href="'+url+'"'),url);
  assert(html.includes('name="robots" content="index, follow'),url);
  assert(html.includes('og:image" content="'+base+'cover.png"'),url);
  assert(sitemap.includes('<loc>'+url+'</loc>'),url);
  const title=html.match(/<title>(.+?)<\/title>/)[1];assert(!titles.has(title));titles.add(title);
  const links=Array.from(html.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(links).size,languages.length,url);assert(html.includes('hreflang="x-default" href="'+root('en')+sub+'"'));
  for(const other of languages)assert(links.includes(root(other)+sub),url);
  const ld=Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),m=>JSON.parse(m[1]));
  for(const type of sub?['Article','BreadcrumbList']:['WebApplication','ItemList','BreadcrumbList'])assert(JSON.stringify(ld).includes(type),url+' '+type);
  const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.equal((main.match(/<h1\b/g)||[]).length,1,url);
  assert(!/undefined|NaN|\{\{/.test(main),url);
  assert(main.includes('pubmed.ncbi.nlm.nih.gov/33332604/'));
 }
 for(const sample of samples(l))assert(fs.readFileSync(file(base+sample)).toString('ascii',0,5)==='%PDF-');
 assert(fs.statSync(file(base+'cover.png')).size>5000);
}
console.log('Scoring, all '+languages.length*11+' pages, JSON-LD, sitemaps, alternate URLs, covers and samples OK.');
