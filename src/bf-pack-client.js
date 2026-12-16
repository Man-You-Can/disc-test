function bfPack({t,endpoint,lang,price,currency,test}){
 const el=id=>document.getElementById('bp'+id);
 const track=(g,p)=>{try{window.discTrack?.('bf-pack-'+g,p)}catch{}};
 const box=el('Return'),sale=el('Sale'),form=el('Form'),submit=form.querySelector('button'),input=el('Email');
 const store=k=>'bf.pack.'+k;
 function read(k){try{return JSON.parse(sessionStorage.getItem(store(k)))}catch{return null}}
 function write(k,v){try{sessionStorage.setItem(store(k),JSON.stringify(v))}catch{}}
 function proof(){
  const p=read('proof')||Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
  write('proof',p);return p;
 }
 async function post(path,data){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),25000);
  try{
   const r=await fetch(endpoint+path,{method:'POST',body:JSON.stringify(data),signal:c.signal,cache:'no-store',referrerPolicy:'no-referrer'});
   const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'offline');return j;
  }finally{clearTimeout(timer)}
 }
 let n=0;
 const pages=[...document.querySelectorAll('.bp-pages a')];
 function move(by){
  n=(n+by+pages.length)%pages.length;
  pages.forEach((v,i)=>v.hidden=i!==n);
  el('Page').textContent=t.pageNames[n];el('Num').textContent=(n+1)+' / '+pages.length;
 }
 document.querySelectorAll('.bp-pager button').forEach((b,i)=>b.onclick=()=>move(i?1:-1));
 const valid=s=>/^BFP-\d{6}-[A-Z0-9]{6}$/.test(s);
 function busy(value){submit.disabled=value;input.readOnly=value}
 busy(false);
 form.onsubmit=async ev=>{
  ev.preventDefault();if(submit.disabled)return;
  const email=input.value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){el('Error').textContent=t.bad;input.focus();return}
  busy(true);track('buy');el('Error').textContent=t.wait;
  try{
   const data={email,lang,price,currency,proof:proof()};
   const j=await post('/bf-pack/order',window.discOrderAttribution?.(data)||data);
   if(!valid(j.order)||!/^[a-zA-Z0-9_-]{24}$/.test(j.key)||new URL(j.url).protocol!=='https:')throw Error('bank');
   write(j.order,{key:j.key,lang,price,currency});write('last',j.order);
   track('start');location.assign(j.url);
  }catch(e){busy(false);el('Error').textContent=({'bad email':t.bad,price:t.price,'too many':t.tooMany})[e.message]||t.error}
 };
 let order=new URLSearchParams(location.search).get('order'),record=valid(order)&&read(order);
 function codes(list){
  const until=list.until,items=list.items;
  el('Left').textContent=t.available.replace('{left}',items.filter(x=>x.state==='ready').length);
  el('Until').textContent=t.until.replace('{date}',until);
  el('List').replaceChildren();el('Manual').hidden=true;el('Manual').value='';el('CopyState').textContent='';
  const make=(tag,txt)=>{const a=document.createElement(tag);a.textContent=txt;return a};
  items.forEach((x,i)=>{
   const row=make('div','');row.className='bp-item';
   const label=make('span',t[x.state]);label.className='bp-'+x.state;
   const code=make('code',x.code);code.dir='ltr';row.append(make('small',String(i+1).padStart(2,'0')),code,label);
   if(x.state==='ready'){
    const b=make('button',t.copy);b.type='button';
    b.onclick=async()=>{
     const message=t.invitation.replace('{code}',x.code).replace('{url}',test);
     el('Manual').hidden=true;el('Manual').value='';
     try{await navigator.clipboard.writeText(message);b.textContent=t.copied;setTimeout(()=>b.textContent=t.copy,3200)}
     catch{el('Manual').value=message;el('Manual').hidden=false;el('Manual').focus();el('Manual').select();el('CopyState').textContent=t.manual}
    };row.append(b);
   }
   el('List').append(row);
  });
  el('Csv').onclick=()=>{
   const all=[t.csvCols,...items.map((x,i)=>[i+1,x.code,t[x.state],until,test])];
   const csv=all.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download=order+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  el('Codes').hidden=false;
 }
 let checking=false;
 async function check(attempt=0){
  if(checking)return;
  checking=true;
  const retry=el('Retry'),state=el('Status'),msg=el('Message');
  el('Codes').hidden=true;el('List').replaceChildren();el('Manual').value='';el('Csv').onclick=null;el('Refresh').disabled=true;retry.hidden=true;msg.textContent='';state.textContent=t.pending;
  try{
   const access={order,key:record.key,lang};
   const j=await post('/status',access);
   if(j.status==='sent'||j.status==='paid'){
    sale.hidden=true;
    const list=await post('/bf-pack/list',access);
    if(!Array.isArray(list.items)||list.items.length!==10)throw Error('items');
    codes(list);state.textContent=t.paidTitle;msg.textContent=list.sent?t.sent:t.sending;
    if(!record.counted){track('paid',{order_price:record.price,currency:record.currency});record.counted=true;write(order,record)}
    return;
   }
   if(j.status==='refunded'||j.status==='failed'){
    el('List').replaceChildren();el('Csv').onclick=null;el('Manual').value='';
    state.textContent=t[j.status];sale.hidden=j.status!=='failed';return;
   }
   if(attempt<7){setTimeout(()=>check(attempt+1),3500);return}
   retry.hidden=false;
  }catch{state.textContent=t.pending;msg.textContent=t.error;retry.hidden=false}
  finally{checking=false;el('Refresh').disabled=false}
 }
 el('Refresh').onclick=el('Retry').onclick=()=>check();
 const panel=document.getElementById('access'),accessForm=el('Access');
 function show(){
  box.hidden=false;sale.hidden=true;el('Order').textContent=t.order+' '+order;
  if(record?.key&&record.lang===lang){el('Hide').hidden=false;check()}
  else {el('Status').textContent=t.noAccess;sale.hidden=false;panel.open=true}
  box.focus();
 }
 el('Hide').onclick=()=>{
  write(order,null);write('last',null);
  history.replaceState(null,'',location.pathname+'#access');location.reload();
 };
 accessForm.onsubmit=async ev=>{
  ev.preventDefault();
  const field=el('Key'),b=accessForm.querySelector('button'),msg=el('KeyError');
  if(b.disabled)return;
  const m=/^(BFP-\d{6}-[A-Z0-9]{6})\.([a-zA-Z0-9_-]{24})$/.exec(field.value.trim());
  if(!m){msg.textContent=t.keyError;return}
  b.disabled=true;msg.textContent=t.wait;
  try{
   const data=await post('/bf-pack/list',{order:m[1],key:m[2],lang});
   if(data.items?.length!==10)throw Error('not found');
   field.value='';msg.textContent='';order=m[1];record={key:m[2],price,currency,lang,counted:true};
   write(order,record);history.replaceState(null,'',location.pathname+'?order='+order);show();
  }catch(ex){msg.textContent=ex.message==='not found'?t.keyError:t.error}
  finally{b.disabled=false}
 };
 if(valid(order))show();
 else if(location.hash==='#access'){panel.open=true;panel.scrollIntoView()}
 window.addEventListener('hashchange',()=>{if(location.hash==='#access')panel.open=true});
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  busy(false);el('Error').textContent='';
  const last=read('last');
  if(!order&&valid(last)&&read(last)?.key)location.replace('?order='+last+'&pay=fail');
  else if(record?.key)check();
 });
}
