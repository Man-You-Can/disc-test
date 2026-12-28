// Position is a place on a peak. Test IDs stay stable, even if the user
// starts with a different test or visits another peak before finishing one.
function journeyWalk(root,model,art,btn,awardShelf){
const {tests,state,focus,groups,rank,done,paid,slot,routeTests,upcoming,asDone,time,achieved,stepInGroup,count}=model;
const {stops,camps,bridges,landscape,ico}=art;
const $=q=>root.querySelector(q);
let cam=null,request=0,animation=null;
let watch=null,resize=null,artCache='',staticX=0;
function pinFor(k){
 const s=slot(k),[x,y]=stops[s],next=!done(k)&&upcoming()===k;
 const label=tests[k].name;
 const marker=paid(k)?ico('star',14):done(k)?ico('check',15):next?ico('flag',13):'';
 const style=done(k)?'':'pending'+(next?' short-name':'');
 const tag=asDone(k)?'Big Five + Темперамент':label;
 const content='<span class="'+style+'">'+marker+'</span><b class="tag-name'+(y>218?' edge-low':'')+'">'+tag+'</b>';
 const status=paid(k)?'отчёт куплен':asDone(k)?'из Big Five':done(k)?'результат открыт':next?'следующий тест':time(k);
 return btn('test:'+k,content,'pin'+(next?' next-pin':'')+(done(k)?' done':'')+(paid(k)?' paid':'')+(focus===k?' active':''),
  'data-slot="'+s+'" style="left:'+x/12+'%;top:'+y/2.92+'%" aria-label="'+label+', '+status+'" title="'+label+' · '+status+'"');
}
function peakNames(){
 return groups.map((g,i)=>btn('peaktests:'+i,g.peak+ico('right',13),'peak-name','style="top:'+((stops[g.ids.at(-1)][1]-63)/2.92)+'%" aria-label="Тесты вершины «'+g.peak+'»"')).join('');
}
function mapMarkup(){
 if(!artCache)artCache=landscape();
 return '<div class="scene">'+awardShelf()+'<section aria-label="Карта четырёх вершин"><div class="panorama"><div class="view"><svg aria-hidden="true" class="terrain" viewBox="0 0 1200 292" preserveAspectRatio="none">'+artCache+'</svg>'+
 peakNames()+routeTests().map(pinFor).join('')+
 '</div></div><div class="routetag"><span class="route-caption" id="sp-caption" aria-live="polite"></span><div class="caption-tools"></div></div>'+
 '</section></div>';
}
function halt(){
 cancelAnimationFrame(request);animation=null;
 drag=null;shown=-1;
 watch?.disconnect();resize?.disconnect();watch=null;resize=null;
}
const lim=(x,a,b)=>Math.max(a,Math.min(x,b));
function camera(x){
 const box=$('.view');if(!box)return;
 staticX=x;
 const w=box.clientWidth,h=box.clientHeight;
 if(!w||!h)return;
 const span=root.clientWidth>650?1200:Math.min(1200,w*292/h),left=lim(x-span/2,0,1200-span);
 if(cam&&cam.span===span&&cam.left===left&&cam.box===box&&cam.w===w)return;
 const labels=cam?.box===box&&cam.w===w?cam.labels:[...box.querySelectorAll('.peak-name')].map((el,i)=>({el,x:stops[groups[i].ids.at(-1)][0],width:el.getBoundingClientRect().width}));
 const sky=(box.parentElement.clientHeight-h)*292/h;
 cam={box,span,left,w,labels};
 $('.terrain').setAttribute('viewBox',left+' '+(-sky)+' '+span+' '+(292+sky));
 labels.forEach(({el,x,width},g)=>{
  const point=w*(x-left)/span;
  if(point<10||point>w-10||(span<1200&&shown!==-1&&shown!==g)){el.style.visibility='hidden';return}
  const start=lim(point-width/2,5,w-5-width);
  el.style.visibility='visible';
  el.style.left=start+'px';
  el.style.setProperty('--point',lim(point-start,9,width-9)+'px');
 });
 box.querySelectorAll('.pin').forEach((el,i)=>{
  const raw=(stops[i+1][0]-left)/span;
  el.style.left=100*raw+'%';el.hidden=raw<0.015||raw>.985;
 });
 positionTag();
}
function positionTag(){
 const pin=$('.pin.standing:not([hidden])');
 if(!pin)return;
 const tag=pin.lastElementChild;
 tag.style.translate='-50% 0';
 tag.style.visibility='';
 const box=tag.getBoundingClientRect(),view=$('.view').getBoundingClientRect();
 if(!box.width)return;
 const others=Array.from(root.querySelectorAll('.pin:not([hidden]):not(.standing) span'),el=>el.getBoundingClientRect());
 const candidates=[0,24,-24,42,-42,60,-60];
 for(const dy of [0,20,36]){
  if(box.bottom+dy>view.bottom-2)continue;
  for(const dx of candidates){
   const x=lim(box.left+dx,view.left+4,view.right-box.width-4);
   if(others.some(r=>r.right+4>x&&r.left-4<x+box.width&&r.bottom+3>box.top+dy&&r.top-3<box.bottom+dy))continue;
   tag.style.translate=(x-box.left-box.width/2)+'px '+dy+'px';
   return;
  }
 }
 tag.style.visibility='hidden';
}
function pose(x,y,facing,motion){
 const actor=$('.walker'),scale=y<90?1.02:1.13;
 if(!actor)return;
 actor.setAttribute('transform','translate('+x+' '+(y-3)+') scale('+(scale*facing)+' '+scale+')');
 actor.querySelector('.torso').setAttribute('transform','translate(0 '+(-Math.abs(motion)*1.6)+')');
 actor.querySelector('.front-leg').setAttribute('transform','rotate('+(motion*25)+' 1 -18)');
 actor.querySelector('.back-leg').setAttribute('transform','rotate('+(-motion*25)+' 1 -18)');
 actor.querySelector('.pole').setAttribute('transform','rotate('+(-motion*12)+' 4 -30)');
}
function standing(k){
 const s=k?slot(k):0;
 $('.view').querySelectorAll('.pin').forEach((el,i)=>el.classList.toggle('standing',i===s-1));
 if(k)positionTag();
}
function caption(mark,text){
 const el=$('#sp-caption');if(el)el.innerHTML=ico(mark,15)+text;
}
function drawTracks(){
 const nodes=[...root.querySelectorAll('.track')];
 const order=routeTests();
 $('.hand-off').setAttribute('opacity',0);
 nodes.forEach((p,i)=>{
  p.removeAttribute('stroke-dasharray');p.removeAttribute('stroke-dashoffset');
  p.setAttribute('opacity',done(order[i])?1:0);
 });
 return nodes;
}
function arrivalText(){
 const k=state.pos;
 if(!k)return 'Выберите первый тест на карте';
 const g=rank(k),label=tests[k].name;
 const summit=groups[g].peak;
 if(state.arrivals.length===2)return 'Big Five + Темперамент · '+(achieved(g)?'Вы на вершине «'+summit+'»':'1 тест, 2 раздела');
 if(k===11)return label+' · '+summit+' · Раздел открыт';
 const progress=achieved(g)?'Вы на вершине «'+summit+'»':summit+' · '+stepInGroup(k)+' из '+groups[g].ids.length;
 return label+' · '+progress+(paid(k)?' · Отчёт куплен':'');
}
let shown=-1,drag=null,ignoreUntil=0;
const centers=[187,517,799,1070];
function panTo(g,animate=true){
 if(!groups[g]||!$('.view')||animation)return;
 const old=shown,from=staticX;
 shown=g;
 const current=rank(focus)===g;
 const viewing=!!state.pos&&focus!==state.pos&&focus!==state.arrivals[0];
 const preview=tests[focus].name+' · '+(done(focus)?'Результат':time(focus));
 const label=groups[g].peak+' · '+(g===3&&!achieved(g)?'По желанию':count(g)+' из '+groups[g].ids.length);
 const mark=!state.pos?'flag':!current?groups[g].icon:viewing?'info':paid(state.pos)?'star':'check';
 caption(mark,current?(viewing?preview:arrivalText()):label);
 $('.routetag').classList.add('browse');
 const arrow=(i,name)=>btn('pan:'+i,ico('right',19),'pan-arrow','aria-label="'+name+(groups[i]?' · '+groups[i].peak:'')+'"'+(groups[i]?'':' disabled'));
 $('.caption-tools').innerHTML=arrow(g-1,'Предыдущая вершина')+arrow(g+1,'Следующая вершина');
 cancelAnimationFrame(request);
 const start=performance.now(),to=centers[g];
 const ms=animate&&old>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches?300:0;
 cam=null;
 function frame(t){
  const u=ms?lim((t-start)/ms,0,1):1;
  camera(from+(to-from)*(1-(1-u)**3));
  if(u<1)request=requestAnimationFrame(frame);
 }
 frame(start);
}
root.addEventListener('pointerdown',e=>{
 if(root.clientWidth>650||!e.isPrimary||e.button!==0||shown<0||!e.target.closest('.panorama')||animation)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};
});
root.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId||drag.locked)return;
 const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
 if(dy>12&&dx<dy){drag=null;return}
 if(dx>12&&dx>dy){drag.locked=true;root.setPointerCapture?.(e.pointerId)}
});
root.addEventListener('pointercancel',()=>{drag=null});
root.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 drag=null;
 if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.25){
  ignoreUntil=performance.now()+280;
  panTo(lim(shown+(dx<0?1:-1),0,3));
 }
});
function idleMap(follow=true){
 if(!$('.view'))return;
 const k=state.pos;
 drawTracks();standing(k);pose(...stops[k?slot(k):0],1,0);
 panTo(rank((follow?focus:k)||1),false);
}
function celebrate(k){
 if(!$('.stars')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const [x,y]=stops[slot(k)],star=$('.stars');
 star.innerHTML=Array.from({length:11},(_,i)=>{
  const a=i/11*2*Math.PI,r=35+(i%3)*10;
  return '<path d="M0-6 1-1 6 0 1 1 0 6 -1 1 -6 0 -1-1Z" transform="translate('+x+' '+(y-20)+')"><animateTransform attributeName="transform" type="translate" from="'+x+' '+(y-20)+'" to="'+(x+Math.cos(a)*r)+' '+(y-20+Math.sin(a)*r)+'" begin="indefinite" dur="0.88s" fill="freeze"/><animate attributeName="opacity" values="0;1;1;0" begin="indefinite" dur="0.88s" fill="freeze"/></path>';
 }).join('');
 star.querySelectorAll('animate,animateTransform').forEach(a=>a.beginElement?.());
}
function approach(test){
 const s=slot(test),g=rank(test);
 return stepInGroup(test)===1?camps[g]:stops[s-1];
}
function startOfWalk(from,goals){
 return from?stops[slot(from)]:approach(goals[0]);
}
function transferPath(from,to){
 const g=rank(to),previous=stops[slot(from)],entry=approach(to);
 if(previous===entry)return '';
 if(g===rank(from)+1&&stepInGroup(to)===1&&slot(from)===groups[g-1].ids.at(-1)){
  return 'M'+previous+' '+bridges[g];
 }
 // A temporary path through the valley never marks a section complete.
 const [x,y]=previous,[u,v]=entry,span=u-x,sign=Math.sign(span)||1;
 const top=Math.max(y,v),low=Math.max(254,top+7),middle=(x+u)/2;
 const dx=Math.min(65,Math.abs(span)*.18);
 return 'M'+previous+' C'+(x+sign*dx)+' '+(y+12)+' '+(x+span*.14)+' '+low+' '+middle+' '+low+
  ' S'+(u-sign*dx)+' '+(v+6)+' '+entry;
}
function startWalk(from,goals){
 if(!$('.view'))return;
 watch?.disconnect();cancelAnimationFrame(request);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){idleMap(false);return}
 const last=goals.at(-1),paths=drawTracks(),legs=[],link=$('.hand-off');
 const speed=.9;
 let total=0,previous=from;
 const addLeg=(b,p,connector='')=>{
  if(connector)p.setAttribute('d',connector);
  const len=p.getTotalLength();
  const ms=(connector?lim(len*3.1,460,1690):lim(len*10.2,1320,2240))/speed;
  const wait=(connector?0:b===last?550:280)/speed;
  legs.push({b,p,connector,len,ms,wait,begin:total});
  total+=ms+wait;
 };
 for(const b of goals){
  const connector=previous?transferPath(previous,b):'';
  if(connector)addLeg(b,link,connector);
  const track=paths[slot(b)-1];
  track.setAttribute('opacity',0);
  addLeg(b,track);
  previous=b;
 }
 const ratio=Math.min(1,5100/total);
 const actor={start:performance.now()+140,lastSegment:null};
 animation=actor;
 const origin=startOfWalk(from,goals);
 pose(...origin,1,0);standing(from);camera(origin[0]);
 $('.caption-tools').innerHTML=btn('skip','Завершить');
 const finish=()=>{
  animation=null;
  idleMap(false);
 };
 const tick=now=>{
  if(animation!==actor||!$('.view'))return;
  const t=Math.max(0,(now-actor.start)/ratio);
  const leg=legs.find(l=>t<l.begin+l.ms+l.wait);
  if(!leg){finish();return}
  const {b,p,connector,len,ms,begin}=leg;
  if(actor.lastSegment!==leg){
   if(actor.lastSegment&&!actor.lastSegment.connector)actor.lastSegment.p.removeAttribute('stroke-dasharray');
   actor.lastSegment=leg;standing(0);
   link.setAttribute('opacity',connector?'.74':'0');
   if(connector)link.setAttribute('d',connector);
   else p.setAttribute('opacity',1);
   const name=groups[rank(b)].peak;
   caption('flag',(connector?'Переход к вершине «'+name+'»':name+' → '+tests[b].name));
  }
  const u=lim((t-begin)/ms,0,1);
  const smooth=u*u*(3-2*u),frac=reduced?(u<.55?0:1):smooth;
  const dist=frac*len,point=p.getPointAtLength(dist);
  const dx=p.getPointAtLength(Math.min(len,dist+1.5)).x-p.getPointAtLength(Math.max(0,dist-1.5)).x;
  const face=Math.sign(dx)||1;
  const swing=u>=1||reduced?0:Math.sin(dist*Math.min(.24,ms*.033/len))*Math.min(1,Math.min(u,1-u)*7);
  if(!connector)p.setAttribute('stroke-dasharray',dist+' '+(len+2));
  pose(point.x,point.y,u===1?1:face,swing);camera(point.x);
  if(u===1&&!leg.landed&&!connector){
   leg.landed=true;standing(b);
   celebrate(b);
  }
  request=requestAnimationFrame(tick);
 };
 request=requestAnimationFrame(tick);
}
function connectScene(path=null){
 cam=null;
 if(window.ResizeObserver){
  resize=new ResizeObserver(()=>camera(staticX));resize.observe($('.view'));
 }
 if(!path){idleMap();return}
 const begin=()=>{
  if(!$('.view')||animation)return;
  startWalk(path.from,path.goals);
 };
 if(!window.IntersectionObserver||matchMedia('(prefers-reduced-motion: reduce)').matches){begin();return}
 drawTracks();path.goals.forEach(k=>root.querySelectorAll('.track')[slot(k)-1].setAttribute('opacity',0));
 const origin=startOfWalk(path.from,path.goals);
 pose(...origin,1,0);standing(path.from);camera(origin[0]);
 caption('flag',(path.from?'Следующая точка · ':'Первая точка · ')+tests[path.goals[0]].name);$('.caption-tools').innerHTML=btn('skip','Завершить');
 watch=new IntersectionObserver(list=>{if(list.some(v=>v.isIntersecting)){watch?.disconnect();begin()}},{threshold:.1});
 watch.observe($('.view'));
}

return {mapMarkup,connectScene,panTo,halt,
 skip(){halt();idleMap()},
 ignoreTap(e){return e.detail&&performance.now()<ignoreUntil}
};
}
