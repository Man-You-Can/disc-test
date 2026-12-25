'use strict';
const fs=require('node:fs'),path=require('node:path');
const {profiles,axes,note,products}=require('./content');
const prefix='socionics/', items=require('./items.json');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const card={test:'socionics',name:'Тест по соционике',text:'Четыре шкалы, близкие социотипы и сравнение двух стилей общения.',facts:['5–7 минут','32 вопроса','Бесплатно'],button:'Пройти тест',more:'Как устроен тест'};
const nav=start=>['socionics','Соционика',[['socionics',prefix,start],['soc:types',prefix+'types/','16 социотипов'],['soc:method',prefix+'method/',card.more],['soc:pair',prefix+'#compare','Сравнить два типа'],['soc:pdf',prefix+'#reports','Отчёты в PDF']],' sc-menu'];
function catalog(L,t){
 if(L.lang!=='ru')return t;
 const title='9 бесплатных тестов о характере, общении, мышлении и работе';
 const lead='Выберите, что хотите узнать о себе. Каждый тест можно пройти бесплатно и получить результат без регистрации.';
 return {...t,title,h1:title,lead,description:lead+' '+title+'.',items:t.items.concat(card),guide:{...t.guide,questions:{...t.guide.questions,socionics:{question:'Какой у меня социотип?',result:card.text}}}};
}
const descriptor=()=>({kind:'socionics',max:32,name:card.name,labels:axes.map(x=>x.right),axes:axes.map(a=>[a.left,a.right,...a.notes]),names:profiles.map(p=>p.code+' · '+p.name.toLowerCase()),note});
const cube='<svg class="sc-art" viewBox="0 0 174 174" aria-hidden="true">'+Array.from({length:16},(_,i)=>{
 const x=6+42*(i%4),y=6+42*Math.floor(i/4),fill=['#1b786d','#d89749','#6c64ba','#4397ab'][(i%4+Math.floor(i/4))%4];
 return '<g transform="translate('+x+' '+y+') rotate('+(90*((i+Math.floor(i/4)*2)%4))+' 17 17)" fill="'+fill+'"><path d="M1 1h32v10a22 22 0 0 1-22 22H1z" opacity="'+(i%3===0?'.48':'1')+'"/><circle cx="10" cy="10" r="5" fill="#fff" opacity=".85"/></g>';
}).join('')+'</svg>';
function pages(L,esc,endpoint) {
 const base='/ru/'+prefix, all=[];
 const files=['index.js','items.json','content.js','model.js','checkout.js','run.js','style.css'].map(f=>'src/socionics/'+f);
 const typesLink='<a href="'+base+'types/">Все 16 социотипов</a>',method='<a href="'+base+'method/">Как считаются баллы</a>';
 function add(slug,title,description,content,navKey,opts={}){
  const crumbs=[{name:L.ui['nav.tests'],href:'/ru/tests/',sub:'tests/'}];
  if(slug)crumbs.push({name:card.name,href:base,sub:prefix});
  if(slug.startsWith('types/')&&slug!=='types/')crumbs.push({name:'Социотипы',href:base+'types/',sub:prefix+'types/'});
  crumbs.push({name:slug?title:card.name,sub:prefix+slug});
  all.push([prefix+slug,{title:title+' · DISC Test',description,navKey,crumbs,noDate:true,langs:[L],footer:'Соционика · disc-test.org',noXbar:true,disableClickmap:true,files,css:read('style.css'),content:'<article class="sc">'+content+'</article>',...opts}]);
 }
 const productCopy=Object.fromEntries(Object.entries(products).map(([id,p])=>[id,{...p,consent:'Согласен на обработку моей электронной почты и '+(id==='socduo'?'двух выбранных кодов типов':'четырёх итоговых баллов')+' для оформления заказа, подготовки и отправки PDF.'}]));
 const data={axes,items,profiles,note,products:productCopy,endpoint};
 const js='(function(){\n'+read('model.js').split('if(typeof module')[0]+'\n'+read('checkout.js')+'\n'+read('run.js')+'\nstartSocionics('+JSON.stringify(data).replaceAll('<','\\u003c')+');\n})();';
 const reports=Object.entries(products).map(([id,p])=>'<div class="sc-box"><h3>'+p.title+'</h3><p>'+p.detail+'</p><p><strong>'+p.price+' ₽</strong> · <a href="'+p.file+'" target="_blank" rel="noopener">Пример PDF ↗</a></p><a href="#'+(id==='socduo'?'compare':'sc-personal')+'">'+(id==='socduo'?'Выбрать пару':'К тесту')+' →</a></div>').join('');
 const select=(name,label,sel)=>'<label>'+label+'<select id="sc-'+name+'">'+profiles.map((p,i)=>'<option value="'+i+'"'+(i===sel?' selected':'')+'>'+p.code+' · '+p.name+'</option>').join('')+'</select></label>';
 const intro='<div id="sc-intro"><div class="sc-hero"><div><div class="eyebrow">32 вопроса · 5–7 минут · Бесплатно</div><h1>Тест по соционике</h1></div>'+cube+'</div>'+
 '<p class="lead">Как вы обдумываете идеи, замечаете детали и договариваетесь с людьми? Узнайте, какой из 16 социотипов ближе к вашим ответам.</p>'+
 '<div class="sc-controls"><button class="btn" type="button" id="sc-start">Пройти бесплатно</button><button class="sc-text" id="sc-resume" hidden>Продолжить</button><a href="#compare">Сравнить два типа</a></div>'+
 '<p class="sc-fine">Результат можно посмотреть и сохранить без почты. '+note+'</p><noscript>Для прохождения включите JavaScript. Справочник и образцы доступны без него.</noscript>'+
 '<section class="sc-box sc-tint"><div class="eyebrow">Пример результата</div><h2>ИЛЭ · Интуитивно-логический экстраверт</h2><p>'+profiles[15].about+'</p><p><strong>Фраза для обсуждения</strong><br>«'+profiles[15].phrase+'»</p></section>'+
 '<p>Если предпочтения не выражены, вы увидите два близких описания или разбор по шкалам. Это самостоятельная анкета по типологии Аушры Аугустинавичюте.</p><p>'+method+' · '+typesLink+'</p></div>';
 const panel=id=>'<section hidden id="sc-'+id+'" class="sc-box ym-hide-content" data-nosnippet></section>';
 const compare='<section id="compare"><h2>Как общаются два типа</h2><p>Выберите два условных профиля. Здесь сравниваются типы, без имён и личных результатов. Порядок задаёт роли в разговоре.</p>'+
 '<div class="sc-grid ym-hide-content sc-selects">'+select('first','Первый тип',15)+select('second','Второй тип',1)+'</div><button id="sc-compare" class="btn">Сравнить бесплатно</button><div class="ym-hide-content" id="sc-comparison" data-nosnippet aria-live="polite"></div>'+panel('socduo')+'</section>';
 add('','Тест по соционике онлайн — 16 социотипов','Пройдите 32 вопроса, узнайте свой социотип и сравните два стиля общения. Бесплатный результат без регистрации. Примеры личного и парного отчётов.',panel('order')+'<div id="sc-personal"></div>'+intro+
 '<div hidden class="ym-hide-content" id="sc-stage" data-nosnippet></div>'+panel('socionics')+'<div id="sc-more">'+compare+
 '<section id="reports"><h2>Отчёты в PDF</h2><p>Краткий результат с четырьмя шкалами можно бесплатно получить на почту. Подробные отчёты покупаются отдельно, без подписки.</p><div class="sc-grid">'+reports+'</div></section></div>','socionics',
 {pageJs:js,privateInputs:true,freeTest:true,privacy:'Ответы остаются во вкладке. Для письма и личного отчёта передаются четыре суммы, для парного — два кода типов.',ldType:'WebApplication',application:{applicationCategory:'EducationalApplication',operatingSystem:'Any',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:'RUB'}}});
 const start='<a class="btn" href="'+base+'">Пройти тест бесплатно</a>';
 add('method/','Как устроен тест по соционике','Почему тест показывает один, два или несколько близких вариантов. Расчёт четырёх шкал, примеры и ограничения.',
 '<h1>Как устроен тест по соционике</h1><p class="lead">Мы сравниваем ваши ответы по четырём парам предпочтений. У каждого полюса есть свои преимущества.</p>'+
 axes.map(a=>'<h2>'+a.title+'</h2><p>'+a.ask+'</p><p><strong>'+a.left+'</strong> · '+a.notes[0]+'</p><p><strong>'+a.right+'</strong> · '+a.notes[1]+'</p>').join('')+
 '<h2>От ответов к профилю</h2><p>На каждую шкалу приходится восемь ситуаций. На экране у ответов номера от 1 до 5. При подсчёте им соответствуют 0, 1, 2, 3 и 4 балла. Для четырёх вопросов каждой шкалы порядок обратный. Сумма 0–13 соответствует первому полюсу, 19–32 — второму. Полоса 14–18 означает, что выраженного перевеса нет. Балл показывает положение между полюсами. По нему нельзя определить вероятность принадлежности к типу.</p>'+
 '<p>Если одна шкала попадает в середину, мы показываем две версии. Если таких шкал несколько, оставляем четыре описания без единственного типа. Например, при 24, 25, 16 и 23 баллах остаются варианты ИЛЭ и ИЭЭ. Они различаются тем, как человек принимает решение.</p>'+
 '<h2>Ограничения</h2><p>Это версия 1 самостоятельного опросника disc-test.org по мотивам типологии Аушры Аугустинавичюте. Пороги выбраны редакцией и пока не проверены на независимой выборке. Мы не определяем все функции модели А. Иррациональность здесь означает готовность менять план. Ответы зависят от ситуации и самооценки.</p>'+
 '<p>Сравнение показывает совпадающие и разные предпочтения двух выбранных типов. По нему нельзя судить о качестве отношений, здоровье или пригодности к профессии. <a href="/ru/personality-types/">Тест «16 типов личности»</a> использует другие вопросы и правила. Переводить один результат в другой напрямую нельзя.</p><p>'+typesLink+'</p>'+start,'soc:method');
 const link=i=>'<a href="'+base+'types/'+profiles[i].slug+'/">'+profiles[i].code+' · '+profiles[i].name+'</a>';
 add('types/','16 социотипов и их особенности','Справочник по соционике. Найдите код типа, посмотрите примеры и сравните соседние профили.',
 '<h1>16 социотипов</h1><p class="lead">Начните с привычной ситуации. Как вы действуете чаще всего?</p><div class="sc-grid">'+profiles.map((p,i)=>'<div class="sc-box"><h2>'+link(i)+'</h2><p>'+p.about+'</p></div>').join('')+'</div><p>'+method+'</p>'+start,'soc:types');
 profiles.forEach((p,i)=>add('types/'+p.slug+'/',p.code+' · '+p.name,p.about,
 '<div class="eyebrow">Соционика · '+p.code+'</div><h1>'+p.name+'</h1><p class="lead">'+p.about+'</p><h2>Как это выглядит в жизни</h2><p>'+p.example+'</p><div class="sc-box sc-tint"><h2>Что можно упустить</h2><p>'+p.risk+'</p><p>«'+p.phrase+'»</p></div>'+
 '<h2>Чем отличается близкий профиль</h2><p>'+link(i^2)+'</p><p>'+profiles[i^2].about+'</p><p>'+axes[2].ask+'</p><p>'+typesLink+' · '+method+'</p><p class="sc-fine">'+note+'</p>'+start,'soc:types'));
 return all;
}
function docs(dir){
 for(const p of Object.values(products))fs.copyFileSync(path.join(__dirname,'samples',p.file),path.join(dir,prefix,p.file));
 const prices='«Мой стиль общения» по четырём суммам — 490 ₽. «Как нам договориться» по двум выбранным типам — 690 ₽. Каждый отчёт содержит шесть страниц PDF. Разовая оплата, без подписки.';
 const send='Письмо с PDF отправим в течение 24 часов после подтверждения оплаты. Скачивание в исходной вкладке с ключом заказа доступно 30 дней.';
 const retention='Для бесплатного письма нужны адрес почты и четыре итоговых балла. Для покупки используем почту и код с четырьмя суммами или двумя выбранными типами. Ответы по отдельности остаются во вкладке. Код заказа с результатом удаляется через 30 дней после отправки, при неоплате — через 7 дней после оформления. Подписка оформляется отдельно.';
 const returns='Действуют общие условия возврата для персональных отчётов. Укажите номер заказа SC- или SD-.';
 for(const [sub,msg] of Object.entries({services:prices+' '+send,offer:prices+' '+send+' '+returns,refund:returns,privacy:retention,consent:retention,'how-reports-are-made':'Программа выбирает заранее подготовленные с помощью ИИ текстовые блоки по четырём суммам или двум выбранным социотипам. Расчёт и сборка PDF автоматические. Сравнение описывает типовые ситуации без прогноза совместимости.'})){
   const f=path.join(dir,sub,'index.html'),old=fs.readFileSync(f,'utf8');
   if(!old.includes('</main>'))throw Error(f);
   fs.writeFileSync(f,old.replace('</main>','<section id="socionics"><h2>Соционика</h2><p>'+msg+'</p><p><a href="/ru/socionics/#reports">Тест и примеры отчётов</a></p></section></main>'));
 }
}
module.exports={prefix,nav,card,catalog,pages,docs,descriptor};
