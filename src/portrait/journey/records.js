'use strict';
// A pending result lives in its original tab until the visitor chooses to import.
// Never upload raw responses, dialogue text or journal entries.
function journeyRecords(T,esc,date){
 const J=T.j;
 const {tests,axes,socio,labels,names,types,topics,levels,note}=T.records;
 const extra=k=>Object.hasOwn(tests,k);
 const key=k=>'selfmio.pending.'+k;
 function local(get){
  return Object.keys(tests).map(k=>{
   const x=get(key(k),true);
   if(x?.kind!==k||!Number.isSafeInteger(x.at)||x.at<1609459200000||x.at>Date.now()+600000)return;
   const v=x.v,[,len,hi]=tests[k];
   if(k==='socionics'){
    try{classifySocionics(v)}catch{return}
   }else if(!Array.isArray(v)||v.length!==len||!v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=(k==='iq'&&i===4?23:hi)))return;
   if(k==='iq'&&v.reduce((a,b)=>a+b)>24)return;
   return {kind:k,at:x.at,v};
  }).filter(Boolean);
 }
 function describe({kind:k,v}){
  if(k==='iq'){
   const right=v.slice(0,4).reduce((a,b)=>a+b);
   return [J.iqRight+' · '+right+J.sep+'24',J.iqSkip+' · '+v[4]+' · '+J.iqPoints+' · '+(40+right*5)+'. '+J.iqInfo,J.iqLabels];
  }
  if(k==='eq')return [J.eqName,J.eqCount,topics];
  if(k==='types'){
   const p=profile(v);
   return [names[p.index],p.poles.map(i=>labels[i]).join(' · '),[0,2,4,6].map(i=>labels[i]+' / '+labels[i+1])];
  }
  if(k==='socionics'){
   const {ids,sides}=classifySocionics(v);
   return [socio[ids[0]],sides.map((s,i)=>axes[i][s]).join(' · '),axes.map(a=>a.join(' / '))];
  }
  if(k==='enneagram')return [classify(v).map(i=>types[i]).join(' '+J.or+' ')||J.noType,J.max20,types];
  return ['GAD-7',J.decrypt,[]];
 }
 function show(x){
  const [title,lead,list]=describe(x),k=x.kind,max=tests[k][2];
  const bars=list.map((name,i)=>{
   const n=x.v[i],pair=k==='socionics'||k==='types';
   return '<div class="scale"><div class="row"><span>'+esc(name)+'</span><bdi>'+(pair?(max-n)+' / '+n:n+J.sep+max)+'</bdi></div>'+
    '<div class="rail" aria-hidden="true"><i style="inset-inline-start:0;width:'+100*n/max+'%"></i></div></div>';
  }).join('');
  return '<h3>'+esc(title)+'</h3><p class="sm-lead">'+esc(lead)+'</p>'+
   (bars?'<div class="table">'+bars+'</div>':x.id?'<button class="link" data-do="unlock:'+esc(x.id)+'">'+J.openScore+'</button>':'');
 }
 const title=k=>tests[k][0];
 function archive(x,button){
  return '<details class="line" id="entry-'+esc(x.id)+'"><summary>'+esc(title(x.kind))+' · '+date(x.at)+'</summary>'+show(x)+
   button('remove:'+esc(x.id),T.remove,'link danger')+'</details>';
 }
 function options(list,M){
  const normal=list.map((x,i)=>x.kind==='anxiety'?'':'<label class="check"><input type="checkbox" name="kind" value="'+i+'"><span>'+
   esc(x.chartFor?T.discSync:extra(x.kind)?title(x.kind):M.titles[x.kind])+' · '+date(x.at)+'<br><small>'+esc(extra(x.kind)?describe(x)[0]:M.summary(x))+'</small></span></label>').join('');
  const ax=list.findIndex(x=>x.kind==='anxiety');
  const all=list.length-(ax>=0?1:0)>1?'<button type="button" class="link" id="sm-select">'+(ax>=0?J.selectOther:J.selectAll)+'</button>':'';
  return all+normal+(ax<0?'':'<section class="line"><label class="check"><input type="checkbox" id="sm-private" name="kind" value="'+ax+'"><span>'+esc(title('anxiety'))+' · '+date(list[ax].at)+'<br><small>'+J.privateConsent+'</small></span></label>'+
   '<div id="sm-lock" hidden><label>'+J.password+'<input name="secret" type="password" maxlength="160" minlength="10" autocomplete="new-password" class="ym-disable-keys" disabled></label>'+
   '<small>'+J.length+'</small>'+
   '<label>'+J.repeat+'<input name="repeat" type="password" maxlength="160" autocomplete="new-password" class="ym-disable-keys" disabled></label></div></section>');
 }
 function setup(form){
  const a=form.querySelector('#sm-private'),b=form.querySelector('#sm-select');
  if(b)b.onclick=()=>{
   const inputs=[...form.querySelectorAll('[name=kind]:not(#sm-private)')],flag=inputs.some(el=>!el.checked);
   inputs.forEach(el=>el.checked=flag);
   b.textContent=flag?J.clear:(a?J.selectOther:J.selectAll);
  };
  if(a)a.onchange=()=>{
   const panel=form.querySelector('#sm-lock');panel.hidden=!a.checked;
   for(const input of panel.querySelectorAll('input')){
    input.disabled=!a.checked;input.required=a.checked;if(!a.checked)input.value='';
   }
  };
 }
 // Version 1. Only a fixed-length envelope is stored. Bind it to the owner and date.
 const encode=s=>new TextEncoder().encode(s);
 async function cipher(x,email,password,open){
  if(!globalThis.crypto?.subtle)throw Error(J.unsupported);
  const bytes=open?Uint8Array.from(x.v.match(/../g),s=>parseInt(s,16)):crypto.getRandomValues(new Uint8Array(45));
  const pass=await crypto.subtle.importKey('raw',encode(password.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  const aes=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes.slice(0,16),iterations:600000,hash:'SHA-256'},pass,{name:'AES-GCM',length:256},false,[open?'decrypt':'encrypt']);
  const spec={name:'AES-GCM',iv:bytes.slice(16,28),additionalData:encode('ax1:'+email+':'+x.at)};
  if(open)return new Uint8Array(await crypto.subtle.decrypt(spec,aes,bytes.slice(28)))[0];
  bytes.set(new Uint8Array(await crypto.subtle.encrypt(spec,aes,new Uint8Array(x.v))),28);
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
 }
 async function prepare(items,f,email){
  const x=items.find(r=>r.kind==='anxiety');
  if(!x)return {items};
  const pass=f.get('secret');
  if(!pass||pass.trim().length<10||pass!==f.get('repeat'))throw Error(J.mismatch);
  const v=await cipher(x,email,pass,false);
  return {items:items.map(r=>r===x?{...x,v}:r),privateConsent:true};
 }
 function unlock(x,email,modal,inside){
  if(x?.kind!=='anxiety')return;
  modal(title('anxiety')+' · '+date(x.at),'<label>'+J.decrypt+'<input type="password" required name="secret" class="ym-disable-keys" autocomplete="off" maxlength="160"></label>',J.open,async f=>{
   let n;
   try{n=await cipher(x,email,f.get('secret'),true)}catch{throw Error(J.wrong)}
   if(n>21)throw Error(T.data);
   if(!inside.closest('dialog')?.open)return;
   inside.innerHTML='<h2 id="modalHeading">GAD-7 · '+n+J.sep+'21</h2><strong>'+esc(levels[Math.min(3,Math.floor(n/5))])+'</strong><p>'+esc(note[1])+'</p><p>'+esc(note[2])+'</p>';
  });
 }
 return {extra,local,title,show,archive,options,setup,prepare,unlock,key};
}
