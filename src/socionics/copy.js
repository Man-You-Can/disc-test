'use strict';
const base=require('../types').shared;
const read=l=>require('./lang/'+l+'.json');
const count=l=>l==='ru'?'32 вопроса':read(l).count;
const short=l=>l==='ru'?'Соционика':read(l).short;
function content(l){
 const {ui,extra:x,end:h}=base.read(l),labels=require('./labels.json')[l];
 const {u,v}=require('../enneagram/lang/'+l+'.json');
 const ru=l==='ru',d=ru?require('./content'):read(l);
 const amounts=ru?[d.products.socionics.price,d.products.socduo.price]:d.amounts;
 const payment=base.product(l,amounts[0]);
 if(ru)payment.once='Разовый платёж {price} без подписки.';
 const products=Object.fromEntries(['socionics','socduo'].map((id,k)=>{
  const p=ru?d.products[id]:{prefix:k?'SD':'SC',title:k?d.pair:d.personal,detail:k?d.pairDetail:d.personalDetail,
   price:amounts[k],file:'socionics-'+(k?'duo':'personal')+'-'+l+'.pdf'};
  const consent=ru?require('./wording.json').ru.consents[k]:d.consent;
  return [id,{...p,consent,money:base.price(l,p.price,payment.currency)}];
 }));
 const view=require('./ui/'+l+'.json');
 const aliases=require('./aliases.json')[l];
 const profiles=d.profiles.map(p=>{
   if(!aliases[p.slug])throw Error('Missing socionics alias '+l+' '+p.slug);
   return {...p,alias:aliases[p.slug],label:p.code+' ('+aliases[p.slug]+')'};
 });
 const common={...d,view,profiles,products,short:short(l),method:ui[10],compare:u[3],example:labels.demo,preview:x[18],phrase:x[12],risk:x[11],diff:v[14],same:v[10],switchRoles:v[11],ask:labels.dialog,practice:labels.practice,
  reports:labels.reports,answer:labels.your,missing:labels.missing,again:ui[8],result:labels.result,next:labels.next,back:labels.back,print:labels.print+' / PDF',
  resume:h[12],both:'A + B',and:' + ',a:'A',b:'B',other:ui[0],cases:labels.cases,
  payment:{...payment,title:products.socionics.title,consent:products.socionics.consent,retention:d.retention,returns:payment.returns.replaceAll('TY-','SC- / SD-')}};
 if(!ru)return {...common,explanation:d.scoring+' '+d.middle,email:view.email};
 return {...common,name:'Тест по соционике',time:'5–7 минут',types:'16 социотипов',four:'Четыре шкалы',
  lead:'Как вы обдумываете идеи, принимаете решения и договариваетесь с другими? Узнайте, какой из 16 социотипов лучше всего соответствует вашим ответам.',
  question:'Какой у меня социотип?',compare:'Сравнить два типа',method:'Как устроен тест',reports:'Отчёты в PDF',preview:'Пример PDF',
  privacy:'Ответы на отдельные вопросы остаются в этой вкладке. Для отправки краткого результата и для заказа личного отчёта мы получаем ваш адрес электронной почты, баллы по четырём шкалам и социотип. Для парного отчёта нужны адрес электронной почты и коды двух выбранных типов.',
  choices:['Совсем не похоже на меня','Скорее не похоже на меня','Зависит от ситуации','Скорее похоже на меня','Очень похоже на меня'],
  hint:'Насколько каждое утверждение описывает ваше обычное поведение? Выберите число от 1 («совсем не похоже на меня») до 5 («очень похоже на меня»). Если всё зависит от ситуации, выберите 3.',
  missing:'Выберите ответ в каждом вопросе.',email:view.email,
  explanation:'От 0 до 15 баллов — предпочтение в пользу первого полюса шкалы, от 17 до 32 — в пользу второго.',
  middle:view.middle,phrase:'Попробуйте сказать',risk:'Что можно упустить',cases:'Как это выглядит в жизни',diff:'Чем отличается близкий профиль',
  copy:'Скопировать ссылку на тест',copied:'Ссылка без результатов скопирована',and:' и ',both:'Оба типа',ask:'С чего начать разговор',a:'Первому участнику',b:'Второму участнику',
  same:'Даже при одинаковом типе привычки могут отличаться. Сравните, как вы поведёте себя, если в последний момент придётся отменить поездку.',
  switchRoles:'Какая деталь в ответе другого человека вас удивила? Что вы предложили бы сами?',print:'Печать или сохранение в PDF',
  scoring:'На каждой шкале восемь утверждений. Для четырёх из них за ответы от 1 до 5 начисляется от 0 до 4 баллов, для остальных четырёх — в обратном порядке. Сумма от 0 до 15 указывает на первый полюс шкалы, от 17 до 32 — на второй. Баллы показывают, к какому полюсу вы ближе. Они не выражают вероятность принадлежности к типу.',
  limits:'Это первая версия опросника disc-test.org по мотивам типологии Аушры Аугустинавичюте. Пороговые значения выбрала редакция. Пока их не проверяли на независимой выборке. Опросник не охватывает все функции модели А. Под иррациональностью здесь понимается готовность менять планы. Ответы зависят от ситуации и от того, как вы себя воспринимаете.',
  difference:'Сравнение показывает, в чём сходятся и расходятся предпочтения двух социотипов. По результатам нельзя судить о качестве отношений, здоровье или профессиональной пригодности. В тесте «16 типов личности» другие вопросы и правила подсчёта, поэтому прямого соответствия между результатами двух тестов нет.',
  prompts:[['Хотите сначала подготовиться самостоятельно? Сколько времени вам нужно?','С кем вам было бы полезно обсудить первые мысли?'],['Какую деталь вам важно увидеть или проверить на месте?','Как вы представляете себе лучший исход?'],['Чьи пожелания мы ещё не учли?','По какому признаку вы предлагаете сравнить варианты?'],['О чём нам стоит договориться уже сейчас?','Что можно решить позже и сколько у нас на это времени?']]};
}
function localized(l){
 const d=content(l),copy=require('./wording.json')[l];
 return {...d,...copy.extra,payment:{...d.payment,...copy.payment}};
}
const cache=new Map();
module.exports={short,count,get(l){if(!cache.has(l))cache.set(l,localized(l));return cache.get(l)}};
