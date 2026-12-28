'use strict';
const fs=require('node:fs'),path=require('node:path');
const copy=require('../locales/cabinet/public.json');
const enabled=process.env.CABINET_SITE!=='0';
const languages=require('./languages.json');
const account=lang=>(lang==='en'?'':'/'+lang)+'/business/account/';
const sample=require('./team-sample');
const nav=L=>enabled?[['cabinet','business/account/',copy[L.lang][0]]]:[];
function entry(L,esc) {
  if(!enabled)return '';
  const [name,lead,create,enter,contact]=copy[L.lang],url=account(L.lang);
  return `<aside id="cabinet" class="card" style="padding:20px;margin-block:24px;border:1px solid var(--line,#ddd);border-radius:18px"><strong>${esc(name)}</strong>
    <p>${esc(lead)}</p><p><a class="btn" href="${url}#register">${esc(create)}</a> · <a href="${url}#login">${esc(enter)}</a> · <a href="${url}#consult">${esc(contact)}</a></p></aside>`;
}
function questions(L,lang){
  if(!L.content.temperament)require('../temperament/build').prepare(L);
  const {bigfive:bf,careerTest:cr,temperament:tp}=L.content;
  const at=require('../attachment/lang/'+lang+'.json');
  const common=id=>['EN','AS','VO','WI'].includes(id.slice(0,2));
  const order=require('../bigfive')().ORDER;
  const items=[...order.filter(common),...order.filter(id=>!common(id))].map(id=>bf.items[id]);
  const career=require('../career-test/model')();
  const names=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,v.name]));
  const prompts=career.order.map(id=>cr.groups[id[0]].items[id[1]]);
  if([...items,...prompts].some(s=>!s))throw Error('Missing questionnaire text');
  return {bf:{items,scale:bf.scale,names:names(bf.traits)},tp:tp.profiles,
    cr:{items:prompts,v1:require('../career-test/legacy.json')[L.lang].items,order:career.order,scale:cr.options,names:names(cr.groups),prompt:cr.prompt},
    at:{items:at.questions,scale:at.ui.labels,profiles:at.profiles,intro:at.ui.intro,names:{anx:at.ui.anx,avo:at.ui.avo}}};
}
function build(out,locales,endpoint,keys,accountHeader,accountCounter,materials){
  if(!enabled)return;
  accountHeader??=require('../navigation/account-header')(locales);
  const dir=path.join(out,'cabinet');
  fs.mkdirSync(dir,{recursive:true});
  const data={},workspace=require('../locales/cabinet/workspace.json'),entryCopy=require('../locales/cabinet/entry.json');
  const training=require('../locales/cabinet/training.json');
  for(const lang of Object.keys(languages)){
    const L=require('../locales/'+lang+'.json');
    if(Object.keys(training[lang]).join()!==Object.keys(training.ru).join()||Object.values(training[lang]).some(x=>!x.trim()))throw Error('Missing workshop copy '+lang);
    if(Object.keys(workspace[lang]).join()!==Object.keys(workspace.en).join()||Object.values(workspace[lang]).some(x=>!x.trim()))throw Error('Missing company copy '+lang);
    if(Object.keys(entryCopy[lang]).join()!==Object.keys(entryCopy.en).join()||Object.values(entryCopy[lang]).some(x=>!x.trim()))throw Error('Missing company entry copy '+lang);
    const {currency,price}=L.content.services;
    if(!['RUB','USD','EUR'].includes(currency)||!price.includes('{price}'))throw Error('Missing report currency '+lang);
    const display={currency,price,locale:L.dateLocale};
    data[lang]={display,help:require('../locales/help/'+lang+'.json').nav,contact:L.ui['nav.contact'],workspace:workspace[lang],discNames:[...'DISC'].map(k=>L.keys[k]),questions:questions(L,lang),navigation:accountHeader.navigation(lang),t:require('../locales/cabinet/'+lang+'.json'),
      confirmation:require('../locales/cabinet/confirmation.json')[lang],
      teamSample:sample.data(lang),materials:materials?.[lang],training:training[lang],
      companyName:copy[lang][0],entry:entryCopy[lang],
      profiles:Object.fromEntries(Object.entries(L.profiles).map(([k,p])=>[k,{name:p.name,summary:p.summary}])),
      most:L.ui['test.mostHead'].replace(/<br\s*\/?>/g,' '),least:L.ui['test.leastHead'].replace(/<br\s*\/?>/g,' '),
      blocks:JSON.parse(keys.replaceAll("'",'"')).map((k,i)=>[...k].map(c=>L.blocks[i][c]))};
  }
  if(process.env.F360_SITE==='1'&&process.env.F360_VISIBLE==='1'){
    for(const [lang,pack] of Object.entries(data)){
      const t=require('../feedback360/content')(lang);
      pack.t={...pack.t,F360:t.title,F360_review:t.feedback,...Object.fromEntries(Object.entries(t.roles).map(([role,label])=>['F360_'+role,label]))};
    }
  }
  for(const [lang,pack] of Object.entries(data)){
    if(Object.keys(pack.t).join()!==Object.keys(data.pt.t).join()||Object.values(pack.t).some(x=>!x?.trim()))throw Error('Cabinet locale mismatch '+lang);
    const thinking=require('./thinking-'+lang+'.json');
    if(thinking.version!=='iq-'+lang+'-pilot-0.1'||thinking.items.length!==32)throw Error('Thinking form mismatch '+lang);
    fs.writeFileSync(path.join(dir,'locale-'+lang+'.js'),'CABINET.data['+JSON.stringify(lang)+']='+JSON.stringify(pack)+';');
    fs.writeFileSync(path.join(dir,'thinking-'+lang+'.js'),'CABINET.data['+JSON.stringify(lang)+'].questions.thinking='+JSON.stringify(thinking)+';');
  }
  const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
  const tariffs=JSON.stringify(require('../services/pricing').tariffs);
  const panels=source('workspace.js').replace('/* estimate */null',()=>`(${require('./estimate')}).bind(null,${tariffs})`)
    .replace('/* team sample */',()=>sample.workspace)+'\n'+source('training.js');
  fs.writeFileSync(path.join(dir,'app.js'),accountCounter+'\n'+source('app.js').replace('/* workspace */',()=>panels)+'\n'+accountHeader.script+'\n');
  fs.writeFileSync(path.join(dir,'style.css'),source('style.css')+'\n'+source('workspace.css')+'\n'+source('entry.css')+'\n'+source('team-sample.css')+'\n'+source('training.css')+'\n'+accountHeader.css);
  if(process.env.LOYALTY_SITE==='1'&&process.env.LOYALTY_CABINET!=='0')require('../loyalty/bridge')({dir,data});
  fs.appendFileSync(path.join(dir,'style.css'),'\n'+source('theme.css'));
  const hash=require('node:crypto').createHash('sha256');
  const models=';\nconst markets=('+require('./markets').toString()+')();\nconst careerModel='+require('../career-test/model').toString()+';';
  for(const file of ['app.js','style.css'])hash.update(fs.readFileSync(path.join(dir,file)));
  const version=hash.update(JSON.stringify([data,languages,endpoint])).update(models).digest('hex').slice(0,12);
  fs.writeFileSync(path.join(dir,'data.js'),'const CABINET='+JSON.stringify({data:{},languages,version,endpoint:endpoint+'/business/v1/'})+models);
  const fonts=fs.readFileSync(path.join(__dirname,'../assets/fonts/fonts.css'),'utf8').replaceAll('__FONTS__','/fonts/');
  fs.writeFileSync(path.join(dir,'fonts.css'),fonts);
  for(const L of locales.filter(l=>data[l.lang]))for(const sub of ['','tests/']){
    const base=path.join(out,account(L.lang),sub);
    fs.mkdirSync(base,{recursive:true});
    const {t}=data[L.lang];
    const html=`<!doctype html><html lang="${L.lang==='pt'?'pt-BR':L.lang}" data-locale="${L.lang}" dir="${L.lang==='ar'?'rtl':'ltr'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#F3F4F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14171B" media="(prefers-color-scheme: dark)">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src ${new URL(endpoint).origin}; base-uri 'none'; form-action 'none'; img-src 'self' data:; frame-src blob:">
<title>${sub?t.mine:data[L.lang].companyName} · DISC</title><link rel="icon" href="/favicon.svg?v=selfmio" type="image/svg+xml">
<link rel="stylesheet" href="/cabinet/fonts.css"><link rel="stylesheet" href="/cabinet/style.css?v=${version}">
<script defer src="/cabinet/data.js?v=${version}"></script><script defer src="/cabinet/locale-${L.lang}.js?v=${version}"></script><script defer src="/cabinet/app.js?v=${version}"></script></head>
<body>${accountHeader.render(L,code=>account(code)+sub,'company',t.locale)}
<div id="company-controls"></div><div id="notice" role="status"></div><main tabindex="-1">${t.loading}</main><dialog aria-labelledby="dialog-title"></dialog></body></html>`;
    fs.writeFileSync(path.join(base,'index.html'),html);
  }
}
module.exports={entry,nav,build};
