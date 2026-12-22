// Canonical order always matches Big Five. The two subsets differ only in display order.
function temperamentFlow(labels, B, esc) {
  const {ORDER, POS, pctl, validSums, score} = bfScoring();
  const aspects = ['EN','AS','VO','WI'];
  const indices = ORDER.map((_,i)=>i);
  const first = indices.filter(i=>aspects.includes(ORDER[i].slice(0,2)));
  const last = indices.filter(i=>!first.includes(i));
  const key = 'disc.temperament.v1';
  const format = (text,vars)=>text.replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
  const count = (s,ids=indices)=>ids.filter(i=>s.a[i]!=='0').length;
  const uniform = s=>first.every(i=>s.a[i]===s.a[first[0]]);
  const empty = ()=>({v:1,a:'0'.repeat(100),done:false});
  const valid = s=>s && s.v===1 && typeof s.a==='string' && /^[0-5]{100}$/.test(s.a)
    && (s.done===true ? count(s,first)===40&&!uniform(s) : s.done===false&&count(s,last)===0)
    && (!s.completed || (Number.isSafeInteger(s.completed)&&s.completed>0&&count(s)===100));
  const isFull = r=>!!r && (r.s?validSums(r.s):typeof r.a==='string'&&/^[1-5]{100}$/.test(r.a));
  const band = x=>x<=35?'L':x>=65?'H':'M';
  function profile(s) {
    const raw={EN:0,AS:0,VO:0,WI:0};
    for(const i of first) {
      const id=ORDER[i], k=id.slice(0,2), v=+s.a[i];
      if(!v) throw Error('Missing BFAS answer');
      raw[k]+=Number(id.slice(2))<=POS[k]?v:6-v;
    }
    const a=Object.fromEntries(aspects.map(k=>[k,pctl(k,raw[k]/10)]));
    return {x:pctl('E',(raw.EN+raw.AS)/20),y:100-pctl('N',(raw.VO+raw.WI)/20),a};
  }
  function saved(r) {
    const {tr,asp}=score(r);
    return {x:tr.E,y:100-tr.N,a:Object.fromEntries(aspects.map(k=>[k,asp[k]]))};
  }
  let store=null, memory=null, snapshot=null, storageNotice='';
  for(const name of ['localStorage','sessionStorage']){
    try{
      const db=window[name], probe=key+'.probe';
      db.setItem(probe,'1');db.removeItem(probe);store=db;
      if(name==='sessionStorage') storageNotice=labels.thisTab;
      break;
    }catch(_){}
  }
  if(!store) storageNotice=labels.noStorage;
  function load(){
    if(!store)return memory;
    try{snapshot=store.getItem(key);const s=JSON.parse(snapshot);return valid(s)?s:null}
    catch(_){return null}
  }
  function save(s){
    if(!valid(s))throw Error('Invalid temperament state');
    if(!store){memory=s;return true}
    try{
      if(store.getItem(key)!==snapshot)return false;
      const next=JSON.stringify(s);
      store.setItem(key,next);snapshot=next;return true;
    }catch(_){return false}
  }
  function stale(host){
    host.innerHTML='<p role="alert">'+esc(labels.stale)+'</p><button class="btn" type="button">'+esc(labels.retry)+'</button>';
    host.querySelector('button').onclick=()=>location.reload();
  }
  function questions(host,s,continuing,onDone,onBack) {
    const ids=continuing?last:first, offset=continuing?40:0, total=offset+ids.length;
    const pages=ids.length/10, missing=ids.findIndex(i=>s.a[i]==='0');
    function show(page){
      const start=page*10, rows=ids.slice(start,start+10);
      let html='<div class="bf-test tp-test ym-hide-content"><h2 class="tp-progress" tabindex="-1">'+esc(continuing?labels.heading:labels.name)+'</h2>';
      if(continuing&&page===0)html+='<p class="bf-hint">'+esc(labels.continueIntro)+'</p>';
      if(storageNotice)html+='<p class="small">'+esc(storageNotice)+'</p>';
      html+='<div class="bf-prog" aria-hidden="true"><i></i></div><div class="bf-meta"><span>'+esc(format(B.step,{n:offset/10+page+1,total:total/10}))+'</span><span id="tp-count"></span></div>';
      if(!page)html+='<p>'+esc(B.hint)+'</p>';
      html+='<ol class="bf-items">';
      for(const [j,i] of rows.entries()){
        const num=offset+start+j+1, id=ORDER[i];
        html+='<li class="bf-item'+(+s.a[i]?' done':'')+'"><p id="tp-q'+num+'" class="bf-q">'+num+'. '+esc(B.items[id])+'</p><div class="bf-scale" role="radiogroup" aria-labelledby="tp-q'+num+'">';
        for(let v=1;v<=5;v++)html+='<label class="bf-opt"><input name="tp'+i+'" type="radio" class="ym-disable-keys" value="'+v+'"'+(+s.a[i]===v?' checked':'')+'><span class="dot" aria-hidden="true"></span><span class="sr">'+esc(B.scale[v-1])+'</span></label>';
        html+='</div><div class="bf-ends" aria-hidden="true"><span>'+esc(B.scale[0])+'</span><span>'+esc(B.scale[4])+'</span></div></li>';
      }
      host.innerHTML=html+'</ol><div class="bf-err" role="alert"></div><div class="bf-nav"><button type="button" class="btn secondary" id="tp-back">'+esc(B.back)+'</button><button type="button" class="btn" id="tp-forward">'+esc(page===pages-1?(continuing?labels.finish:labels.done):B.next)+'</button></div><button type="button" class="linkbtn tp-stay">'+esc(continuing?labels.returnLink:labels.pause)+'</button></div>';
      const find=q=>host.querySelector(q);
      function update(){
        const n=count(s);
        find('#tp-count').textContent=format(B.count,{n,total});
        find('.bf-prog i').style.width=(n*100/total)+'%';
      }
      update();
      const items=host.querySelectorAll('.bf-item');
      items.forEach((item,j)=>item.onchange=e=>{
        const i=rows[j];
        s.a=s.a.slice(0,i)+e.target.value+s.a.slice(i+1);
        if(!save(s))return stale(host);
        item.classList.add('done');item.removeAttribute('aria-invalid');
        find('[role=alert]').textContent='';update();
        const next=items[j+1];
        if(next&&!next.classList.contains('done')&&next.getBoundingClientRect().bottom>window.innerHeight)
          next.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      });
      find('#tp-back').onclick=()=>page?show(page-1):onBack();
      find('.tp-stay').onclick=onBack;
      find('#tp-forward').onclick=()=>{
        const miss=rows.findIndex(i=>s.a[i]==='0');
        if(miss>=0){
          find('[role=alert]').textContent=format(labels.miss,{n:offset+start+miss+1});
          items[miss].setAttribute('aria-invalid','true');
          items[miss].querySelector('input').focus();items[miss].scrollIntoView({block:'center'});return;
        }
        if(page+1<pages)return show(page+1);
        if(!continuing&&uniform(s)){
          find('[role=alert]').textContent=labels.allSame;
          find('#tp-back').textContent=labels.check;find('#tp-back').onclick=()=>show(0);return;
        }
        if(continuing)s.completed=Date.now();else s.done=true;
        if(!save(s))return stale(host);
        onDone(s);
      };
      find('.tp-progress').focus({preventScroll:true});
      host.scrollIntoView({block:'start'});
    }
    show(missing<0?pages-1:Math.floor(missing/10));
  }
  return {first,last,empty,valid,profile,saved,isFull,load,save,stale,band,questions,format,count,storageNotice,persistent:!!store};
}
