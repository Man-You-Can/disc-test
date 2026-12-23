'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const model=require('./model');
const policy='Войти в кабинет «Мой портрет» можно по ссылке или четырёхзначному коду из письма. Адрес нужен для входа, поиска личных заказов и зачёта покупок. Ссылка и код действуют 10 минут. После входа оба становятся недействительными. Для сохранения входа используется защищённый файл cookie. Сеанс действует до 400 дней с последнего обращения к кабинету и продлевается при использовании. На общем устройстве после работы нажмите «Выйти».';
const history='По отдельному выбору пользователя в кабинет передаются дата, вид теста и показатели по шкалам. По ним строятся история, рекомендации и совместные разборы. Ответы на отдельные вопросы в кабинет не отправляются. Результаты доступны 365 дней после сохранения. Отдельную запись или весь профиль можно удалить в кабинете. Удаление не затрагивает заказы и данные браузера. Для удаления данных заказов обратитесь к оператору.';
const order='Полный портрет личности — персональный PDF на русском языке из 10 разделов по последним сохранённым результатам DISC, «Большой пятёрки», профориентации и привязанности. Темперамент рассчитывается по двум шкалам «Большой пятёрки». Включены совместный разбор, примеры фраз и план практики. Самостоятельные платные отчёты по тестам в стоимость не входят.';
const terms='Цена 2 990 ₽. Из неё вычитается стоимость оплаченных личных отчётов по отдельным тестам в рублях на подтверждённый адрес, кроме заказов с возвратами. Сертификаты, парные и корпоративные заказы, наборы исключены. Зачёт ограничен стоимостью портрета. При полном зачёте оплата не нужна. Покупка разовая, один портрет на адрес. Изменения в истории не меняют оформленный отчёт.';
const delivery='Для выполнения заказа используются адрес, имя с обложки и показатели на момент оформления. PDF направляется на почту в течение 24 часов с оплаты или оформления без доплаты. Скачать готовый файл можно в течение 30 дней. Данные для изготовления портрета в заказе удаляются через 30 дней после отправки, по неоплаченному заказу через 7 дней. Сведения о расчётах хранятся на общих условиях.';
const docs={
  offer:[order,terms,delivery],
  services:[order,terms,delivery],
  privacy:[policy,history,delivery],
  consent:['Я разрешаю оператору собирать, записывать, хранить, использовать, извлекать, удалять и уничтожать данные в объёме выбранного мной действия. Согласие на вход, сохранение результатов и оформление заказа даётся раздельно. Отзыв возможен через обращение к оператору.',policy,history,delivery],
  refund:['Для полного портрета личности применяются общие правила возврата персональных отчётов. При расчёте возврата учитывается фактически внесённая доплата.']
};
module.exports=function buildPortrait(out,endpoint,blocks){
 const ru=fs.existsSync(path.join(out,'ru/tests/index.html'))?path.join(out,'ru'):out,folder=path.join(ru,'portrait');
 fs.mkdirSync(folder,{recursive:true});
 if(model().price!==299000)throw Error('Refresh portrait terms');
 const js=['(()=>{',read('model.js'),read('../bigfive.js').split('function initBigFive(')[0],read('../career-test/model.js').split('module.exports')[0],read('client.js'),
   'mountPortrait('+JSON.stringify(endpoint)+','+blocks+');})();'].join('\n');
 new (require('node:vm').Script)(js);
 const resource=(ext,data)=>{
   const file='portrait.'+ext;
   fs.writeFileSync(path.join(folder,file),data);
   return file+'?v='+crypto.createHash('sha256').update(data).digest('hex').slice(0,12);
 };
 fs.writeFileSync(path.join(folder,'index.html'),read('page.html').replace('__JS__',resource('js',js)).replace('__CSS__',resource('css',read('page.css'))));
 fs.copyFileSync(path.join(__dirname,'example.pdf'),path.join(folder,'example.pdf'));
 const links={
   '':['#view .share.no-print h2','Легко ли вам отстаивать свои условия? Сопоставьте DISC с «Большой пятёркой».'],
   'big-five':['#bfRelated','Сравните свои черты со стилем общения и интересами.'],
   'temperament':['#tp-result','40 ответов уже готовы. Посмотрите, какие разделы можно открыть дальше.'],
   'career-test':['#ct-offer:not([hidden])','Узнайте, как ваши интересы сочетаются со стилем работы.']
 };
 for(const key of [...Object.keys(links),'tests','attachment','extended-report/thanks',...Object.keys(docs)]){
   const file=path.join(ru,key,'index.html');
   let html=fs.readFileSync(file,'utf8');
   const url=key.includes('/')?'../../portrait/':key?'../portrait/':'portrait/';
   const put=(find,insert)=>{
     const next=html.replace(find,insert);
     if(next===html)throw Error('Missing portrait anchor '+key+' '+find);
     html=next;
   };
   put('>Все тесты</a>','>Все тесты</a><a href="'+url+'">Мой портрет</a>');
   if(docs[key]){
     const text='<section id="portrait"><h2>Мой портрет</h2>'+docs[key].map(s=>'<p>'+s+'</p>').join('')+'<p><a href="'+url+'">Перейти в кабинет →</a></p></section>';
     put('</main>',text+'</main>');
   }
   if(key==='tests'||key==='extended-report/thanks')put('</main>','<section class="card no-print"><h2>Мой портрет</h2><p>Сохраните результаты, откройте общие выводы и найдите купленные отчёты.</p><a href="'+url+'">Перейти в кабинет →</a></section></main>');
   if(Object.hasOwn(links,key)){
     const [selector,line]=links[key];
     const script=`(function(){
      function show(){
        const el=document.querySelector('${selector}');
        if(!el||document.getElementById('portrait-next'))return;
        if(el.id==='ct-offer'&&document.querySelector('.ct-sample'))return;
        const dest=el.closest('.share,.nextsteps')||el;
        const box=document.createElement('section');
        box.id='portrait-next';box.className='card no-print';box.style.marginBlock='20px';
        box.innerHTML='<h2>Мой портрет</h2><p>${line}</p><a href="${url}">Открыть мой портрет →</a>';
        if(el.id==='tp-result')el.append(box);else dest.after(box);
      }
      show();new MutationObserver(show).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
     })();`;
     put('</body>','<script>'+script+'</script></body>');
   }
   if(key==='temperament'){
     put("if(continuing)s.completed=Date.now();else s.done=true;","if(continuing)s.completed=Date.now();else {s.done=true;s.portraitAt=Date.now();}");
   }
   if(key==='attachment'){
     put("const stamp=completed;",`const stamp=completed;
       const portrait=document.createElement('button');
       portrait.type='button';portrait.className='at-primary';portrait.textContent='Перенести баллы в «Мой портрет»';
       const note=document.createElement('p');note.className='at-hint';
       note.textContent='Две оценки и дата будут переданы в текущую вкладку кабинета. Сохранение на сервере вы выбираете отдельно.';
       area.after(portrait,note);
       portrait.onclick=()=>{
         if(!completed||completed!==stamp)return;
         try{
           sessionStorage.setItem('disc.portrait.at',JSON.stringify({kind:'at',at:stamp,v:[result.anxiety,result.avoidance].map(v=>Math.round(v.mean*100))}));
           location.assign('../portrait/');
         }catch{note.textContent='Хранилище вкладки недоступно. Разрешите хранение данных сайта.'}
       };`);
   }
   fs.writeFileSync(file,html);
 }
};
