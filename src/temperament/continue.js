// Only called by the Big Five page, outside payment, invitation and paper flows.
function resumeTemperament({app,T,track,showAbout,lsGet,lsSet,result,esc}){
  const flow=temperamentFlow(tpLabels,T,esc),s=flow.load();
  const direct=location.hash==='#temperament';
  if(!direct){
    if(s?.done&&!s.completed){
      const link=document.createElement('a');
      link.className='bf-last linkbtn';link.href='#temperament';
      link.textContent=flow.format(tpLabels.continuing,{n:flow.count(s)});
      link.onclick=e=>{e.preventDefault();location.hash='temperament';location.reload()};
      app.querySelector('#bfStartBox').prepend(link);
    }
    return false;
  }
  if(!s?.done){
    const note=document.createElement('p');note.className='bf-hint';note.textContent=tpLabels.notHere;
    app.prepend(note);return false;
  }
  function finish(r){
    history.replaceState(null,'',location.pathname+'#last');
    app.closest('main').querySelectorAll(':scope > h1, :scope > .eyebrow').forEach(node=>node.hidden=false);
    result(r);window.scrollTo(0,0);
  }
  if(s.completed){
    const last=lsGet('disc.bfLast');
    if(last?.d===s.completed&&last.a===s.a)finish(last);
    else location.replace('../temperament/#result');
    return true;
  }
  const main=app.closest('main');
  main.querySelectorAll(':scope > h1, :scope > .eyebrow').forEach(node=>node.hidden=true);
  showAbout(false);
  if(!s.started){
    s.started=true;
    if(!flow.save(s)){flow.stale(app);return true}
    track('bf-start');track('tp-bf-start');
  }
  flow.questions(app,s,true,state=>{
    const r={a:state.a,d:state.completed};
    // A previous independent disc.bf attempt must survive this route.
    lsSet('disc.bfLast',r);
    track('bf-finish');window.testPath?.('bigfive');track('tp-bf-finish');
    const tr=bfScoring().score(r).tr;
    if(!window.resultEmailStep?.('bigfive',Array.from('OCEAN',k=>tr[k]),()=>finish(r)))finish(r);
  },()=>location.assign('../temperament/#result'));
  return true;
}
