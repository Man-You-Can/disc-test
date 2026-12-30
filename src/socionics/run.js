'use strict';
function startSocionics(data){
 const {profiles,axes,note,items}=data, $=id=>document.getElementById('sc-'+id);
 const track=name=>window.discTrack?.('socionics-'+name),pay=socCheckout(data,track);
 const d=data,stage=$('stage'),store='disc.socionics.v1'+(d.lang==='ru'?'':'.'+d.lang),answersText=d.choices;
 const focus=node=>{node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'start'})};
 const encode=list=>list.map(n=>String(n).padStart(2,'0')).join('');
 const clearPair=()=>{$('socduo').hidden=true;$('comparison').replaceChildren()};
 let dispose,choices=[],clarifying=false,step=0,answers=Array(32).fill(null);
 function save(){try{sessionStorage.setItem(store,JSON.stringify({step,answers,choices,clarifying}))}catch{}}
 function render(){
   $('intro').hidden=$('more').hidden=$('socionics').hidden=true;
   stage.hidden=false;
   stage.innerHTML='<div class="sc-progress"><progress aria-label="'+d.answer+'" max="'+answers.length+'"></progress>'+
    '<bdi dir="ltr" aria-hidden="true" id="sc-percent"></bdi></div>'+
    '<p>'+d.hint+'</p><form novalidate>'+
    items.slice(step*4,step*4+4).map((q,i)=>{
      const k=step*4+i;
      return '<fieldset><legend>'+(k+1)+'. '+q[2]+'</legend><div class="sc-choices">'+answersText.map((t,v)=>'<label><input type="radio" name="q'+k+'" aria-label="'+(v+1)+' — '+t+'" value="'+v+'" required '+(answers[k]===v?'checked':'')+'><span>'+(v+1)+'</span></label>').join('')+
       '</div><div class="sc-label"><span>'+d.choices[0]+'</span><span>'+d.choices[4]+'</span></div></fieldset>';
    }).join('')+'<div role="alert"></div><div class="sc-nav">'+
    (step?'<button class="sc-text" id="sc-back" type="button">'+d.back+'</button>':'')+
    '<button class="btn" type="submit">'+(step===7?d.result:d.next)+'</button></div></form>';
   const form=stage.querySelector('form'),bar=stage.querySelector('progress');
   function updateProgress(){
     bar.value=answers.filter(a=>a!=null).length;
     $('percent').textContent=Math.round(bar.position*100)+'%';
   }
   updateProgress();
   if(step)$('back').onclick=()=>{step--;save();render()};
   form.onchange=e=>{choices=[];answers[+e.target.name.slice(1)]=+e.target.value;updateProgress();save()};
   form.onsubmit=e=>{
     e.preventDefault();
     const missing=Array.from(form.querySelectorAll('fieldset')).find(row=>!row.querySelector('input:checked'));
     if(missing){form.querySelector('[role=alert]').textContent=d.missing;missing.querySelector('input').focus();missing.scrollIntoView({block:'center'});return}
     step++;
     if(step<8){save();return render()}
     finish();
   };
   focus(stage);
   window.testHeader([step+1,8]);
 }
 function finish(){
   const sums=evaluateSocionics(items,answers),scores=resolveSocionics(sums,choices);
   clarifying=!scores;save();
   const ties=sums.flatMap((v,i)=>v===16?[i]:[]);
   if(!scores){
     const n=ties.findIndex(i=>choices[i]==null),i=ties[n],a=axes[i],u=d.view;
     $('intro').hidden=$('more').hidden=true;stage.hidden=false;
     window.testHeader([8,8]);
     const options=u.choices?.[i]||a.notes.slice(0,2);
     stage.innerHTML='<section class="sc-box sc-clarify"><div class="eyebrow">'+a.title+' · <bdi dir="ltr">'+(n+1)+' / '+ties.length+'</bdi></div>'+
      '<h2>'+u.more+'</h2><p>'+u.choose+'</p><h3>'+(i===3&&u.weekend||a.ask)+'</h3>'+
      options.map((t,v)=>'<button data-pole="'+v+'">'+t+'</button>').join('')+
      '<button class="sc-text" id="sc-back">'+d.back+'</button></section>';
     stage.querySelectorAll('[data-pole]').forEach((b,v)=>b.onclick=()=>{choices[i]=v;finish()});
     $('back').onclick=()=>{
       if(n){choices[ties[n-1]]=null;finish()}
       else{clarifying=false;step=7;save();render()}
     };
     focus(stage);return;
   }
   stage.replaceChildren();
   const show=()=>result(scores,{scroll:true});
   window.testActivity?.('finish');
   track('complete');
   if(!window.resultEmailStep?.('socionics',scores,show,d.email))show();
 }
 function start(){
   if(mailLink)dropHash();
   dispose?.();dispose=null;choices=[];clarifying=false;step=0;answers.fill(null);clearPair();save();
   window.testActivity?.('start');track('start');render();
 }
 function result(scores,{scroll=false,fromMail=false}={}){
   window.testHeader();
   $('intro').hidden=true;stage.hidden=$('more').hidden=false;
   const code=(scores.length===5?'SC2.':'SC1.')+encode(scores);
   dispose=socionicsResult(stage,d,scores,pay,code);
   $('again').onclick=start;$('print').onclick=()=>window.print();
   $('first').value=classifySocionics(scores).id;
   clearPair();
   if(scroll)focus(stage);
 }
 $('first').onchange=$('second').onchange=clearPair;
 $('compare').onclick=()=>{
   const ids=[+$('first').value,+$('second').value], [a,b]=ids.map(i=>profiles[i]),[x,y]=ids.map(pairSides);
   const match=x.map((v,i)=>v===y[i]),i=match.includes(false)?match.indexOf(false):3;
   const prompts=d.prompts||axes.map(a=>a.prompts);
   const what=(k,v)=>v?axes[k].right:axes[k].left;
   $('comparison').innerHTML='<section class="sc-box sc-tint"><h3><bdi>'+a.label+'</bdi>'+d.and+'<bdi>'+b.label+'</bdi></h3>'+
    axes.map((axis,k)=>'<p><strong>'+axis.title+'</strong><br>'+(match[k]?d.both+' · '+what(k,x[k]):a.code+' · '+what(k,x[k])+'<br>'+b.code+' · '+what(k,y[k]))+'</p>').join('')+
    '<h3>'+d.ask+'</h3><p>'+(ids[0]===ids[1]?d.same:axes[i].ask)+'</p>'+
    '<p><b>'+d.a+'</b><br>'+prompts[i][x[i]]+'</p><p><b>'+d.b+'</b><br>'+(ids[0]===ids[1]?d.switchRoles:prompts[i][y[i]])+'</p>'+
    '<p class="sc-fine">'+d.note+'</p></section>';
   pay.show('socduo','SD1.'+encode(ids));track('compare');focus($('comparison'));
 };
 $('start').onclick=start;$('resume').onclick=render;
 const link=document.createElement('button');link.className='sc-text';link.textContent=d.copy;
 link.onclick=async()=>{const url=location.origin+location.pathname;try{await navigator.clipboard.writeText(url);link.textContent=d.copied}catch{link.textContent=url}};
 $('compare').after(link);
 // A mail link describes one attempt independently of the answers in this tab.
 const hash=dataHash(),mailLink=hash.startsWith('#r=v1.socionics.');
 function restore(){
   if(mailLink){
     const match=/^#r=v1\.socionics\.(\d{1,2}(?:\.\d{1,2}){3,4})$/.exec(hash);
     const scores=match&&match[1].split('.').map(Number);
     try{classifySocionics(scores)}catch{return}
     return result(scores,{fromMail:true});
   }
   let s;
   try{s=JSON.parse(sessionStorage.getItem(store))}catch{return}
   if(s&&Number.isInteger(s.step)&&s.step>=0&&s.step<=8&&Array.isArray(s.answers)&&s.answers.length===32&&s.answers.every((v,k)=>(k>=4*s.step&&v===null)||(Number.isInteger(v)&&v>=0&&v<=4))){
     step=s.step;answers=s.answers;
     if(step===8){
       choices=axes.map((_,i)=>[0,1].includes(s.choices?.[i])?s.choices[i]:null);
       const sums=evaluateSocionics(items,answers);
       const resolved=s.choices?resolveSocionics(sums,choices):sums;
       if(resolved)result(resolved);else finish();
     }
     else $('resume').hidden=false;
   }
 }
 restore();
 if(pay.returned)focus($('order'));
 document.querySelectorAll('#reports a[href="#sc-personal"]').forEach(a=>a.onclick=e=>{
   if(!$('socionics').hidden){e.preventDefault();focus($('socionics'))}
 });
}
