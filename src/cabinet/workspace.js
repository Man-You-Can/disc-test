// Shared by the public configurator and the company overview.
const workspace=(()=>{
const inks=['#d65346','#e59c1b','#30936a','#3b6fb6','#9572c6'];
const icons={right:'M5 12h14m-6-6 6 6-6 6',back:'M19 12H5m6-6-6 6 6 6',check:'m5 12 4 4L19 6',down:'m6 9 6 6 6-6',plus:'M4 12h16M12 4v16',minus:'M4 12h16',menu:'M4 6h16M4 12h16M4 18h16',up:'M5 19 19 5M6 5h13v13',user:'M4 20a8 7 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',file:'M14 3H5v18h14V8l-5-5v5h5M9 12h6M9 16h4',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3'};
const icon=(key,s=16)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
Object.assign(icons,{
 chart:'M3 3v18h18M8 16v-4m5 4V5m5 11V9',
 case:'M4 7h16a2 2 0 0 1 2 2v10H2V9a2 2 0 0 1 2-2ZM8 7V4h8v3M2 12q10 3 20 0M12 12v3',
 people:'M2 20a7 6 0 0 1 14 0M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M17 5a3.1 3.1 0 0 1 0 6M18 15q4 .6 4 5',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 resend:'M4 12a8 8 0 1 1 2.5 5.8M4 12V6m0 6h6',
 arrow:'M9 6l6 6-6 6', mail:'M3 5h18v14H3ZM3 6l9 7 9-7',wallet:'M21 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h16V8m0 4h-5v4h5',
 edit:'M16 4l4 4L8 20H4v-4zM13 7l4 4'
});
const art=i=>'<svg class="sm-illustration" viewBox="0 0 100 74" aria-hidden="true">'+[
 '<g transform="rotate(-6 32 30)"><path fill="#3b6fb6" d="M5 28A23 23 0 0 1 28 5h17a22 22 0 0 1 0 44H26L9 60l3-16Q5 38 5 28"/><g fill="#fff"><circle cx="21" cy="26" r="3.3"/><circle cx="34" cy="26" r="3.3"/><circle cx="47" cy="26" r="3.3"/></g></g><path fill="#efa92c" d="M42 43c0-11 9-20 20-20h11c13 0 22 9 22 20q0 9-8 15l4 14-17-9H62c-12 0-20-10-20-20"/><path d="M58 43q10 13 21-1" fill="none" stroke="#542e15" stroke-width="3.7" stroke-linecap="round"/><path fill="#194e68" d="M42 43q0-17 20-20l4 0Q67 44 43 48Z"/>',
 '<path fill="#2d946a" d="M48 69C20 69 5 55 5 28h10c21 0 33 12 33 34Z"/><path fill="#336ab5" d="M52 69c0-27 14-40 42-40 0 24-16 40-42 40"/><path fill="#ecaa25" d="M50 4q26 24 0 49Q24 28 50 4Z"/><circle fill="#d65346" cx="20" cy="14" r="8"/><path d="M83 2q2 11 12 12-10 1-12 12-1-11-12-12Q82 12 83 2" fill="#30936a"/><path stroke="#fff9" stroke-width="2.8" stroke-linecap="round" d="m22 44 18 17m19 0 18-17"/>',
 '<path fill="#3b6fb6" d="M5 69V52q0-4 4-4h19v21Z"/><path fill="#30936a" d="M32 69V37q0-4 4-4h19v36Z"/><path fill="#e59c1b" d="M59 69V22q0-4 4-4h19v51Z"/><path d="M9 33Q38 26 46 6m-15 3 16-4 4 15" fill="none" stroke="#d65346" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/><path d="M73 7v25" stroke="#283c54" stroke-width="3.4" stroke-linecap="round"/><path d="M74 4h21l-5 7 5 7H74Z" fill="#d65346"/>'
][i]+'</svg>';
function bars(values,labels){
 return '<div class="sm-barplot">'+values.map((n,i)=>'<div class="sm-score'+(values.length===5?' sm-trait':'')+'"><span class="sm-dim">'+E(labels[i])+'</span><div class="sm-track"><div style="width:'+n+'%;background:'+inks[i]+'"></div></div><b>'+n+'%</b></div>').join('')+'</div>';
}
const preview=/* estimate */null;
const label=(v)=>'<small class="sm-tiny">'+E(v)+'</small>';
const line='<div class="sm-rule"></div>';
const note=(type,t)=>'<div class="sm-note">'+icon(type,15)+'<span>'+E(t)+'</span></div>';
const button=(a,text,v='',cls='sm-button',symbol='',attrs='')=>
  `<button type="button" class="${cls}" data-a="${a}" data-v="${E(v)}" ${attrs}>${symbol?icon(symbol,17):''}${E(text)}</button>`;
const press=selected=>'aria-pressed="'+selected+'"';
const link=(a,text,v,symbol)=>button(a,text,v,'sm-link',symbol);
const primary='sm-button sm-cta';
const box=body=>'<div class="sm-work"><div class="sm-content">'+body+'</div></div>';
const key='selfmio.company.choice';
const defaults=()=>({kind:0,count:10,tab:0});
let choice=defaults(),pending=false,bound=null;
const max=()=>choice.kind===2?500:1000;
const calc=(count=choice.count)=>preview(choice.kind,count,lang,tmp.workspaceStock);
function save(){
  pending=true;
  try{sessionStorage.setItem(key,JSON.stringify({...choice,until:Date.now()+1800000}));}catch{}
}
function reset(){
  choice=defaults();pending=false;bound=null;
  try{sessionStorage.removeItem(key);}catch{}
}
function restore(){
  try{
    const c=JSON.parse(sessionStorage.getItem(key));
    if(c?.until>Date.now()&&[0,1,2].includes(c.kind)&&preview(c.kind,c.count,lang)){
      choice={kind:c.kind,count:c.count,tab:0};pending=true;
    }
  }catch{}
}
function returning(){
  try{return JSON.parse(sessionStorage.getItem('f360.returnAfterLogin'))?.until>Date.now();}catch{return false;}
}
if(!token&&!location.pathname.endsWith('/tests/')&&(!initial||initial.startsWith('confirm=register.')))restore();
function saved(){
  if(!pending||token||session&&(!owner()&&org||session.invites.length))return '';
  const q=calc();
  if(!q||(bound&&bound!==org?.id))return '';
  return `<div class="sm-saved sm-distribute"><div><b>${E(namesOf(q.products))}</b>${label(T.participants+' · '+choice.count)}
    ${q.used?label(dict.workspace.fromStock+' · '+q.used):''}
    ${q.qty?label(T.total+' · '+money(q.amount,q.currency)):''}</div>
    ${org&&hr()?button('ws-buy',q.qty?T.quote:dict.workspace.enough,'',primary):''}${link('ws-dismiss',T.close)}</div>`;
}
/* team sample */
function example(){
  const w=dict.workspace,{kind,tab}=choice,disc=kind===0,career=kind===2&&!tab;
  const tabs=disc?[T.team,T.report]:kind===1?[T.summary,T.report]:[T.CAREER,'Big Five'];
  const names=dict.discNames;
  const heading=`<div class="sm-distribute"><h2>${E(w.example)}</h2><span class="sm-chip">${E(disc?'DISC':career?T.CAREER:'Big Five')}</span></div>
    <div class="sm-report-nav sm-example-tabs">${tabs.map((t,i)=>button('ws-tab',t,i,'','',press(i===tab))).join('')}</div>`;
  if(disc&&!tab)return heading+teamSample();
  const insight=disc?w.risk:career?w.project:tab?w.plan:w.question;
  const chart=disc?bars([33,54,83,67],names):career?bars([37,87,61,76,48,44],'RIASEC'.split('').map(k=>dict.questions.cr.names[k])):
      bars([68,82,42,71,35],'OCEAN'.split('').map(k=>dict.questions.bf.names[k]));
  return `${heading}${chart}
    <div class="sm-highlight"><b>${E(w.tip)}</b><br>${E(insight)}</div>
    ${note('lock',kind===1&&!tab?w.sharing:w.personal)}`;
}
function costRows(q){
  return q.cart.map(x=>`<div class="sm-distribute"><span>${E(tr(x.sku))}</span><bdi>${x.qty+' × '+money(x.unit,q.currency)}</bdi></div>`).join('')+
    (q.extra?label(T.added+' · '+q.extra+' × '+tr(q.cart[0].sku)):'');
}
function totals(){
  const w=dict.workspace,q=calc();
  if(!q)return label(T.participants+' · 1–'+max());
  const better=[10,25,50,100].filter(n=>n>choice.count).map(n=>({n,quote:calc(n)}))
    .filter(x=>x.quote.amount<q.amount).sort((a,b)=>a.quote.amount-b.quote.amount)[0];
  return (q.used?label(w.fromStock+' · '+q.used):'')+
    (q.cart.length>1||q.extra||q.used?costRows(q):'')+
    (better?link('ws-count',T.offer+' · '+T.participants+' '+better.n+' · '+money(better.quote.amount,q.currency),better.n):'')+
    `<div class="sm-distribute sm-price-row"><div><b>${E(T.total)}</b>${q.cart.length===1&&!q.extra&&!q.used?label(q.qty+' × '+money(q.cart[0].unit,q.currency)):''}</div>
    <bdi class="sm-price">${money(q.amount,q.currency)}</bdi></div>`+
    button('ws-buy',session?q.qty?T.buy:w.enough:w.checkout,'',primary+' sm-stretch')+note('time',w.valid);
}
function orderShortcut(){
  const q=calc();
  return `<span>${E(T.participants)} · ${q?choice.count:'1–'+max()}</span>`+
    (q?'<bdi>'+E(money(q.amount,q.currency))+'</bdi>':'')+icon('down');
}
function orderBox(){
  const w=dict.workspace,{kind,count}=choice;
  const title=[T.DISC,T.BF,'Big Five + '+T.CAREER][kind];
  const step=(v,s)=>button('ws-step','',v,'',s,'aria-label="'+E(T.participants+(v>0?' +1':' −1'))+'"'+
    ((v<0?count<=1:count>=max())?' disabled':''));
  return `<div class="sm-box sm-order-box" tabindex="-1">
    <div class="sm-col" style="gap:6px"><div class="sm-distribute"><h2>${E(title)}</h2>${link('ws-rates',w.rates)}</div>
      ${label([w.pdf,w.five,w.two][kind])}</div>
    <div class="sm-distribute"><b>${E(T.participants)}</b><div class="sm-count">${step(-1,'minus')}
      <input type="number" aria-label="${E(T.participants)}" inputmode="numeric" name="ws-count" min="1" max="${max()}" value="${Number.isFinite(count)?count:''}">${step(1,'plus')}</div></div>
    <div class="sm-presets">${[5,10,25,50,100].map(n=>button('ws-count',n,n,'','',press(n===count))).join('')}</div>
    ${line}<div class="sm-total" aria-live="polite">${totals()}</div>
    ${kind===0?note('people',w.consent):''}</div>`;
}
function configurator(){
  const w=dict.workspace;
  return `<div class="sm-intents">${[w.team,w.strength,w.career].map((t,i)=>{
    const selected=i===choice.kind;
    return `<button type="button" class="sm-intent" data-a="ws-kind" data-v="${i}" ${press(selected)}>
    ${art(i)}<span class="sm-tick">${selected?icon('check',14):''}</span><b>${E(t)}</b><span class="sm-intent-copy">${E([w.agree,w.develop,w.grow][i])}</span></button>`;
  }).join('')}</div>
  <div class="sm-package${choice.kind===0?' sm-disc':''}" tabindex="-1">
    ${choice.kind===0?'<button type="button" class="sm-order-shortcut" data-a="ws-price">'+orderShortcut()+'</button>':''}
    <div class="sm-box sm-example sm-col">${example()}</div>${orderBox()}</div>`;
}
function materials(){
  const controls=['papers','kits'].filter(k=>dict.materials?.[k].length).map(k=>
    button('ws-materials',dict.workspace[k],k,'sm-button',k==='kits'?'case':'file','aria-haspopup="dialog"'));
  return controls.length?'<div class="sm-materials">'+controls.join('')+'</div>':'';
}
function materialList(k){
  const w=dict.workspace,m=dict.materials;
  const rows=m[k].map(({name,info,price,href})=>
    `<a href="${E(href)}" target="_blank" rel="noopener noreferrer">
      <span><b>${E(name)}</b>${info?'<small>'+E(info)+'</small>':''}</span>
      ${price?'<bdi>'+E(price)+'</bdi>':''}${icon('up',18)}</a>`).join('');
  popup(w[k],`<div class="sm-material-list"><p>${E(k==='kits'?w.kitHint:m.paperHint)}</p>${rows}</div>`);
}
function welcomeArt(){
  return `<svg class="sign-art" viewBox="0 0 196 88" aria-hidden="true">
    <g fill="#3b6fb6"><circle cx="31" cy="39" r="13"/><path d="M3 83a28 28 0 0 1 56 0"/></g>
    <g fill="#e2a025"><circle cx="110" cy="39" r="13"/><path d="M82 83a28 28 0 0 1 56 0"/></g>
    <g fill="#29936d"><circle cx="70" cy="25" r="17"/><path d="M32 83a38 38 0 0 1 76 0"/></g>
    <path d="M32 83a38 38 0 0 1 9-24 28 28 0 0 1 18 24Z" fill="#215969"/>
    <path d="M108 83a38 38 0 0 0-9-24 28 28 0 0 0-17 24Z" fill="#798a42"/>
    <path d="M141 4h35a16 16 0 0 1 16 16v8a16 16 0 0 1-16 16h-21l-15 12 2-12a16 16 0 0 1-16-16v-8a16 16 0 0 1 15-16Z" fill="#d85348"/>
    <path d="M144 31v-6m10 6V16m10 15V21m10 10V12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}
function guest(){
  const w=dict.workspace,u=dict.entry,l=dict.loyalty;
  const anchor=(url,title)=>`<a class="sm-link" href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(title)}${icon('up',14)}</a>`;
  const benefit=(symbol,title,body,actions)=>`<article class="sm-box sm-benefit">
    <h3>${icon(symbol,21)}${E(title)}</h3>${body}<div class="sm-benefit-actions">${actions}</div></article>`;
  const printed=benefit('file',u.print,'<p>'+E(u.printHint)+'</p>',materials());
  const team=benefit('people',u.team,`<p>${E(u.teamHint)}</p>
    <div class="sm-mini"><div class="sm-distribute"><span>${E(u.demo)} · ${E(T.completed)}</span><bdi>24 / 30</bdi></div>
      <div class="sm-track" aria-hidden="true"><div style="width:80%;background:var(--action)"></div></div></div>`,
    link('ws-sample',w.example,'','down')+(T.F360?anchor('../../360-feedback/start/#business',T.F360):''));
  const customers=l?benefit('chart',l.customer.title,`<p>${E(u.customers)}</p>
    <div class="sm-mini"><div class="sm-distribute"><span>${E(u.demo)} · ${E(u.sampleSize)}</span><bdi>+45</bdi></div>
      <div class="sm-splits" aria-hidden="true"><i></i><i></i><i></i></div></div>
    <details><summary>${E(l.how)}</summary><p>${E(l.meaning)}</p>
      <ul>${[[l.supporters,'9–10',.6],[l.neutral,'7–8',.25],[l.critics,'0–6',.15]].map(([label,score,n])=>
        `<li>${E(label)} <bdi dir="ltr">(${score})</bdi> · <bdi>${n.toLocaleString(lang,{style:'percent'})}</bdi></li>`).join('')}</ul><bdi dir="ltr">60 − 15 = +45</bdi>
      <p>${anchor('/loyalty-ui/'+lang+'-customer.pdf',l.context.sampleTitle+' (PDF)')}</p></details>`,
    anchor('../../loyalty/respond/#demo=customer',l.demo)+anchor('../loyalty/customers/',dict.entry.details)):'';
  return box(`<div class="sm-advantages"><h2>${E(u.benefits)}</h2>
    <div class="sm-benefits">${printed}${team}${customers}</div>
    ${training.entry()}
    <div class="sm-storage">${icon('lock',20)}<div><h3>${E(u.archive)}</h3><p>${E(u.archiveHint)}</p></div></div>
    </div>
    <div class="sm-heading"><h2>${E(w.title)}</h2><p class="sm-sub">${E(w.lead)}</p></div>
    <div class="sm-choice">${configurator()}</div><div class="sm-foot">${anchor('../#buy',w.codes)}
    ${l?anchor('../loyalty/employees/',l.employee.title):''}
    ${link('go',T.consult,'consult')}${button('ws-entry',tr(screen),'',primary)}</div>`);
}
function tariffs(){
  const unit=(k,n)=>money(preview(k,n,lang).cart[0].unit);
  popup('allPrices',`<p>${E(T.package)}</p><div class="rates"><table><thead><tr><th>${E(T.sku)}</th><th>3–49</th><th>50–99</th><th>100+</th></tr></thead>
    <tbody>${['DISC','BF','CAREER'].map(sku=>`<tr><td>${E(tr(sku))}</td>${[3,50,100].map(n=>'<td>'+unit(0,n)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
    <p>${E(T.tierHint.replace('{bf}',unit(1,10)))}</p>`);
}
// Extra panels are optional. A failed auxiliary read must not hide the overview.
async function optional(op,args){
  try{return await api(op,args);}
  catch(e){if(e.name==='AbortError'||e.api==='session')throw e;return null;}
}
function draft(g,quote,b){
  const w=dict.workspace,q=quote?.offer;
  const feedback=g.products.includes('F360');
  const ready=quote&&quote.offer===null;
  const stock=g.products.filter(k=>k!=='TEMPERAMENT').map(k=>(g.products.length>1?tr(k)+' · ':'')+(b.products[k]?.available||0));
  const edit=button('assign',ready?w.enough:w.edit,g.id,q?.cart?'sm-link':primary,'edit');
  return `<div class="sm-draft sm-box">
    <div class="sm-col"><div class="sm-micro">${E(T.draft)}</div><h2>${E(g.title)}</h2>
      <div class="sm-path"><span>${E(namesOf(g.products))} · ${E(T.participants)} · ${g.draft.length}</span></div>
      ${stock.length?label(T.available+' · '+stock.join(' / ')):''}
      ${q?.cart?`<b>${E(T.shortage)} · ${q.count}</b><div class="sm-cash">${q.cart.length===1&&!q.extra?
        '<bdi>'+q.qty+' × '+money(q.cart[0].unit,q.currency)+' = '+money(q.amount,q.currency)+'</bdi>':costRows(q)}</div>`:''}</div>
    <div class="sm-col sm-draft-act">${feedback?button('project360',T.F360||'360°','',primary):
      (q?.cart?button('ws-refill',w.refill.replace('{n}',q.qty).replace('{price}',money(q.amount,q.currency)),g.id,primary):'')+edit}</div>
    </div>`;
}
function project(g,tasks,doc){
  const w=dict.workspace;
  let html='';
  if(g){
    const feedback=g.products.includes('F360');
    html=`<div class="sm-distribute"><h2>${E(g.title)}</h2>${feedback?link('project360',T.F360||'360°'):link('group',T.tasks,g.id)}</div>${label(namesOf(g.products))}`;
    // The list has a 51st sentinel row. Never present a partial page as group totals.
    if(tasks?.length&&tasks.length<=50){
      const done=tasks.filter(x=>x.state==='completed').length;
      const pct=Math.round(100*done/tasks.length);
      html+=`<div><div class="sm-distribute"><b>${E(T.tasks)} · ${E(T.completed)} ${done} / ${tasks.length}</b>${label(pct+'%')}</div>
        <div class="sm-track" role="progressbar" aria-label="${E(T.completed)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div style="width:${pct}%;background:var(--action)"></div></div></div>`;
    }else html+=label(T.participants+' · '+g.total);
    if(g.products.some(k=>type(k)==='DISC')){
      html+=label(T.shared+' · '+g.shared);
      if(g.shared>=3&&(!g.report||g.report==='revoked'))html+=link('team',T.request,g.id,'file');
      else if(g.report)html+=link('ws-archive',g.report==='ready'?T.archive:T.team+' · '+tr(g.report),g.report,'file');
    }
  }else html='<h2>'+E(T.groups)+'</h2>'+label(T.guide)+link('go',T.tasks,'tasks');
  if(doc)html+=line+`<div class="sm-col" style="gap:4px"><b>${E(w.latest)}</b>${label(doc.title+' · v'+doc.revision+' · '+fmt(doc.created))}
    <div class="sm-line">${link('open',T.open,doc.id,'file')}${link('download',T.download,doc.id)}</div></div>`;
  if(g&&!g.products.includes('F360'))html+=button('ws-copy',w.another,g.id,'sm-button sm-stretch','resend');
  else html+=button('go',T.results,'results','sm-button sm-stretch','file');
  return '<div class="sm-box sm-col sm-project">'+html+'</div>';
}
function reserve(b,history){
  const w=dict.workspace;
  const amounts=['available','reserved','used'].map(k=>`<div><b>${b[k]}</b>${label(T[k])}</div>`).join('');
  let last='';
  const r=history?.items?.[0];
  if(r){
    const cart=r.account_cart||[{sku:'DISC',qty:r.biz_qty}];
    const valid=Array.isArray(cart)&&cart.length&&cart.every(x=>Number.isInteger(x.qty)&&x.qty>0&&x.sku!=='ATTACHMENT'&&
      (x.sku==='F360'?T.F360&&history.rates?.F360:paid.includes(x.sku)))&&cart.reduce((sum,x)=>sum+x.qty,0)<=1000;
    if(valid&&r.status==='paid')tmp.repeat=cart;
    last=line+`<div><b>${E(w.last)}</b>${label(tr(r.status)+' · '+money(r.amount,r.currency))}
      ${Array.isArray(cart)?label(cart.map(x=>x.qty+' × '+tr(x.sku)).join(' / ')):''}
      ${tmp.repeat?link('ws-repeat',w.repeat):link('go',T.orders,'payments')}</div>`;
  }
  return `<div class="sm-box sm-col sm-reserve"><h2>${E(T.stock)}</h2><div class="sm-amounts">${amounts}</div>
    ${b.expires?label(T.expires+' · '+fmt(b.expires)+' · '+org.zone):''}${b.frozen?label(T.frozen+' · '+b.frozen):''}${last}
    ${history?.requests?.length?link('go',T.topup+' · '+history.requests.length,'payments'):''}
    ${button('go',owner()?w.more:T.topup,'payments','sm-button sm-stretch','wallet')}</div>`;
}
function standaloneSample(){
  return box(`<div class="sm-box sm-col sm-sample" tabindex="-1"><h2>${E(dict.teamSample.title)}</h2>${teamSample()}</div>`);
}
async function overview(b,counts,ledger){
  const [groups,history,archive]=await Promise.all([optional('groups'),owner()?optional('payments'):null,
    counts.completed?optional('archive',{state:'ready'}):null]);
  const list=groups?.items||[],active=list.find(x=>!x.draft&&x.total),unfinished=list.find(x=>x.draft?.length);
  const [price,tasks]=await Promise.all([
    unfinished&&owner()&&!unfinished.products.includes('F360')?optional('reprice',{group:unfinished.id}):null,
    active&&active.total<=50&&!active.products.includes('F360')?optional('tasks',{group:active.id}):null]);
  tmp.groups=list;tmp.workspaceStock=b.products;
  const fresh=owner()&&groups&&history&&!list.length&&!history.items.length&&!Object.values(counts).some(Boolean)&&!b.available&&!b.reserved&&!b.used&&!b.frozen;
  const feedback=T.F360?`<a class="sm-link" href="../../360-feedback/start/#business">${E(T.F360)}</a>`:'';
  const heading=`<div class="sm-home"><div><h1>${E(org.brand||org.legal)}</h1>${label(T.home)}</div>
    <div class="sm-line">${feedback}${button('invite',T.invite,'','sm-button','people')}${button('assign',T.assign,'',primary,'plus')}</div></div>`+materials()+training.entry();
  if(fresh)return box(heading+'<div><h2>'+E(dict.workspace.title)+'</h2>'+label(T.guide)+'</div><div class="sm-choice">'+configurator()+'</div>'+link('go',T.payments,'payments'))+ledger;
  return box(heading+saved()+(unfinished?draft(unfinished,price,b):'')+
    '<div class="sm-owner-panels">'+project(active,tasks?.items,archive?.items?.[0])+reserve(b,history)+'</div>')+ledger+standaloneSample();
}
function discardEstimate(){
  if(!pending||session)return;
  // A changed estimate is not a request to order the previous selection.
  pending=false;
  try{sessionStorage.removeItem(key);}catch{}
  const order=main.querySelector('.sign-order');
  if(order)order.replaceChildren();
}
function setCount(n){
  if(n!==choice.count)discardEstimate();
  choice.count=n;
  const field=$('[name=ws-count]');
  if(field.valueAsNumber!==n&&Number.isFinite(n))field.value=n;
  for(const el of main.querySelectorAll('.sm-presets button'))el.setAttribute('aria-pressed',String(+el.dataset.v===n));
  for(const el of main.querySelectorAll('[data-a=ws-step]'))el.disabled=+el.dataset.v<0?n<=1:n>=max();
  $('.sm-total').innerHTML=totals();
  const shortcut=$('.sm-order-shortcut');
  if(shortcut)shortcut.innerHTML=orderShortcut();
}
function jumpTo(el){
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'start'});
}
async function action(a,v){
  switch(a){
    case 'ws-entry':
      window.scrollTo(0,0);
      return main.querySelector('.sign-switch [aria-pressed=true]')?.focus({preventScroll:true});
    case 'ws-invite':auth('login',$('.auth [name=email]')?.value);return $('.auth [name=email]').focus();
    case 'ws-dismiss':reset();$('.sm-saved')?.remove();return;
    case 'ws-kind':
      if(choice.kind!==+v)discardEstimate();
      choice.kind=+v;choice.tab=0;
      $('.sm-choice').innerHTML=configurator();setCount(choice.count);
      return $('[data-a=ws-kind][data-v="'+v+'"]').focus({preventScroll:true});
    case 'ws-tab':
      choice.tab=+v;$('.sm-example').innerHTML=example();
      return $('[data-a=ws-tab][data-v="'+v+'"]').focus({preventScroll:true});
    case 'ws-price':return jumpTo($('.sm-order-box'));
    case 'ws-sample':{
      if($('.sm-choice')&&(choice.kind!==0||choice.tab!==0)){
        if(choice.kind!==0)discardEstimate();
        choice.kind=0;choice.tab=0;
        $('.sm-choice').innerHTML=configurator();
      }
      if(!main.querySelector('.team-demo'))main.insertAdjacentHTML('beforeend',standaloneSample());
      const demo=main.querySelector('.team-demo');
      // Wait for translated headings above the target to finish wrapping.
      await new Promise(resolve=>requestAnimationFrame(resolve));
      await document.fonts.ready;
      if(demo.isConnected&&!modal.open)jumpTo(demo.closest('.sm-package,.sm-sample'));
      return;
    }
    case 'ws-materials':return materialList(v);
    case 'ws-rates':return tariffs();
    case 'ws-step':return setCount(Math.min(max(),Math.max(1,Math.round(choice.count||0)+Number(v))));
    case 'ws-count':return setCount(+v);
    case 'ws-buy':{
      const q=calc();
      if(!q)return $('[name=ws-count]')?.reportValidity();
      if(!session){
        save();
        // Keep any credentials or code already entered in the form above.
        $('.sign-order').innerHTML=reminder();
        return action('ws-entry');
      }
      if(!owner()||!hr())return;
      if(!q.qty){reset();return assign(null,{products:q.products,draft:[]});}
      await refill(q.cart,q.extra);
      reset();
      return;
    }
    case 'ws-archive':return navigate('results',{tab:'archive',state:v==='ready'?'ready':''});
    case 'ws-repeat':if(owner()&&tmp.repeat)return refill(tmp.repeat);return;
    case 'ws-copy':{
      const g=tmp.groups.find(item=>item.id===v);
      return assign(null,{products:g.products,draft:[],language:g.language});
    }
    case 'ws-refill':{
      if(!owner())return;
      const {offer}=await api('reprice',{group:v});
      if(!offer?.cart){await navigate('home');return toast(T.shortageUpdated);}
      return refill(offer.cart,offer.extra);
    }
  }
}
function bind(){
  if(!pending)return;
  if(token||session.invites.length||org&&!owner()||bound&&bound!==org?.id)return reset();
  bound=org?.id;
  // A stored selection can cross the auth redirect, never an organisation change.
  if(bound)try{sessionStorage.removeItem(key);}catch{}
}
function reminder(){
  const html=saved();
  return html?box(html):'';
}
return {guest,welcomeArt,action,overview,setCount,reset,bind,reminder,returning,preview,icon,teamSample};
})();
