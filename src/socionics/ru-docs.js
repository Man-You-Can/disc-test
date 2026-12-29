'use strict';
const {products}=require('./content'),fs=require('node:fs'),path=require('node:path'),prefix='socionics/';
module.exports=function docs(dir){
 for(const p of Object.values(products))fs.copyFileSync(path.join(__dirname,'samples',p.file),path.join(dir,prefix,p.file));
 const prices='«Мой стиль общения» по социотипу и четырём суммам — 490 ₽. «Как нам договориться» по двум выбранным типам — 690 ₽. Каждый отчёт содержит шесть страниц PDF. Разовая оплата, без подписки.';
 const send='Письмо с PDF отправим в течение 24 часов после подтверждения оплаты. Скачивание в исходной вкладке с ключом заказа доступно 30 дней.';
 const retention='Для бесплатного письма нужны адрес почты, четыре итоговых балла и социотип. Для покупки используем почту и код с четырьмя суммами и социотипом или двумя выбранными типами. Ответы по отдельности остаются во вкладке. Код заказа с результатом удаляется через 30 дней после отправки, при неоплате — через 7 дней после оформления. Подписка оформляется отдельно.';
 const returns='Действуют общие условия возврата для персональных отчётов. Укажите номер заказа SC- или SD-.';
 for(const [sub,msg] of Object.entries({services:prices+' '+send,offer:prices+' '+send+' '+returns,refund:returns,privacy:retention,consent:retention,'how-reports-are-made':'Программа выбирает заранее подготовленные с помощью ИИ текстовые блоки по социотипу и четырём суммам или двум выбранным социотипам. Расчёт и сборка PDF автоматические. Сравнение описывает типовые ситуации без прогноза совместимости.'})){
   const f=path.join(dir,sub,'index.html'),old=fs.readFileSync(f,'utf8');
   if(!old.includes('</main>'))throw Error(f);
   fs.writeFileSync(f,old.replace('</main>','<section id="socionics"><h2>Соционика</h2><p>'+msg+'</p><p><a href="/ru/socionics/#reports">Тест и примеры отчётов</a></p></section></main>'));
 }
};
