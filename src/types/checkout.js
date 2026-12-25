// Reuse the site's order protocol. Keep download proof, answers and bank URL in this tab only.
function typesCheckout(data,track){
 const x=data.product;
 const area=document.getElementById('ty-order'),box=document.getElementById('ty-buy');
 const cache='disc.types.v1.'+x.lang+'.',query=new URLSearchParams(location.search);
 const read=k=>{try{return JSON.parse(sessionStorage.getItem(cache+k))}catch{return null}};
 const save=(k,v)=>{try{sessionStorage.setItem(cache+k,JSON.stringify(v));return true}catch{return false}};
 const good=n=>typeof n==='string' && /^TY-(?:[A-Z]{2}(?:-HANT)?-)?\d{6}-[A-Z0-9]{6}$/.test(n);
 const validURL=url=>{try{return new URL(url).protocol==='https:'}catch{return false}};
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const link=(where,text)=>'<a href="'+where+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>';
 const help='<p class="ty-small">'+esc(x.support)+' <a href="mailto:info@disc-test.org">info@disc-test.org</a></p>';
 const cta=(label,id)=>'<button type="button" class="btn" id="'+id+'">'+esc(label)+'</button>';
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
     if(r.reportReady)row.querySelector('button').onclick=async e=>{
      const b=e.currentTarget;b.disabled=true;
      try{
       const file=await(await post('report',keys)).blob();
       if(file.type!=='application/pdf'||!file.size)throw Error('pdf');
       const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='Personality-profile.pdf';document.body.appendChild(a);a.click();a.remove();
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
   const check=row.querySelector('#ty-refresh');if(check)check.onclick=refresh;
   if(repeat&&++tries<60)timer=setTimeout(refresh,tries<8?3500:10000);
  }
  refresh();
 }
 const returned=query.get('order');
 if(query.has('order')||query.has('pay')){
  const robots=document.querySelector('meta[name=robots]');if(robots)robots.content='noindex,nofollow,nosnippet';
  if(good(returned))status(returned);
 }
 let expiry;
 const money=value=>new Intl.NumberFormat(x.lang,{style:'currency',currency:x.currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(value);
 function clear(){
   clearTimeout(expiry);box.hidden=true;box.replaceChildren();
 }
 function formFor(code,retry=false){
   if(!/^TY1\.[01]{20}\.\d{13}$/.test(code))return;
   const prev=read('recent');
   if(!retry&&prev?.code===code&&good(prev.order)){box.hidden=true;status(prev.order);return}
   clear();box.hidden=false;
   const t=Number(code.split('.')[2]);
   box.innerHTML='<h2>'+esc(x.title)+'</h2><p>'+esc(data.extra[9])+'</p><p>'+link(data.sample,data.extra[18]+' ↗')+'</p>'+
    '<div class="ty-pricing"><bdi></bdi> <s></s> <small></small></div>'+
    '<details id="ty-checkout"><summary>'+esc(x.pay)+'</summary>'+
    '<form class="ym-disable-keys"><label>'+esc(x.mail)+'<input type="email" name="email" dir="ltr" autocomplete="email" maxlength="64" required></label>'+
    '<label><input type="checkbox" name="consent" required><span>'+link('../consent/#types',x.consent)+' '+link('../privacy/#types',x.privacy)+'</span></label>'+
    '<label><input type="checkbox" name="terms" required><span>'+link('../offer/#types',x.terms)+'</span></label>'+
    '<p class="ty-note">'+esc(x.shipping)+'</p><button class="btn" type="submit" disabled>'+esc(x.pending)+'</button><div role="alert"></div></form></details>';
   const form=box.querySelector('form'),submit=form.querySelector('button'),msg=form.querySelector('[role=alert]');
   const line=box.querySelector('.ty-pricing');
   let amount=0,corrected=0;
   function paint(){
     if(!form.isConnected||busy)return;
     const info=discOffer.data, prices=info?.langs?.[x.lang]||info?.prices?.[x.currency];
     const ready=!!prices&&(x.lang==='ru'?info.typesReport:info.typesReportIntl)===true;
     const regular=prices?.regular||x.regular;
     if(ready&&msg.textContent===x.retry&&submit.textContent===x.pending)msg.textContent='';
     const until=t+(info?.minutes||0)*60000;
     const discounted=discOffer.on&&prices?.offer>0&&prices.offer<regular&&Date.now()<until;
     amount=corrected||(discounted?prices.offer:regular);
     line.querySelector('bdi').textContent=money(amount);
     line.querySelector('s').textContent=amount<regular?money(regular):'';
     line.querySelector('small').textContent=x.once.replace('{price}',money(amount))+(amount<regular?' '+x.discount+' '+new Intl.DateTimeFormat(x.lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(until):'');
     submit.textContent=x.pay+' · '+money(amount);submit.disabled=!ready;
     if(!ready)msg.textContent=x.retry;
     if(discounted){clearTimeout(expiry);expiry=setTimeout(paint,Math.min(2147483647,until-Date.now()+100))}
   }
   discOffer(data.endpoint+'/offer',paint);
   if(retry)box.querySelector('details').open=true;
   box.querySelector('details').ontoggle=e=>{if(e.target.open)track('checkout')};
   form.onsubmit=async ev=>{
     ev.preventDefault();if(busy||submit.disabled||!form.reportValidity())return;
     const proof=read('proof')||Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
     if(!save('proof',proof)){msg.textContent=x.blocked;return}
     const fields=form.elements;
     const body={lang:x.lang,price:amount,currency:x.currency,code,proof,email:fields.email.value.trim(),consent:fields.consent.checked,terms:fields.terms.checked,from:'result'};
     busy=true;submit.disabled=true;msg.textContent=x.pending;
     let leaving=false;
     try{
       const r=await(await post('types/order',body)).json();
       if(!r.ok){
         if(['offer expired','offer off','price'].includes(r.error)&&r.price>0)corrected=r.price;
         msg.textContent=r.error==='bad email'?x.bademail:corrected?x.reprice:x.retry;
         return;
       }
       if(!good(r.order)||!/^[a-zA-Z0-9_-]{24}$/.test(r.key)||(!r.paid&&!validURL(r.url)))throw Error('invalid');
       if(!save(r.order,{key:r.key,proof,code,url:r.url})||!save('recent',{order:r.order,code})){msg.textContent=x.blocked;return}
       if(r.paid){box.hidden=true;status(r.order);area.scrollIntoView();return}
       track('pay');msg.textContent='';location.assign(r.url);leaving=true;
     }catch{msg.textContent=x.retry}
     finally{busy=false;if(!leaving)paint()}
   };
 }
 window.addEventListener('pageshow',e=>{
   if(e.persisted){const latest=read('recent');if(latest&&good(latest.order)){box.hidden=true;status(latest.order);area.scrollIntoView()}}
 });
 return {show:formFor,clear,returned:good(returned)};
}
