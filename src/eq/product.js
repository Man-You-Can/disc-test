'use strict';
const fs=require('node:fs'),path=require('node:path');
const intl=require('../iq-pilot/international');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').trim();
const rows=Object.fromEntries(read('order-copy.txt').split('\n').map(line=>{const [key,...v]=line.split('|');return [key,v]}));
const ru={price:'990 ₽',currency:'RUB',cents:99000,L:{
 mail:'Электронная почта для получения PDF',privacy:'Политика конфиденциальности',terms:'Я принимаю условия оферты.',once:'Разовый платёж 990 ₽. Подписки и автоматических списаний нет.',shipping:'После оплаты отправим PDF на почту. В этой вкладке его также можно скачать.',pay:'Перейти к оплате',bademail:'Проверьте адрес электронной почты.',blocked:'Разрешите хранение данных вкладки перед оплатой.',pending:'Готовим заказ…',reprice:'Цена изменилась. Обновите страницу.',retry:'Повторите попытку с тем же адресом почты.',order:'Заказ',checking:'Проверяем оплату…',status:'Проверить статус',confirmed:'Оплата подтверждена.',sent:'Письмо с PDF отправлено. Проверьте также папку «Спам».',creating:'Готовим ваш отчёт.',get:'Скачать PDF',failed:'Не удалось скачать файл. Проверьте почту или повторите попытку.',refund:'Оплата возвращена. Скачивание недоступно.',wait:'Оплата пока не подтверждена. Если деньги списались, не платите повторно.',resumePay:'Вернуться к оплате',other:'Вернитесь в исходную вкладку или дождитесь письма. Повторно платить не нужно.',support:'Если нужна помощь, напишите нам и укажите номер заказа.',deadline:'Пришлём PDF по электронной почте в течение 24 часов после подтверждения оплаты. Сохраните копию. Скачивание доступно 30 дней в исходной вкладке с ключом заказа.',returns:'К персональному отчёту EQ применяются общие правила возврата для персональных отчётов. При обращении укажите номер заказа, начинающийся с EQ-.',hello:'Здравствуйте!',how:'С чего начать',bye:'Удачной практики!'}};
const cache=new Map();
function sharedProduct(lang){
 if(cache.has(lang))return cache.get(lang);
 const {price,cents,currency}=lang==='ru'?ru:intl.pack(lang);
 const L=lang==='ru'?ru.L:Object.fromEntries(Object.entries(require('./shared-labels.json')[lang].order).map(([k,v])=>[k,v.replaceAll('@',price)]));
 const [consent,retention,intro,compare,apply]=rows[lang];
 const data=require('./data/'+lang+'.json');
 const title=data.meta[2]+' · '+data.meta[6];
 const labels=Object.fromEntries('mail privacy terms once shipping pay bademail blocked pending reprice retry order checking status confirmed sent creating get failed refund wait resumePay other support deadline hello how bye'.split(' ').map(k=>[k,L[k]]));
 const x={lang,cents,currency,price,title,...labels,compare,apply,consent,retention,intro,returns:L.returns.replaceAll('TH-','EQ-')};
 if(Object.values(x).some(v=>!v)||/\bTH-|\bIQ\b/.test(JSON.stringify(x)))throw Error('EQ copy '+lang);
 cache.set(lang,x);
 return x;
}
// The other tests use the shared wording as a base for their own checkouts.
function product(lang){
 const x={...sharedProduct(lang),...require('./wording.json')[lang]};
 if(Object.values(x).some(v=>!v)||/\bTH-|\bIQ\b/.test(JSON.stringify(x)))throw Error('EQ copy '+lang);
 return x;
}
function docs(dir,lang,a,esc){
 const x=product(lang);
 const details=[a.report[1],x.once,x.deadline];
 const texts={services:details,offer:[...details,x.returns],privacy:[x.retention,x.deadline],consent:[x.consent,x.retention],refund:[x.returns]};
 for(const [sub,ps] of Object.entries(texts)){
  const file=path.join(dir,sub,'index.html'),s=fs.readFileSync(file,'utf8');
  if(!s.includes('</main>')||s.includes('id="eq"'))throw Error(file);
  const links=sub==='services'?'<p><a href="../emotional-intelligence/">'+esc(a.eqStart)+'</a> · <a href="../emotional-intelligence/report/">'+esc(a.labels.report)+'</a></p>':'';
  const block='<section id="eq"><h2>'+esc(x.title)+'</h2>'+ps.map(t=>'<p>'+esc(t)+'</p>').join('')+links+'</section>';
  fs.writeFileSync(file,s.replace('</main>',()=>block+'</main>'));
 }
}
module.exports={product,sharedProduct,docs};
