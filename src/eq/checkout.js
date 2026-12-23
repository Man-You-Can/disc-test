// Only the explicit form submission transfers the 30 answers. No profile in URLs.
function checkout(x,description){
 const area=document.getElementById('eq-order'),box=document.getElementById('eq-buy');
 const cache='disc.eq.v1.'+x.lang+'.',query=new URLSearchParams(location.search);
 const read=k=>{try{return JSON.parse(sessionStorage.getItem(cache+k))}catch{return null}};
 const save=(k,v)=>{try{sessionStorage.setItem(cache+k,JSON.stringify(v));return true}catch{return false}};
 const good=n=>typeof n==='string' && /^EQ-(?:[A-Z]{2}(?:-HANT)?-)?\d{6}-[A-Z0-9]{6}$/.test(n);
 const validURL=url=>{try{return new URL(url).protocol==='https:'}catch{return false}};
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const link=(where,text)=>'<a href="'+where+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>';
 const help='<p class="eq-small">'+esc(x.support)+' <a href="mailto:info@disc-test.org">info@disc-test.org</a></p>';
 const cta=(label,id)=>'<button type="button" class="btn" id="'+id+'">'+esc(label)+'</button>';
 const post=async(path,payload)=>{
  const r=await fetch('https://api.disc-test.org/pay/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('network');
  return r;
 };
 let revision=0,timer,busy=false,last='';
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
  const manual=()=>cta(x.status,'eq-refresh');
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
     row.innerHTML='<p>'+esc(x.confirmed+' '+(r.status==='sent'?x.sent:x.creating))+'</p>'+(r.reportReady?cta(x.get,'eq-download')+'<p class="eq-small"></p>':manual());
     repeat=!r.reportReady&&r.status==='paid';
     if(r.reportReady)row.querySelector('button').onclick=async e=>{
      const b=e.currentTarget;b.disabled=true;
      try{
       const file=await(await post('report',keys)).blob();
       if(file.type!=='application/pdf'||!file.size)throw Error('pdf');
       const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='EQ-30-days.pdf';document.body.appendChild(a);a.click();a.remove();
       setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      }catch{const t=row.querySelector('.eq-small');if(t)t.textContent=x.failed}
      finally{b.disabled=false}
     };
    }else if(r.status==='refunded')row.textContent=x.refund;
    else{
     row.innerHTML='<p>'+esc(x.wait)+'</p>'+manual();
     if(r.status!=='failed'&&validURL(cred.url)){
      const a=document.createElement('a');a.textContent=x.resumePay;a.href=cred.url;a.rel='noreferrer';a.className='eq-resume';row.append(a);
     }
     if(r.status==='failed'){
      const retry=document.createElement('button');retry.type='button';retry.textContent=x.pay;retry.className='btn eq-resume';
      retry.onclick=()=>{clearTimeout(timer);++revision;area.hidden=true;last='';formFor(cred.code,true);box.scrollIntoView()};
      row.append(retry);
     }
     repeat=r.status!=='failed'&&query.get('pay')!=='fail';
    }
   }catch{if(gen===revision)row.innerHTML='<p>'+esc(x.other)+'</p>'+manual()}
   finally{waiting=false}
   if(gen!==revision)return;
   const check=row.querySelector('#eq-refresh');if(check)check.onclick=refresh;
   if(repeat&&++tries<60)timer=setTimeout(refresh,tries<8?3500:10000);
  }
  refresh();
 }
 const returned=query.get('order');
 if(query.has('order')||query.has('pay')){
  const robots=document.querySelector('meta[name=robots]');if(robots)robots.content='noindex,nofollow,nosnippet';
  if(good(returned))status(returned);
 }
 function formFor(code,retry=false){
  if(!/^EQ1\.[0-4]{20}[0-3]{10}$/.test(code)){box.hidden=true;return}
  const prev=read('recent');
  if(!retry&&prev&&prev.code===code&&good(prev.order)){
   box.hidden=true;status(prev.order);return;
  }
  box.hidden=false;
  if(code===last&&!retry)return;
  last=code;
  box.innerHTML='<div class="eyebrow">'+esc(DATA.meta[2])+'</div><h2>'+esc(DATA.meta[6])+' · <bdi>'+esc(x.price)+'</bdi></h2><p>'+esc(description)+'</p>'+
   '<p><a href="report/" target="_blank" rel="noopener">'+esc(DATA.ui.reports)+'</a></p>'+
   '<details id="eq-checkout"><summary>'+esc(x.pay)+' · <bdi>'+esc(x.price)+'</bdi></summary>'+
   '<form class="ym-disable-keys"><label>'+esc(x.mail)+'<input type="email" name="email" dir="ltr" autocomplete="email" maxlength="160" required class="ym-disable-keys"></label>'+
   '<label><input type="checkbox" name="consent" required><span>'+link('../consent/#eq',x.consent)+' '+link('../privacy/#eq',x.privacy)+'</span></label>'+
   '<label><input type="checkbox" name="terms" required><span>'+link('../offer/#eq',x.terms)+'</span></label>'+
   '<p class="eq-small">'+esc(x.once+' '+x.shipping)+'</p><button class="btn" type="submit">'+esc(x.pay)+' · <bdi>'+esc(x.price)+'</bdi></button><div role="alert"></div></form></details>';
  const form=box.querySelector('form'),submit=form.querySelector('button'),msg=form.querySelector('[role=alert]');
  if(retry)box.querySelector('details').open=true;
  form.onsubmit=async ev=>{
   ev.preventDefault();if(busy||!form.reportValidity())return;
   const proof=read('proof')||Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
   if(!save('proof',proof)){msg.textContent=x.blocked;return}
   const fields=form.elements;
   const body={lang:x.lang,price:x.cents/100,currency:x.currency,code,proof,email:fields.email.value.trim(),consent:fields.consent.checked,terms:fields.terms.checked,from:'result'};
   busy=true;submit.disabled=true;msg.textContent=x.pending;
   try{
    const r=await(await post('eq/order',body)).json();
    if(!r.ok){msg.textContent=r.error==='bad email'?x.bademail:r.error==='price'?x.reprice:x.retry;return}
    if(!good(r.order)||!/^[a-zA-Z0-9_-]{24}$/.test(r.key)||(!r.paid&&!validURL(r.url)))throw Error('invalid');
    if(!save(r.order,{key:r.key,proof,code,url:r.url})||!save('recent',{order:r.order,code})){msg.textContent=x.blocked;return}
    if(r.paid){box.hidden=true;status(r.order);area.scrollIntoView();return}
    msg.textContent='';location.assign(r.url);
   }catch{msg.textContent=x.retry}
   finally{busy=false;submit.disabled=false}
  };
 }
 window.addEventListener('pageshow',e=>{
  if(e.persisted){const latest=read('recent');if(latest&&good(latest.order)){box.hidden=true;status(latest.order);area.scrollIntoView()}}
 });
 return (mode,demo,answers)=>{
  if(mode==='summary'&&!demo)formFor('EQ1.'+answers.join(''));
  else box.hidden=true;
 };
}
