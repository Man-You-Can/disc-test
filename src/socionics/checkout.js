'use strict';
// Pair codes contain two anonymous type indices only. No personal link is shared.
function socCheckout(data,track){
 const area=document.getElementById('sc-order'), {products,endpoint,lang,payment:x}=data;
 const key='disc.socionics.purchase.v1.'+(lang==='ru'?'':lang+'.');
 const load=k=>{try{return JSON.parse(sessionStorage.getItem(key+k))}catch{return null}};
 const save=(k,v)=>{try{sessionStorage.setItem(key+k,JSON.stringify(v));return true}catch{return false}};
 const good=n=>typeof n==='string'&&/^(SC|SD)-(?:[A-Z]{2}(?:-HANT)?-)?\d{6}-[A-Z0-9]{6}$/.test(n)&&n.slice(3,-13)===(lang==='ru'?'':lang.toUpperCase()+'-');
 const isBank=url=>{try{return new URL(url).protocol==='https:'}catch{return false}};
 const post=async(path,payload)=>{
   const res=await fetch(endpoint+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
   if(!res.ok)throw Error('Network');
   return res;
 };
 let timer,revision=0,busy=false;
 const support=x.support+' info@disc-test.org';
 function status(order){
  document.getElementById('sc-pay')?.close();
  clearTimeout(timer);
  const current=++revision,cred=load(order),id=order.startsWith('SC-')?'socionics':'socduo',p=products[id];
  area.hidden=false;
  area.innerHTML='<div class="eyebrow">'+x.order+' <bdi>'+order+'</bdi></div><h2>'+p.title+'</h2><div role="status"></div><p class="sc-fine">'+support+'</p>';
  const row=area.querySelector('[role=status]');
  if(!cred){row.textContent=x.other;return}
  const keys={order,key:cred.key,proof:cred.proof};
  let tries=0,waiting=false;
  async function check(){
    if(current!==revision||waiting)return;
    clearTimeout(timer);waiting=true;
    row.textContent=x.checking;
    let again=false;
    try{
      const result=await(await post('status',keys)).json();
      if(current!==revision)return;
      if(!result.ok)throw Error('No status');
      if(['sent','paid'].includes(result.status)){
        row.textContent=result.status==='sent'?x.sent:x.confirmed+' '+x.creating;
        again=!result.reportReady&&result.status==='paid';
        if(result.reportReady){
          const btn=document.createElement('button');btn.className='btn';btn.textContent=x.get;row.append(' ',btn);
          btn.onclick=async()=>{
            btn.disabled=true;
            try{
              const file=await(await post('report',keys)).blob();
              if(file.type!=='application/pdf'||!file.size)throw Error('File');
              const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=p.file;document.body.appendChild(a);a.click();a.remove();
              setTimeout(()=>URL.revokeObjectURL(a.href),60000);
            }catch{row.append(x.failed)}
            finally{btn.disabled=false}
          };
        }
      }else if(result.status==='refunded'){
        row.textContent=x.refund;
      }else if(result.status==='failed'){
        row.innerHTML=x.wait+' <button class="sc-text">'+x.pay+'</button>';
        row.querySelector('button').onclick=()=>{area.hidden=true;show(id,cred.code,true);document.getElementById('sc-'+id).scrollIntoView()};
      }else{
        row.textContent=x.wait;again=true;
        if(isBank(cred.url)){const a=document.createElement('a');a.href=cred.url;a.rel='noreferrer';a.textContent=x.resumePay;row.append(a)}
      }
    }catch{if(current===revision)row.textContent=x.other;again=true}
    finally{waiting=false}
    if(current!==revision||!again)return;
    const manual=document.createElement('button');manual.className='sc-text';manual.textContent=x.status;manual.onclick=check;row.append(' ',manual);
    if(++tries<45)timer=setTimeout(check,tries<6?4000:10000);
  }
  check();
 }
 function show(id,code,retry=false){
   const p=products[id],box=document.getElementById('sc-'+id);
   if(!p||typeof code!=='string'||(!code.startsWith(p.prefix+'1.')&&!(id==='socionics'&&/^SC2\.\d{10}$/.test(code))))return;
   if(id==='socduo'&&!/^SD1\.(?:0\d|1[0-5]){2}$/.test(code))return;
   let profile;
   if(id==='socionics'){
     if(!/^SC(?:1\.\d{8}|2\.\d{10})$/.test(code))return;
     try{profile=data.profiles[classifySocionics(code.slice(4).match(/../g).map(Number)).id]}catch{return}
   }
   const recent=load(code);
   box.hidden=false;
   const subject=id==='socduo'?code.slice(4).match(/../g).map(k=>data.profiles[+k].code).join(data.and):profile.label;
   const personal=profile&&box.closest('dialog');
   box.innerHTML=(personal?'<h2>'+p.title+'</h2><p>'+x.deadline+'</p><div class="summary"><bdi>'+subject+'</bdi><strong><bdi>'+p.money+'</bdi></strong></div>':'<div class="eyebrow"><bdi>'+subject+'</bdi> · PDF</div><h2>'+p.title+'</h2><p>'+p.detail+'</p><p><a href="'+p.file+'" target="_blank" rel="noopener">'+data.preview+' ↗</a></p>'+
    '<p>'+x.once.replace('{price}',p.money)+'</p>')+'<details><summary>'+x.pay+' · <bdi>'+p.money+'</bdi></summary><form class="ym-disable-keys"><label>'+x.mail+'<input type="email" name="email" autocomplete="email" dir="ltr" maxlength="64" required></label>'+
    '<label class="sc-check"><input type="checkbox" name="consent" required><span><a href="../consent/#socionics" target="_blank" rel="noopener">'+p.consent+'</a> · <a href="../privacy/#socionics" target="_blank" rel="noopener">'+x.privacy+'</a></span></label>'+
    '<label class="sc-check"><input type="checkbox" name="terms" required><span><a href="../offer/#socionics" target="_blank" rel="noopener">'+x.terms+'</a></span></label>'+
    (personal?'':'<p class="sc-fine">'+x.deadline+'</p>')+
    '<button class="btn" type="submit" disabled>'+x.pay+' · <bdi>'+p.money+'</bdi></button><div role="alert"></div></form></details>'+(personal?'<div class="terms">'+data.view.once+'</div>':'');
   const form=box.querySelector('form'),submit=form.querySelector('button'),msg=form.querySelector('[role=alert]'),details=box.querySelector('details');
   const refresh=()=>{
     if(!form.isConnected||busy)return;
     const offer=discOffer.data,enabled=(lang==='ru'?offer?.socionicsReports:offer?.socionicsIntl?.[lang])?.[id]===p.price;
     submit.disabled=!enabled;
     if(!enabled){msg.textContent=x.retry;msg.dataset.off='1'}
     else if(msg.dataset.off){msg.textContent='';delete msg.dataset.off}
   };
   discOffer(endpoint+'/offer',refresh);
   if(!retry&&good(recent)){
     const button=document.createElement('button');button.textContent=x.status+' · '+recent;button.className='sc-text';
     button.onclick=()=>{status(recent);area.scrollIntoView()};box.append(button);
   }
   details.open=retry;
   const dialog=box.closest('dialog');
   if(retry&&dialog)dialog.showModal();
   details.ontoggle=()=>{if(details.open){track(id+'-checkout');refresh()}};
   form.onsubmit=async e=>{
     e.preventDefault();if(busy||submit.disabled||!form.reportValidity())return;
     const proof=load('proof')||Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
     if(!save('proof',proof)){msg.textContent=x.blocked;return}
     const f=form.elements,payload={lang,price:p.price,currency:x.currency,code,proof,email:f.email.value.trim(),consent:f.consent.checked,terms:f.terms.checked,from:'result'};
     busy=true;submit.disabled=true;msg.textContent=x.pending;
     try{
       const r=await(await post(id+'/order',payload)).json();
       if(!r.ok){msg.textContent=r.error==='bad email'?x.bademail:r.error==='price'?x.reprice:x.retry;return}
       if(!good(r.order)||!r.order.startsWith(p.prefix+'-')||!/^[a-zA-Z0-9_-]{24}$/.test(r.key)||(!r.paid&&!isBank(r.url)))throw Error('Order');
       if(!save(r.order,{key:r.key,proof,code,url:r.url})||!save(code,r.order)||!save('last',r.order))throw Error('Storage');
       if(r.paid){status(r.order);area.scrollIntoView();return}
       track(id+'-pay');location.assign(r.url);
     }catch{msg.textContent=x.retry}
     finally{busy=false;refresh()}
   };
 }
 const order=new URLSearchParams(location.search).get('order');
 if(good(order))status(order);
 window.addEventListener('pageshow',e=>{if(e.persisted&&good(load('last'))){status(load('last'));area.scrollIntoView()}});
 return {show,returned:good(order)};
}
