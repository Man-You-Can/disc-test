// Inside workspace. Only fictional examples live here, independent of company and order data.
const teamSample=(()=>{
  const letters=[...'DISC'];
  const defaults=[90,84,58,80];
  const average=ratings=>Math.round(ratings.reduce((a,b)=>a+b)/ratings.length);
  const assessment=(t,ratings)=>{
    const score=average(ratings),low=Math.min(...ratings),weak=ratings.indexOf(low);
    const level=t.levels[score>=90?3:score>=75?2:score>=50?1:0];
    const detail=low>=75?t.steady:weak===ratings.lastIndexOf(low)?t.factors[weak]:t.tied;
    return level+' '+detail;
  };
  function ring(t,short){
    const value=average(defaults);
    return `<div class="${short?'sm-ring':'sm-meter'}" role="meter" aria-label="${E(t.cohesion)}" aria-valuemin="1" aria-valuemax="100" aria-valuenow="${value}" style="--filled:${value}%">
      <div class="${short?'sm-tiny':'sm-result'}"><strong>${value}</strong><span dir="auto">${E(t.outOf)}</span></div></div>`;
  }
  function preview(){
    const t=dict.teamSample;
    return `<div class="sm-sample-summary">${ring(t,true)}
      <div><b>${E(t.cohesion)}</b><p>${E(assessment(t,defaults))}</p></div></div>
      ${label(t.meta)}
      ${button('ws-sample',t.open,'','sm-button sm-sample-open','file','aria-haspopup="dialog"')}
      ${note('people',dict.workspace.consent)}`;
  }
  const toggle=(id,text)=>`<button type="button" class="sm-link" aria-expanded="false" aria-controls="td-${id}">${E(text)}${chevron()}</button>`;
  const chevron=()=>icon('down',15).replace('<svg ','<svg class="sm-chevron" ');
  const letter=k=>`<b class="sm-letter" data-disc="${k}" dir="ltr">${k}</b>`;
  function member(p,i,t){
    const values=p.scores,max=Math.max(...values),key=letters[values.indexOf(max)];
    const measures=values.map((n,j)=>`<span class="sm-measure${n===max?' sm-peak':''}" data-disc="${letters[j]}" dir="ltr">
      ${letter(letters[j])}<span>${n}%</span><span class="sm-rail"><i style="--value:${n}%"></i></span></span>`).join('');
    const description=values.map((n,j)=>letters[j]+' '+n+'%').join(', ');
    return `<div class="sm-person">
      <button type="button" class="sm-open sm-grid" aria-controls="td-person-${i}" aria-expanded="false" aria-label="${E(p.name+' · '+key+' · '+p.role+' · '+description)}">
        <span class="sm-person-info"><span class="sm-avatar" data-disc="${key}" dir="ltr">${key}</span>
        <span><span class="sm-name">${E(p.name)}</span><span class="sm-role">${E(p.role)}</span></span></span>
        <span class="sm-values">${measures}</span>${chevron()}
      </button>
      <div class="sm-detail" id="td-person-${i}" hidden>
        <p>${E(p.style)}</p>
        <div class="sm-dialog"><b>${E(t.say)}</b><div class="sm-choice" role="group" aria-label="${E(t.say)}">
          <button type="button" data-talk="brief" aria-pressed="true">${E(t.brief)}</button>
          <button type="button" data-talk="dispute" aria-pressed="false">${E(t.dispute)}</button>
        </div></div>
        <blockquote class="sm-quote" aria-live="polite">${E(p.brief)}</blockquote>
      </div>
    </div>`;
  }
  function open(){
    const t=dict.teamSample;
    popup(t.title,`<div class="team-demo">
      <p class="sm-meta">${E(t.meta)}</p>
      <div class="sm-team">
        <div class="sm-team-head">
          ${ring(t,false)}
          <div><h3>${E(t.cohesion)}</h3><p class="sm-focus" aria-live="polite">${E(assessment(t,defaults))}</p></div>
          <p class="sm-suggestion">${E(t.suggestion).replace('{CD}','<b><bdi>CD</bdi></b>')}</p>
          ${toggle('criteria',t.breakdown)}
        </div>
        <div class="sm-criteria" id="td-criteria" hidden>
          <p>${E(t.formula)}</p>
          ${defaults.map((n,i)=>`<label><span>${E(t.criteria[i])}</span><b aria-hidden="true">${n}</b><input type="range" min="1" max="100" step="1" value="${n}"></label>`).join('')}
        </div>
      </div>
      <figure>
        <figcaption class="sm-caption"><h3>${E(t.profiles)}</h3>${toggle('guide',t.about)}</figcaption>
        <div class="sm-guide" id="td-guide" hidden><div>${E(t.guide)}</div>
          ${letters.map((k,i)=>`<p>${letter(k)}<span><b>${E(dict.discNames[i])}.</b> ${E(t.scales[i])}</span></p>`).join('')}
        </div>
        <div class="sm-colheads sm-grid" aria-hidden="true"><span>${E(t.person)}</span><div class="sm-values">${letters.map(letter).join('')}</div></div>
        ${t.people.map((p,i)=>member(p,i,t)).join('')}
      </figure>
      <div class="sm-friction"><h3>${E(t.conflictTitle)}</h3><p>${E(t.conflict)}</p></div>
      <div class="sm-plan">
        <h3>${E(t.planTitle)}</h3><p><b>${E(t.beforeTitle)}</b> ${E(t.before)}</p>
        <p><b>${E(t.duringTitle)}</b> ${E(t.during)}</p>
        ${toggle('separate',t.separateTitle)}<p id="td-separate" hidden>${E(t.separate)}</p>
      </div>
      ${note('lock',t.consent)}
    </div>`);
    const demo=modal.querySelector('.team-demo');
    modal.scrollTop=0;
    for(const trigger of demo.querySelectorAll('[aria-controls]')){
      const panel=demo.querySelector('#'+trigger.getAttribute('aria-controls'));
      trigger.addEventListener('click',()=>{
        panel.hidden=!panel.hidden;
        trigger.setAttribute('aria-expanded',String(!panel.hidden));
      });
    }
    demo.querySelectorAll('.sm-detail').forEach((detail,i)=>{
      const options=detail.querySelectorAll('[data-talk]');
      for(const option of options)option.addEventListener('click',()=>{
        for(const other of options)other.setAttribute('aria-pressed',String(other===option));
        detail.querySelector('blockquote').textContent=t.people[i][option.dataset.talk];
      });
    });
    const sliders=[...demo.querySelectorAll('input[type=range]')],meter=demo.querySelector('.sm-meter');
    for(const slider of sliders)slider.addEventListener('input',()=>{
      slider.previousElementSibling.textContent=slider.value;
      const ratings=sliders.map(x=>x.valueAsNumber),score=average(ratings);
      meter.querySelector('strong').textContent=score;
      meter.setAttribute('aria-valuenow',String(score));
      meter.style.setProperty('--filled',score+'%');
      const focus=demo.querySelector('.sm-focus'),summary=assessment(t,ratings);
      if(focus.textContent!==summary)focus.textContent=summary;
    });
  }
  return {preview,open};
})();
