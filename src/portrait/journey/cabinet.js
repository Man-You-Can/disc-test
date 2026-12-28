'use strict';
// This is a shared view of the existing tests. The test owns its result,
// checkout and email form. The account owns authentication and downloads.
function showJourney(host,config,tests,css){
 const {current=0,profile,paidKinds=[],sidebar,openSaved,historyRows,transfer}=config;
 const tabKey='selfmio.route.ru.v1';
 function read(key,tab=false){
  try{return JSON.parse((tab?sessionStorage:localStorage).getItem(key))}catch{return null}
 }
 const write=ids=>{try{sessionStorage.setItem(tabKey,JSON.stringify(ids))}catch{}};
 const m=progressForJourney(tests,current,profile,paidKinds,read,write,read(tabKey,true),historyRows);
 const {state,focus,groups,rank,done,paid,achieved,asDone,time,count,orderedTests,upcoming}=m;
 const art=journeyArt(rank,groups),{ico,medalArt}=art;
 function attach(node){
  const tree=node.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=css;
  const root=document.createElement('div');root.id='selfmio-peaks';
  tree.append(style,root);
  return root;
 }
 const root=attach(host),$=s=>root.querySelector(s);
 const btn=(act,text,cls='link',extra='')=>'<button type="button" class="'+cls+'" data-a="'+act+'" '+extra+'>'+text+'</button>';
 const paired=done(1)&&(done(2)||done(7))||done(6)&&done(7)||done(8)&&done(10);
 const awards=[
  ['Первый шаг',state.done.some(k=>k!==11),'Пройдите любой тест на одной из трёх основных вершин.'],
  ['Новая связь',paired,'Пройдите DISC и Big Five, DISC и EQ, IQ и EQ или «16 типов личности» и эннеаграмму.'],
  ...groups.slice(0,3).map((g,i)=>[g.peak,achieved(i),'Откройте все разделы вершины «'+g.peak+'».']),
  ['Три вершины',[0,1,2].every(achieved),'Откройте десять основных разделов. «Гармония» проходится по желанию.']
 ];
 const won=awards.filter(row=>row[1]),next=upcoming();
 const links=[
  [1,2,'Поведение и характер','Сравните, как вы влияете на людей по DISC, с тем, насколько вам свойственно искать общение по Big Five. Когда вы охотно берёте слово?'],
  [1,7,'Помощь или совет?','Сопоставьте стиль общения по DISC и ваши решения в эмоциональных ситуациях. Вспомните, когда полезнее спросить, хочет ли человек выговориться или вместе найти решение.'],
  [6,7,'Решения и эмоции','Вспомните сложный разговор. Что помогло заметить закономерность в задаче, а что подсказало, как отреагирует собеседник?'],
  [8,10,'Выбор и мотивы','Сопоставьте свой способ принимать решения с мотивами из эннеаграммы. Что для вас важнее при выборе новой задачи?']
 ];
 const unlocked=links.filter(([a,b])=>done(a)&&done(b));
 const goal=links.find(([a,b])=>[a,b].includes(next)&&[a,b].some(done));
 function awardInfo(i){
  if(i==null){
   if(!next)return btn('ideas','<strong>Все основные вершины пройдены</strong>'+ico('right',16),'award-cta');
   const title=goal&&!paired?'Следующая награда · Новая связь':'Дальше · '+groups[rank(next)].peak;
   const why=goal?'Сравните результаты двух тестов.':tests[next].why;
   return btn('test:'+next,'<span><strong>'+title+'</strong><small>'+tests[next].name+' · '+time(next)+'. '+why+'</small></span>'+ico('right',16),'award-cta');
  }
  const [name,has,hint]=awards[i];
  return btn(has?'ideas':'tests','<span><strong>'+name+(has?' · Получено':'')+'</strong><small>'+hint+'</small></span>'+ico('right',16),'award-cta');
 }
 function awardShelf(){
  const heading=btn('ideas','<span class="award-title">Достижения <b>'+won.length+' из 6</b>'+ico('right',14)+'</span>'+
   (won.length?'<span class="award-latest">'+ico('check',15)+won.at(-1)[0]+'</span>':''),'award-all');
  const medals=awards.map(([name,has],i)=>btn('medal:'+i,medalArt(i,has),'medal',
   'aria-controls="award-info" aria-pressed="false" aria-label="'+name+(has?' · Получено':' · Как получить')+'"')).join('');
  return '<section class="awards">'+heading+'<div class="medals">'+medals+'</div><div class="award-info" id="award-info" aria-live="polite">'+awardInfo()+'</div></section>';
 }
 function steps(g,highlight=false){
  const group=groups[g];
  const progress=g===3&&!achieved(g)?'По желанию':count(g)+' из '+group.ids.length;
  const rows=orderedTests(g).map(k=>{
   const style=paid(k)?'paid':done(k)?'done':k===next?'suggested':'';
   const symbol=paid(k)?'star':done(k)?'check':k===next?'flag':'plus';
   const meta=k===current?'Результат':paid(k)?'Отчёт':asDone(k)?'Из Big Five':done(k)?'Открыть':time(k);
   return btn('test:'+k,'<span class="number '+style+'">'+ico(symbol,14)+'</span><span class="step-label">'+tests[k].name+'</span><span class="meta">'+meta+'</span>'+ico('right',13),
    'step'+(k===focus&&done(k)?' sel':''),k===current?'aria-current="page"':'');
  }).join('');
  return '<section class="steps'+(highlight?' selected-peak':'')+'" style="--peak-color:'+group.color+'"><div class="steps-heading">'+ico(group.icon,18)+'<h3>'+group.peak+'</h3><small class="'+(achieved(g)?'finished':'')+'">'+progress+'</small></div>'+rows+'</section>';
 }
 const list=g=>'<div class="test-list side">'+groups.map((_,i)=>steps(i,g===i)).join('')+'</div>';
 const nav=()=>'<nav aria-label="Разделы кабинета">'+[['route','Маршрут','mountain'],['tests','Мои тесты','checklist'],['reports','Отчёты','folder'],['ideas','Открытия','spark']].map(([key,title,icon])=>btn(key,ico(icon,21)+title,'tab','aria-current="'+(key==='route'?'page':'false')+'"')).join('')+'</nav>';
 const walk=journeyWalk(root,m,art,btn,awardShelf);
 const bar=current?'<div class="line"><a href="/ru/portrait/">Личный кабинет</a><span>'+tests[current].name+' · Результат</span></div>':'';
 root.innerHTML=bar+nav()+walk.mapMarkup()+'<dialog aria-labelledby="sheet-title"><header><h2 id="sheet-title"></h2>'+btn('close','×','close','aria-label="Закрыть"')+'</header><div class="sheet"></div></dialog>';
 if(current){
  const action=document.createElement('div');action.className='save-route';
  action.innerHTML=btn('save','Сохранить в кабинете '+ico('right',15))+
   '<small>'+(current===11?'Перенести балл в эту вкладку. Для сохранения в кабинете вы зададите пароль.':
    current===5?'Перенести две оценки и дату в эту вкладку. Сохранение подтвердите в кабинете.':
    'Продолжите маршрут на другом устройстве.')+'</small>';
  $('.scene').after(action);
 }
 const dialog=$('dialog'),tabs=$('nav');
 if(!current&&location.hash==='#reports')activate('reports');
 function activate(which){
  root.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-current',el.dataset.a===which?'page':'false'));
 }
 function sheet(title,html,which,g){
  $('#sheet-title').textContent=title;
  $('.sheet').innerHTML=html;
  activate(which);
  if(!dialog.open){
   if(matchMedia('(max-width:760px)').matches)dialog.append(tabs);
   dialog.showModal();
  }
  dialog.scrollTop=0;$('.sheet').scrollTop=0;
  if(g!=null)requestAnimationFrame(()=>{
   const sel=$('.selected-peak');if(sel&&sel.getBoundingClientRect().bottom>$('.sheet').getBoundingClientRect().bottom){
    $('.sheet').scrollTop=sel.offsetTop-6;
   }
  });
 }
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  $('.scene').before(tabs);
  activate(dialog.returnValue==='reports'?'reports':'route');
  dialog.returnValue='';
 });
 function ideas(){
  const text=unlocked.length?unlocked.map(([, ,name,hint])=>'<section><h3>'+name+'</h3><p>'+hint+'</p></section>').join(''):
    '<section><h3>Как сопоставить результаты</h3><p>'+awards[1][2]+'</p>'+btn('tests','Выбрать тест')+'</section>';
  return text+'<section><h3>Достижения</h3>'+awards.map(([name,has,hint],i)=>'<div class="badge">'+medalArt(i,has)+'<div><b>'+name+'</b><p>'+(has?'Получено':hint)+'</p></div></div>').join('')+'</section>';
 }
 function scroll(el){
  if(el)window.scrollTo({top:Math.max(0,window.scrollY+el.getBoundingClientRect().top-86),behavior:'instant'});
 }
 function openTest(k){
  if(!tests[k])return;
  if(k===current){dialog.close();scroll(host.parentElement.querySelector('.sit-profile')||host.nextElementSibling||host);return}
  dialog.close();
  if(done(k)&&openSaved?.(k,tests[k].kind))return;
  if(current&&done(k)&&(k>=5||historyRows?.some(x=>x.kind===tests[k].kind)||asDone(k))){
   location.assign('/ru/portrait/#result-'+tests[k].kind);return;
  }
  const hash=done(k)?(asDone(k)?'#saved':tests[k].last||''):k===2&&done(3)?'#temperament':'';
  location.assign(tests[k].href+hash);
 }
 function onClick(e){
  const el=e.target.closest('button[data-a]');if(!el)return;
  if(el.matches('.pin,.peak-name')&&walk.ignoreTap(e))return;
  const [act,value]=el.dataset.a.split(':'),k=Number(value);
  switch(act){
   case 'save':{
    if(transfer?.()===false){$('.save-route small').textContent='Браузер ограничил хранение данных. Разрешите его и попробуйте ещё раз.';break}
    location.assign('/ru/portrait/#save');break;
   }
   case 'close':dialog.close();break;
   case 'skip':walk.skip();break;
   case 'pan':walk.panTo(k);break;
   case 'medal':{
    const active=el.getAttribute('aria-pressed')!=='true';
    root.querySelectorAll('.medal').forEach(b=>b.setAttribute('aria-pressed',String(active&&b===el)));
    $('#award-info').innerHTML=awardInfo(active?k:null);
    break;
   }
   case 'test':openTest(k);break;
   case 'ideas':sheet('Мои открытия',ideas(),'ideas');break;
   case 'tests':case 'peaktests':{
    const g=act==='peaktests'?k:null;
    sheet('Мои тесты',list(g)+'<p class="notice">После Big Five раздел «Темперамент» открывается автоматически. В кабинете можно сохранить все 11 результатов. Маршрут и достижения восстановятся при входе с той же почтой.</p>','tests',g);
    break;
   }
   case 'reports':
    if(!current){if(dialog.open)dialog.close('reports');scroll(document.getElementById('reports'));activate('reports')}
    else location.assign('/ru/portrait/#reports');
    break;
   case 'route':dialog.close('route');activate('route');scroll(host);walk.panTo(rank(focus));break;
  }
 }
 root.addEventListener('click',onClick);
 if(sidebar){
  const aside=attach(sidebar);
  aside.innerHTML=list();aside.addEventListener('click',onClick);
 }
 walk.connectScene(m.walk);
 return walk.halt;
}
