document.querySelectorAll(".fan img").forEach((img,i)=>{img.src=thumbs[[3,7,0][i]]});
const el=id=>document.getElementById(id);
const many=sel=>[...document.querySelectorAll(sel)];
const sheetNames=['Карта результатов','Стиль общения','Черты личности','Переговоры','Интересы','Роль в команде','Темперамент','Отношения','Конфликты','План на 4 недели'];
const shelf=el('shelf'),backPages=el('backPages'),morePages=el('morePages');
many('.cover-stack img').forEach((img,i)=>{img.src=thumbs[i?3:7]});
shelf.innerHTML=sheetNames.map((t,i)=>'<button data-sample="'+(i+1)+'" class="leaf" aria-label="Открыть страницу '+(i+1)+'. '+t+'"><span class="leaf-sheet"><img alt="" loading="lazy" width="420" height="594" src="'+thumbs[i]+'"><span>@@zoom@@</span></span><span class="leaf-name"><b>'+String(i+1).padStart(2,'0')+'</b>'+t+'</span></button>').join('');
const leaves=many('.leaf');
function stride(){return leaves[1].offsetLeft-leaves[0].offsetLeft}
function perView(){return Math.max(1,Math.floor((shelf.clientWidth+4+(stride()-leaves[0].offsetWidth))/stride()))}
function firstVisible(){return Math.max(0,Math.min(10-perView(),Math.round(shelf.scrollLeft/stride())))}
function pageStats(){
 if(!shelf.clientWidth)return;
 const i=firstVisible();
 el('shelfCount').textContent=(i+1)+'–'+(i+perView())+' из 10';
 backPages.disabled=shelf.scrollLeft<2;
 morePages.disabled=shelf.scrollWidth-shelf.clientWidth-shelf.scrollLeft<2;
}
function flipShelf(delta){
 const i=firstVisible(),next=Math.max(0,Math.min(10-perView(),i+delta*perView()));
 shelf.scrollTo({left:next===10-perView()?shelf.scrollWidth:next*stride(),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
backPages.onclick=()=>flipShelf(-1);morePages.onclick=()=>flipShelf(1);
shelf.addEventListener('scroll',pageStats,{passive:true});new ResizeObserver(pageStats).observe(shelf);
shelf.onkeydown=e=>{
 let i=leaves.indexOf(e.target),next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:9}[e.key];
 if(next===undefined)return;e.preventDefault();leaves[Math.max(0,Math.min(9,next))].focus()
};
pageStats();

const cases=[
 {page:4,tag:'DISC и «Большая пятёрка»',title:'Почему легко начать разговор, а назвать цену трудно?',desc:'Анна быстро находит общий язык с клиентом. По DISC у неё выражен стиль «Влияние». В «Большой пятёрке» видно, что энтузиазм у неё выше напористости. Поэтому перед встречей ей полезно решить, в чём она готова уступить.',label:'Из портрета Анны · Процентили',bars:[['Энтузиазм',85],['Напористость',32],['Вежливость',66]],advice:'Если клиент просит скидку',reply:'«При этом бюджете я могу сделать первую часть к пятнице. Если нужен весь объём, давайте сохраним исходную цену. Что для вас сейчас важнее?»',color:'#214dba',shade:'#eef3ff',icon:'@@chat@@'},
 {page:6,tag:'Профориентация и «Большая пятёрка»',title:'Какая роль в команде вам подходит?',desc:'Анне нравится придумывать новое и помогать людям. Она хорошо организует работу, но из желания поддержать коллегу может взять на себя и его часть. Ей стоит заранее договориться, где заканчивается помощь.',label:'Из портрета Анны · Процентили',bars:[['Трудолюбие',52],['Организованность',79],['Сострадание',72]],advice:'Если коллега отстаёт',reply:'Предложите короткую промежуточную проверку. Выберите один признак готовности, видимый обоим.',color:'#8a4e02',shade:'#fff5df',icon:'@@work@@'},
 {page:8,tag:'Привязанность и «Большая пятёрка»',title:'Как попросить о поддержке, если близкий молчит?',desc:'Анна начинает волноваться, когда близкий человек долго не отвечает. Она чутка к другим и порой берёт на себя их заботы. В такие моменты ей полезно отделить собственную просьбу от того, что она пытается решить за двоих.',label:'Из портрета Анны · Баллы из 5',bars:[['Тревога',3.75,5],['Избегание',2.15,5]],advice:'С чего начать разговор',reply:'«Когда долго нет ответа, я начинаю волноваться. Если ты занят, можешь коротко сказать, когда мы поговорим?»',color:'#006c58',shade:'#e9f7f1',icon:'@@heart@@'},
 {page:10,tag:'Практика по итогам четырёх тестов',title:'Как понять, что у вас получилось?',desc:'Анна хочет спокойнее реагировать на смену планов. Перед ответом она будет брать короткую паузу, а потом сравнит два похожих разговора. Изменилось ли то, что она сказала? Проще ли стало договориться?',label:'План Анны на четыре недели',weeks:['Перед решением задать вопрос о рисках. Записать три ответа.','Попробовать две задачи. Выбрать ту, которую захочется повторить.','Обсудить с близким, как оставаться на связи в загруженные дни.','Проверить, помогла ли пауза отвечать спокойнее.'],color:'#75479a',shade:'#f5effd',icon:'@@plan@@'}
];
const reader=el('reader');
const tabs=many('[role=tab]');
function scene(i){
 const c=cases[i],panel=el('example');
 tabs.forEach((b,j)=>{b.setAttribute('aria-selected',i===j);b.tabIndex=i===j?0:-1});
 panel.setAttribute('aria-labelledby','topic'+i);
 panel.style.setProperty('--scene',c.color);panel.style.setProperty('--shade',c.shade);
 const graph=c.bars?c.bars.map(([name,v,max=100])=>'<div class="scale"><span>'+name+'</span><i style="--value:'+v/max*100+'%"></i><b>'+v.toLocaleString('ru-RU')+'</b></div>').join('')+'<div class="reply"><b>'+c.advice+'</b><blockquote>'+c.reply+'</blockquote></div>':c.weeks.map((s,k)=>'<div class="week"><b>0'+(k+1)+'</b><span>'+s+'</span></div>').join('');
 panel.innerHTML='<div class="scene"><span class="tag">'+c.tag+'</span><h3>'+c.title+'</h3><p>'+c.desc+'</p><button class="text-btn" data-sample="'+c.page+'"><img alt="" class="example-thumb" src="'+thumbs[c.page-1]+'">Страница '+c.page+' из отчёта @@zoom@@</button></div><div class="scene-sheet"><div class="scene-label">'+c.label+c.icon+'</div>'+graph+'</div>';
}
tabs.forEach((b,i)=>{b.onclick=()=>scene(i);b.onkeydown=e=>{
 let next={ArrowLeft:(i+3)%4,ArrowRight:(i+1)%4,Home:0,End:3}[e.key];if(next===undefined)return;
 e.preventDefault();scene(next);tabs[next].focus()
}});
let page=1,asText=false;
function turn(n){
 page=Math.min(10,Math.max(1,n));
 el('sheet').src=pages[page-1];el('sheet').alt='Портрет Анны, страница '+page+'. '+copy[page-1].split('\n')[0];
 el('accessible').textContent=copy[page-1];el('accessible').hidden=!asText;el('scale').hidden=asText;
 el('readText').setAttribute('aria-pressed',String(asText));el('readText').textContent=asText?'Лист':'Текст';
 el('scale').classList.remove('big');el('scale').setAttribute('aria-label','Увеличить страницу');
 el('pageNum').textContent=page+' из 10';el('prev').disabled=page===1;el('next').disabled=page===10;
 const box=reader.querySelector('.reader-body');box.scrollTo(0,0);
}
function showPage(n){asText=false;reader.showModal();turn(n);reader.querySelector('[data-close]').focus({preventScroll:true})}
el('prev').onclick=()=>turn(page-1);el('next').onclick=()=>turn(page+1);
el('readText').onclick=()=>{asText=!asText;turn(page)};
el('scale').onclick=()=>{let on=el('scale').classList.toggle('big');el('scale').setAttribute('aria-label',on?'Уменьшить страницу':'Увеличить страницу');reader.querySelector('.reader-body').scrollTo(0,0)};
reader.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(page+(e.key==='ArrowRight'?1:-1))}};
let touch;reader.ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null};
reader.ontouchend=e=>{if(!touch||asText||el('scale').classList.contains('big'))return;const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;if(Math.abs(x)>62&&Math.abs(x)>2*Math.abs(y))turn(page+(x<0?1:-1));touch=null};
