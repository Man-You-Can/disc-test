'use strict';
const fs=require('node:fs'),path=require('node:path');
const {short,count,get}=require('./copy');
const prefix='socionics/', items=require('./items.json'),cube=require('./art');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
function card(L){
 const l=L.lang,d=get(l),common=require('../eq').read(L);
 return {test:'socionics',name:d.name,text:l==='ru'?'Узнайте, какой социотип вам ближе, посмотрите результаты по четырём шкалам и сравните два стиля общения.':d.lead,
  facts:[d.time,count(l),l==='ru'?'Бесплатно':common.free],button:common.start,more:d.method};
}
function nav(L,start){
 const d=get(L.lang);
 return ['socionics',d.short,[['socionics',prefix,start],['soc:types',prefix+'types/',d.types],['soc:method',prefix+'method/',d.method],['soc:pair',prefix+'#compare',d.compare],['soc:pdf',prefix+'#reports',d.reports]],' sc-menu'];
}
function catalog(L,t){
 const a=card(L),d=get(L.lang);
 const lead=L.lang==='ru'?'Выберите, что хотите узнать о себе. Каждый тест можно пройти бесплатно и получить результат без регистрации.':t.lead;
 const title=L.lang==='ru'?'9 бесплатных тестов о характере, общении, мышлении и работе':t.title;
 return {...t,title,h1:title,lead,items:t.items.concat(a),guide:{...t.guide,questions:{...t.guide.questions,socionics:{question:d.question,result:a.text}}}};
}
function descriptor(l='ru'){
 const {axes,name,profiles,note,explanation,middle}=get(l);
 return {kind:'socionics',max:32,name,labels:axes.map(x=>x.right),axes:axes.map(a=>[a.left,a.right,...a.notes]),
  names:profiles.map(p=>p.label+' · '+(l==='ru'?p.name.toLowerCase():p.name)),note,explanation:l==='ru'?explanation+' '+middle:explanation,rtl:l==='ar'};
}
function pages(L,esc,endpoint,root){
 const l=L.lang,ru=l==='ru',d=get(l),{axes,profiles,products,note}=d,base='/'+root+prefix,all=[],a=card(L);
 const files=['index.js','items.json','copy.js','wording.json','aliases.json','content.js','model.js','checkout.js','run.js','result.js','result.css','icons.json','ui/'+l+'.json','style.css','test.css','art.js',...(ru?[]:['lang/'+l+'.json'])].map(f=>'src/socionics/'+f);
 const link=(href,text)=>'<a href="'+href+'">'+esc(text)+'</a>';
 const typeLabel=p=>'<bdi>'+esc(p.label)+'</bdi><span class="sc-full-name">'+esc(p.name)+'</span>';
 const typesLink=link(base+'types/',ru?'Все 16 социотипов':d.types),method=link(base+'method/',ru?'Как считаются баллы':d.method);
 const text=s=>'<p>'+esc(s)+'</p>',head=s=>'<h2>'+esc(s)+'</h2>';
 function add(slug,title,description,content,navKey,opts={}){
  const crumbs=[{name:L.ui['nav.tests'],href:'/'+root+'tests/',sub:'tests/'}];
  if(slug)crumbs.push({name:a.name,href:base,sub:prefix});
  if(slug.startsWith('types/')&&slug!=='types/')crumbs.push({name:d.types,href:base+'types/',sub:prefix+'types/'});
  crumbs.push({name:slug?title:a.name,sub:prefix+slug});
  all.push([prefix+slug,{title:title+' · DISC Test',description,navKey,crumbs,noDate:true,footer:d.short+' · disc-test.org',disableClickmap:true,files,css:read('style.css')+(slug?'':read('test.css')+read('result.css')),content:'<article class="sc">'+content+'</article>',...opts}]);
 }
 const {questions,...copy}=d;
 const data={...copy,account:require('../locales/navigation/header.json')[l].account,icons:require('./icons.json'),lang:l,items:ru?items:items.map(([k,sign],i)=>[k,sign,questions[i]]),endpoint,start:a.button,free:a.facts[2]};
 const js='(function(){\n'+read('model.js').split('if(typeof module')[0]+'\n'+read('checkout.js')+'\n'+read('result.js')+'\n'+read('run.js')+'\nstartSocionics('+JSON.stringify(data).replaceAll('<','\\u003c')+');\n})();';
 const reports=Object.entries(products).map(([id,p])=>'<div class="sc-box"><h3>'+esc(p.title)+'</h3>'+text(p.detail)+'<p><strong><bdi>'+esc(p.money)+'</bdi></strong> · <a href="'+p.file+'" target="_blank" rel="noopener">'+esc(d.preview)+' ↗</a></p>'+link(id==='socduo'?'#compare':'#sc-personal',(id==='socduo'?d.compare:a.button)+' →')+'</div>').join('');
 const select=(name,label,sel)=>'<label class="sc-picker">'+esc(label)+'<select class="ym-disable-keys" id="sc-'+name+'">'+profiles.map((p,i)=>'<option value="'+i+'"'+(i===sel?' selected':'')+'>'+p.label+' · '+esc(p.name)+'</option>').join('')+'</select></label>';
 const intro='<div id="sc-intro"><div class="sc-hero"><div><div class="eyebrow">'+esc(a.facts.join(' · '))+'</div><h1>'+esc(a.name)+'</h1></div>'+cube+'</div>'+
 '<p class="lead">'+esc(d.lead)+'</p><div class="sc-controls"><button class="btn" type="button" id="sc-start">'+esc(ru?'Пройти бесплатно':a.button)+'</button><button class="sc-text" id="sc-resume" hidden>'+esc(d.resume)+'</button>'+link('#compare',d.compare)+'</div>'+
 '<p class="sc-fine">'+esc((ru?'Результат можно посмотреть и сохранить без электронной почты. ':'')+note)+'</p><noscript>JavaScript · '+typesLink+'</noscript>'+
 '<section class="sc-box sc-tint"><div class="eyebrow">'+esc(d.example)+'</div>'+'<h2>'+typeLabel(profiles[15])+'</h2>'+text(profiles[15].about)+'<p><strong>'+esc(d.phrase)+'</strong><br><q>'+esc(profiles[15].phrase)+'</q></p></section>'+
 text(d.middle)+'<p>'+method+' · '+typesLink+'</p></div>';
 const panel=id=>'<section hidden id="sc-'+id+'" class="sc-box ym-hide-content" data-nosnippet></section>';
 const compare='<section id="compare">'+head(ru?'Сравнение двух стилей общения':d.compare)+text(ru?'Выберите два социотипа для сравнения. В примерах разговора первый участник начинает, второй отвечает. Указывать имена или передавать личные результаты не нужно.':d.compareIntro)+
 '<div class="sc-grid ym-hide-content sc-selects">'+select('first',ru?'Первый тип':'A',15)+select('second',ru?'Второй тип':'B',1)+'</div><div class="sc-controls"><button id="sc-compare" class="btn">'+esc(ru?'Сравнить бесплатно':d.compare+' · '+a.facts[2])+'</button></div><div class="ym-hide-content" id="sc-comparison" data-nosnippet aria-live="polite"></div>'+panel('socduo')+'</section>';
 add('',ru?'Тест по соционике онлайн — 16 социотипов':d.name+' — '+d.types,ru?'Ответьте на 32 вопроса, узнайте свой социотип и сравните два стиля общения. Бесплатный результат без регистрации. Примеры личного и парного отчётов.':d.lead,
 panel('order')+'<div id="sc-personal"></div>'+intro+'<div hidden class="ym-hide-content" id="sc-stage" data-nosnippet></div>'+panel('socionics')+'<div id="sc-more">'+compare+
 '<section id="reports">'+head(d.reports)+(ru?text('Краткий результат по четырём шкалам можно бесплатно получить по электронной почте. Каждый подробный отчёт оплачивается отдельно. Подписки нет.'):text(d.payment.deadline))+'<div class="sc-grid">'+reports+'</div></section></div>','socionics',
 {pageJs:js,privateInputs:true,freeTest:true,privacy:d.privacy,ldType:'WebApplication',application:{applicationCategory:'EducationalApplication',operatingSystem:'Any',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:d.payment.currency}}});
 const start='<a class="btn" href="'+base+'">'+esc(ru?'Пройти тест бесплатно':a.button)+'</a>';
 const how=ru?'Как устроен тест по соционике':d.short+' · '+d.method;
 add('method/',how,d.scoring,'<h1>'+esc(how)+'</h1><p class="lead">'+esc(ru?'Тест показывает, какой из двух подходов вам ближе по каждой из четырёх шкал. У обоих подходов есть свои преимущества.':d.lead)+'</p>'+
 axes.map(a=>head(a.title)+text(a.ask)+'<p><strong>'+esc(a.left)+'</strong> · '+esc(a.notes[0])+'</p><p><strong>'+esc(a.right)+'</strong> · '+esc(a.notes[1])+'</p>').join('')+
 head(ru?'От ответов к профилю':d.four)+text(d.scoring)+text(d.middle)+
 (ru?'':'<p><bdi dir="ltr">24, 25, 17, 23 → ILE</bdi> · '+esc(axes[2].title)+'</p>')+
 head(ru?'Ограничения':d.short)+text(d.limits)+text(d.difference)+'<p>'+link('/'+root+'personality-types/',d.other)+' · '+typesLink+'</p>'+start,'soc:method');
 const profile=i=>'<a href="'+base+'types/'+profiles[i].slug+'/">'+typeLabel(profiles[i])+'</a>';
 add('types/',ru?'16 социотипов и их особенности':d.types,d.lead,'<h1>'+esc(d.types)+'</h1><p class="lead">'+esc(ru?'Начните с привычной ситуации. Как вы действуете чаще всего?':d.question)+'</p><div class="sc-grid">'+profiles.map((p,i)=>'<div class="sc-box"><h2>'+profile(i)+'</h2>'+text(p.about)+'</div>').join('')+'</div><p>'+method+'</p>'+start,'soc:types');
 profiles.forEach((p,i)=>add('types/'+p.slug+'/',p.label+' · '+p.name,p.about,
 '<div class="eyebrow">'+esc(d.short)+' · '+p.label+'</div><h1>'+esc(p.name)+'</h1><p class="lead">'+esc(p.about)+'</p>'+head(d.cases)+text(p.example)+'<div class="sc-box sc-tint">'+head(d.risk)+text(p.risk)+'<p><q>'+esc(p.phrase)+'</q></p></div>'+
 head(d.diff)+'<p>'+profile(i^2)+'</p>'+text(profiles[i^2].about)+text(axes[2].ask)+'<p>'+typesLink+' · '+method+'</p><p class="sc-fine">'+esc(note)+'</p>'+start,'soc:types'));
 return all;
}
function docs(dir,l,e){
 fs.cpSync(path.join(__dirname,'preview',l),path.join(dir,prefix,'preview'),{recursive:true});
 if(l==='en')fs.cpSync(path.join(__dirname,'portraits'),path.join(dir,prefix,'portraits'),{recursive:true});
 if(l==='ru')return require('./ru-docs')(dir);
 const d=get(l),p=d.payment,terms=[];
 for(const a of Object.values(d.products)){
  fs.copyFileSync(path.join(__dirname,'samples',a.file),path.join(dir,prefix,a.file));
  terms.push(a.title+' · '+a.detail+' '+p.once.replace('{price}',a.money));
 }
 for(const [sub,lines] of Object.entries({services:[...terms,p.deadline],offer:[...terms,p.deadline,p.returns],refund:[p.returns],privacy:[d.privacy,d.consent,d.retention],consent:[d.privacy,d.consent,d.retention],'how-reports-are-made':[d.creation,d.note]})){
  const file=path.join(dir,sub,'index.html'),old=fs.readFileSync(file,'utf8');
  if(!old.includes('</main>'))throw Error(file);
  const section='<section id="socionics"><h2>'+e(d.short)+'</h2>'+lines.map(s=>'<p>'+e(s)+'</p>').join('')+'<p><a href="../socionics/#reports">'+e(d.name)+'</a></p></section>';
  fs.writeFileSync(file,old.replace('</main>',()=>section+'</main>'));
 }
}
module.exports={prefix,short,count,nav,card,catalog,pages,docs,descriptor};
