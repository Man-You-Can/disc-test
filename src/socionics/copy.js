'use strict';
const base=require('../types');
const read=l=>require('./lang/'+l+'.json');
const count=l=>l==='ru'?'32 вопроса':read(l).count;
const short=l=>l==='ru'?'Соционика':read(l).short;
function content(l){
 const {ui,extra:x,end:h}=base.read(l),eq=require('../eq/data/'+l+'.json').ui;
 const {u,v}=require('../enneagram/lang/'+l+'.json');
 const ru=l==='ru',d=ru?require('./content'):read(l);
 const amounts=ru?[d.products.socionics.price,d.products.socduo.price]:d.amounts;
 const payment=base.product(l,amounts[0]);
 if(ru)payment.once='Разовый платёж {price} без подписки.';
 const products=Object.fromEntries(['socionics','socduo'].map((id,k)=>{
  const p=ru?d.products[id]:{prefix:k?'SD':'SC',title:k?d.pair:d.personal,detail:k?d.pairDetail:d.personalDetail,
   price:amounts[k],file:'socionics-'+(k?'duo':'personal')+'-'+l+'.pdf'};
  const consent=ru?'Согласен на обработку моей электронной почты и '+(k?'двух выбранных кодов типов':'четырёх итоговых баллов')+' для оформления заказа, подготовки и отправки PDF.':d.consent;
  return [id,{...p,consent,money:base.price(l,p.price,payment.currency)}];
 }));
 const aliases=require('./aliases.json')[l];
 const profiles=d.profiles.map(p=>{
   if(!aliases[p.slug])throw Error('Missing socionics alias '+l+' '+p.slug);
   return {...p,label:p.code+' ('+aliases[p.slug]+')'};
 });
 const common={...d,profiles,products,short:short(l),method:ui[10],compare:u[3],example:eq.demo,preview:x[18],phrase:x[12],risk:x[11],diff:v[14],same:v[10],switchRoles:v[11],ask:eq.dialog,practice:eq.practice,
  reports:eq.reports,answer:eq.your,missing:eq.missing,again:ui[8],result:eq.result,next:eq.next,back:eq.back,print:eq.print+' / PDF',
  resume:h[12],single:eq.own,two:l==='de'?'Zwei mögliche Typen':v[8],flat:v[7],both:'A + B',and:' + ',a:'A',b:'B',other:ui[0],cases:eq.cases,
  payment:{...payment,title:products.socionics.title,consent:products.socionics.consent,retention:d.retention,returns:payment.returns.replaceAll('TY-','SC- / SD-')}};
 if(!ru)return {...common,explanation:d.scoring,mixed:d.middle,close:d.middle,email:d.four+' · '+d.short};
 return {...common,name:'Тест по соционике',time:'5–7 минут',types:'16 социотипов',four:'Четыре шкалы',
  lead:'Как вы обдумываете идеи, замечаете детали и договариваетесь с людьми? Узнайте, какой из 16 социотипов ближе к вашим ответам.',
  question:'Какой у меня социотип?',compare:'Сравнить два типа',method:'Как устроен тест',reports:'Отчёты в PDF',preview:'Пример PDF',
  privacy:'Ответы остаются во вкладке. Для письма и личного отчёта передаются четыре суммы, для парного — два кода типов.',
  choices:['Совсем не похоже','Скорее не похоже','По-разному','Скорее похоже','Очень похоже'],
  hint:'Насколько это похоже на вас в обычной жизни? Выберите от 1 до 5, где 1 — это совсем не похоже, а 5 — очень похоже. Если бывает по-разному, выберите 3.',
  missing:'Выберите ответ в каждом вопросе.',email:'Ваши четыре шкалы и близкие социотипы',
  single:'Ваш ближайший социотип',two:'Два близких социотипа',flat:'Смешанный профиль',mixed:'По нескольким шкалам ответы близки к середине. Начните со шкал и вспомните, в каких ситуациях меняется ваш выбор.',
  close:'По одной шкале ответы близки к середине. Сравните оба описания.',explanation:'Чем выше балл, тем ближе правый полюс.',
  middle:'Середина шкалы — от 14 до 18 баллов.',phrase:'Попробуйте сказать',risk:'Что можно упустить',cases:'Как это выглядит в жизни',diff:'Чем отличается близкий профиль',
  copy:'Скопировать ссылку на тест',copied:'Ссылка без результатов скопирована',and:' и ',both:'Оба типа',ask:'С чего начать разговор',a:'Первому участнику',b:'Второму участнику',
  same:'Даже при одинаковом типе привычки могут отличаться. Сравните, как вы поведёте себя, если в последний момент придётся отменить поездку.',
  switchRoles:'Какая деталь в ответе другого человека вас удивила? Что вы предложили бы сами?',print:'Печать или сохранение в PDF',
  scoring:'На каждую шкалу приходится восемь ситуаций. На экране у ответов номера от 1 до 5. При подсчёте им соответствуют 0, 1, 2, 3 и 4 балла. Для четырёх вопросов каждой шкалы порядок обратный. Сумма 0–13 соответствует первому полюсу, 19–32 — второму. Полоса 14–18 означает, что выраженного перевеса нет. Балл показывает положение между полюсами. По нему нельзя определить вероятность принадлежности к типу.',
  limits:'Это версия 1 самостоятельного опросника disc-test.org по мотивам типологии Аушры Аугустинавичюте. Пороги выбраны редакцией и пока не проверены на независимой выборке. Мы не определяем все функции модели А. Иррациональность здесь означает готовность менять план. Ответы зависят от ситуации и самооценки.',
  difference:'Сравнение показывает совпадающие и разные предпочтения двух выбранных типов. По нему нельзя судить о качестве отношений, здоровье или пригодности к профессии. Тест «16 типов личности» использует другие вопросы и правила. Переводить один результат в другой напрямую нельзя.',
  prompts:[['Хотите сначала подготовиться самостоятельно? Сколько времени вам нужно?','С кем вам было бы полезно обсудить первые мысли?'],['Какую деталь вам важно увидеть или проверить на месте?','Как вы представляете себе лучший исход?'],['Чьи пожелания мы ещё не учли?','По какому признаку вы предлагаете сравнить варианты?'],['Какую часть плана стоит зафиксировать сейчас?','Что вы хотели бы оставить открытым и до какого момента?']]};
}
const cache=new Map();
module.exports={short,count,get(l){if(!cache.has(l))cache.set(l,content(l));return cache.get(l)}};
