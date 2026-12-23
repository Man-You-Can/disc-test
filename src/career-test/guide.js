'use strict';
const fs=require('node:fs'),path=require('node:path');
const model=require('./model')(), icon=require('./icons');
const styles=fs.readFileSync(path.join(__dirname,'guide.css'),'utf8');
const cache=new WeakMap();

module.exports=function guide(L) {
  if (cache.has(L)) return cache.get(L);
  const t=L.content.careerTest, copy=require('./guide.'+L.lang+'.json');
  const pages=copy.articles.map(a=>a.group?{...a,label:t.groups[a.group].name}:a);
  const slugs=new Map(pages.map(a=>[a.slug,a]));
  const groups=new Map(pages.filter(a=>a.group).map(a=>[a.group,a]));
  if (slugs.size!==pages.length || model.keys.some(k=>!groups.has(k))) throw Error('Incomplete career guide');
  for(const a of pages){
    if (!/^[a-z-]+$/.test(a.slug) || !a.title || !a.label || !a.lead || !(a.sections?.length||a.faq?.length) ||
        a.related.some(k=>k===a.slug||!slugs.has(k))) throw Error('Invalid career article: '+a.slug);
  }
  function menu(start){
    return [['nav.career','career-test/',start],...pages.map(a=>['career:'+a.slug,'career-test/'+a.slug+'/',a.label])];
  }
  function links(list,base,esc){
    return '<ul class="cg-links">'+list.map(a=>`<li><a href="${base}${a.slug}/">${esc(a.label)}${icon('arrow')}</a></li>`).join('')+'</ul>';
  }
  function directory(esc){
    return `<section class="ct-section"><h2>${esc(copy.title)}</h2>${links(pages.filter(a=>!a.group),'',esc)}</section>`;
  }
  function groupLinks(esc){
    return '<div class="cg-grid">'+model.keys.map(k=>`<a href="../${groups.get(k).slug}/">${icon(k)}<strong>${esc(t.groups[k].name)}</strong><span>${esc(t.groups[k].brief)}</span></a>`).join('')+'</div>';
  }
  function careers(k,esc){
    return `<h2>${esc(copy.roles)}</h2><ul class="cg-roles">`+model.keys.filter(other=>other!==k).map(other=>{
      const [, [role,task]]=t.pairs[model.pairKey(k,other)];
      return `<li><a href="../${groups.get(other).slug}/">${esc(t.groups[k].name)} + ${esc(t.groups[other].name)}</a><h3>${esc(role)}</h3><p>${esc(task)}</p></li>`;
    }).join('')+'</ul>';
  }
  function* guides(esc,bigfiveCss,form){
    for(const a of pages) {
      const pdf=a.slug==='pdf';
      const faq=a.faq ? [...t.faq,...a.faq] : [];
      const sections=(a.sections||[]).map(([h,...ps])=>
        `<h2>${esc(h)}</h2>`+ps.map(p=>`<p>${esc(p)}</p>`).join('')).join('');
      const answers=faq.map(([q,r])=>`<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('');
      const practice=a.exercise ? `<aside class="cg-exercise"><strong>${esc(copy.practice)}</strong><p>${esc(a.exercise)}</p></aside>` : '';
      const extra={
        'big-five':`<p><a class="btn" href="../../big-five/" data-goal="career-guide-bf">${esc(t.bfButton)}</a></p>`,
        results:`<p><a href="../#example">${esc(t.example)} →</a></p>`,
        report:`<p><a href="../pdf/">${esc(slugs.get('pdf').title)} →</a></p><h2>${esc(t.report.previewTitle)}</h2>
          <p>${esc(t.report.exampleNote)}</p><div class="cg-pages">`+[1,4,13].map((n,i)=>`<a href="../report-${n}.webp"><img src="../report-${n}.webp" width="1124" height="1590" loading="lazy" alt="${esc(t.report.samples[i])}">${esc(t.report.samples[i])}</a>`).join('')+'</div>'
      };
      const content=`<article class="cg-guide"><div class="eyebrow">${esc(t.nav)}</div><h1>${esc(a.title)}</h1>
        <p class="lead">${esc(a.lead)}</p>${pdf?'<div class="card">'+form.html+'</div>':''}
        ${a.slug==='interests'?groupLinks(esc):''}${sections}${a.group?careers(a.group,esc):''}${practice}${require('../test-guide').practical(L,'career',a.slug,esc)}${answers}${extra[a.slug]||''}
        <aside class="bf-cta"><p class="bf-ctat">${esc(copy.cta)}</p><p>${esc(copy.ctaText)}</p>
          <a class="btn" href="../" data-goal="career-article-start">${esc(t.start)}</a></aside>
        <h2>${esc(copy.related)}</h2>${links(a.related.map(k=>slugs.get(k)),'../',esc)}</article>`;
      const first=a.lead.split(/(?<=[.!?؟。！？])\s*/u)[0];
      yield [a.slug,{
        navKey:'career:'+a.slug, title:a.title,description:a.description || (a.lead.length<=175 || first.length<65?a.lead:first),
        article:!pdf && a.slug!=='report', freeTest:true,footer:t.footer,privacy:pdf?L.content.paper.mail.lead:t.privacy,
        privateInputs:pdf,disableClickmap:pdf,content,css:bigfiveCss+'\n'+styles+(pdf?'\n'+form.css:''),
        crumbs:[{name:t.name,href:'../',sub:'career-test/'},{name:a.label}],
        files:['src/career-test/guide.js','src/career-test/guide.css','src/career-test/guide.'+L.lang+'.json','src/career-test/model.js','src/career-test/icons.js']
          .concat(pdf?['src/paper-form.js','src/paper-files.json']:[]),
        pageJs:pdf?form.js:'',
        ldExtra:faq.length?[{'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([name,text])=>
          ({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}]:[]
      }];
    }
  }
  const value={menu,guides,directory,styles,paper:copy.paper,groupPath:k=>groups.get(k).slug+'/'};
  cache.set(L,value);
  return value;
};
