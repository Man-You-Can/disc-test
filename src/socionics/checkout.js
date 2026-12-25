'use strict';
// Pair codes contain two anonymous type indices only. No personal link is shared.
function socCheckout(data,track){
 const area=document.getElementById('sc-order'), {products,endpoint}=data;
 const key='disc.socionics.purchase.v1.';
 const load=k=>{try{return JSON.parse(sessionStorage.getItem(key+k))}catch{return null}};
 const save=(k,v)=>{try{sessionStorage.setItem(key+k,JSON.stringify(v));return true}catch{return false}};
 const good=n=>typeof n==='string'&&/^(SC|SD)-\d{6}-[A-Z0-9]{6}$/.test(n);
 const isBank=url=>{try{return new URL(url).protocol==='https:'}catch{return false}};
 const post=async(path,payload)=>{
   const res=await fetch(endpoint+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
   if(!res.ok)throw Error('Network');
   return res;
 };
 let timer,revision=0,busy=false;
 const support='Если платёж прошёл, повторять его не нужно. Проверьте почту или напишите на info@disc-test.org, указав номер заказа.';
 function status(order){
  clearTimeout(timer);
  const current=++revision,cred=load(order),id=order.startsWith('SC-')?'socionics':'socduo',p=products[id];
  area.hidden=false;
  area.innerHTML='<div class="eyebrow">Заказ '+order+'</div><h2>'+p.title+'</h2><div role="status"></div><p class="sc-fine">'+support+'</p>';
  const row=area.querySelector('[role=status]');
  if(!cred){row.textContent='Для скачивания вернитесь во вкладку, где оформляли заказ.';return}
  const keys={order,key:cred.key,proof:cred.proof};
  let tries=0,waiting=false;
  async function check(){
    if(current!==revision||waiting)return;
    clearTimeout(timer);waiting=true;
    row.textContent='Проверяем оплату…';
    let again=false;
    try{
      const result=await(await post('status',keys)).json();
      if(current!==revision)return;
      if(!result.ok)throw Error('No status');
      if(['sent','paid'].includes(result.status)){
        row.textContent=result.status==='sent'?'Отчёт отправлен на почту.':'Оплата подтверждена. Готовим PDF.';
        again=!result.reportReady&&result.status==='paid';
        if(result.reportReady){
          const btn=document.createElement('button');btn.className='btn';btn.textContent='Скачать PDF';row.append(' ',btn);
          btn.onclick=async()=>{
            btn.disabled=true;
            try{
              const file=await(await post('report',keys)).blob();
              if(file.type!=='application/pdf'||!file.size)throw Error('File');
              const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=p.file;document.body.appendChild(a);a.click();a.remove();
              setTimeout(()=>URL.revokeObjectURL(a.href),60000);
            }catch{row.append(' Не удалось скачать PDF. Проверьте почту.')}
            finally{btn.disabled=false}
          };
        }
      }else if(result.status==='refunded'){
        row.textContent='Оплата возвращена. Скачивание недоступно.';
      }else if(result.status==='failed'){
        row.innerHTML='Оплата не прошла. <button class="sc-text">Оформить заново</button>';
        row.querySelector('button').onclick=()=>{area.hidden=true;show(id,cred.code,true);document.getElementById('sc-'+id).scrollIntoView()};
      }else{
        row.textContent='Оплата пока не подтверждена. ';again=true;
        if(isBank(cred.url)){const a=document.createElement('a');a.href=cred.url;a.rel='noreferrer';a.textContent='Вернуться к оплате';row.append(a)}
      }
    }catch{if(current===revision)row.textContent='Не удалось проверить статус. Попробуйте ещё раз.';again=true}
    finally{waiting=false}
    if(current!==revision||!again)return;
    const manual=document.createElement('button');manual.className='sc-text';manual.textContent='Проверить статус';manual.onclick=check;row.append(' ',manual);
    if(++tries<45)timer=setTimeout(check,tries<6?4000:10000);
  }
  check();
 }
 function show(id,code,retry=false){
   const p=products[id],box=document.getElementById('sc-'+id);
   if(!p||typeof code!=='string'||!code.startsWith(p.prefix+'1.'))return;
   if(id==='socduo'&&!/^SD1\.(?:0\d|1[0-5]){2}$/.test(code))return;
   const recent=load(code);
   box.hidden=false;
   const subject=id==='socduo'?code.slice(4).match(/../g).map(k=>data.profiles[+k].code).join(' и '):'Ваши четыре шкалы';
   box.innerHTML='<div class="eyebrow">'+subject+' · PDF · 6 страниц</div><h2>'+p.title+'</h2><p>'+p.detail+'</p><p><a href="'+p.file+'" target="_blank" rel="noopener">Открыть пример PDF ↗</a></p>'+
    '<details><summary>Купить отчёт за '+p.price+' ₽</summary><form class="ym-disable-keys"><label>Электронная почта для получения PDF<input type="email" name="email" autocomplete="email" maxlength="64" required></label>'+
    '<label class="sc-check"><input type="checkbox" name="consent" required><span>'+p.consent+' <a href="../consent/#socionics" target="_blank" rel="noopener">Согласие</a> · <a href="../privacy/#socionics" target="_blank" rel="noopener">Политика</a></span></label>'+
    '<label class="sc-check"><input type="checkbox" name="terms" required><span>Принимаю условия <a href="../offer/#socionics" target="_blank" rel="noopener">оферты</a>.</span></label>'+
    '<p class="sc-fine">Разовый платёж без подписки. Отправим PDF на почту в течение 24 часов после оплаты. В исходной вкладке его можно скачать в течение 30 дней.</p>'+
    '<button class="btn" type="submit" disabled>Перейти к оплате · '+p.price+' ₽</button><div role="alert"></div></form></details>';
   const form=box.querySelector('form'),submit=form.querySelector('button'),msg=form.querySelector('[role=alert]'),details=box.querySelector('details');
   const refresh=()=>{
     if(!form.isConnected||busy)return;
     const enabled=discOffer.data?.socionicsReports?.[id]===p.price;
     submit.disabled=!enabled;
     if(!enabled)msg.textContent='Оплата сейчас недоступна. Обновите страницу позже.';
     else if(msg.textContent.startsWith('Оплата сейчас'))msg.textContent='';
   };
   discOffer(endpoint+'/offer',refresh);
   if(!retry&&good(recent)){
     const button=document.createElement('button');button.textContent='Проверить предыдущий заказ';button.className='sc-text';
     button.onclick=()=>{status(recent);area.scrollIntoView()};box.append(button);
   }
   details.open=retry;
   details.ontoggle=()=>{if(details.open){track(id+'-checkout');refresh()}};
   form.onsubmit=async e=>{
     e.preventDefault();if(busy||submit.disabled||!form.reportValidity())return;
     const proof=load('proof')||Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
     if(!save('proof',proof)){msg.textContent='Разрешите хранение данных вкладки перед оплатой.';return}
     const f=form.elements,payload={lang:'ru',price:p.price,currency:'RUB',code,proof,email:f.email.value.trim(),consent:f.consent.checked,terms:f.terms.checked,from:'result'};
     busy=true;submit.disabled=true;msg.textContent='Готовим заказ…';
     try{
       const r=await(await post(id+'/order',payload)).json();
       if(!r.ok){msg.textContent=r.error==='bad email'?'Проверьте адрес почты.':r.error==='price'?'Цена изменилась. Обновите страницу.':'Попробуйте ещё раз с тем же адресом почты.';return}
       if(!good(r.order)||!r.order.startsWith(p.prefix+'-')||!/^[a-zA-Z0-9_-]{24}$/.test(r.key)||(!r.paid&&!isBank(r.url)))throw Error('Order');
       if(!save(r.order,{key:r.key,proof,code,url:r.url})||!save(code,r.order)||!save('last',r.order))throw Error('Storage');
       if(r.paid){status(r.order);area.scrollIntoView();return}
       track(id+'-pay');location.assign(r.url);
     }catch{msg.textContent='Связь прервалась. Повторите попытку с тем же адресом почты.'}
     finally{busy=false;refresh()}
   };
 }
 const order=new URLSearchParams(location.search).get('order');
 if(good(order))status(order);
 window.addEventListener('pageshow',e=>{if(e.persisted&&good(load('last'))){status(load('last'));area.scrollIntoView()}});
 return {show,returned:good(order)};
}
