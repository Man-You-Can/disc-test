'use strict';
// The same session, country checks, server quotes and order endpoints as the company account.
// No customer data in URLs, analytics events or persistent client storage.
module.exports=function checkout(dialog,c,quote,money,markets){
  if(!dialog?.showModal)return;
  const {lang,endpoint,labels:t}=c.checkout;
  const {loc,kits,tariffs,labels}=c;
  const get=selector=>dialog.querySelector(selector);
  const form=get('form'),f=form.elements,submit=get('[type=submit]');
  const command=a=>get('[data-co="'+a+'"]');
  const err=get('[data-error]'),status=get('[data-progress]');
  const names=new Intl.DisplayNames([loc],{type:'region'});
  const product=()=>kits[f.orderItem.value]||[f.orderItem.value];
  const cart=()=>product().map(sku=>({sku,qty:f.n.valueAsNumber}));
  const paying=()=>['register','company','owner'].includes(stage);
  const company=()=>owners.find(o=>o.id===f.org.value);
  const country=()=>stage==='owner'?company()?.country:paying()?f.country.value:'';
  const currency=()=>country()?markets.currency(country()):initial;
  const fmt=amount=>money(loc,currency(),amount);
  let stage,initial,owners,user,controller,busy=false,revised,companyAttempt,confirmed=false;
  function summary(){
    const skus=product(),n=f.n.valueAsNumber;
    const min=Math.ceil(3/skus.length),max=Math.floor(1000/skus.length);
    f.n.min=min;f.n.max=max;
    // The company account has no EUR tariff. Wait for a country before displaying a price.
    const rates=tariffs[currency()];
    const p=rates&&quote(skus,n,rates);
    f.n.setAttribute('aria-invalid',!!rates&&!p);
    command('minus').disabled=n<=min;
    command('plus').disabled=n>=max;
    get('[data-parts]').textContent=skus.length>1?skus.map(k=>labels[k]).join(' + '):'';
    get('#co-range').textContent=p?labels.qty+' · '+p.count:labels.participants+' · '+min+'–'+max;
    const amount=revised?.amount??p?.amount;
    get('.co-total').hidden=!rates&&!paying();
    get('[data-amount]').textContent=p?fmt(amount):'—';
    get('[data-per]').textContent=!rates?t.market:p?c.per+' · '+fmt(amount/n):'';
    if(company())get('[data-country]').textContent=names.of(company().country);
    const action={login:t.login,signup:t.code,forgot:t.code,reset:t.reset,register:t.createPay,company:t.pay,owner:t.pay,retry:t.retry}[stage];
    submit.hidden=!action||busy;
    submit.disabled=paying()&&!p;
    submit.textContent=(action||'')+(paying()&&p?' · '+fmt(amount):'');
    return amount;
  }
  function show(next){
    stage=next;
    err.hidden=true;
    dialog.dataset.stage=next;
    for(const field of form.querySelectorAll('fieldset')){
      field.disabled=field.hidden=!field.dataset.stages.split(' ').includes(stage);
    }
    for(const a of ['login','signup']){
      command(a).setAttribute('aria-pressed',stage===a||a==='signup'&&stage==='register');
    }
    f.password.autocomplete=stage==='login'?'current-password':'new-password';
    f.password.previousElementSibling.textContent=stage==='login'?t.password:t.newPassword;
    if(stage==='company'&&!f.name.value)f.name.value=user.name;
    if(stage==='owner'||stage==='company'||stage==='limited')get('[data-mail]').textContent=user.email;
    if(stage==='register'||stage==='reset'){
      const [before,after]=(confirmed?'✓ '+t.verified+' · {email}':stage==='register'?t.signupCode:t.received).split('{email}');
      const address=document.createElement('bdi');
      address.dir='ltr';
      address.textContent=f.email.value;
      get('[data-code-note]').replaceChildren(before,address,after);
      get('.co-pin').hidden=f.pin.disabled=confirmed;
      get('[data-link-hint]').hidden=confirmed;
      get('.co-sent').classList.toggle('is-confirmed',confirmed);
    }
    if(stage==='company'||stage==='register'){
      if(f.country.options.length===1){
        const collator=new Intl.Collator(loc);
        const list=markets.countries.map(k=>[k,names.of(k)||k]).sort((a,b)=>collator.compare(a[1],b[1]));
        for(const [k,name] of list)f.country.add(new Option(name,k));
        if(initial==='RUB')f.country.value='RU';
      }
      registration();
    }
    summary();
  }
  function registration(){
    const code=f.country.value;
    f.registration.previousElementSibling.textContent=code==='RU'?(lang==='ru'?'ИНН':'INN'):code==='BR'?'CNPJ':t.registration;
    f.registration.inputMode=code==='RU'?'numeric':'text';
    f.registration.setCustomValidity('');
  }
  function report(code){
    err.textContent=Object.hasOwn(t,code)?t[code]:t.unavailable;
    err.hidden=false;
    err.focus({preventScroll:true});
    err.scrollIntoView({block:'nearest'});
  }
  const fail=code=>{throw Object.assign(new Error(code),{api:code})};
  async function api(op,args={}){
    const sender=controller;
    const timer=setTimeout(()=>sender.abort(),30000);
    try{
      // The session cookie belongs to the account API host. Use a URL object so the
      // retail failover wrapper does not switch this request to a different hostname.
      const response=await fetch(new URL(endpoint+op),{method:'POST',credentials:'include',cache:'no-store',redirect:'error',
        signal:sender.signal,headers:{'Content-Type':'application/json','X-DISC-Account':'1'},
        body:JSON.stringify({lang,key:crypto.randomUUID(),...args})});
      const data=await response.json();
      if(sender!==controller||sender.signal.aborted)fail('unavailable');
      if(!response.ok||!data.ok)fail(data.error||'unavailable');
      return data;
    }finally{clearTimeout(timer)}
  }
  function clearIdentity(){
    user=null;owners=[];companyAttempt=null;revised=null;confirmed=false;
    f.org.replaceChildren();
    for(const input of form.querySelectorAll('.co-panel input')){
      input.value='';input.checked=false;input.setCustomValidity('');
    }
    f.country.value=initial==='RUB'?'RU':'';
    get('[data-mail]').textContent=get('[data-code-note]').textContent=get('[data-country]').textContent='';
    err.textContent='';
  }
  function chooseOwner(list,current){
    owners=list;
    f.org.replaceChildren(...owners.map(o=>new Option(o.legal,o.id)));
    if(owners.some(o=>o.id===current))f.org.value=current;
    show('owner');
  }
  async function session(guest=false){
    const sender=controller;
    let data;
    try{data=await api('session')}
    catch(e){
      if(sender!==controller)throw e;
      if(guest&&e.api==='session'){show('choose');return}
      show('retry');throw e;
    }
    user=data.user;
    const active=data.orgs.filter(o=>o.role==='owner'&&o.status==='active');
    if(active.length)chooseOwner(active,data.current);
    else show(data.orgs.length||data.invites.length?'limited':'company');
  }
  async function run(work){
    if(busy)return;
    const sender=controller;
    busy=form.inert=true;
    err.hidden=submit.hidden=true;status.hidden=false;
    dialog.setAttribute('aria-busy','true');
    try{await work()}
    catch(e){
      if(sender!==controller)return;
      if(e.api==='session'){clearIdentity();show('login')}
      if(e.api==='link'){
        confirmed=false;
        if(stage==='loading')show('signup');
        else if(['reset','register'].includes(stage))show(stage);
      }
      if(stage==='loading')show('retry');
      report(e.api==='pin'?'invalidPin':e.api);
    }finally{
      if(dialog.open&&sender===controller){
        if(sender.signal.aborted)controller=new AbortController();
        busy=form.inert=false;
        dialog.removeAttribute('aria-busy');status.hidden=true;
        summary();
        if(!err.hidden){err.focus();err.scrollIntoView({block:'nearest'})}
        else if(['reset','register'].includes(stage)){
          if(confirmed)get('.co-sent').scrollIntoView({block:'nearest'});
          else f.pin.focus();
        }
        else if(['owner','company','limited'].includes(stage))dialog.scrollTop=0;
      }
    }
  }
  async function sendCode(){
    const reset=['forgot','reset'].includes(stage);
    // The email continuation accepts only the two supported company markets.
    const checkout={item:f.orderItem.value,n:f.n.valueAsNumber,cur:initial||'USD'};
    await api('pin',{purpose:reset?'reset':'register',email:f.email.value,checkout});
    confirmed=false;
    f.pin.value='';
    show(reset?'reset':'register');
  }
  async function authenticate(op){
    const creating=op==='register';
    await api(op,{email:f.email.value,password:f.password.value,
      ...(op==='login'?{}:confirmed?{confirmed:true}:{pin:f.pin.value}),...(creating?{name:f.name.value,terms:f.accountTerms.checked}:{})});
    f.password.value=f.pin.value='';
    await session();
    if(creating&&(stage!=='company'||user.email!==f.email.value.trim().toLowerCase()))fail('conflict');
  }
  async function createCompany(){
    const data={country:f.country.value,registration:f.registration.value,legal:f.legal.value,brand:'',
      representative:f.name.value,position:f.position.value,language:lang,
      zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',authorized:f.authorized.checked};
    // A lost response must not create another company on retry.
    const fingerprint=JSON.stringify(data);
    if(companyAttempt?.fingerprint!==fingerprint)companyAttempt={key:crypto.randomUUID(),fingerprint};
    const created=await api('company',{...data,key:companyAttempt.key});
    chooseOwner([{id:created.id,legal:data.legal,country:data.country}],created.id);
  }
  async function pay(){
    const expected=summary(),org=company().id,items=cart();
    const p=await api('price',{org,cart:items});
    if(!Number.isSafeInteger(p.amount)||p.amount<=0||p.cart.length!==items.length||
      !items.every(x=>p.cart.some(y=>y.sku===x.sku&&y.qty===x.qty)))fail('unavailable');
    if(p.currency!==currency()){await session();fail('price')}
    if(p.amount!==expected){revised=p;fail('price')}
    const {amount,currency:cur,cart:lines,qty,unit}=p;
    const order=await api('order',{org,cart:lines,qty,unit,amount,currency:cur});
    const url=new URL(order.payment_url);
    if(url.protocol!=='https:')fail('unavailable');
    location.assign(url.href);
  }
  async function proceed(){
    switch(stage){
      case 'retry':return session(true);
      case 'signup':case 'forgot':return sendCode();
      case 'login':case 'reset':return authenticate(stage);
      case 'register':await authenticate('register');break;
      case 'company':{
        const check=await api('session');
        if(check.user.id!==user.id)fail('session');
        break;
      }
      case 'owner':return pay();
      default:return;
    }
    await createCompany();
    await pay();
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(busy||submit.hidden||submit.disabled)return;
    if(stage==='register'||stage==='company'){
      for(const field of [f.name,f.position,f.legal]){
        if(!field.value.trim()||/[<>]/.test(field.value)){
          field.setCustomValidity(t.invalid);field.reportValidity();return;
        }
      }
      const code=f.country.value;
      if(!markets.registration(code,f.registration.value)){
        f.registration.setCustomValidity(code==='RU'?t.invalidInn:code==='BR'?t.cnpj:t.invalidRegistration);
        f.registration.reportValidity();return;
      }
    }
    run(proceed);
  });
  form.addEventListener('input',event=>{
    const field=event.target;
    if([f.name,f.position,f.legal].includes(field))field.setCustomValidity('');
    if(field===f.registration||field===f.country)registration();
    if([f.country,f.org,f.orderItem,f.n].includes(field)){
      revised=null;err.hidden=true;
      summary();
    }
  });
  function close(){
    controller?.abort();controller=null;
    busy=form.inert=false;
    dialog.removeAttribute('aria-busy');
    clearIdentity();
    dialog.close();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  window.addEventListener('pagehide',()=>{if(dialog.open)close()});
  dialog.addEventListener('click',e=>{
    const a=e.target.closest('[data-co]')?.dataset.co;
    if(!a)return;
    e.stopPropagation();
    if(a==='close')return close();
    if(busy)return;
    if(a==='minus'||a==='plus'){
      f.n.value=Math.max(+f.n.min,Math.min(+f.n.max,Math.round(f.n.valueAsNumber||0)+(a==='plus'?1:-1)));
      f.n.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    if(a==='resend')return run(sendCode);
    if(a==='logout')return run(async()=>{await api('logout');clearIdentity();show('choose')});
    if(a==='signup'&&stage==='register')return;
    confirmed=false;
    f.password.value=f.pin.value='';
    show(a==='edit'?(stage==='reset'?'forgot':'signup'):a);
    if(['login','signup','forgot'].includes(stage))f.email.focus();
  });
  const open=(item,n,cur,fromMail=false)=>{
    if(dialog.open)return;
    controller=new AbortController();initial=cur;
    clearIdentity();
    f.orderItem.value=item;f.n.value=n;
    show('loading');
    dialog.showModal();
    dialog.scrollTop=0;
    if(!fromMail)return run(()=>session(true));
    run(async()=>{
      const result=await api('confirm');
      const order=result.checkout;
      if(!order||!['reset','register'].includes(result.purpose))fail('link');
      f.orderItem.value=order.item;
      if(!f.orderItem.value)fail('link');
      f.n.value=order.n;
      initial=!tariffs[c.currency]&&order.cur==='USD'?'':order.cur;
      f.country.value=initial==='RUB'?'RU':'';
      f.email.value=result.email;
      confirmed=true;
      show(result.purpose);
    });
  };
  if(typeof BroadcastChannel==='function'){
    const verifiedTabs=new BroadcastChannel('disc-company-confirmation');
    verifiedTabs.onmessage=async()=>{
      if(!dialog.open||busy||confirmed||!['register','reset'].includes(stage))return;
      try{
        const info=await api('confirm');
        if(busy||info.purpose!==stage||info.email!==f.email.value.trim().toLowerCase())return;
        confirmed=true;f.pin.value='';show(stage);
      }catch{/* Keep the original PIN flow available. */}
    };
  }
  if(location.hash==='#mail-confirmed'){
    history.replaceState(history.state,'',location.pathname);
    open('workKit',10,lang==='ru'?'RUB':'USD',true);
  }
  return open;
};
