'use strict';
const {products}=require('./content'),fs=require('node:fs'),path=require('node:path'),prefix='socionics/';
module.exports=function docs(dir){
 for(const p of Object.values(products))fs.copyFileSync(path.join(__dirname,'samples',p.file),path.join(dir,prefix,p.file));
 const prices='Личный отчёт «Мой стиль общения» по социотипу и баллам по четырём шкалам стоит 490 ₽. Парный отчёт «Как нам договориться» по двум выбранным социотипам стоит 690 ₽. В каждом PDF шесть страниц. Оплата разовая, без подписки.';
 const send='Мы отправим PDF на почту в течение 24 часов после подтверждения оплаты. В течение 30 дней отчёт можно скачать в той вкладке, где хранится ключ заказа.';
 const retention='Ответы на отдельные вопросы остаются в этой вкладке. Для отправки краткого результата и для заказа личного отчёта мы получаем ваш адрес электронной почты, баллы по четырём шкалам и социотип. Для парного отчёта нужны адрес электронной почты и коды двух выбранных типов. Код результата мы удаляем через 30 дней после отправки отчёта. Если заказ не оплачен, код удаляется через 7 дней после оформления. Подписка оформляется отдельно.';
 const returns='Действуют общие правила возврата средств за персональные отчёты. Укажите номер заказа, который начинается с SC- или SD-.';
 for(const [sub,msg] of Object.entries({services:prices+' '+send,offer:prices+' '+send+' '+returns,refund:returns,privacy:retention,consent:retention,'how-reports-are-made':'Для личного отчёта программа подбирает тексты по вашему социотипу и баллам по четырём шкалам, для парного — по двум выбранным социотипам. Тексты заранее подготовлены с помощью ИИ. Программа автоматически рассчитывает результат и собирает PDF. Сравнение описывает повседневные ситуации и не предсказывает совместимость.'})){
   const f=path.join(dir,sub,'index.html'),old=fs.readFileSync(f,'utf8');
   if(!old.includes('</main>'))throw Error(f);
   fs.writeFileSync(f,old.replace('</main>','<section id="socionics"><h2>Соционика</h2><p>'+msg+'</p><p><a href="/ru/socionics/#reports">Тест и примеры отчётов</a></p></section></main>'));
 }
};
