// Use the same validated local results as the account. Only the account can import them.
const M=portraitModel({}),bf=bfScoring(),career=careerModel(),records=null,pendingAt='disc.portrait.at';
function get(key,temporary){
 try{return JSON.parse((temporary?sessionStorage:localStorage).getItem(key))}catch{return null}
}
const rub=n=>new Intl.NumberFormat(locale,{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100);
const accountPath='../portrait/';
function paint(account,unavailable=false){
 const saved=M.combine(account?.rows||[]),local=M.combine(read()),done=new Set();
 const ready=tests.every(t=>saved[t.id]),owned=!!account?.owned;
 const credit=account?.credit||0,due=account?.due??M.price;
 const resume=local.tp&&!local.bf&&!saved.bf;
 const paths={disc:'../#test',bf:'../big-five/'+(resume?'#temperament':''),career:'../career-test/',at:'../attachment/'};
 let next='',time=0,unsaved=false;
 el('steps').innerHTML=tests.map((t,i)=>{
   const k=t.id,finished=saved[k]||local[k],minutes=k==='bf'&&resume?9:t.time;
   if(finished){done.add(i);if(!saved[k])unsaved=true}
   else{if(!next)next=paths[k];time+=minutes}
   const link=saved[k]?accountPath+'#result-'+k:local[k]?accountPath+'#save':paths[k];
   const status=finished?'@@check@@ '+(saved[k]?U.saved:U.done):number(U.minutes,minutes);
   return '<a class="step" href="'+link+'"><span class="circle '+t.cls+'">'+t.icon+'</span><span><b>'+t.title+'</b><small>'+t.desc+'</small></span><span class="'+(finished?'done':'')+'">'+status+'</span>@@right@@</a>';
 }).join('');
 const n=done.size;
 showOffer({done,owned,n,credit,due,ready,time,unsaved,next,account,unavailable});
}
let request;
async function refresh(){
 request?.abort();
 const controller=request=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),9000);
 try{
   const r=await fetch(endpoint+'/portrait/me',{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie',lang}),signal:controller.signal});
   const data=await r.json();
   if(!r.ok||!data.ok)throw Error();
   if(request===controller)paint(data.guest?null:data);
 }catch{if(request===controller)paint(null,true)}
 finally{clearTimeout(timeout)}
}
function startProgress(){
 paint();
 if(!endpoint)return;
 refresh();
 addEventListener('pageshow',e=>{if(e.persisted){paint();refresh()}});
 addEventListener('storage',e=>{if(!e.key||e.key==='disc.portrait.changed'||e.key==='selfmio.resume'){paint();refresh()}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});
}
