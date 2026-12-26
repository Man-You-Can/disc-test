// Reuse the site's order protocol. Keep download proof and bank URL in this tab only.
function anxietyCheckout(data,onPaid){
 const x=data.product,sku='anxiety',suffix='';
 const area=document.getElementById('ty-order'+suffix),box=document.getElementById('ty-buy'+suffix);
 const cache='disc.'+sku+'.v1.'+x.lang+'.',query=new URLSearchParams(location.search);
 const read=k=>{try{return JSON.parse(sessionStorage.getItem(cache+k))}catch{return null}};
 const save=(k,v)=>{try{sessionStorage.setItem(cache+k,JSON.stringify(v));return true}catch{return false}};
 const good=n=>typeof n==='string' && /^AW-(?:[A-Z]{2}(?:-HANT)?-)?\d{6}-[A-Z0-9]{6}$/.test(n);
 const validURL=url=>{try{return new URL(url).protocol==='https:'}catch{return false}};
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const link=(where,text)=>'<a href="'+where+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>';
 const help='<p class="ty-small">'+esc(x.support)+' <a href="mailto:info@disc-test.org">info@disc-test.org</a></p>';
 const cta=(label,id)=>'<button type="button" class="btn" id="'+id+suffix+'">'+esc(label)+'</button>';
 const post=async(path,payload)=>{
  const r=await fetch(data.endpoint+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('network');
  return r;
 };
 let revision=0,timer,busy=false;
 function status(order){
  if(!good(order))return;
  const gen=++revision,cred=read(order);
  clearTimeout(timer);
  area.hidden=false;
  area.innerHTML='<div class="eyebrow">'+esc(x.order)+' <bdi>'+order+'</bdi></div><h2>'+esc(x.title)+'</h2><div role="status"></div>'+help;
  const row=area.querySelector('[role=status]');
  if(!cred){row.textContent=x.other;return}
  const keys={order,key:cred.key,proof:cred.proof};
  let tries=0,waiting=false;
  const manual=()=>cta(x.status,'ty-refresh');
  async function refresh(){
   if(gen!==revision||waiting)return;
   clearTimeout(timer);waiting=true;
   if(tries===0)row.textContent=x.checking;
   let repeat=false;
   try{
    const r=await(await post('status',keys)).json();
    if(gen!==revision)return;
    if(!r.ok)throw Error('status');
    if(r.status==='paid'||r.status==='sent'){
     row.innerHTML='<p>'+esc(x.confirmed+' '+(r.status==='sent'?x.sent:x.creating))+'</p>'+(r.reportReady?cta(x.get,'ty-download')+'<p class="ty-small"></p>':manual());
     repeat=!r.reportReady&&r.status==='paid';
     if(r.reportReady){
       const open=document.createElement('button');open.type='button';open.className='btn';open.textContent=data.ui[14];
       open.onclick=async()=>{open.disabled=true;try{
         const r=await(await post('anxiety/workbook',keys)).json();
         if(!r.ok||r.lang!==x.lang)throw Error('access');
         onPaid(r.days,order);
       }catch{row.querySelector('.ty-small').textContent=x.failed}finally{open.disabled=false}};
       row.append(open);
     }
     if(r.reportReady)row.querySelector('button').onclick=async e=>{
      const b=e.currentTarget;b.disabled=true;
      try{
       const file=await(await post('report',keys)).blob();
       if(file.type!=='application/pdf'||!file.size)throw Error('pdf');
       const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='Selfmio-7.pdf';document.body.appendChild(a);a.click();a.remove();
       setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      }catch{const t=row.querySelector('.ty-small');if(t)t.textContent=x.failed}
      finally{b.disabled=false}
     };
    }else if(r.status==='refunded')row.textContent=x.refund;
    else{
     row.innerHTML='<p>'+esc(x.wait)+'</p>'+manual();
     if(r.status!=='failed'&&validURL(cred.url)){
      const a=document.createElement('a');a.textContent=x.resumePay;a.href=cred.url;a.rel='noreferrer';a.className='ty-resume';row.append(a);
     }
     if(r.status==='failed'){
      const retry=document.createElement('button');retry.type='button';retry.textContent=x.pay;retry.className='btn ty-resume';
      retry.onclick=()=>{clearTimeout(timer);++revision;area.hidden=true;formFor(cred.code,true);box.scrollIntoView()};
      row.append(retry);
     }
     repeat=r.status!=='failed'&&query.get('pay')!=='fail';
    }
   }catch{if(gen===revision)row.innerHTML='<p>'+esc(x.other)+'</p>'+manual()}
   finally{waiting=false}
   if(gen!==revision)return;
   const check=row.querySelector('#ty-refresh'+suffix);if(check)check.onclick=refresh;
   if(repeat&&++tries<60)timer=setTimeout(refresh,tries<8?3500:10000);
  }
  refresh();
 }
 const returned=query.get('order');
 if(query.has('order')||query.has('pay')){
  const robots=document.querySelector('meta[name=robots]');if(robots)robots.content='noindex,nofollow,nosnippet';
  if(good(returned))status(returned);
 }

 const money=value=>new Intl.NumberFormat(x.lang,{style:'currency',currency:x.currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(value);
 function clear(){
   ++revision;clearTimeout(timer);area.hidden=true;
   box.hidden=true;box.replaceChildren();
 }
 function formFor(code,retry=false){
   if(code!=='AW1')return;
   const prev=read('recent');
   if(!retry&&prev?.code===code&&good(prev.order)&&Date.now()-prev.at<24*3600000){box.hidden=true;status(prev.order);return}
   clear();box.hidden=false;

   box.innerHTML='<h2>'+esc(x.title)+'</h2><p>'+esc(data.book[1])+'</p><p>'+link('../portrait/',data.book[7])+'</p>'+
    '<div class="ty-pricing"><bdi></bdi> <s></s> <small></small></div>'+
    '<details id="ty-checkout'+suffix+'" ><summary>'+esc(x.pay)+'</summary>'+
    '<form class="ym-disable-keys"><label>'+esc(x.mail)+'<input type="email" name="email" dir="ltr" autocomplete="email" maxlength="64" required></label>'+
    '<label><input type="checkbox" name="consent" required><span>'+link('../consent/#anxiety',x.consent)+' '+link('../privacy/#anxiety',x.privacy)+'</span></label>'+
    '<label><input type="checkbox" name="terms" required><span>'+link('../offer/#anxiety',x.terms)+'</span></label>'+
    '<p class="ty-note">'+esc(x.shipping)+'</p><button class="btn" type="submit" disabled>'+esc(x.pending)+'</button><div role="alert"></div></form></details>';
   const form=box.querySelector('form'),submit=form.querySelector('button'),msg=form.querySelector('[role=alert]');
   const line=box.querySelector('.ty-pricing');
   const amount=data.amount;
   function paint(){
     if(!form.isConnected||busy)return;
     const info=discOffer.data;
     const ready=(x.lang==='ru'?info?.anxietyReport:info?.anxietyReportIntl)===true;
     line.querySelector('bdi').textContent=money(amount);
     line.querySelector('small').textContent=x.once.replace('{price}',money(amount));
     submit.textContent=x.pay+' · '+money(amount);submit.disabled=!ready;
     if(!ready)msg.textContent=x.retry;
     else if(msg.textContent===x.retry&&submit.dataset.init!=='1')msg.textContent='';
     if(ready)submit.dataset.init='1';
   }
   discOffer(data.endpoint+'/offer',paint);
   if(retry)box.querySelector('details').open=true;

   form.onsubmit=async ev=>{
     ev.preventDefault();if(busy||submit.disabled||!form.reportValidity())return;
     const proof=read('proof')||Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
     if(!save('proof',proof)){msg.textContent=x.blocked;return}
     const fields=form.elements;
     const body={lang:x.lang,price:amount,currency:x.currency,code,proof,email:fields.email.value.trim(),consent:fields.consent.checked,terms:fields.terms.checked,from:'result'};
     busy=true;submit.disabled=true;msg.textContent=x.pending;
     let leaving=false;
     try{
       const r=await(await post(sku+'/order',body)).json();
       if(!r.ok){

         msg.textContent=r.error==='bad email'?x.bademail:r.error==='price'?x.reprice:x.retry;
         return;
       }
       if(!good(r.order)||!/^[a-zA-Z0-9_-]{24}$/.test(r.key)||(!r.paid&&!validURL(r.url)))throw Error('invalid');
       if(!save(r.order,{key:r.key,proof,code,url:r.url})||!save('recent',{order:r.order,code,at:Date.now()})){msg.textContent=x.blocked;return}
       if(r.paid){box.hidden=true;status(r.order);area.scrollIntoView();return}
       msg.textContent='';location.assign(r.url);leaving=true;
     }catch{msg.textContent=x.retry}
     finally{busy=false;if(!leaving)paint()}
   };
 }
 window.addEventListener('pageshow',e=>{
   if(e.persisted&&!area.hidden){const latest=read('recent');if(latest&&good(latest.order)){box.hidden=true;status(latest.order);area.scrollIntoView()}}
 });
 return {show:()=>formFor('AW1'),clear,returned:good(returned)};
}
