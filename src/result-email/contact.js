// Shared by all individual tests. A returning visitor may edit or clear the
// address. A saved address alone never proves a newsletter subscription.
function resultContact(endpoint,version){
  const validRef=s=>typeof s==='string'&&/^[1-9][0-9]{0,17}\.[a-f0-9]{64}$/.test(s);
  const key='selfmio.resultContact.v1', day=()=>Math.floor(Date.now()/86400000);
  const normalize=s=>typeof s==='string'?s.trim().toLowerCase():'';
  const address=s=>typeof s==='string'&&s.trim().length<=120&&/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]{2,}$/.test(s.trim())?s.trim():'';
  function get(k){try{return localStorage.getItem(k)}catch{return null}}
  function read(k){try{return JSON.parse(get(k))}catch{return null}}
  function save(v){try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
  const signed=()=>get('selfmio.resume')==='1';
  const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
    n=>n.toString(16).padStart(2,'0')).join('');
  const proof=code=>digest('selfmio:result-contact:v1:'+code);
  // DISC replaces disc.last before opening the dialog. Take the old record
  // once, before that happens. Never send its code, email or answers to check.
  const legacy=get(key)===null&&!signed()?read('disc.last'):null;
  function previous(){
    if(get(key)!==null){
      const v=read(key);
      if(!v)return {};
      if(!address(v.email)||!Number.isInteger(v.day)||Math.abs(day()-v.day)>365){save(null);return {}}
      return v;
    }
    const email=address(read('disc.who')?.email)||address(legacy?.sent&&legacy.email);
    if(!email)return {};
    return {email,day:day()};
  }
  async function migrate(v){
    if(get(key)!==null||!legacy?.subOk||normalize(legacy.email)!==normalize(v.email))return;
    if(!Array.isArray(legacy.m)||!Array.isArray(legacy.l)||!legacy.t)return;
    const r=legacy,raw=JSON.stringify({n:r.name,e:r.email||'',p:r.pos||'',t:r.t,m:r.m.join(''),l:r.l.join('')});
    const code='DISC1.'+btoa(unescape(encodeURIComponent(raw))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    v.proof=await proof(code);
    v.when=Math.floor(Date.parse(r.sent||r.subOk)/86400000);
    if(get(key)===null&&!signed())save(v);
  }
  let serial=0;
  async function remember(to,confirmed,source,consentRef){
    const email=address(to);
    if(!email||signed())return;
    const old=previous(),n=++serial;
    const v=normalize(old.email)===normalize(email)?{...old,email,day:day()}:{email,day:day()};
    if(validRef(consentRef))v.consentRef=consentRef;
    save(v);
    if(!confirmed)return;
    try{
      // Mirrors SUMMARY1 in result-email.js. This receipt never contains scores.
      const code=typeof source==='string'?source:'SUMMARY1.'+await digest([source.id,source.test,source.lang,normalize(email)].join('/'));
      const id=await proof(code);
      if(n===serial&&!signed()&&read(key)?.email===email)save({...v,proof:id,when:day()});
    }catch{} // No Web Crypto: offer the optional unchecked box.
  }
  function bind(email,pd,sub){
    const account=signed(),saved=account?{}:previous();
    let edited=false,closed=false,active='',granted='',ref='',last='';
    if(saved.email&&!email.value)email.value=saved.email;
    last=normalize(email.value);
    const ctrl=new AbortController();
    function sync(){
      const value=normalize(email.value);
      if(last!==value){
        pd.checked=false;
        if(sub)sub.checked=false;
      }
      last=value;
      const covered=!!ref&&value===granted;
      if(covered)pd.checked=false;
      pd.closest('label').hidden=covered;
      pd.required=!covered;
      pd.disabled=covered||email.disabled;
      if(!sub)return;
      const hidden=!!active&&value===active;
      if(hidden)sub.checked=false;
      sub.closest('label').hidden=hidden;
      sub.disabled=hidden||email.disabled;
    }
    function edit(){edited=true;sync()}
    email.addEventListener('input',edit);
    email.addEventListener('change',edit);
    function changed(e){
      if(e.key!==null&&e.key!=='selfmio.resume'&&e.key!==key)return;
      // Do not leave an account address in another tab after logout.
      if(e.key===key&&e.newValue!=='null'&&e.newValue!==null)return;
      ctrl.abort();active=granted=ref='';
      if(!edited)email.value='';
      pd.checked=false;
      if(sub)sub.checked=false;
      sync();
    }
    window.addEventListener('storage',changed);
    async function lookup(){
      const data={sessionMode:'cookie'};
      if(!account){
        if(!saved.email)return;
        if(validRef(saved.consentRef))data.consentRef=saved.consentRef;
        if(sub&&!saved.proof)await migrate(saved);
        if(sub&&/^[a-f0-9]{64}$/.test(saved.proof)&&Number.isInteger(saved.when)){
          data.proof=saved.proof;data.day=saved.when;
        }
        if(closed||(!data.proof&&!data.consentRef))return;
      }
      // Use the canonical API host for the account cookie. No test name,
      // address, answers or current result are sent in this request.
      const url=new URL('/pay/portrait/result-contact',new URL(endpoint,location.href));
      const response=await fetch(url,{method:'POST',credentials:account?'include':'omit',referrerPolicy:'no-referrer',
        cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});
      if(!response.ok||closed)return;
      const info=await response.json();
      if(!info.ok||closed||ctrl.signal.aborted||email.disabled||signed()!==account)return;
      if(account&&info.guest===true){
        save(null);
        try{localStorage.removeItem('selfmio.resume')}catch{}
        return;
      }
      const target=address(account?info.email:saved.email);
      if(!target)return;
      if(account&&!edited&&!email.value&&!pd.checked&&!sub?.checked){email.value=target;last=normalize(target)}
      if(info.subscribed===true)active=normalize(target);
      if(info.consentV===version&&validRef(info.consentRef)&&(account||info.consentRef===saved.consentRef)){
        ref=info.consentRef;granted=normalize(target);
      }
      sync();
    }
    const timer=setTimeout(()=>ctrl.abort(),2500);
    lookup().catch(()=>{}).finally(()=>clearTimeout(timer));
    function invalidate(){
      ctrl.abort();ref=granted='';pd.checked=false;
      const v=read(key);
      if(!account&&v?.consentRef&&v.consentRef===saved.consentRef){delete v.consentRef;save(v)}
      sync();
    }
    return {sync,invalidate,reference:()=>granted===normalize(email.value)?ref:'',close(){closed=true;ctrl.abort();clearTimeout(timer);window.removeEventListener('storage',changed)}};
  }
  return {bind,remember};
}
