'use strict';
const {directory:copyFor}=require('./localize');
const fs = require('node:fs'), path = require('node:path');
const css = fs.readFileSync(path.join(__dirname,'guide.css'),'utf8');
const cache=new WeakMap();
function forLanguage(L) {
  if(cache.has(L)) return cache.get(L);
  const copy = copyFor(L);
  const articles = copy.articles;
  const bySlug = new Map(articles.map(a => [a.slug,a]));
  const byProfile = new Map(articles.filter(a => a.profile).map(a => [a.profile,a]));
  if (bySlug.size !== articles.length || byProfile.size !== 4) throw Error('Invalid temperament directory');
  for (const a of articles) {
    if (!/^[a-z-]+$/.test(a.slug) || !a.title || !a.label || !a.lead || !(a.sections?.length || a.faq?.length) ||
        a.related.some(slug => !bySlug.has(slug) || slug === a.slug))
      throw Error('Invalid temperament page: ' + a.slug);
  }

  function menu(startLabel) {
    return [['tp:', 'temperament/', startLabel], ...articles.map(a => ['tp:'+a.slug,'temperament/'+a.slug+'/',a.label])];
  }
  function links(list,base,esc) {
    return '<ul class="bf-arts tp-links">' + list.map(a =>
      '<li><a href="'+base+a.slug+'/"><strong>'+esc(a.label)+'</strong><span aria-hidden="true">→</span></a></li>'
    ).join('') + '</ul>';
  }
  function types(t,base,esc,current) {
    const cells = ['LH','HH','LL','HL'].map(id => {
      const a=byProfile.get(id),item=t.typeList.find(([name])=>name===a.label);
      if (!item || a.label!==t.profiles[id][0]) throw Error('Unknown temperament: '+id);
      const text='<strong>'+esc(a.label)+'</strong><span>'+esc(item[1])+'</span>';
      return id===current ? '<div class="tp-t-'+id+'" aria-current="page">'+text+'</div>' :
        '<a class="tp-t-'+id+'" href="'+base+a.slug+'/">'+text+'</a>';
    });
    return '<div class="tp-types">'+cells.join('')+'</div>';
  }
  function directory(t,esc) {
    return '<h2>'+esc(t.types)+'</h2>'+types(t,'',esc)+
      '<h2>'+esc(copy.title)+'</h2>'+links(articles.filter(a=>!a.profile),'',esc);
  }

  function* guides(L,esc,bigfiveCss,form) {
    const t=L.content.temperament;
    for (const a of articles) {
      const isPdf=a.slug==='pdf';
      const sentences=a.lead.split(/(?<=[.!?。？！])\s+/);
      while (sentences.length>1 && sentences.join(' ').length>172) sentences.pop();
      const description=a.description||sentences.join(' ');
      const sections=(a.sections||[]).map(([title,...ps])=>
        '<h2>'+esc(title)+'</h2>'+ps.map(p=>'<p>'+esc(p.trim())+'</p>').join('')
      ).join('');
      const faq=(a.faq||[]).map(([q,answer])=>
        '<details class="tp-answer"><summary>'+esc(q)+'</summary><p>'+esc(answer)+'</p></details>'
      ).join('');
      const sources=a.sources ? '<h2>'+esc(copy.resources)+'</h2><ul>'+copy.sources.map(([label,href])=>
        '<li><a href="'+esc(href)+'" rel="noopener noreferrer">'+esc(label)+'</a></li>').join('')+'</ul>' : '';
      const activity=a.exercise ? '<aside class="tp-activity"><strong>'+esc(copy.example)+'</strong><p>'+esc(a.exercise)+'</p></aside>' : '';
      const map=a.slug==='types'||a.profile ? types(t,'../',esc,a.profile) : '';
      const more=a.slug==='big-five' ? '<p><a href="../../big-five/what/">'+esc(L.content.bigfive.articles.find(x=>x.slug==='what').h1)+' →</a></p>' : '';
      const cta='<aside class="bf-cta"><p class="bf-ctat">'+esc(copy.ctaTitle)+'</p><p>'+esc(copy.ctaText)+'</p>'+
        '<a href="../" class="btn" data-goal="tp-article-start">'+esc(t.start)+'</a></aside>';
      const content='<article class="tp-guide"><div class="eyebrow">'+esc(t.nav)+'</div><h1>'+esc(a.title)+'</h1>'+
        '<p class="lead">'+esc(a.lead)+'</p>'+(isPdf?'<div class="card">'+form.html+'</div>':'')+map+sections+activity+require('../test-guide').practical(L,'temperament',a.slug,esc)+faq+more+cta+sources+
        '<h2>'+esc(copy.related)+'</h2>'+links(a.related.map(slug=>bySlug.get(slug)),'../',esc)+'</article>';
      yield [a.slug,{
        title:a.title,description,article:!isPdf,freeTest:true,navKey:'tp:'+a.slug,
        footer:t.footer,privacy:isPdf?t.paper.privacy:t.footPrivacy,privateInputs:isPdf,content,css:bigfiveCss+'\n'+css+(isPdf?'\n'+form.css:''),
        crumbs:[{name:t.name,href:'../',sub:'temperament/'},{name:a.label}],
        files:['src/temperament/guide.js','src/temperament/localize.js',L.lang==='ru'?'src/temperament/guide.ru.json':'src/temperament/lang/'+L.lang+'.json','src/temperament/guide.css','src/bigfive.css']
          .concat(isPdf?['src/paper-form.js','src/paper-files.json']:[]),
        pageJs:isPdf?form.js:'',
        ldExtra:a.faq?[{'@context':'https://schema.org','@type':'FAQPage',mainEntity:a.faq.map(([q,answer])=>
          ({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:answer}}))}]:[]
      }];
    }
  }
  const value={menu,guides,directory};
  cache.set(L,value);
  return value;
}
module.exports=forLanguage;
