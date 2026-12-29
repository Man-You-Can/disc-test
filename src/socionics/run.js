'use strict';
function startSocionics(data){
 const {profiles,axes,note,items}=data, $=id=>document.getElementById('sc-'+id);
 const track=name=>window.discTrack?.('socionics-'+name),pay=socCheckout(data,track);
 const d=data,stage=$('stage'),store='disc.socionics.v1'+(d.lang==='ru'?'':'.'+d.lang),answersText=d.choices;
 const focus=node=>{node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'start'})};
 const encode=list=>list.map(n=>String(n).padStart(2,'0')).join('');
 const clearPair=()=>{$('socduo').hidden=true;$('comparison').replaceChildren()};
 let step=0,answers=Array(32).fill(null);
 function save(){try{sessionStorage.setItem(store,JSON.stringify({step,answers}))}catch{}}
 function render(){
   $('intro').hidden=$('more').hidden=$('socionics').hidden=true;
   stage.hidden=false;
   stage.innerHTML='<div class="sc-heading"><button class="sc-text" id="sc-stop">'+d.stop+'</button></div>'+
    '<progress aria-label="'+d.answer+'" max="32" value="'+answers.filter(a=>a!=null).length+'"></progress>'+
    '<p>'+d.hint+'</p><form novalidate>'+
    items.slice(step*4,step*4+4).map((q,i)=>{
      const k=step*4+i;
      return '<fieldset><legend>'+(k+1)+'. '+q[2]+'</legend><div class="sc-choices">'+answersText.map((t,v)=>'<label><input type="radio" name="q'+k+'" aria-label="'+(v+1)+' — '+t+'" value="'+v+'" required '+(answers[k]===v?'checked':'')+'><span>'+(v+1)+'</span></label>').join('')+
       '</div><div class="sc-label"><span>'+d.choices[0]+'</span><span>'+d.choices[4]+'</span></div></fieldset>';
    }).join('')+'<div role="alert"></div><div class="sc-controls"><button class="btn" type="submit">'+(step===7?d.result:d.next)+'</button>'+(step?'<button class="sc-text" id="sc-back" type="button">'+d.back+'</button>':'')+'</div></form>';
   const form=stage.querySelector('form');
   $('stop').onclick=()=>{window.testHeader();document.querySelector('#reports a[href="#sc-personal"]').textContent=d.start+' →';$('intro').hidden=$('more').hidden=$('resume').hidden=false;stage.hidden=true;focus($('intro'))};
   if(step)$('back').onclick=()=>{step--;save();render()};
   form.onchange=e=>{answers[+e.target.name.slice(1)]=+e.target.value;stage.querySelector('progress').value=answers.filter(a=>a!=null).length;save()};
   form.onsubmit=e=>{
     e.preventDefault();
     const missing=Array.from(form.querySelectorAll('fieldset')).find(row=>!row.querySelector('input:checked'));
     if(missing){form.querySelector('[role=alert]').textContent=d.missing;missing.querySelector('input').focus();missing.scrollIntoView({block:'center'});return}
     step++;save();
     if(step<8)return render();
     const scores=evaluateSocionics(items,answers),show=()=>result(scores,true);
     window.testActivity?.('finish');
     track('complete');
     if(!window.resultEmailStep?.('socionics',scores,show,d.email))show();
   };
   focus(stage);
   window.testHeader([step+1,8]);
 }
 function start(){step=0;answers.fill(null);clearPair();save();window.testActivity?.('start');track('start');render()}
 function result(scores,scroll){
   window.testHeader();
   const {sides,ids}=classifySocionics(scores);
   $('intro').hidden=true;stage.hidden=$('more').hidden=false;
   const title=ids.length===1?d.single:ids.length?d.two:d.flat;
   stage.innerHTML='<div class="sc-print"><div class="eyebrow">'+d.short+' · DISC Test · '+d.free+'</div><h1>'+title+'</h1>'+
    (ids.length!==1?'<p>'+(ids.length?d.close:d.mixed)+'</p>':'')+
    ids.map(i=>{const p=profiles[i];return '<section class="sc-box sc-tint"><h2><bdi>'+p.label+'</bdi><span class="sc-full-name">'+p.name+'</span></h2><p>'+p.about+'</p><p>'+p.example+'</p><p><strong>'+d.phrase+'</strong><br><q>'+p.phrase+'</q></p><a href="types/'+p.slug+'/">'+p.code+' →</a></section>'}).join('')+
    '<h2>'+d.four+'</h2><p>'+d.explanation+(ids.length===1||d.lang==='ru'?' '+d.middle:'')+'</p>'+
    axes.map((a,i)=>'<div class="sc-axis"><div class="sc-heading"><strong>'+a.title+'</strong><bdi dir="ltr">'+scores[i]+' / 32</bdi></div><div class="sc-scale"><i style="inset-inline-start:'+scores[i]*100/32+'%"></i></div><div class="sc-label"><span>'+a.left+'</span><span>'+a.right+'</span></div><p>'+a.notes[sides[i]??2]+'</p></div>').join('')+
    '<p class="sc-fine">'+note+'</p></div><p><a href="method/">'+d.method+'</a> · <a href="types/">'+d.types+'</a></p>'+
    '<div class="sc-controls"><a class="btn" href="#compare">'+d.compare+'</a><button class="sc-text" id="sc-print">'+d.print+'</button><button class="sc-text" id="sc-again">'+d.again+'</button></div>';
   $('again').onclick=start;$('print').onclick=()=>window.print();
   if(ids.length===1)$('first').value=ids[0];
   clearPair();pay.show('socionics','SC1.'+encode(scores));
   document.querySelector('#reports a[href="#sc-personal"]').textContent=d.products.socionics.title+' →';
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
