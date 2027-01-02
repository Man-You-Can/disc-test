'use strict';
function mountAnxiety(d){
 const {ui:u,book:b,notes:n,product:p}=d;
 const evening=i=>['ja','zh','zh-hant'].includes(p.lang)?'第'+i+u[8]:p.lang==='tr'?i+'. '+u[8]:u[8]+' '+i;
 const el=id=>document.getElementById(id);
 const intro=el('ax-intro'),run=el('ax-run'),exercise=el('ax-exercise'),info=el('ax-info');
 const esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const button=(key,title,active=false)=>'<button type="button" class="'+(active?'btn':'ax-line')+'" data-ax="'+key+'">'+esc(title)+'</button>';
 const para=v=>'<p>'+esc(v)+'</p>';
 function focus(box){
   const target=box.querySelector('h1,h2,h3')||box;
   target.tabIndex=-1;target.focus({preventScroll:true});box.scrollIntoView({block:'start'});
 }
 const checkout=anxietyCheckout(d,openBook);
 let answers=[],step=0,limited=false,selected=-1,book=null,day=0,mem={},persist=false,storageKey='';
 const key='selfmio.practice.'+p.lang+'.';
 const read=(store,k)=>{try{return JSON.parse(window[store].getItem(k))}catch{return null}};
 function showTest(){
   checkout.clear();intro.hidden=info.hidden=exercise.hidden=true;run.hidden=false;
   const last=step===7;
   run.innerHTML='<div class="ax-box"><bdi>GAD-7</bdi>'+
    '<progress aria-label="GAD-7" max="7" value="'+step+'"></progress>'+
    (last?'':para(d.q[0]))+'<h2>'+esc(last?d.impact[0]:d.q[step+1])+'</h2>'+
    '<div class="ax-options">'+(last?d.impact.slice(1):d.answers).map((text,i)=>button('ans'+i,text,answers[step]===i)).join('')+'</div>'+
    button('back',u[0])+'</div>';focus(run);
   window.testHeader([step+1,8]);
 }
 function start(){
   el('ax-sample').hidden=false;step=0;answers=[];limited=false;selected=-1;book=null;mem={};persist=false;
   window.testActivity?.('start');showTest();
 }
 function result(){
   const total=answers.slice(0,7).reduce((a,v)=>a+v,0),band=total>=15?3:Math.floor(total/5);
   limited=total>=10||answers[7]>=2;
   window.testActivity?.('finish');
   // The preview stays here. Only the public guide can be requested by email.
   const show=()=>showResult(total,band);
   if(!window.resultEmailStep?.('anxiety',null,show,limited?n[3]:n[1]))show();
 }
 function showResult(total,band){
   window.testHeader();
   run.innerHTML='<div class="ax-box"><h2>'+esc(u[1])+' · <bdi>'+total+' / 21</bdi></h2>'+
    '<strong class="ax-level">'+esc(d.levels[band])+'</strong><meter aria-label="GAD-7" min="0" max="21" value="'+total+'"></meter>'+
    para(n[1])+(limited?'<aside class="ax-tip">'+esc(n[3])+'</aside>':'')+para(n[2])+
    para(d.example)+'<div class="ax-actions">'+button('try',d.exampleLabel,true)+button('print',u[15])+button('reset',u[2])+'</div></div>';
   info.querySelectorAll('.ax-before').forEach(p=>p.hidden=true);
   info.hidden=false;el('ax-preview').hidden=limited;focus(run);
 }
 function choose(){
   checkout.clear();exercise.hidden=false;el('ax-preview').hidden=limited;el('ax-sample').hidden=true;
   exercise.innerHTML='<h2>'+esc(u[3])+'</h2>'+para(d.thought[2])+'<div class="ax-options ax-two">'+d.scenes.map((s,i)=>button('case'+i,s[0])).join('')+'</div>';
   focus(exercise);
 }
 function example(i){
  selected=i;
  const s=d.scenes[i];
  return '<h3>'+esc(s[0])+'</h3>'+s.slice(1).map((v,j)=>'<p><b>'+esc(u[4+j])+'</b> · '+esc(v)+'</p>').join('');
 }
 function field(k,label){
   return '<label class="ax-field">'+esc(label)+'<textarea aria-label="'+esc(label)+'" rows="3" maxlength="1600" spellcheck="false" autocomplete="off" data-j="'+k+'">'+esc(mem[k]||'')+'</textarea></label>';
 }
 function sample(i){
   exercise.hidden=false;
   exercise.innerHTML='<div class="ax-box"><h2>'+esc(evening(1))+' · '+esc(d.first[0])+'</h2>'+example(i)+
   '<aside class="ax-tip">'+esc(d.first[1])+'</aside>'+field('f'+i,d.thought[3])+field('a'+i,u[6])+
   '<div class="ax-actions">'+button('try',u[17])+button('print',u[15])+'</div></div>';
   if(!limited){checkout.show();el('ax-preview').hidden=true;el('ax-sample').hidden=true}
   focus(exercise);
 }
 function save(){
   if(!persist)return;
   try{localStorage.setItem(storageKey,JSON.stringify({mem,day,selected}))}
   catch{persist=false;const c=el('ax-keep');if(c)c.checked=false;el('ax-state').textContent=p.blocked}
 }
 function openBook(days,order){
  if(!Array.isArray(days)||days.length!==7)throw Error('invalid workbook');
  book=days;storageKey=key+order;
  const prev=read('localStorage',storageKey);
  persist=!!prev?.mem;mem=prev?.mem||mem;day=Number.isInteger(prev?.day)&&prev.day>=0&&prev.day<=7?prev.day:0;
  selected=Number.isInteger(prev?.selected)&&d.scenes[prev.selected]?prev.selected:selected>=0?selected:read('sessionStorage',key+'case')||0;
  if(!d.scenes[selected])selected=0;
  if(!mem.m0)mem.m0=[mem['f'+selected],mem['a'+selected]].filter(Boolean).join('\n');
  intro.hidden=info.hidden=exercise.hidden=true;run.hidden=false;checkout.clear();renderDay();
 }
 function renderDay(){
  const tabs='<div class="ax-tabs">'+book.map(([title],i)=>'<button type="button" data-ax="day'+i+'" title="'+esc(title)+'" aria-label="'+esc(evening(i+1)+' · '+title)+'" aria-pressed="'+(day===i)+'">'+(i+1)+(mem['ok'+i]?' ✓':'')+'</button>').join('')+button('day7',u[11],day===7)+'</div>';
  const branch=mem['route'+(day-1)]??mem.route??0;
  let body='';
  if(day===7){
    const marked=book.map(([title,task],i)=>mem['ok'+i]?'<section class="ax-tip"><b>'+esc(title)+'</b>'+para(task)+(mem['m'+i]?'<p class="ax-text">'+esc(mem['m'+i])+'</p>':'')+'</section>':'').join('');
    body='<h3>'+esc(u[11])+'</h3>'+(marked||para(b[8]))+field('card',b[6]);
  }else{
    const [title,task,a,c]=book[day];
    body='<h3>'+esc(evening(day+1))+' · '+esc(title)+'</h3>'+
      '<label class="ax-field">'+esc(u[3])+'<select id="ax-case">'+d.scenes.map((s,i)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+esc(s[0])+'</option>').join('')+'</select></label>'+
      '<aside class="ax-tip">'+example(selected)+para(book[0][selected+2])+'</aside>'+para(task)+
      (day?'<b>'+esc(branch?c:a)+'</b>':'')+
      field('m'+day,u[9])+
      '<label class="ax-check"><input type="checkbox" id="ax-helped"'+(mem['ok'+day]?' checked':'')+'>'+esc(u[10])+'</label>'+
      (day<6?'<fieldset><legend>'+esc(b[6])+'</legend>'+[0,1].map(i=>'<label class="ax-check"><input type="radio" name="branch" value="'+i+'"'+((mem['route'+day]??branch)===i?' checked':'')+'>'+esc(b[4+i])+'</label>').join('')+'</fieldset>':'')+
      button('day'+(day+1),day===6?u[11]:evening(day+2),true);
  }
  run.innerHTML='<div class="ax-box"><h2>'+esc(b[0])+'</h2>'+para(b[3])+tabs+body+
   '<label class="ax-check"><input type="checkbox" id="ax-keep"'+(persist?' checked':'')+'>'+esc(u[12])+'</label>'+
   '<p id="ax-state" role="status"></p><div class="ax-actions">'+button('wipe',u[13])+button('print',u[15])+'</div></div>';
  save();focus(run);
 }
 el('anxiety').addEventListener('input',ev=>{
   const t=ev.target;if(t.dataset.j){mem[t.dataset.j]=t.value;save()}
 });
 run.onchange=ev=>{
   const t=ev.target;
   if(t.id==='ax-case'){selected=+t.value;renderDay()}
   if(t.id==='ax-helped'){mem['ok'+day]=t.checked;run.querySelector('[data-ax="day'+day+'"]').textContent=(day+1)+(t.checked?' ✓':'')}
   if(t.name==='branch')mem.route=mem['route'+day]=+t.value;
   if(t.id==='ax-keep'){persist=t.checked;if(!persist)try{localStorage.removeItem(storageKey)}catch{}}
   save();
 };
 el('ax-start').onclick=start;
 el('anxiety').addEventListener('click',ev=>{
   if(ev.target.closest('a[href="#try"]')){ev.preventDefault();choose();return}
   const elButton=ev.target.closest('[data-ax]');if(!elButton)return;
   const k=elButton.dataset.ax;
   if(k==='back'){if(step>0){step--;showTest()}else{window.testHeader();info.querySelectorAll('.ax-before').forEach(p=>p.hidden=false);run.hidden=true;intro.hidden=info.hidden=el('ax-preview').hidden=false;focus(intro)}}
   if(k.startsWith('ans')){answers[step]=+k.slice(3);if(++step===8)result();else showTest()}
   if(k==='try')choose();
   if(k==='reset')start();
   if(k.startsWith('case'))sample(+k.slice(4));
   if(k.startsWith('day')){day=+k.slice(3);renderDay()}
   if(k==='wipe'&&confirm(u[16])){persist=false;day=selected=0;mem={};try{localStorage.removeItem(storageKey);sessionStorage.removeItem(key+'case')}catch{}renderDay()}
   if(k==='print'){
     const copies=[...document.querySelectorAll('.ax textarea')].map(t=>{
       const a=document.createElement('p');a.textContent=t.value;a.className='ax-text';t.after(a);t.hidden=true;return [a,t];
     });
     window.print();copies.forEach(([a,t])=>{a.remove();t.hidden=false});
   }
 });
 el('ty-buy').addEventListener('submit',()=>{try{sessionStorage.setItem(key+'case',JSON.stringify(selected))}catch{}});
 if(checkout.returned){intro.hidden=info.hidden=true;focus(el('ty-order'));return}
 const hash=location.hash;
 if(hash==='#workbook'){
  const claim=read('sessionStorage','selfmio.workbook.open');
  intro.hidden=info.hidden=true;run.hidden=false;
  const login=()=>{run.innerHTML=para(u[14])+'<a href="../portrait/">'+esc(b[7])+'</a>'};
  if(!claim?.sessionId||!claim.num){login();return}
  run.textContent=p.checking;
  // The account cookie belongs to the canonical API host, not a failover alias.
  fetch(new URL(d.endpoint+'/portrait/workbook',location.href),{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie',sessionId:claim.sessionId,num:claim.num}),signal:AbortSignal.timeout(20000)})
  .then(r=>r.json()).then(r=>{if(!r.ok||r.lang!==p.lang)throw Error('access');openBook(r.days,claim.num)}).catch(login);
 }else if(hash==='#start')start();
 else if(hash==='#try')choose();
 else if(/^#try-[1-6]$/.test(hash))sample(+hash.slice(-1)-1);
}
