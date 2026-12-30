'use strict';
// This is a shared view of the existing tests. The test owns its result,
// checkout and email form. The account owns authentication and downloads.
function showJourney(host,config,tests,css){
 const {current=0,profile,paidKinds=[],sidebar,openSaved,historyRows,transfer}=config;
 const tabKey='selfmio.route.v2';
 function read(key,tab=false){
  try{return JSON.parse((tab?sessionStorage:localStorage).getItem(key))}catch{return null}
 }
 const write=ids=>{
  if(config.fromMail)return;
  try{sessionStorage.setItem(tabKey,JSON.stringify(ids))}catch{}
 };
 const m=progressForJourney(tests,current,profile,paidKinds,read,write,read(tabKey,true)||read('selfmio.route.ru.v1',true),historyRows,J,config.preferred);
 const {state,focus,groups,rank,done,paid,achieved,asDone,time,count,orderedTests,upcoming}=m;
 const art=journeyArt(rank,groups),{ico,medalArt}=art;
 function attach(node){
  const tree=node.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=css;
  const root=document.createElement('div');root.id='selfmio-peaks';root.dir=J.lang==='ar'?'rtl':'ltr';
  tree.append(style,root);
  return root;
 }
 const root=attach(host),$=s=>root.querySelector(s);
 const btn=(act,text,cls='link',extra='')=>'<button type="button" class="'+cls+'" data-a="'+act+'" '+extra+'>'+text+'</button>';
 const paired=done(1)&&(done(2)||done(7))||done(6)&&done(7)||done(8)&&done(10);
 const pairs=[[1,2],[1,7],[6,7],[8,10]];
 const pairName=([a,b])=>tests[a].name+' + '+tests[b].name;
 const awards=[
  [J.first,state.done.some(k=>k!==11),J.one],
  [J.joined,paired,J.pair+' '+pairs.map(pairName).join(' · ')],
  ...groups.slice(0,3).map((g,i)=>[g.peak,achieved(i),J.all]),
  [J.three,[0,1,2].every(achieved),J.summit]
 ];
 const won=awards.filter(row=>row[1]),next=upcoming();
 const links=pairs.map(([a,b],i)=>[a,b,pairName([a,b]),J['c'+(i+1)]]);
 const unlocked=links.filter(([a,b])=>done(a)&&done(b));
 const goal=links.find(([a,b])=>[a,b].includes(next)&&[a,b].some(done));
 function awardInfo(i){
  if(i==null){
   if(!next)return btn('ideas','<strong>'+J.complete+'</strong>'+ico('right',16),'award-cta');
   const title=goal&&!paired?J.nextPrize+' · '+J.joined:J.nextTest+' · '+tests[next].name;
   const why=goal?goal[3]:tests[next].why;
   return btn('test:'+next,ico('flag',17)+'<span><strong>'+title+'</strong><small>'+(goal&&!paired?tests[next].name+' · ':'')+time(next)+'. '+why+'</small></span>'+ico('right',16),'award-cta upcoming');
  }
  const [name,has,hint]=awards[i];
  return btn(has?'ideas':'tests','<span><strong>'+name+(has?' · '+J.won:'')+'</strong><small>'+hint+'</small></span>'+ico('right',16),'award-cta');
 }
 function awardShelf(){
  const heading=btn('ideas','<span class="award-title">'+J.awards+' <b>'+won.length+J.sep+'6</b>'+ico('right',14)+'</span>'+
   (won.length?'<span class="award-latest">'+ico('check',15)+won.at(-1)[0]+'</span>':''),'award-all');
  const medals=awards.map(([name,has],i)=>btn('medal:'+i,medalArt(i,has),'medal',
   'aria-controls="award-info" aria-pressed="false" aria-label="'+name+(has?' · '+J.won:' · '+J.how)+'"')).join('');
  return '<section class="awards">'+heading+'<div class="medals">'+medals+'</div><div class="award-info" id="award-info" aria-live="polite">'+awardInfo()+'</div></section>';
 }
 function steps(g,highlight=false){
  const group=groups[g];
  const progress=g===3&&!achieved(g)?J.optional:count(g)+J.sep+group.ids.length;
  const rows=orderedTests(g).map(k=>{
   const style=paid(k)?'paid':done(k)?'done':k===next?'suggested':'';
   const symbol=paid(k)?'star':done(k)?'check':k===next?'flag':'plus';
   const meta=k===current?J.result:paid(k)?J.report:asDone(k)?J.derived:done(k)?J.open:time(k);
   return btn('test:'+k,'<span class="number '+style+'">'+ico(symbol,14)+'</span><span class="step-label">'+tests[k].name+'</span><span class="meta">'+meta+'</span>'+ico('right',13),
    'step'+(k===focus&&done(k)?' sel':''),k===current?'aria-current="page"':'');
  }).join('');
  return '<section class="steps'+(highlight?' selected-peak':'')+'" style="--peak-color:'+group.color+'"><div class="steps-heading">'+ico(group.icon,18)+'<h3>'+group.peak+'</h3><small class="'+(achieved(g)?'finished':'')+'">'+progress+'</small></div>'+rows+'</section>';
 }
 const list=g=>'<div class="test-list side">'+groups.map((_,i)=>steps(i,g===i)).join('')+'</div>';
 function nav(){
  const tabs=[['route',J.route,ico('mountain',21)],['tests',J.tests,ico('checklist',21)],
   ['reports',J.reports,ico('folder',21)],['settings',J.settings,config.settingsAvatar||ico('settings',21)]];
  return '<nav part="journey-nav" aria-label="'+J.account+'">'+tabs.map(([key,title,icon])=>
   btn(key,icon+title,'tab','aria-current="'+(key==='route'?'page':'false')+'"')).join('')+'</nav>';
 }
 const walk=journeyWalk(root,m,art,btn,awardShelf);
 const disc=current===1;
 // A small illustration of the same route. Its SVG is independent of the animated map.
 function thumbnail(){
  const slot=m.slot(focus),[x,y]=art.stops[slot];
  const left=Math.max(0,Math.min(855,x-146));
  let i=0;
  const order=m.routeTests();
  const mini=art.landscape().replace('class="walker"','transform="translate('+x+' '+(y-3)+') scale(1.13)"')
   .replaceAll('id="sp','id="minisp').replaceAll('url(#sp','url(#minisp')
   .replace(/class="track" opacity="0"/g,()=>'opacity="'+(done(order[i++])?1:0)+'"');
  return '<svg class="route-mini" aria-hidden="true" viewBox="'+left+' 0 345 292" preserveAspectRatio="xMidYMid slice">'+mini+'</svg>';
 }
 const mini=disc?thumbnail()+'<span><strong>'+J.myRoute+'</strong>'+(next?'<small>'+J.nextTest+' · '+tests[next].name+'</small>':'')+'</span>'+ico('right',16):'';
 const bar=current&&!disc?'<div class="line"><a href="'+J.home+'">'+J.account+'</a><span>'+tests[current].name+' · '+J.result+'</span></div>':'';
 const route=current?'<details class="route-fold'+(disc?' disc-fold':'')+'"><summary>'+(disc?mini:J.route+(next?' · '+J.nextTest+' · '+tests[next].name:''))+'</summary>'+walk.mapMarkup()+'</details>':walk.mapMarkup();
 root.innerHTML=bar+nav()+route+'<dialog aria-labelledby="sheet-title"><header><h2 id="sheet-title"></h2>'+btn('close','×','close','aria-label="'+J.close+'"')+'</header><div class="sheet"></div></dialog>';
 if(current){
  const action=document.createElement('div');action.className='save-route';
  action.innerHTML=btn('save',J.save+' '+ico('right',15))+
   '<small>'+(current===11?J.savePrivate:
    current===5?J.transferNote:
    J.here)+'</small>';
  if(disc){
   action.classList.add('result-tools');
   if(config.pdf){
    const save=config.saved?'<a href="'+J.home+'">'+ico('check',16)+J.portrait+'</a>':btn('save',ico('folder',16)+J.save);
    action.innerHTML=save+btn('pdf',ico('file',16)+J.pdf);
   }
   $('.route-fold').before(action);
  }else $('.route-fold').after(action);
 }
 const dialog=$('dialog'),tabs=$('nav');
 let reportsActive=false;
 function setReports(active){
  reportsActive=active;
  $('.scene').hidden=active;
  activate(active?'reports':'route');
 }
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
  ($('.route-fold')||$('.scene')).before(tabs);
  activate(reportsActive?'reports':'route');
 });
 function ideas(){
  const text=unlocked.length?unlocked.map(([, ,name,hint])=>'<section><h3>'+name+'</h3><p>'+hint+'</p></section>').join(''):
    '<section><h3>'+J.joined+'</h3><p>'+awards[1][2]+'</p>'+btn('tests',J.choose)+'</section>';
  return text+'<section><h3>'+J.awards+'</h3>'+awards.map(([name,has,hint],i)=>'<div class="badge">'+medalArt(i,has)+'<div><b>'+name+'</b><p>'+(has?J.won:hint)+'</p></div></div>').join('')+'</section>';
 }
 function scroll(el){
  if(el)window.scrollTo({top:Math.max(0,window.scrollY+el.getBoundingClientRect().top-86),behavior:'instant'});
 }
 function openTest(k,fromList){
  if(!tests[k])return;
  if(k===current){dialog.close();scroll(host.parentElement.querySelector('h1,h2')||host.parentElement);return}
  dialog.close();
  if(done(k)&&openSaved?.(k,tests[k].kind,fromList))return;
  if(current&&done(k)&&(k>=5||historyRows?.some(x=>x.kind===tests[k].kind)||asDone(k))){
   location.assign(J.home+'#result-'+tests[k].kind);return;
  }
  const hash=done(k)?(asDone(k)?'#saved':tests[k].last||''):k===2&&done(3)?'#temperament':'';
  location.assign(tests[k].href+hash);
 }
 function onClick(e){
  const el=e.target.closest('button[data-a]');if(!el)return;
  if(el.matches('.pin,.peak-name')&&walk.ignoreTap(e))return;
  const [act,value]=el.dataset.a.split(':'),k=Number(value);
  switch(act){
   case 'pdf':config.pdf?.(el);break;
   case 'save':{
    if(transfer?.()===false){$('.save-route small').textContent=J.storage;break}
    location.assign(J.home+'#save');break;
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
   case 'test':openTest(k,!!el.closest('.test-list'));break;
   case 'settings':
    if(dialog.open)dialog.close();
    if(config.onSettings)config.onSettings();
    else location.assign(J.home+'#settings');
    break;
   case 'ideas':sheet(J.ideas,ideas(),'ideas');break;
   case 'tests':case 'peaktests':{
    const g=act==='peaktests'?k:null;
    sheet(J.testsTitle,list(g),'tests',g);
    break;
   }
   case 'reports':
    if(current){location.assign(J.home+'#reports');break}
    if(dialog.open)dialog.close();
    if(location.hash==='#reports')window.scrollTo({top:0,behavior:'instant'});
    else location.hash='reports';
    break;
   case 'route':
    if(dialog.open)dialog.close();
    if(reportsActive){location.hash='home';break}
    if(current)$('.route-fold').open=true;
    activate('route');scroll(host);walk.panTo(rank(focus));break;
  }
 }
 root.addEventListener('click',onClick);
 if(sidebar){
  const aside=attach(sidebar);
  aside.innerHTML=(disc?btn('route',mini,'route-tile','aria-expanded="false"'):'')+list();
  aside.addEventListener('click',onClick);
  if(disc){
   const fold=$('.route-fold'),tile=aside.querySelector('.route-tile');
   fold.addEventListener('toggle',()=>tile.setAttribute('aria-expanded',String(fold.open)));
   tile.onclick=e=>{
    if(!fold.open)return;
    e.stopPropagation();fold.open=false;
   };
  }
 }
 walk.connectScene(m.walk);
 return {dispose:walk.halt,setReports};
}
