function startTemperament(L,B) {
  const flow=temperamentFlow(L,B,esc);
  const home=$('#tp-home'),quiz=$('#tp-questions'),root=$('#tp-disc-ru'),actions=$('#tp-actions');
  const getFull=()=>{const r=lsGet('disc.bfLast');return flow.isFull(r)?r:null};
  const goal=g=>window.discTrack?.(g);
  function mode(node,hash){
    window.testHeader();
    for(const n of [home,quiz,root])n.hidden=n!==node;
    $('#app').classList.toggle('tp-result-mode',node===root);
    history.replaceState(null,'',location.pathname+location.search+hash);
    window.scrollTo(0,0);
  }
  function action(label,fn,primary=false){
    const btn=document.createElement('button');btn.type='button';
    btn.className=primary?'btn':'linkbtn';btn.textContent=label;btn.onclick=fn;actions.append(btn);
  }
  function questions(s) {
    mode(quiz,'#test');
    flow.questions(quiz,s,false,record=>{goal('tp-finish');window.testPath?.('temperament');
      const {x,y}=flow.profile(record);
      if(!window.resultEmailStep?.('temperament',[x,y],()=>show(record),L.profiles[flow.band(x)+flow.band(y)][1]))show(record);
    },intro);
  }
  function begin(){
    const s=flow.empty();
    if(!flow.save(s))return flow.stale(actions);
    goal('tp-start');questions(s);
  }
  function restart(){
    const s=flow.load();
    if(!s||!flow.count(s))return begin();
    mode(home,'');actions.replaceChildren();
    $('#tp-notice').textContent=[L.reset,L.resetText].filter(Boolean).join(' ');$('#tp-notice').hidden=false;
    action(L.confirm,begin,true);action(L.cancel,()=>s.done?show(s):intro());
  }
  function intro(){
    mode(home,'');actions.replaceChildren();
    const s=flow.load(),r=getFull(),notice=$('#tp-notice');
    const date=Number.isFinite(r?.d)?L.date.replace('{date}',new Date(r.d).toLocaleDateString(document.documentElement.lang)):'';
    notice.hidden=!r;notice.textContent=r?flow.format(L.saved,{date}):'';
    $('#tp-privacy').textContent=flow.storageNotice||L.privacy;
    const ongoing=s&&flow.count(s);
    if(ongoing){
      if(s.done)action(L.show,()=>show(s),true);
      else action(flow.format(L.resume,{n:flow.count(s)}),()=>questions(s),true);
    }
    if(r&&(!s?.completed||s.completed!==r.d))action(L.fromFull,()=>{goal('tp-saved');show(null,r)},!ongoing);
    action(ongoing?L.repeat:L.start,ongoing?restart:begin,!ongoing&&!r);
  }
  function show(s,r=null){
    mode(root,r?'#saved':'#result');
    const progress=lsGet('disc.bf');
    const independent=/^[0-5]{100}$/.test(progress?.a)&&progress.a.includes('0')&&/[1-5]/.test(progress.a);
    const previous=getFull(),left=r?0:100-flow.count(s);
    const finished=!!r||!!s.completed;
    function go(){
      goal('tp-bf-click');
      if(finished&&previous&&(r||previous.d===s.completed&&previous.a===s.a)){
        location.assign('../big-five/#last');return;
      }
      if(!finished&&flow.persistent){
        if(!flow.save(s))return flow.stale($('#tp-callout'));
        location.assign('../big-five/#temperament');return;
      }
      // No cross-page storage or an older completed attempt. No answers in URLs.
      function summary(record){
        mode(quiz,'');
        const scores=bfScoring().score(record).tr;
        quiz.innerHTML='<h1>'+esc(L.full)+'</h1><p>'+esc(L.note)+'</p>'+
          Object.entries(scores).map(([k,v])=>'<p>'+esc(B.traits[k])+' · '+v+'</p>').join('')+
          '<button class="btn" type="button">'+esc(L.returnLink)+'</button>';
        quiz.querySelector('button').onclick=()=>show(s,r);
      }
      if(finished)return summary(r||s);
      // Without storage the same 60 questions run here, without a navigation.
      if(!s.started){
        s.started=true;
        goal('bf-start');goal('tp-bf-start');
      }
      mode(quiz,'');
      flow.questions(quiz,s,true,record=>{
        goal('bf-finish');window.testPath?.('bigfive');goal('tp-bf-finish');
        const tr=bfScoring().score(record).tr;
        if(!window.resultEmailStep?.('bigfive',Array.from('OCEAN',k=>tr[k]),()=>summary(record)))summary(record);
      },()=>show(s));
    }
    showTemperament(root,flow,L,B,r?flow.saved(r):flow.profile(s),left,finished,go,restart,independent);
  }
  function route(){
    const s=flow.load(),r=getFull();
    if(location.hash==='#saved'&&r)return show(null,r);
    if(location.hash==='#test'&&s&&!s.done)return questions(s);
    if(location.hash==='#result'&&s?.done)return show(s);
    intro();
  }
  window.addEventListener('pageshow',e=>{if(e.persisted)route()});
  route();
}
