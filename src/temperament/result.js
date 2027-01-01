function showTemperament(root,flow,L,B,current,remaining,completed,onNext,onReset,existing) {
  const get=id=>root.querySelector('#tp-'+id), set=(id,v)=>{get(id).textContent=v};
  const {x,y,a}=current, xt=flow.band(x),yt=flow.band(y),id=xt+yt,line=L.profiles[id];
  const tabs=Array.from(root.querySelectorAll('.tp-tabs button'));
  function detail(texts,p,q,band){
    if(Math.abs(p-q)<30 || flow.band(p)===flow.band(q))return texts[band];
    // A larger score may still be in the middle band. Keep the written comparisons in Russian.
    const value=texts[p>q?'first':'second'];
    return Object.hasOwn(L.aspectCopy,value)?L.aspectCopy[value][flow.band(Math.max(p,q))]:value;
  }
  set('over',id==='MM'?L.over:id.includes('M')?L.two:L.one);
  set('heading',line[0]);
  const axis=id.indexOf('M');
  const why=axis>=0 && id!=='MM' ? (/^(ja|zh)/i.test(document.documentElement.lang)?'':' ')+flow.format(L.middle,{axis:L.axes[axis]}) : '';
  set('lead',line[1]+why);
  set('note',L.note);
  const units=new Intl.PluralRules(document.documentElement.lang).select(remaining);
  const unit=L.questionUnits?.[units==='one'?0:units==='few'?1:2]||'';
  set('brand',L.heading);
  set('next',(completed?L.fullLink:!remaining?L.check:remaining===60?L.cta:L.again)+(document.dir==='rtl'?' ←':' →'));
  set('cap',!remaining?(!completed&&L.allAnswered?flow.format(L.allAnswered,{n:100}):L.end):flow.format(L.free,{n:remaining,unit}));
  set('next-heading',completed?L.already:L.nextTitle);
  set('next-text',completed?L.alreadyText:flow.persistent?L.nextText:L.scoresOnly);
  get('prompts').hidden=completed||!flow.persistent;
  get('prompts').querySelectorAll('li span').forEach((el,i)=>el.textContent=L.nextQuestions[i]);
  get('credit').hidden=!remaining;
  set('earned',flow.format(L.big,{n:100-remaining}));
  get('earned-bar').style.width=(100-remaining)+'%';
  get('callout').classList.toggle('tp-invite',!completed);
  get('next').onclick=onNext;get('try').onclick=onReset;
  root.querySelector('.tp-conflict')?.remove();
  if(existing&&!completed){
    const text=document.createElement('div'),link=document.createElement('a');
    text.className='tp-conflict';text.textContent=L.conflict+' ';
    link.href='../big-five/';link.textContent=L.separate;text.append(link);
    get('callout').after(text);
  }
  function situation(index){
    const [title,body,tip]=line[index+2];
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    const message = Object.hasOwn(a,body) ? L.aspectCopy[body][flow.band(a[body])] : body;
    set('ct',title);set('cp',message);set('tiptext',tip);
  }
  tabs.forEach((b,i)=>b.onclick=()=>situation(i));
  situation(0);
  for(const [button,panel] of [['guide','read'],['about','method']]){
    get(panel).hidden=true;get(button).setAttribute('aria-expanded','false');
    get(button).onclick=()=>{get(panel).hidden=!get(panel).hidden;get(button).setAttribute('aria-expanded',String(!get(panel).hidden))};
  }
  const palette={HH:['#f3a322','#c0dace','#74aea1','#367772','#1a5054'],MH:['#e8ae43','#bddccd','#82bfb3','#3d8882','#205d64'],LH:['#79bba2','#b3ddd2','#5dafa4','#388378','#165452'],HL:['#f07148','#f6c097','#e48e70','#b45542','#693b3a'],LL:['#899ddc','#bbd1ea','#7d9cc1','#526899','#343e69']};
  const colors=palette[id]||['#b69dda','#cfcee5','#959cc5','#626f9a','#414c6e'];
  ['sun','far','mid','near','deep'].forEach((name,i)=>root.style.setProperty('--tp-'+name,colors[i]));
  get('point').style.left=x+'%';get('point').style.top=100-y+'%';
  get('point').classList.toggle('tp-left',x>79);
  get('plot').classList.toggle('tp-extreme',y<23||y>77);
  get('plot').querySelectorAll('.tp-axis').forEach(label=>{label.style.top=(y>=37&&y<=63)?(y<=50?'28%':'72%'):''});
  get('plot').setAttribute('aria-label',flow.format(L.mapLabel,{name:line[0],x,y}));
  for(const [k,v,d] of [['ex',x,detail(L.ex,a.EN,a.AS,xt)],['st',y,detail(L.st,a.VO,a.WI,yt)]]){
    set(k,String(v));get(k+'bar').style.width=v+'%';set(k+'text',d);
  }
  set('why',flow.format(L.why,{ex:L.zones[xt],st:L.zones[yt],x,y}));
  get('details').replaceChildren();
  for(const k of Object.keys(B.aspectNames)){
    const wrap=document.createElement('div'),label=document.createElement('strong');
    label.textContent=B.aspectNames[k]+' · '+a[k];wrap.append(label,L.aspectCopy[k][flow.band(a[k])]);get('details').append(wrap);
  }
  get('result').hidden=false;
  get('heading').focus({preventScroll:true});
  window.scrollTo(0,0);
}
