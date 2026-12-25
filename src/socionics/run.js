'use strict';
function startSocionics(data){
 const {profiles,axes,note,items}=data, $=id=>document.getElementById('sc-'+id);
 const track=name=>window.discTrack?.('socionics-'+name),pay=socCheckout(data,track);
 const stage=$('stage'),store='disc.socionics.v1',answersText=['Совсем не похоже','Скорее не похоже','По-разному','Скорее похоже','Очень похоже'];
 const focus=node=>{node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'start'})};
 const encode=list=>list.map(n=>String(n).padStart(2,'0')).join('');
 const clearPair=()=>{$('socduo').hidden=true;$('comparison').replaceChildren()};
 let step=0,answers=Array(32).fill(null);
 function save(){try{sessionStorage.setItem(store,JSON.stringify({step,answers}))}catch{}}
 function render(){
   $('intro').hidden=$('more').hidden=$('socionics').hidden=true;
   stage.hidden=false;
   stage.innerHTML='<div class="sc-heading"><strong>Шаг '+(step+1)+' из 8</strong><button class="sc-text" id="sc-stop">Вернуться к описанию</button></div>'+
    '<progress aria-label="Отвечено" max="32" value="'+answers.filter(a=>a!=null).length+'"></progress>'+
    '<p>Насколько это похоже на вас в обычной жизни? Выберите от 1 до 5. Если бывает по-разному, выберите 3.</p><form novalidate>'+
    items.slice(step*4,step*4+4).map((q,i)=>{
      const k=step*4+i;
      return '<fieldset><legend>'+(k+1)+'. '+q[2]+'</legend><div class="sc-choices">'+answersText.map((t,v)=>'<label><input type="radio" name="q'+k+'" aria-label="'+(v+1)+' — '+t+'" value="'+v+'" required '+(answers[k]===v?'checked':'')+'><span>'+(v+1)+'</span></label>').join('')+
       '</div><div class="sc-label"><span>Совсем не похоже</span><span>Очень похоже</span></div></fieldset>';
    }).join('')+'<div role="alert"></div><div class="sc-controls"><button class="btn" type="submit">'+(step===7?'Узнать результат':'Дальше')+'</button>'+(step?'<button class="sc-text" id="sc-back" type="button">Назад</button>':'')+'</div></form>';
   const form=stage.querySelector('form');
   $('stop').onclick=()=>{document.querySelector('#reports a[href="#sc-personal"]').textContent='К тесту →';$('intro').hidden=$('more').hidden=$('resume').hidden=false;stage.hidden=true;focus($('intro'))};
   if(step)$('back').onclick=()=>{step--;save();render()};
   form.onchange=e=>{answers[+e.target.name.slice(1)]=+e.target.value;stage.querySelector('progress').value=answers.filter(a=>a!=null).length;save()};
   form.onsubmit=e=>{
     e.preventDefault();
     const missing=Array.from(form.querySelectorAll('fieldset')).find(row=>!row.querySelector('input:checked'));
     if(missing){form.querySelector('[role=alert]').textContent='Выберите ответ в каждом вопросе.';missing.querySelector('input').focus();missing.scrollIntoView({block:'center'});return}
     step++;save();
     if(step<8)return render();
     const scores=evaluateSocionics(items,answers),show=()=>result(scores,true);
     window.testActivity?.('finish');
     track('complete');
     if(!window.resultEmailStep?.('socionics',scores,show,'Ваши четыре шкалы и близкие социотипы'))show();
   };
   focus(stage);
 }
 function start(){step=0;answers.fill(null);clearPair();save();window.testActivity?.('start');track('start');render()}
 function result(scores,scroll){
   const {sides,ids}=classifySocionics(scores);
   $('intro').hidden=true;stage.hidden=$('more').hidden=false;
   const title=ids.length===1?'Ваш ближайший социотип':ids.length?'Два близких социотипа':'Смешанный профиль';
   stage.innerHTML='<div class="sc-print"><div class="eyebrow">Соционика · DISC Test · Бесплатный результат</div><h1>'+title+'</h1>'+
    (ids.length!==1?'<p>По '+(ids.length?'одной шкале ответы близки к середине. Сравните оба описания.':'нескольким шкалам ответы близки к середине. Начните со шкал и вспомните, в каких ситуациях меняется ваш выбор.')+'</p>':'')+
    ids.map(i=>{const p=profiles[i];return '<section class="sc-box sc-tint"><h2>'+p.code+' · '+p.name+'</h2><p>'+p.about+'</p><p>'+p.example+'</p><p><strong>Попробуйте сказать</strong><br>«'+p.phrase+'»</p><a href="types/'+p.slug+'/">Подробнее о типе '+p.code+' →</a></section>'}).join('')+
    '<h2>Четыре шкалы</h2><p>Чем выше балл, тем ближе правый полюс. Середина шкалы — от 14 до 18 баллов.</p>'+
    axes.map((a,i)=>'<div class="sc-axis"><div class="sc-heading"><strong>'+a.title+'</strong><span>'+scores[i]+' из 32</span></div><div class="sc-scale"><i style="left:'+scores[i]*100/32+'%"></i></div><div class="sc-label"><span>'+a.left+'</span><span>'+a.right+'</span></div><p>'+a.notes[sides[i]??2]+'</p></div>').join('')+
    '<p class="sc-fine">'+note+'</p></div><p><a href="method/">Как считаются баллы</a> · <a href="types/">Все типы</a></p>'+
    '<div class="sc-controls"><a class="btn" href="#compare">Сравнить два типа</a><button class="sc-text" id="sc-print">Печать или сохранение в PDF</button><button class="sc-text" id="sc-again">Пройти заново</button></div>';
   $('again').onclick=start;$('print').onclick=()=>window.print();
   if(ids.length===1)$('first').value=ids[0];
   clearPair();pay.show('socionics','SC1.'+encode(scores));
   document.querySelector('#reports a[href="#sc-personal"]').textContent='К личному отчёту →';
   if(scroll)focus(stage);
 }
 $('first').onchange=$('second').onchange=clearPair;
 $('compare').onclick=()=>{
   const ids=[+$('first').value,+$('second').value], [a,b]=ids.map(i=>profiles[i]),[x,y]=ids.map(pairSides);
   const match=x.map((v,i)=>v===y[i]),i=match.includes(false)?match.indexOf(false):3;
   const prompts=[
     ['Хотите сначала подготовиться самостоятельно? Сколько времени вам нужно?','С кем вам было бы полезно обсудить первые мысли?'],
     ['Какую деталь вам важно увидеть или проверить на месте?','Как вы представляете себе лучший исход?'],
     ['Чьи пожелания мы ещё не учли?','По какому признаку вы предлагаете сравнить варианты?'],
     ['Какую часть плана стоит зафиксировать сейчас?','Что вы хотели бы оставить открытым и до какого момента?']
   ];
   const what=(k,v)=>v?axes[k].right:axes[k].left;
   $('comparison').innerHTML='<section class="sc-box sc-tint"><h3>'+a.code+' и '+b.code+'</h3>'+
    axes.map((axis,k)=>'<p><strong>'+axis.title+'</strong><br>'+(match[k]?'Оба типа · '+what(k,x[k]).toLowerCase():a.code+' · '+what(k,x[k]).toLowerCase()+'<br>'+b.code+' · '+what(k,y[k]).toLowerCase())+'</p>').join('')+
    '<h3>С чего начать разговор</h3><p>'+(ids[0]===ids[1]?'Даже при одинаковом типе привычки могут отличаться. Сравните, как вы поведёте себя, если в последний момент придётся отменить поездку.':axes[i].ask)+'</p>'+
    '<p><b>Первому участнику</b><br>'+prompts[i][x[i]]+'</p><p><b>Второму участнику</b><br>'+(ids[0]===ids[1]?'Какая деталь в ответе другого человека вас удивила? Что вы предложили бы сами?':prompts[i][y[i]])+'</p>'+
    '<p class="sc-fine">Совпадение или различие шкал не предсказывает успех отношений.</p></section>';
   pay.show('socduo','SD1.'+encode(ids));track('compare');focus($('comparison'));
 };
 $('start').onclick=start;$('resume').onclick=render;
 const link=document.createElement('button');link.className='sc-text';link.textContent='Скопировать ссылку на тест';
 link.onclick=async()=>{const url=location.origin+location.pathname;try{await navigator.clipboard.writeText(url);link.textContent='Ссылка без результатов скопирована'}catch{link.textContent=url}};
 $('compare').after(' ',link);
 try{
   const s=JSON.parse(sessionStorage.getItem(store));
   if(s&&Number.isInteger(s.step)&&s.step>=0&&s.step<=8&&s.answers.length===32&&s.answers.every((v,k)=>(k>=4*s.step&&v===null)||(Number.isInteger(v)&&v>=0&&v<=4))){
     step=s.step;answers=s.answers;
     if(step===8)result(evaluateSocionics(items,answers),false);
     else $('resume').hidden=false;
   }
 }catch{}
 if(pay.returned)focus($('order'));
 document.querySelectorAll('#reports a[href="#sc-personal"]').forEach(a=>a.onclick=e=>{
   if(!$('socionics').hidden){e.preventDefault();focus($('socionics'))}
 });
}
