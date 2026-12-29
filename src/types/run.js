function run(data){
 const {ui:u,extra:x,labels:n,pairs,summary,tips,start,product:p}=data;
 const el=id=>document.getElementById('ty-'+id);
 const welcome=el('welcome'),stage=el('run'),startButton=el('start'),resume=el('continue');
 const key='disc.types.v1.'+p.lang;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const track=name=>{try{window.discTrack?.('types-'+name)}catch(_){}};
 const payment=typesCheckout(data,track);
 let answers=[],at=0,time=0;
 // Alternate positions within each scale, with a different starting side per scale.
 const reverse=i=>[0,1,1,0][i%4]^((i>>2)%2);
 function save(){try{sessionStorage.setItem(key,JSON.stringify({answers,time}))}catch{}}
 function focus(){
   const heading=stage.querySelector('h1');
   heading.focus({preventScroll:true});
   const top=stage.getBoundingClientRect().top;
   const padding=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
   if(top<Math.max(55,padding)||top>innerHeight*.32)scrollTo(0,Math.max(0,scrollY+top-Math.max(84,padding)));
 }
 function showScreen(){
   welcome.hidden=true;stage.hidden=false;el('buy').hidden=true;
 }
 function question(){
   showScreen();
   const a=pairs[at],chosen=answers[at];
   const options=[reverse(at),1-reverse(at)].map((pole,i)=>
     '<label><input type="radio" name="choice" value="'+pole+'" '+(chosen===pole?'checked':'')+' required><span>'+esc(a[pole])+'</span></label>').join('');
   stage.innerHTML='<progress aria-label="'+esc(u[5])+'" value="'+(at+1)+'" max="20"></progress>'+
     '<h1 id="ty-q" tabindex="-1">'+esc(u[4])+'</h1><form id="ty-form"><div role="radiogroup" aria-labelledby="ty-q" class="ty-options">'+options+
     '</div><div class="ty-actions"><button type="button" class="ty-plain" id="ty-back">'+esc(u[6])+'</button><button type="submit" class="btn" '+(chosen==null?'disabled':'')+'>'+esc(at===19?data.end[11]:u[9])+'</button></div></form>';
   const form=el('form');
   form.onchange=()=>{form.querySelector('[type=submit]').disabled=false};
   form.onsubmit=event=>{
     event.preventDefault();if(!form.isConnected||!form.elements.choice.value)return;
     answers[at]=+form.elements.choice.value;
     if(at<19){at++;save();question();return}
     time=Date.now();save();const r=evaluate(answers);
     window.testActivity?.('finish');
     track('complete');form.querySelector('[type=submit]').disabled=true;
     const show=()=>result(r);
     if(!window.resultEmailStep?.('types',r.scores.slice(),show,summary[r.poles[0]]))show();
   };
   el('back').onclick=()=>{
     if(at){at--;question();return}
     window.testHeader();welcome.hidden=false;stage.hidden=true;resume.hidden=!answers.length;
     resume.focus();
   };
   focus();
   window.testHeader(u[5]+' \u2066'+(at+1)+' / 20\u2069');
 }
 function countries(scores){
   const select=el('market'),label=el('code');
   const dn=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames([p.lang],{type:'region'}):null;
   const options=[];
   for(let i=65;i<91;i++)for(let j=65;j<91;j++){
     const code=String.fromCharCode(i,j);
     if(code==='KR'||notation(scores,code))options.push([dn?.of(code)||code,code]);
   }
   options.sort((a,b)=>a[0].localeCompare(b[0],p.lang));
   for(const [name,value] of options)select.add(new Option(name,value));
   select.add(new Option(x[5],'-'));
   select.onchange=()=>{
     const k=notation(scores,select.value);
     label.textContent=k|| (select.value?x[4]:'');
     label.dir=k?'ltr':'auto';
   };
 }
 function result(r){
   window.testHeader();
   showScreen();
   const index=r.scores.map(n=>Math.abs(n-2.5)).indexOf(Math.min(...r.scores.map(n=>Math.abs(n-2.5))));
   const lines=r.poles.map((pole,i)=>{
     const second=r.scores[i];
     const part=(k,count)=>'<span class="'+(k===pole?'ty-on':'')+'">'+esc(n[k])+' <bdi>'+count+'/5</bdi></span>';
     return '<section class="ty-axis"><div>'+part(i*2,5-second)+part(i*2+1,second)+'</div><div aria-hidden="true" class="ty-meter">'+
     Array.from({length:5},(_,k)=>'<i class="'+((k<5-second?0:1)===(pole%2)?'ty-filled':'')+'"></i>').join('')+'</div><p>'+esc(summary[pole])+'</p></section>';
   }).join('');
   stage.innerHTML='<div class="eyebrow">'+esc(u[7])+'</div><h1 tabindex="-1">'+esc(data.names[r.index])+'</h1>'+
    (r.scores.some(v=>v===2||v===3)?'<p class="ty-close">'+esc(x[1])+'</p>':'')+
    '<div class="ty-tip"><strong>'+esc(u[12])+'</strong><p>'+esc(tips[r.poles[index]])+'</p></div>'+
    lines+'<p class="ty-note">'+esc(x[6])+'</p>'+
    '<details class="ty-country"><summary>'+esc(data.letters)+'</summary><label for="ty-market">'+esc(x[3])+'</label>'+
    '<div><select id="ty-market" autocomplete="off" class="ym-disable-keys"><option value="">'+esc(x[16])+'</option></select> <output id="ty-code" for="ty-market" aria-live="polite"></output></div><small>'+esc(x[17])+'</small></details>'+
    '<button type="button" class="ty-plain" id="ty-restart">'+esc(u[8])+'</button>';
   countries(r.scores);
   el('restart').onclick=()=>{payment.clear();stage.hidden=true;welcome.hidden=false;resume.hidden=false;startButton.focus()};
   payment.show('TY1.'+answers.join('')+'.'+time);
   focus();
 }
 startButton.onclick=()=>{answers=[];time=0;at=0;save();window.testActivity?.('start');track('start');question()};
 resume.onclick=()=>{if(time)return result(evaluate(answers));at=Math.min(answers.length,19);question()};
 try{
   const st=JSON.parse(sessionStorage.getItem(key));
   if(st&&Array.isArray(st.answers)&&st.answers.length>0&&st.answers.length<=20&&st.answers.every(v=>v===0||v===1)){
     answers=st.answers;resume.hidden=false;
     if(answers.length===20&&Number.isSafeInteger(st.time)&&st.time>0&&st.time<=Date.now()+600000){
       time=st.time;resume.textContent=data.end[11];
       if(!payment.returned)result(evaluate(answers));
     }
   }
 }catch{}
}
