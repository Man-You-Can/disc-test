// Training plans belong to the author. All test access continues through the cabinet.
const training=(()=>{
const key='selfmio.training.pending';
const iso=d=>d.toISOString().slice(0,10);
function shift(day,delta){
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+delta);
  return iso(d);
}
const today=()=>org?.zone?localDate(new Date()).slice(0,10):iso(new Date(Date.now()-new Date().getTimezoneOffset()*60000));
const dateText=day=>new Intl.DateTimeFormat(root.lang,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const fresh=()=>({topic:0,count:10,remote:false,duration:60,paper:false,kit:false,date:shift(today(),7)});
const topics=['tasks','give','solve'];
const steps=['program','prep','meet','outcome'];
const actionButton=(a,label,v='',cls='')=>btn('tr-'+a,label,v,cls);
const press=(a,label,v,on,disabled=false)=>`<button type="button" data-a="tr-${a}" data-v="${v}" aria-pressed="${on}" ${disabled?'disabled':''}>${label}</button>`;
const href=(url,copy)=>`<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(copy)} ${workspace.icon('up',14)}</a>`;
const kit=()=>dict.materials?.kits.find(k=>k.href===base.replace('business/account/','kit/'));
const paper=()=>dict.materials?.papers.find(k=>k.href===base.replace('business/account/','pdf/#paper-request'));
const minutes=n=>n+' '+dict.training.min;
const amount=n=>'<bdi>'+E(money(n))+'</bdi>';
const line=(what,value)=>`<div class="tr-row"><span>${E(what)}</span><strong>${value}</strong></div>`;
const art=[
  '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M7 25C7 12 18 5 33 5s27 7 27 20-12 21-27 21h-6l-12 9 2-13C11 38 7 33 7 25Z" fill="var(--c)"/> <path d="M94 41c0-13-11-21-26-21S41 28 41 41s12 21 27 21h6l12 6-2-10c6-4 10-9 10-17Z" fill="var(--i)"/> <path d="M41 41c0-9 7-16 18-20 1 2 1 4 1 5 0 10-8 17-18 19Z" fill="color-mix(in srgb,var(--c) 56%,var(--i))"/> <path d="M21 25h19m-19 6h11" stroke="var(--surface)" stroke-width="3.5" stroke-linecap="round"/> <path d="m59 41 6 6 12-13" fill="none" stroke="var(--surface)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 100 70" aria-hidden="true"><circle cx="26" cy="27" r="11" fill="var(--i)"/><path d="M4 63a22 22 0 0 1 44 0" fill="var(--s)"/> <circle cx="73" cy="35" r="10" fill="var(--c)"/><path d="M53 63a20 18 0 0 1 40 0" fill="var(--c)"/> <path d="M49 4h16a11 11 0 0 1 0 22H54l-9 7v-8a11 11 0 0 1 4-21" fill="var(--d)"/> <path d="M49 15h.1m7.9 0h.1m7.9 0h.1" stroke="var(--surface)" stroke-width="4" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M5 61 34 8l29 53Z" fill="var(--d)"/><circle cx="67" cy="38" r="25" fill="var(--c)"/> <path d="M42 38q0-9 5-15l16 38q-21-4-21-23" fill="color-mix(in srgb,var(--d) 58%,var(--c))"/> <path d="M12 61C22 45 38 42 49 42s30 3 39 19Z" fill="var(--s)"/> <path d="m45 17 10 5 7-12" fill="none" stroke="var(--i)" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"/></svg>'
];
const call=(op,args={})=>api('training'+op,{org:hr()?org.id:null,...args});
let draft,intent,guestTab=0;
function reset(){
  draft=intent=null;guestTab=0;
}
function discard(){
  intent=null;
  try{sessionStorage.removeItem(key);}catch{}
  $('.tr-reminder')?.remove();
}
// Only preset IDs and quantities may cross the sign-in flow, never a roster, notes or credentials.
function publicPlan(d){
  return {topic:d.topic,count:d.count,remote:d.remote,duration:d.duration,paper:d.paper,kit:d.kit,date:d.date};
}
function valid(d){
  return d&&Number.isInteger(d.count)&&d.count>=4&&d.count<=30&&[0,1,2].includes(d.topic)&&
    [60,90].includes(d.duration)&&['paper','kit','remote'].every(k=>typeof d[k]==='boolean')&&/^20\d\d-\d\d-\d\d$/.test(d.date)&&
    Number.isFinite(Date.parse(d.date))&&iso(new Date(d.date))===d.date;
}
function restore(){
  if(token||location.pathname.endsWith('/tests/')||initial&&!['training','login','register'].includes(initial)&&!initial.startsWith('confirm='))return;
  try{
    const x=JSON.parse(sessionStorage.getItem(key));
    if(x?.until>Date.now()&&valid(x.data)&&/^[a-f0-9-]{36}$/.test(x.key)){
      draft=publicPlan(x.data);intent=x;
    }else sessionStorage.removeItem(key);
  }catch{}
}
restore();
const pending=()=>!!intent&&intent.until>Date.now()&&!token&&!testsPath();
function remember(d){
  intent={data:publicPlan(d),key:crypto.randomUUID(),until:Date.now()+1800000};
  try{sessionStorage.setItem(key,JSON.stringify(intent));}catch{}
}
// A confirmation link can open a second tab. The first tab checks the
// confirmation cookie and email before forwarding the anonymous selections.
const reply=crypto.randomUUID();
const bridge=typeof BroadcastChannel==='function'?new BroadcastChannel(key):null;
function shareDraft(target){
  if(pending())bridge?.postMessage({target,plan:publicPlan(intent.data)});
}
if(bridge)bridge.onmessage=({data})=>{
  if(data?.target!==reply||session||pending()||!valid(data.plan)||!$('.auth [data-confirmed]'))return;
  draft=publicPlan(data.plan);remember(draft);
  $('.sign-order')?.insertAdjacentHTML('afterend',reminder());
};
function reminder(){
  if(!pending())return '';
  const w=dict.training;
  return `<div class="tr-reminder"><b>${E(w[topics[intent.data.topic]])}</b> · ${minutes(intent.data.duration)}
    ${small(w.auth)}${actionButton('discard',T.cancel,'','quiet')}</div>`;
}
async function resume(){
  if(!pending())return boot();
  let r;
  try{
    r=await call('Save',{key:intent.key,data:intent.data});
  }catch(e){
    if(e.api==='session'||e.name==='AbortError')throw e;
    const data=intent.data;discard();
    await navigate('training',{draft:data});throw e;
  }
  discard();draft=null;
  return navigate('training',{id:r.id,tab:1});
}
function entry(){
  const w=dict.training,r=session&&tmp.trainingReview;
  const review=r?actionButton('review',w.last+' · '+w[topics[r.topic]]+' · '+dateText(shift(r.day,14)),r.id,
    today()>=shift(r.day,14)?'primary':'sm-link'):'';
  return `<div class="tr-entry"><div><h3>${E(w.title)}</h3><p>${E(session?w.goal:w.lead)}</p>${review}</div>
    <div>${session?actionButton('saved',w.saved,'','sm-link'):''}${actionButton('open',w.launch,'','sm-button sm-cta')}</div></div>`;
}
function openGuest(){
  if(session)return navigate('training');
  if(!main.querySelector('.auth'))return;
  draft??=fresh();
  $('#training')?.remove();
  main.insertAdjacentHTML('afterbegin',view(draft,guestTab));
  updateCount();
  main.focus({preventScroll:true});window.scrollTo(0,0);
}
function agenda(d){
  const w=dict.training,n=d.topic,times=d.duration===60?[10,15,20,15]:[10,20,40,20];
  return [
    [w.intro,w['q'+n],d.remote?w.video:w.inPerson],
    [d.paper?w.styles:w.map,w.compare,d.paper?w.manual:w.noData],
    [w.practice,w['case'+n],w.pair+(d.duration===90?' '+w.extra:'')],
    [w.rule,w['deal'+n],w.end]
  ].map(([label,prompt,tip],i)=>({label,prompt,tip,time:minutes(times[i])}));
}
const estimate=d=>workspace.preview(0,d.count,lang,tmp.trainingStock);
function total(d){
  const q=estimate(d),w=dict.training,m=kit();
  const charge=d.paper?0:q.amount;
  const price=d.kit&&m?dict.materials.discKitMinor:0;
  return `<div class="tr-bill">
    ${d.paper?line(w.paper,E(T.free)):(q.used?line(dict.workspace.fromStock,q.used):'')+
      (q.qty?line(T.shortDISC+' · '+q.qty+' × '+money(q.cart[0].unit),amount(q.amount)):'')+
      (q.extra?small(T.added+' · '+q.extra):'')}
    ${price?line(m.name,amount(price)):''}
    <div class="tr-row tr-total">${E(T.total)}<strong>${amount(charge+price)}</strong></div></div>`;
}
function config(d){
  const w=dict.training,m=kit(),locked=!!tmp.training?.gid;
  return `<div class="tr-grid">
    <section><h2>${E(w.goal)}</h2>
    <div class="tr-topics">${topics.map((k,i)=>press('topic',art[i]+'<span>'+E(w[k])+'</span>',i,i===d.topic)).join('')}</div>
    <div class="tr-fields">
     <div><label for="tr-count">${E(T.participants)}</label>
     <div class="tr-counter">${actionButton('less','−')}<input id="tr-count" type="number" min="4" max="30" step="1" inputmode="numeric" value="${d.count}" required ${locked?'readonly':''}>${actionButton('more','+')}</div></div>
     <div><b>${E(w.format)}</b><div class="tr-set">${[w.room,w.online].map((s,i)=>press('remote',E(s),i,+d.remote===i)).join('')}</div></div>
     <div><b>${E(w.duration)}</b><div class="tr-set">${[60,90].map(n=>press('duration',E(minutes(n)),n,d.duration===n)).join('')}</div></div>
    </div>
    <hr><h3>${E(w.mode)}</h3>
    ${[false,true].map((p,i)=>`<label class="tr-option"><input type="radio" name="tr-paper" value="${i}" ${d.paper===p?'checked':''} ${locked?'disabled':''}>
     <span><b>${E(p?w.paper:w.link)}</b>${small(p?w.manual:dict.workspace.pdf)}</span>${p?'<b>'+E(T.free)+'</b>':'<b class="tr-online">'+amount(estimate(d).amount)+'</b>'}</label>`).join('')}
    ${m?`<hr><label class="tr-option"><input type="checkbox" name="tr-kit" ${d.kit?'checked':''}><span><b>${E(m.name)}</b>${small(m.info+' · '+w.separate)}</span><bdi>+${E(m.price)}</bdi></label>`:''}
    </section>
    <section><div class="tr-row"><h2>${E(w.program)} · ${E(minutes(d.duration))}</h2><strong>DISC</strong></div>
    <div class="tr-info">${workspace.icon('people',20)}<span>${E(w['g'+d.topic])}</span></div>
    <div class="tr-timeline">${agenda(d).map(a=>`<details><summary><span>${E(a.time)}</span>${E(a.label)}${workspace.icon('down',14)}</summary><p>${E(a.prompt)}</p>${small(a.tip)}</details>`).join('')}</div>
    <div class="tr-footer"><div class="tr-price" aria-live="polite">${total(d)}</div>
     ${actionButton('save',w.save,'','primary')}${small(session?w.free:w.auth)}</div></section>
  </div>`;
}
function materials(d){
  const m=kit(),p=paper(),w=dict.training;
  return `<div class="tr-stack">
    ${d.paper&&p?href(p.href,dict.workspace.papers)+small(w.manual):''}
    ${d.kit&&m?href(m.href,m.name+' · '+m.price)+small(w.separate):''}</div>`;
}
function prep(d){
  const w=dict.training,g=tmp.training?.group;
  let task='';
  if(!d.paper){
    if(!hr())task=small(w.company)+(owner()?go('details'):go('create'));
    else if(!g||g.draft){
      task=`${total({...d,kit:false})}${small(w.pick)}<div class="actions">${btn('invite') }${actionButton('assign',T.assign,'','primary')}</div>`;
    }else{
      task=`<h3>${E(g.title)}</h3>${line(T.completed,g.done+' / '+d.count)}
        <progress value="${g.done}" max="${d.count}" aria-label="${E(T.completed)}"></progress>
        ${line(T.shared,g.shared)}${small(dict.workspace.consent)}
        <div class="actions">${actionButton('tasks',T.tasks)}${g.shared>=3?btn('team','request',g.id):''}${actionButton('archive',T.archive)}</div>`;
    }
  }
  return `<div class="tr-grid"><section>
    <h2>${E(w[topics[d.topic]])}</h2><p>${E(w['g'+d.topic])}</p>
    ${line(T.participants,d.count)}${line(w.format,E((d.remote?w.online:w.room)+' · '+minutes(d.duration)))}
    ${input('tr-date','date',d.date,'required min="2000-01-01" max="2099-12-31"',w.date)}
    <div class="actions">${actionButton('date',T.save)}${actionButton('step',T.edit,0,'quiet')}</div>
    ${materials(d)}</section>
    <section><h2>${E(d.paper?w.paper:T.tasks)}</h2>${d.paper?small(w.manual):task}
    <div class="tr-footer">${actionButton('step',w.open,2,'primary')}</div></section></div>`;
}
function meet(d){
  const w=dict.training,i=filters.stage||0,items=agenda(d),a=items[i],group=tmp.training?.group;
  return `<div class="tr-grid"><section>
    <h2>${E(w[topics[d.topic]])}</h2>
    <div class="tr-list">${items.map((v,j)=>press('stage','<span>'+E(v.time)+'</span>'+E(v.label),j,i===j)).join('')}</div>
    ${materials(d)}
    </section><section>
    <div class="tr-row"><h2>${E(a.label)}</h2><bdi>${E(a.time)}</bdi></div>
    <blockquote>${E(a.prompt)}</blockquote><p>${E(a.tip)}</p>
    ${i===1?(group?.shared>=3?'<div class="actions">'+btn('team','request',group.id)+actionButton('archive',T.archive)+'</div>':
        `<details><summary>${E(dict.teamSample.title)}</summary><div class="sm-work">${workspace.teamSample()}</div></details>`):''}
    <div class="tr-footer">${i===3?actionButton('step',w.outcome,3,'primary'):actionButton('stage',T.next,i+1,'primary')}</div></section></div>`;
}
function follow(d){
  const w=dict.training,due=shift(d.date,14);
  return `<div class="tr-grid"><section>
    <h2>${E(w.agreement)}</h2>
    <label>${E(w.rule)}<textarea name="tr-agreement" rows="4" maxlength="500" required>${E(d.agreement||w['deal'+d.topic])}</textarea></label>
    ${input('tr-lead','text',d.lead||'','required maxlength="80"',w.person)}
    ${actionButton('agreement',T.save,'','primary')}
    </section><section><h2>${E(w.review)}</h2>
    <div class="tr-info">${workspace.icon('time',19)}<b>${E(dateText(due))}</b></div>
    <p>${E(w['follow'+d.topic])}</p>
    ${d.agreement?`${input('tr-score','number',d.score??'','required min="0" max="10" step="1"',w.score)}
      ${actionButton('score',w.check,'','primary')}`:small(w.end)}
    </section></div>`;
}

function view(d,tab){
  const w=dict.training;
  const control=session?actionButton('saved',w.saved,'','quiet'):actionButton('back',T.back,'','quiet');
  const nav=steps.map((key,i)=>`<button type="button" data-a="tr-step" data-v="${i}" ${tab===i?'aria-current="step"':''}><span>${i+1}</span>${E(w[key])}</button>`).join('');
  return `<div id="training">${title(w.title,control)}<div class="tr-steps">${nav}</div>
    ${[config,prep,meet,follow][tab](d)}</div>`;
}
const current=()=>session?tmp.training.data:draft;
const show=(id,tab=1)=>navigate('training',{id,tab});
function library(items){
  const w=dict.training;
  return title(w.saved,actionButton('new',w.newPlan,'','primary'))+section('',list(items,p=>{
    const d=p.data,review=d.agreement&&d.score==null,checkDay=shift(d.date,14);
    return item(`<b>${E(w[topics[d.topic]])}</b>`+small(dateText(d.date)+' · '+T.participants+' · '+d.count+' · '+minutes(d.duration))+
      (review?small(w.review+' · '+dateText(checkDay)):d.score!=null?small(w.score+' · '+d.score):''),
      actionButton('load',review?w.last:w.program,p.id,review&&today()>=checkDay?'primary':''),
      actionButton('copy',w.copy,p.id,'quiet')+actionButton('remove',w.remove,p.id,'danger'));
  }));
}
async function render(){
  if(filters.list){
    const {items}=await call('List',{page:filters.page||0});tmp.plans=items;
    return library(items);
  }
  const plan=filters.id?await call('Get',{id:filters.id}):{data:filters.draft||fresh()};
  const balance=hr()?(await api('overview')).balance:null;
  tmp.training=plan;tmp.original=JSON.stringify(plan.data);tmp.trainingStock=balance?.products||{};
  if(filters.edits&&filters.revision===plan.revision)Object.assign(plan.data,filters.edits);
  delete filters.edits;
  return view(plan.data,filters.tab||0);
}
function picker(){
  const {count}=tmp.training.data;
  return `<input type="checkbox" name="product" value="DISC" hidden checked><b>${E(T.DISC)} · ${count}</b>${small(dict.training.pick)}`;
}
function updateCount(){
  const f=$('#tr-count');if(!f)return;
  const d=current(),locked=!!tmp.training?.gid;
  const ok=f.validity.valid&&Number.isInteger(f.valueAsNumber);
  if(ok)d.count=f.valueAsNumber;
  $('#training [data-a=tr-less]').disabled=locked||d.count<=4;
  $('#training [data-a=tr-more]').disabled=locked||d.count>=30;
  $('#training .tr-online').innerHTML=ok?amount(estimate(d).amount):'—';
  $('#training .tr-price').innerHTML=ok?total(d):small(T.participants+' · 4–30');
}
function redraw(tab=0,focus){
  if(session)filters.tab=tab;else guestTab=tab;
  $('#training').outerHTML=view(current(),tab);
  updateCount();
  if(focus)$('#training '+focus)?.focus({preventScroll:true});
  else{main.focus({preventScroll:true});window.scrollTo(0,0);}
}
function back(){
  $('#training')?.remove();
  $('.tr-reminder')?.remove();
  $('.sign-order')?.insertAdjacentHTML('afterend',reminder());
  window.scrollTo(0,0);
  main.querySelector('.auth input:not([type=hidden])')?.focus({preventScroll:true});
}
async function save(data,tab){
  if(!session){
    remember(data);back();return;
  }
  const p=tmp.training;
  const r=await call('Save',{id:p.id,revision:p.revision,data});
  await show(r.id,tab);toast(T.success);
}
function field(name){
  const el=main.querySelector('[name="tr-'+name+'"]');
  if(!el.reportValidity())return null;
  return el.value.trim().replace(/\s+/g,' ');
}
async function action(a,v,el){
  if(a==='discard'){discard();return}
  if(a==='open')return openGuest();
  if(a==='back')return back();
  if(a==='saved')return navigate('training',{list:true});
  if(a==='review')return show(v,3);
  if(a==='new')return navigate('training');
  if(['load','copy','remove'].includes(a)){
    const p=tmp.plans.find(x=>x.id===v);
    if(a==='load')return show(v,p.data.agreement?3:1);
    if(a==='copy')return navigate('training',{draft:{...publicPlan(p.data),date:fresh().date}});
    if(!window.confirm(dict.training.removeHint))return;
    await call('Delete',{id:v,revision:p.revision});
    return navigate('training',{list:true});
  }
  const d=current();
  if(a==='more'||a==='less'){
    const n=Math.max(4,Math.min(30,d.count+(a==='more'?1:-1)));
    if(!tmp.training?.gid)$('#tr-count').value=n;
    updateCount();return;
  }
  if($('#tr-count')&&!$('#tr-count').reportValidity())return;
  if(['remote','duration','topic'].includes(a)){
    if(a==='topic'&&d.topic!==+v&&d.agreement){
      // A new topic is a new plan. Never overwrite the original agreement.
      return navigate('training',{draft:{...publicPlan(d),topic:+v}});
    }
    d[a]=a==='remote'?v==='1':Number(v);
    return redraw(0,`[data-a=tr-${a}][data-v="${v}"]`);
  }
  if(a==='save')return save(d,1);
  if(a==='step'){
    if(+v===0)return redraw();
    if(!session||!tmp.training.id)return save(d,+v);
    if(filters.tab===0&&JSON.stringify(d)!==tmp.original)return save(d,+v);
    filters.stage=0;return redraw(+v);
  }
  if(a==='stage'){filters.stage=+v;return redraw(2)}
  if(a==='date'){
    const date=field('date');if(date)return save({...d,date},1);return;
  }
  if(a==='agreement'||a==='score'){
    const agreement=field('agreement'),lead=field('lead');
    if(!agreement||!lead)return toast(T.invalid,true);
    const next={...d,agreement,lead};
    if(a==='score'){
      const score=field('score');if(score===null)return;
      next.score=Number(score);
    }
    return save(next,3);
  }
  if(a==='tasks')return navigate('tasks',{tab:'tasks',group:tmp.training.gid});
  if(a==='archive')return navigate('results',{tab:'archive'});
  if(a==='assign'){
    if(!hr()||d.paper||tmp.training.gid&&!tmp.training.group?.draft)return;
    const g=tmp.training.group;
    tmp.trainingAssignment=true;
    return assign(null,{id:g?.id,draft:g?.draft,products:['DISC'],language:g?.language||lang,
      title:g?.title||dict.training[topics[d.topic]]+' · '+dateText(d.date),purpose:g?.purpose||dict.training['g'+d.topic],
      due:g?.due?localDate(g.due):d.date>today()?d.date+'T09:00':''});
  }
}
main.addEventListener('input',e=>{if(e.target.id==='tr-count')updateCount()});
main.addEventListener('change',e=>{
  if(e.target.name==='tr-paper'){
    current().paper=e.target.value==='1';redraw(0,'[name=tr-paper]:checked');
  }
  if(e.target.name==='tr-kit'){current().kit=e.target.checked;updateCount()}
});
function capture(){
  return {...filters,edits:publicPlan(tmp.training.data),revision:tmp.training.revision};
}
return {entry,reminder,openGuest,action,render,pending,resume,picker,clear:reset,updateCount,capture,discard,reply,shareDraft};
})();
