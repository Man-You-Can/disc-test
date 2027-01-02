const fromReceipt=get('disc.portrait.estimate',true);
try{sessionStorage.removeItem('disc.portrait.estimate')}catch{}
let estimate=Number.isSafeInteger(fromReceipt?.amount)&&fromReceipt.amount>0&&fromReceipt.amount<=M.price&&
 Date.now()>=fromReceipt.at&&Date.now()-fromReceipt.at<60000?fromReceipt.amount:0;
function showOffer({done,owned,n,credit,due,ready,time,unsaved,next,account,unavailable}){
 if(account)estimate=0;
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
 el('costLabel').textContent=owned?'Ваш заказ':credit?(due?'К доплате':'Доплачивать не нужно'):'Стоимость отчёта';
 el('fee').textContent=owned?'Портрет личности':due?'Разовый платёж':'';
 el('money').textContent=owned?'Оформлен':due?rub(due):'Без доплаты';
 el('discount').textContent=credit&&!owned?'Стоимость '+rub(M.price)+' · Зачтено '+rub(credit):'';
 el('credit').textContent=owned?'Если вы пройдёте тесты ещё раз, уже заказанный отчёт не изменится.':credit?'Мы учли подходящие личные отчёты, которые вы оплатили в рублях, указав этот же адрес электронной почты.':unavailable?'Не удалось проверить сохранённые результаты и прошлые покупки. Пока показываем полную цену.':'Уже покупали личные отчёты? Зачтём подходящие покупки в рублях на ту же почту. Например, после покупки DISC за 490 ₽ останется доплатить 2 500 ₽.';
 if(estimate){
   const balance=M.price-estimate;
   el('topPrice').textContent=balance?'С учётом DISC — '+rub(balance):'С учётом DISC — без доплаты';
   el('costLabel').textContent='С учётом покупки DISC';
   el('fee').textContent='';
   el('money').textContent=balance?rub(balance):'Без доплаты';
   el('discount').textContent='Полная цена '+rub(M.price)+' · DISC '+rub(estimate);
   el('credit').textContent='Пока мы учли только последнюю покупку. Чтобы проверить остальные, войдите с адресом электронной почты, который указали при заказе.';
 }
 if(!account){
   const a=document.createElement('a');a.href=accountPath+'#full';a.textContent='Проверить зачёт в кабинете';
   el('credit').append(' ',a);
 }
 el('condition').textContent=owned?'Статус заказа доступен в кабинете.':ready?'PDF придёт на почту в течение 24 часов после оформления.':'Сохраните все четыре результата. В течение 24 часов после оформления отправим PDF на почту.';
}
