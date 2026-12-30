// Use the same validated local results as the account. Only the account can import them.
const M=portraitModel({}),bf=bfScoring(),career=careerModel(),records=null,pendingAt='disc.portrait.at';
function get(key,temporary){
 try{return JSON.parse((temporary?sessionStorage:localStorage).getItem(key))}catch{return null}
}
const rub=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100);
const accountPath='../portrait/';
const fromReceipt=get('disc.portrait.estimate',true);
try{sessionStorage.removeItem('disc.portrait.estimate')}catch{}
let estimate=Number.isSafeInteger(fromReceipt?.amount)&&fromReceipt.amount>0&&fromReceipt.amount<=M.price&&
 Date.now()>=fromReceipt.at&&Date.now()-fromReceipt.at<60000?fromReceipt.amount:0;
function paint(account,unavailable=false){
 if(account)estimate=0;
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
   const status=finished?'@@check@@ '+(saved[k]?'Сохранено':'Пройдено'):minutes+' мин';
   return '<a class="step" href="'+link+'"><span class="circle '+t.cls+'">'+t.icon+'</span><span><b>'+t.title+'</b><small>'+t.desc+'</small></span><span class="'+(finished?'done':'')+'">'+status+'</span>@@right@@</a>';
 }).join('');
 const n=done.size;
 document.querySelector('.intro').innerHTML=introFor(done,owned);
 el('progressTop').hidden=!n&&!credit&&!owned;
 el('progressTop').innerHTML='@@check@@ '+(owned?'Заказ оформлен':ready?'Все 4 теста сохранены':'Пройдено тестов — '+n+' из 4')+(credit&&!owned?' · Зачтено '+rub(credit):'');
 el('time').textContent=owned?'Мои отчёты':n===4?'Все тесты пройдены':(n?'Осталось около ':'Около ')+time+' минут';
 el('topPrice').textContent=owned?'Условия получения':credit?due?'К доплате '+rub(due):'Без доплаты':'Полный отчёт за '+rub(M.price);
 const action=owned?'Мои отчёты':ready?(due?'Оформить портрет':'Получить без доплаты'):!next?'Сохранить результаты':n?'Продолжить':'Начать бесплатно';
 many('[data-start]').forEach(a=>{
   a.querySelector('span').textContent=action;
   a.href=owned?accountPath+'#reports':ready?accountPath+'#checkout':next||accountPath+'#save';
 });
 el('checkResults').href=accountPath+(unsaved?'#save':'#full');
 el('checkResults').querySelector('span').textContent=unsaved?'Сохранить результаты':'Проверить результаты';
 el('costLabel').textContent=owned?'Ваш заказ':credit?(due?'К доплате':'Все покупки зачтены'):'Стоимость отчёта';
 el('fee').textContent=owned?'Портрет личности':due?'Разовый платёж':'';
 el('money').textContent=owned?'Оформлен':due?rub(due):'Без доплаты';
 el('discount').textContent=credit&&!owned?'Стоимость '+rub(M.price)+' · Зачтено '+rub(credit):'';
 el('credit').textContent=owned?'Повторное прохождение не изменит заказанный PDF.':credit?'Учли подходящие личные отчёты, которые вы покупали в рублях на тот же адрес почты.':unavailable?'Не удалось проверить сохранённые результаты и зачёт. Указана полная цена.':'Уже покупали личные отчёты? Зачтём подходящие покупки в рублях на ту же почту. Например, после покупки DISC за 490 ₽ останется доплатить 2 500 ₽.';
 if(estimate){
   const balance=M.price-estimate;
   el('topPrice').textContent=balance?'С учётом DISC — '+rub(balance):'С учётом DISC — без доплаты';
   el('costLabel').textContent='С учётом покупки DISC';
   el('fee').textContent='';
   el('money').textContent=balance?rub(balance):'Без доплаты';
   el('discount').textContent='Полная цена '+rub(M.price)+' · DISC '+rub(estimate);
   el('credit').textContent='Предварительный расчёт по последней покупке. Войдите с почтой заказа, чтобы учесть все подходящие покупки и узнать точную сумму.';
 }
 if(!account){
   const a=document.createElement('a');a.href=accountPath+'#full';a.textContent='Проверить зачёт в кабинете';
   el('credit').append(' ',a);
 }
 el('condition').textContent=owned?'Статус заказа доступен в кабинете.':ready?'PDF придёт на почту в течение 24 часов после оформления.':'Сохраните все четыре результата. В течение 24 часов после оформления отправим PDF на почту.';
}
let request;
async function refresh(){
 request?.abort();
 const controller=request=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),9000);
 try{
   const r=await fetch(endpoint+'/portrait/me',{method:'POST',credentials:'include',cache:'no-store',referrerPolicy:'no-referrer',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionMode:'cookie',lang:'ru'}),signal:controller.signal});
   const data=await r.json();
   if(!r.ok||!data.ok)throw Error();
   if(request===controller)paint(data.guest?null:data);
 }catch{if(request===controller)paint(null,true)}
 finally{clearTimeout(timeout)}
}
paint();
if(endpoint){
 refresh();
 addEventListener('pageshow',e=>{if(e.persisted){paint();refresh()}});
 addEventListener('storage',e=>{if(!e.key||e.key==='disc.portrait.changed'||e.key==='selfmio.resume'){paint();refresh()}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});
}
