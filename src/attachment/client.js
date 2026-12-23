function startAttachment(root,model,content){
  const {questions,profiles,reflections,examples}=content;
  const labels=['Совсем не похоже','Скорее не похоже','Отчасти похоже','Скорее похоже','Очень похоже','Не могу оценить'];
  const names={anxiety:'Тревога за отношения',avoidance:'Избегание близости'};
  const corners={LL:'Надёжный',HL:'Тревожный',HH:'Тревожно-избегающий',LH:'Избегающий'};
  const mapOrder=['HL','HM','HH','ML','MM','MH','LL','LM','LH'];
  const answers=Array(model.size).fill(undefined);
  const el=id=>root.querySelector('#'+id);
  const fmt=n=>n.toFixed(2).replace('.',',');
  const indexOfProfile=id=>Object.keys(profiles).indexOf(id)+1;
  let page=0,scene=0,demo='HL',returnTo=null,reviewing=false,example=false;
  const displayedAnswers=()=>example?examples[demo]:answers;
  const action=(act,text,css='plain')=>`<button type="button" class="${css}" data-action="${act}">${text}</button>`;
  function frame(html,link,focus=true){
    root.innerHTML=`<header><div class="brand">${content.logo}Тест DISC</div>${link||''}</header>
      <main tabindex="-1">${html}</main>
      <footer>Пробная версия для взрослых · Ответы остаются в открытой вкладке и исчезнут при перезагрузке.</footer>`;
    if(focus) root.querySelector('main').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function home(focus=true){
    reviewing=false;
    frame(`<section class="paper hero"><div class="pitch">
      <div class="kicker">Близкие отношения</div>
      <h1>Какой у меня тип привязанности?</h1>
      <p class="lead">Что с вами происходит, когда партнёр берёт паузу после ссоры или неожиданно говорит о своих чувствах?</p>
      <div class="facts">12 ситуаций <i></i> 24 ответа <i></i> 3–5 минут</div>
      <div class="row">${action('start',(answers.some(v=>v!==undefined)?'Продолжить':'Начать тест')+' <span aria-hidden="true">→</span>','primary')}${action('gallery','Посмотреть 9 профилей','secondary')}</div>
    </div><figure>${content.birds}</figure></section>
    <div class="about">
     <section><h2>О ком подумать</h2><p>Выберите одного партнёра и один период ваших отношений. Можно вспомнить прошлые отношения. Без опыта отношений лучше начать с примеров профилей.</p></section>
     <section><h2>Как отвечать</h2><p>Оцените обе реакции по отдельности. Они могут быть одинаково близки вам. Отвечайте так, как бывает в жизни. Если трудно ответить, выберите «Не могу оценить».</p></section>
     <section><h2>Что вы узнаете</h2><p>Вы увидите свою точку на карте, разбор ответов и примеры фраз для разговора. Результат предназначен для самонаблюдения. Методика ещё не прошла проверку.</p></section>
    </div>`,'<span class="sub">Пилот · 18+</span>',focus);
  }
  function item(n,text){
    const value=answers[n];
    const radio=j=>`<label class="${j===5?'skip':''}"><input type="radio" aria-label="${j===5?labels[j]:(j+1)+' — '+labels[j]}" name="r${n}" data-item="${n}" value="${j+1}" ${value===(j===5?null:j+1)?'checked':''}>
      <span>${j===5?labels[j]:'<b>'+(j+1)+'</b><small>'+labels[j]+'</small>'}</span></label>`;
    return `<fieldset><legend>${text}</legend><div class="options">${labels.slice(0,5).map((_,j)=>radio(j)).join('')}
      <div aria-hidden="true" class="compact"><span>Совсем не похоже</span><span>Очень похоже</span></div>${radio(5)}</div></fieldset>`;
  }
  function question(i){
    page=i;
    const q=questions[i];
    frame(`<section class="paper quiz">
      <div class="row between"><div class="kicker">Ситуация ${i+1} из 12</div><span class="sub" id="count"></span></div>
      <div class="progress" aria-hidden="true">${questions.map((_,j)=>`<i class="${j===page?'current':answers[2*j]!==undefined&&answers[2*j+1]!==undefined?'done':''}"></i>`).join('')}</div>
      <h1>${q.title}</h1><p class="lead">${q.scene}</p>
      <p class="instruction">Насколько каждая реакция похожа на вашу?</p>
      ${q.items.map((text,j)=>item(2*i+j,text)).join('')}
      <div class="row between nav">${action('back','← Назад')}${action('next',i===11?'К результату →':'Дальше →','primary')}</div>
    </section>`,action('review','Все ответы'));
    sync();
  }
  function sync(){
    el('count').textContent=answers.filter(v=>v!==undefined).length+' из 24';
    root.querySelector('[data-action=next]').disabled=answers[2*page]===undefined || answers[2*page+1]===undefined;
  }
  function review(){
    const r=model.score(answers);
    const reason={
      pending:'Остались вопросы без ответа. Если вы не знаете, как поступили бы, можно выбрать «Не могу оценить».',
      uniform:'На всех оценённых утверждениях выбран один вариант. Проверьте, пожалуйста, оба ответа в каждой ситуации. По одинаковым ответам мы не определяем стиль.',
      missing:'Для каждой шкалы нужно хотя бы 10 оценок из 12. Мы отметили ситуации, где оценок пока не хватает. Если оценить их трудно, можно закончить без результата.',
      ok:'Вы можете изменить любой ответ. Для расчёта будут использованы только числовые оценки.'
    }[r.status];
    frame(`<section class="paper review"><h1>Ваши ответы</h1><p>${reason}</p>
     <div class="list">${questions.map((q,i)=>{
      const marks=[2*i,2*i+1].map(n=>`<span class="badge ${r.review?.includes(n)?'warn':''}">${answers[n]===undefined?'…':answers[n]===null?'—':answers[n]}</span>`).join('');
      return `<button type="button" data-page="${i}"><strong>${i+1}. ${q.title}</strong>${marks} <span aria-hidden="true">→</span></button>`;
     }).join('')}</div>
     <p class="sub">«…» — ответа пока нет. «—» — не получается оценить.</p>
     <div class="row between nav">${action('end','Начать заново')}${r.status==='ok'?action('finish','К результату →','primary'):action('continue','К вопросам →','primary')}</div>
     </section>`,action('continue','Вернуться к вопросам'));
  }
  function map(r){
    const x=r.avoidance.index,y=r.anxiety.index;
    const label='Тревога за отношения '+Math.round(y)+' из 100, избегание близости '+Math.round(x)+' из 100.';
    const grid=mapOrder.map(id=>{
      const active=r.profile===id;
      const title=corners[id]||'';
      const cell=reviewing?'button':'div';
      const attrs=reviewing?`type="button" aria-label="${indexOfProfile(id)}. ${profiles[id].title}" data-profile="${id}" aria-pressed="${active}"`:'';
      const top=active&&!reviewing&&((id[0]==='H'&&y<81.25)||(id[0]==='L'&&y<18.75));
      return `<${cell} ${attrs} class="zone z${id} ${active?'active':''} ${top?'upper':''}">${reviewing?'<b>'+indexOfProfile(id)+'</b>':''}${title?'<small>'+title+'</small>':''}</${cell}>`;
    }).join('');
    return `<div class="maphead"><h2>${reviewing?'Карта профилей':'Ваша точка на карте'}</h2></div>
     <div class="axis"><span>↑ Тревога</span><span>Выше</span></div>
     <div class="map ${reviewing?'choose':''}" role="${reviewing?'group':'img'}" aria-label="${reviewing?'Выберите пример профиля':label}">
       ${grid}${reviewing?'':`<i class="point" style="left:${x}%;bottom:${y}%"></i>`}
     </div>
     <div class="axis"><span>Ниже</span><span>Избегание близости →</span></div>
     ${reviewing?'<p class="hint">Выберите номер на карте. Для каждого профиля есть пример заполненного теста.</p>':''}
     ${['anxiety','avoidance'].map(axis=>{
       const a=r[axis];
       return `<div class="metric ${axis}">
        <div class="row between"><strong>${names[axis]}</strong><b>${Math.round(a.index)} <small>из 100</small></b></div>
        <div class="track"><i style="width:${a.index}%"></i></div>
        <div class="sub">Среднее ${fmt(a.mean)} из 5${a.n?' · Оценено '+a.n+' из 12':''}</div>
       </div>`;
     }).join('')}`;
  }
  function profile(r){
    const p=profiles[r.profile],step=indexOfProfile(r.profile);
    const near=!reviewing&&[r.anxiety,r.avoidance].some(a=>[2.5,3.5].some(t=>Math.abs(a.sum-t*a.n)<=1));
    return `<div class="kicker">${reviewing?'Пример '+step+' из 9':example?'Пример · вымышленные ответы':'По вашим ответам'}</div>
     <h1>${p.title}</h1>
     <p class="lead">${p.summary}</p>
     ${near?'<p class="boundary">Один из баллов близок к границе зон. Небольшое изменение ответов может повлиять на название профиля.</p>':''}
     <h3>Как это может выглядеть</h3><p>${p.example}</p>
     <h3>Что попробовать</h3><p>${p.practice}</p>
     <blockquote>«${p.phrase}»</blockquote>
     ${reviewing?'<div class="row between nav">'+action('prev-profile','← Назад')+action('next-profile','Следующий профиль →','secondary')+'</div>':''}`;
  }
  function updateDemo(id){
    demo=id;
    const r=model.score(examples[demo]),focused=document.activeElement?.dataset;
    const key=focused?.profile?'[data-profile="'+id+'"]':focused?.action?'[data-action="'+focused.action+'"]':'';
    el('chart').innerHTML=map(r);
    el('reading').innerHTML=profile(r);
    if(key)root.querySelector(key)?.focus({preventScroll:true});
    if(focused?.action)el('reading').scrollIntoView({block:'nearest'});
  }
  function insight(i){
    const q=questions[i],f=reflections[i],pair=displayedAnswers().slice(2*i,2*i+2);
    // Interpret agreement with the actual wording, not the reverse-coded score.
    const kind=pair.includes(null)?'reflect':pair[0]>=4?(pair[1]>=4?'both':'one'):pair[1]>=4?'two':'reflect';
    return `<h3>${q.title}</h3><p>${q.scene}</p>
     <div class="given">${pair.map((v,j)=>`<div><span>${q.items[j]}</span><strong>${v===null?labels[5]:v+' · '+labels[v-1]}</strong></div>`).join('')}</div>
     <p>${f[kind]}</p>${kind==='reflect'?'':`<blockquote><strong>Возможное начало разговора</strong>«${f.phrase}»</blockquote>`}`;
  }
  function result(gallery=false,focus=true,sample=false){
    reviewing=gallery;
    example=sample;
    const r=model.score(gallery?examples[demo]:displayedAnswers());
    if(!gallery&&r.status!=='ok')return review();
    if(!gallery)scene=model.highlight(displayedAnswers());
    const back=example?action('close-example','← К карте профилей'):gallery?(returnTo==='result'?action('return','← Мой результат'):action('home','Пройти тест →','secondary')):action('review','Изменить ответы');
    frame(`<div class="result">
      <section id="chart" class="paper">${map(r)}</section>
      <section id="reading" class="paper" aria-live="polite">${profile(r)}</section></div>
      ${gallery?'':`<section class="paper reflection">
        <div class="row between"><h2>${example?'Ситуации из примера':'Ваши ситуации'}</h2><select aria-label="Выберите ситуацию" id="scene">
          ${questions.map((q,i)=>`<option value="${i}" ${scene===i?'selected':''}>${i+1}. ${q.title}</option>`).join('')}
        </select></div>
        <div id="insight" aria-live="polite">${insight(scene)}</div></section>`}
      <section class="paper method">
        <h2>Как читать результат</h2>
        <p>Карта описывает ваши ответы об одних отношениях. По ним нельзя судить о чувствах партнёра или совместимости пары. Это пробный опросник для самонаблюдения. Шкалы и границы зон ещё не проверены на участниках.</p>
        <details><summary>Как устроена карта и откуда берутся баллы</summary>
          <p>Выше на карте — больше опасений, что партнёр отдалится. Правее — сильнее желание сохранить эмоциональную дистанцию. Ближе к центру ответы могут быть как умеренными, так и разными в разных ситуациях.</p>
          <p>В каждой шкале 12 утверждений. У шести из них ответ пересчитывается в обратном порядке. Например, 5 даёт 1, а 2 даёт 4. Мы берём среднее по оценённым пунктам. «Не могу оценить» пропускаем. Для результата нужно хотя бы 10 оценок на каждой шкале.</p>
          <p>Среднее от 2,50 до 3,50 включительно попадает в середину. По краям карты указаны четыре ориентира. Условные границы нужны для описания ответов, они не определяют постоянный тип человека.</p>
          <p>Чтобы получить индекс, вычитаем из среднего 1 и умножаем на 25. Индекс показывает положение на шкале. Он не говорит о том, сколько людей отвечают так же.</p>
        </details>
      </section>
      <div class="row between last">${example?back:gallery?back+action('sample','Показать ответы для этого профиля','primary'):action('end','Начать заново')+action('gallery','Все 9 профилей','secondary')}</div>`,back,focus);
  }
  root.addEventListener('change',e=>{
    if(e.target.matches('input[data-item]')){
      const n=Number(e.target.dataset.item),v=Number(e.target.value);
      answers[n]=v===6?null:v;
      sync();
    }
    if(e.target.id==='scene'){
      scene=Number(e.target.value);
      el('insight').innerHTML=insight(scene);
    }
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.page!==undefined)return question(Number(b.dataset.page));
    if(b.dataset.profile)return updateDemo(b.dataset.profile);
    switch(b.dataset.action){
      case 'start':question(0);break;
      case 'next':page===11?result():question(page+1);break;
      case 'back':page===0?home():question(page-1);break;
      case 'review':review();break;
      case 'finish':case 'return':result();break;
      case 'continue':{
        const target=model.score(answers).review?.[0];
        question(target===undefined?page:Math.floor(target/2));break;
      }
      case 'gallery':
        returnTo=el('reading')?'result':null;
        if(returnTo)demo=model.score(answers).profile;
        result(true);break;
      case 'home':home();break;
      case 'sample':result(false,true,true);break;
      case 'close-example':result(true);break;
      case 'prev-profile':case 'next-profile':{
        const ids=Object.keys(profiles),shift=b.dataset.action==='prev-profile'?-1:1;
        updateDemo(ids[(ids.indexOf(demo)+shift+ids.length)%ids.length]);break;
      }
      case 'end':
        if(window.confirm('Очистить все ответы и начать заново?')){
          answers.fill(undefined);returnTo=null;page=0;home();
        }break;
    }
  });
  if(content.review)result(true,false);else home(false);
}
