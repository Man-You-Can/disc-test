  {
   const todo=pending.filter(k=>k!=='tp'),owned=account?.owned;
   const names={disc:'DISC',bf:'«Большая пятёрка»',career:'профориентация',at:'тест на привязанность'};
   const minutes=todo.reduce((n,k)=>n+(k==='bf'&&canResume(p)?9:durations[k]),0);
   const titles=todo.map(k=>names[k]).join(' и ');
   let hint='В одном отчёте — разбор результатов четырёх тестов, примеры фраз для сложных разговоров и план на четыре недели.';
   if(owned)hint='Ваш портрет оформлен. Статус заказа и готовый PDF можно посмотреть в разделе отчётов.';
   else if(complete)hint=account?'Все результаты сохранены. Можно оформить портрет.':'Сохраните результаты в кабинете, чтобы оформить портрет.';
   else if(todo.some(awaiting))hint='На этом устройстве есть результаты для портрета. Сохраните их в кабинете.';
   else if(todo.length===1)hint='Остался один тест — '+titles+'. Он займёт около '+minutes+' минут.';
   else if(todo.length===2)hint='Остались '+titles+'. Вместе они займут около '+minutes+' минут.';
   else if(todo.length===3)hint='До полного портрета осталось три теста. Вместе они займут около '+minutes+' минут.';
   let note=owned?'Готовый PDF доступен 30 дней после отправки.':account?.credit?'Прошлые покупки уже учтены.':T.creditRule;
   if(p.bf&&!owned)note+=' Темперамент определили по «Большой пятёрке».';
   const parts={progress:full.querySelector('.sm-progress').outerHTML,hint,
     line:full.querySelector('.line')?.outerHTML||'',
     action:owned?full.querySelector('a[href="#reports"]').outerHTML:full.querySelector('[data-do]')?.outerHTML||'',note:esc(note)};
   full.classList.add('pfAccount');
   full.innerHTML=/*__ACCOUNT_OFFER__*/.replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]);
  }
