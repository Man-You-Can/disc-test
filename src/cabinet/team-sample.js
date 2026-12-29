'use strict';
// The workshop renders at build time. The cabinet renders on each product or
// language change. Both use the same fictional data and delegated controls.
function teamSample(lang){
  const sample=require('../locales/cabinet/team-sample/'+lang+'.json');
  const check=(item,model)=>{
    if(typeof model==='string')return typeof item==='string'&&item.trim()&&!/@\d/.test(item);
    return item&&typeof item==='object'&&Array.isArray(item)===Array.isArray(model)&&
      Object.keys(item).length===Object.keys(model).length&&Object.keys(model).every(k=>check(item[k],model[k]));
  };
  if(!check(sample,require('../locales/cabinet/team-sample/ru.json'))||
      (lang!=='ru'&&!sample.suggestion.includes('{CD}'))||new Set(sample.people.map(p=>p.name)).size!==5||
      sample.people.some(p=>!sample.conflict.includes(p.name)||!(sample.before+sample.during).includes(p.name)))
    throw Error('Incomplete DISC team sample '+lang);
  const example=lang==='ru'?require('./team-example-ru'):null;
  const scores=example?.scores||require('./team-scores.json');
  return {...sample,extra:example?.more,files:example?.links,people:sample.people.map((person,i)=>({...person,scores:scores[i]}))};
}

function assess(t,ratings){
  const score=Math.round(ratings.reduce((a,b)=>a+b)/ratings.length);
  const low=Math.min(...ratings),weak=ratings.indexOf(low);
  const level=t.levels[score>=90?3:score>=75?2:score>=50?1:0];
  const detail=low>=75?t.steady:weak===ratings.lastIndexOf(low)?t.factors[weak]:t.tied;
  return {score,summary:level+' '+detail};
}

function render(t,discNames,E){
  const letters=[...'DISC'],defaults=[90,84,58,80];
  const {score,summary}=assess(t,defaults);
  const {levels,factors,steady,tied}=t;
  const svg=path=>`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const chevron=()=>svg('m6 9 6 6 6-6');
  const toggle=(id,text)=>`<button type="button" class="sm-link" aria-expanded="false" aria-controls="td-${id}">${E(text)}${chevron()}</button>`;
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
        <div class="sm-dialog"><b>${E(t.say)}</b><div class="sm-talk" role="group" aria-label="${E(t.say)}">
          <button type="button" data-talk="brief" data-quote="${E(p.brief)}" aria-pressed="true">${E(t.brief)}</button>
          <button type="button" data-talk="dispute" data-quote="${E(p.dispute)}" aria-pressed="false">${E(t.dispute)}</button>
        </div></div>
        <blockquote class="sm-quote" aria-live="polite">${E(p.brief)}</blockquote>
      </div>
    </div>`;
  }
  return `<div class="team-demo" role="region" aria-label="${E(t.title)}">
    <div class="sm-roster">
      <p class="sm-meta">${E(t.meta)}</p>
      ${t.files||''}<div class="sm-team" data-feedback="${E(JSON.stringify({levels,factors,steady,tied}))}">
        <div class="sm-team-head">
          <div class="sm-meter" role="meter" aria-label="${E(t.cohesion)}" aria-valuemin="1" aria-valuemax="100" aria-valuenow="${score}" style="--filled:${score}%">
            <div class="sm-result"><strong>${score}</strong><span dir="auto">${E(t.outOf)}</span></div>
          </div>
          <div><h3>${E(t.cohesion)}</h3><p class="sm-focus" aria-live="polite">${E(summary)}</p></div>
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
          ${letters.map((k,i)=>`<p>${letter(k)}<span><b>${E(discNames[i])}.</b> ${E(t.scales[i])}</span></p>`).join('')}
        </div>
        <div class="sm-colheads sm-grid" aria-hidden="true"><span>${E(t.person)}</span><div class="sm-values">${letters.map(letter).join('')}</div></div>
        ${t.people.map((p,i)=>member(p,i,t)).join('')}
      </figure>
    </div>
    <div class="sm-analysis">
      <div class="sm-friction"><h3>${E(t.conflictTitle)}</h3><p>${E(t.conflict)}</p></div>
      <div class="sm-plan">
        <h3>${E(t.planTitle)}</h3><p><b>${E(t.beforeTitle)}</b> ${E(t.before)}</p>
        <p><b>${E(t.duringTitle)}</b> ${E(t.during)}</p>
        ${toggle('separate',t.separateTitle)}<p id="td-separate" hidden>${E(t.separate)}</p>
      </div>
      ${t.extra||''}<div class="sm-note">${svg('M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3')}<span>${E(t.consent)}</span></div>
    </div>
  </div>`;
}

function listen(root){
  root.addEventListener('click',event=>{
    const button=event.target.closest('.team-demo button');
    if(!button)return;
    const id=button.getAttribute('aria-controls');
    if(id){
      const panel=button.closest('.team-demo').querySelector('#'+id);
      panel.hidden=!panel.hidden;
      button.setAttribute('aria-expanded',String(!panel.hidden));
    }else if(button.dataset.talk){
      const detail=button.closest('.sm-detail');
      for(const option of detail.querySelectorAll('[data-talk]'))option.setAttribute('aria-pressed',String(option===button));
      detail.querySelector('blockquote').textContent=button.dataset.quote;
    }
  });
  root.addEventListener('input',event=>{
    const slider=event.target;
    if(!slider.matches('.team-demo input[type=range]'))return;
    slider.previousElementSibling.textContent=slider.value;
    const team=slider.closest('.sm-team'),meter=team.querySelector('.sm-meter');
    const ratings=Array.from(team.querySelectorAll('input'),input=>input.valueAsNumber);
    const {score,summary}=assess(JSON.parse(team.dataset.feedback),ratings);
    meter.querySelector('strong').textContent=score;
    meter.setAttribute('aria-valuenow',String(score));
    meter.style.setProperty('--filled',score+'%');
    const focus=team.querySelector('.sm-focus');
    if(focus.textContent!==summary)focus.textContent=summary;
  });
}

// The public page only needs the controls. Keep the cabinet renderer in its own scope.
const controls=`${assess}
${listen}`;
module.exports={
  data:teamSample,render,
  workspace:`const teamSample=(()=>{${controls}
${render}
listen(main);return ()=>render(dict.teamSample,dict.discNames,E);})();`,
  workshop:`
;(()=>{${controls}
listen(document.getElementById('team-sample'));})();
`
};
