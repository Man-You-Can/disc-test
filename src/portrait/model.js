'use strict';
// Only scale totals. No names, item responses, result links or free text in a profile.
function portraitModel(){
  const price=299000;
  const titles={disc:'DISC',bf:'Большая пятёрка',tp:'Темперамент',career:'Профориентация',at:'Тип привязанности'};
  const names={
    disc:['Доминирование','Влияние','Постоянство','Добросовестность'],
    bf:['Открытость опыту','Добросовестность','Экстраверсия','Доброжелательность','Нейротизм','Интеллект','Открытость','Трудолюбие','Организованность','Энтузиазм','Напористость','Сострадание','Вежливость','Эмоциональная изменчивость','Склонность к беспокойству'],
    tp:['Экстраверсия','Эмоциональная устойчивость'],
    career:['Практика','Исследования','Творчество','Помощь людям','Предпринимательство','Организация'],
    at:['Тревога за отношения','Избегание близости']
  };
  const keys=Object.keys(titles);
  function clean(x){
    if(!x||!keys.includes(x.kind)||!Number.isSafeInteger(x.at)||x.at<1609459200000||x.at>Date.now()+600000)return null;
    const k=x.kind,v=x.v,range=(lo,hi)=>n=>Number.isInteger(n)&&n>=lo&&n<=hi;
    if(!Array.isArray(v)||v.length!==names[k].length)return null;
    if(k==='disc'){
      if(!v.every(range(-24,24))||v.reduce((a,b)=>a+b,0)!==0||v.reduce((a,b)=>a+Math.abs(b),0)>48)return null;
    }else if(!v.every(k==='career'?range(0,20):k==='at'?range(100,500):range(1,99)))return null;
    return {kind:k,at:x.at,v:v.slice()};
  }
  function combine(rows){
    const p={};
    for(const row of rows){
      const x=clean(row);
      if(x&&(!p[x.kind]||p[x.kind].at<x.at))p[x.kind]=x;
    }
    // Temperament describes two of the five traits. Never count them twice as evidence.
    if(p.bf)p.tp={kind:'tp',at:p.bf.at,v:[p.bf.v[2],100-p.bf.v[4]],derived:true};
    return p;
  }
  const rank=v=>v.map((_,i)=>i).sort((a,b)=>v[b]-v[a]);
  const level=n=>n<=35?'ниже среднего':n>=65?'выше среднего':'в среднем диапазоне';
  const band=n=>n<250?'низкий':n>350?'высокий':'средний';
  function summary(x){
    const v=x.v,n=names[x.kind],[i,j]=rank(v);
    if(x.kind==='disc'){
      if(v[i]<=2||v[i]===v[j])return 'Смешанный стиль без явного лидера';
      return 'DISC'[i]+(v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'')+' · '+n[i];
    }
    if(x.kind==='bf')return n[i<5?i:rank(v.slice(0,5))[0]]+' · '+level(Math.max(...v.slice(0,5)));
    if(x.kind==='career')return Math.min(...v)===v[i]?'Интересы выражены одинаково':v[i]<=10?'Пока нет ярко выраженного интереса':n.filter((_,k)=>v[k]===v[i]).join(' и ');
    if(x.kind==='at')return 'Тревога и избегание · '+v.map(z=>(z/100).toFixed(2).replace('.',',')).join(' и ')+' из 5';
    return 'Общительность '+level(v[0])+', устойчивость '+level(v[1]);
  }
  const routes=[
    ['Как я веду переговоры','disc','bf'],['Какие задачи меня увлекают','career','bf'],
    ['Как я говорю о близости','at','bf'],['Что меняется под нагрузкой','disc','tp'],
    ['Как я работаю в команде','disc','career']
  ];
  function hint(p,i){
    if(!routes[i].slice(1).every(k=>p[k]))return '';
    const b=p.bf?.v,d=p.disc?.v,a=p.at?.v;
    if(i===0){
      const sociable=d[1]>2&&b[9]>=65;
      if(sociable&&b[10]<=35)return 'В DISC заметен стиль I, а энтузиазм выражен сильнее напористости. Вам может быть легче установить контакт, чем назвать цену. Запишите минимально приемлемые условия до встречи.';
      const lead=summary(p.disc);
      return lead+'. Напористость '+level(b[10])+'. '+(b[10]>=65?'Перед тем как предложить свой вариант, спросите, что для собеседника важнее всего.':d[2]>2?'Если хочется согласиться ради спокойствия, попросите время сверить сроки.':'Сначала назовите одно важное для вас условие, затем предложите варианты.');
    }
    if(i===1)return summary(p.career)+'. '+(b[8]>=65?'Сравните две задачи из интересующей области по чёткости требований. Как меняется ваше желание начать, когда есть план?':'Выберите короткую пробу в этой области. Отметьте, что помогло начать работу без подробного плана.');
    if(i===2)return (a[0]>350?'Ожидание ответа может вызывать тревогу. ':a[1]>350?'В непростом разговоре может понадобиться дистанция. ':'Вспомните, как вы просили о поддержке. ')+(b[10]<=35?'Начните с одной конкретной просьбы, которую легко произнести.':'Сформулируйте просьбу и уточните, что сейчас удобно другому человеку.');
    if(i===3)return (d[0]>2?'Привычное стремление решить вопрос сразу':'Ваш привычный способ договариваться')+(p.tp.v[1]<=35?' под нагрузкой стоит проверить паузой. Отложите ответ на десять минут и сравните обе версии.':' можно проверить на срочной задаче. Уточните у коллеги, совпадает ли ваше ощущение срочности.');
    return summary(p.career)+'. '+(d[1]>2?'Попробуйте представить идею команде и отдельно оцените, понравилась ли сама работа.':'Возьмите в проекте одну задачу из близкой вам области. Уточните, какой результат от вас ждут.');
  }
  return {price,titles,keys,names,clean,combine,summary,level,band,routes,hint,rank};
}
if(typeof module!=='undefined')module.exports=portraitModel;
