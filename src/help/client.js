function initHelp(config){
  const root=document.getElementById('hc');
  const get=sel=>root.querySelector(sel);
  const search=get('.hc-search'),query=get('input'),clear=search.querySelector('button');
  const overview=get('.hc-layout'),popular=get('#hc-popular'),results=get('#hc-results'),back=get('.hc-back');
  const topics=new Map([...root.querySelectorAll('.hc-topic')].map(el=>[el.id,el]));
  const rows=new Map([...root.querySelectorAll('details')].map(el=>[el.id,el]));
  const titles=new Map([...topics].map(([id,el])=>[id,el.querySelector('h2').textContent]));
  const status=results.querySelector('h2');
  const normalize=s=>s.toLocaleLowerCase(document.documentElement.lang).normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f]/g,'').replace(/ё/g,'е').replace(/ß/g,'ss').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
  const index=[...rows.values()].map(el=>{
    const title=normalize(el.querySelector('summary').textContent);
    return {el,title,aliases:normalize(config.keywords[el.id]||''),body:normalize(el.querySelector('p').textContent),topic:normalize(titles.get(el.dataset.topic))};
  });
  const put=(el,parent)=>parent.querySelector('.hc-list').append(el);
  function reset(){
    for(const el of rows.values()){
      el.open=false;
      put(el,topics.get(el.dataset.topic));
    }
    for(const el of topics.values())el.hidden=true;
    results.hidden=overview.hidden=back.hidden=true;
    root.querySelector('.hc-support .hc-contact').href='../contact/';
    root.querySelector('.hc-support .hc-contact').dataset.contact='';
  }
  function show(focus){
    reset();
    const id=location.hash.slice(1),selected=rows.get(id),topic=topics.get(selected?.dataset.topic||id);
    query.value='';
    clear.hidden=true;
    if(topic){
      topic.hidden=back.hidden=false;
      if(selected)selected.open=true;
      else helpEvent('topic',topic.id);
    }else{
      overview.hidden=popular.hidden=false;
      for(const k of config.popular)put(rows.get(k),popular);
    }
    if(focus){
      const target=selected?.querySelector('summary')||topic?.querySelector('h2')||query;
      target.focus({preventScroll:true});
      (selected||root).scrollIntoView({block:'start'});
    }
  }
  let timer;
  function filter(){
    clearTimeout(timer);
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    if(!query.value)return show(false);
    reset();
    clear.hidden=false;
    const phrase=normalize(query.value),words=phrase.split(' ').filter(Boolean);
    let matches=[];
    for(const {el,title,aliases,body,topic} of index){
      let score=0,matched=0;
      const weight=w=>title.includes(w)?8:aliases.includes(w)?6:body.includes(w)?4:topic.includes(w)?1:0;
      for(const word of words){
        // A short common stem also matches inflected Russian and European words.
        const points=weight(word)||(word.length>=6&&weight(word.slice(0,-2))?2:0);
        if(points){score+=points;matched++;}
      }
      if(score){
        const bonus=title===phrase?90:title.includes(phrase)?30:aliases.includes(phrase)?25:body.includes(phrase)?10:0;
        matches.push({el,score:score*matched/words.length+bonus});
      }
    }
    matches.sort((a,b)=>b.score-a.score);
    if(words.length>1&&matches.length)matches=matches.filter(m=>m.score>=matches[0].score*0.3);
    for(const {el} of matches)put(el,results);
    results.hidden=back.hidden=false;
    status.textContent=matches.length?config.results+' ('+matches.length+')':config.empty;
    timer=setTimeout(()=>helpEvent('search',matches[0]?.el.id||'empty'),650);
  }
  root.addEventListener('toggle',event=>{
    const el=event.target;
    if(el.tagName!=='DETAILS'||!el.open)return;
    const ref=root.querySelector('.hc-support .hc-contact');
    ref.href='../contact/#help-'+el.id;
    ref.dataset.contact=el.id;
    helpEvent(results.hidden?'open':'search-open',el.id);
  },true);
  root.addEventListener('click',event=>{
    const vote=event.target.closest('button[data-vote]'),row=event.target.closest('details');
    if(vote){
      const box=vote.parentElement;
      if(box.hidden)return;
      box.hidden=true;
      row.querySelector('.hc-ack').textContent=config.thanks;
      helpEvent(vote.dataset.vote,row.id);
      if(vote.dataset.vote==='no')row.querySelector('[data-contact]').focus({preventScroll:true});
    }
    const a=event.target.closest('a');
    if(!a)return;
    if(a.hasAttribute('data-contact'))helpEvent('contact',a.dataset.contact);
    if(a.hasAttribute('data-action'))helpEvent('action',row.id+'-'+a.dataset.action);
    if(a===back&&location.hash==='#hc'){event.preventDefault();show(true);}
  });
  query.addEventListener('input',filter);
  clear.addEventListener('click',()=>{query.value='';filter();query.focus();});
  window.addEventListener('hashchange',()=>{clearTimeout(timer);show(true);});
  for(const el of root.querySelectorAll('.hc-vote'))el.hidden=false;
  search.hidden=false;
  show(rows.has(location.hash.slice(1))||topics.has(location.hash.slice(1)));
}
