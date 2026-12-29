function run(data){
 const {u,m,v,scenes,types,ui,x,h,product:p}=data;
 const el=id=>document.getElementById('ty-'+id), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const track=name=>{try{window.discTrack?.('enneagram-'+name)}catch{}};
 const personal=enCheckout(data,track,false),duo=enCheckout(data,k=>track('duo-'+k),true);
 const key='selfmio.enn.1.'+p.lang, stage=el('run'),start=el('start'),resume=el('continue');
 const title=i=>(i+1)+' · '+esc(types[i][0]);
 let a=Array(45).fill(null),offset=0,done=false,selected=null;
 const save=()=>{try{sessionStorage.setItem(key,JSON.stringify({a,offset,done,selected}))}catch{}};
 function reveal(active){
   if(!active||done)window.testHeader();
   stage.hidden=!active;el('welcome').hidden=active;el('after').hidden=active&&!done;
   if(!done){personal.clear();duo.clear()}
 }
 function focus(){
   const heading=stage.querySelector('h1');
   heading.focus({preventScroll:true});
   const top=stage.getBoundingClientRect().top;
   if(top<72||top>innerHeight*.28)scrollTo(0,Math.max(0,scrollY+top-100));
 }
 function question(){
   done=false;reveal(true);
   const scene=Math.floor(offset/9);
   const questions=[offset,offset+1,offset+2].map(j=>{
     const id=enOrder[scene][j%9];
     return '<fieldset><legend>'+ (j+1)+'. '+esc(types[id][scene+2])+'</legend><div class="en-rate">'+
       v.slice(1,6).map((text,value)=>'<label><input required type="radio" name="r'+j+'" value="'+value+'" '+(a[j]===value?'checked':'')+'><span>'+esc(text)+'</span></label>').join('')+'</div></fieldset>';
   }).join('');
   stage.innerHTML='<progress aria-label="'+esc(ui[5])+'" value="'+(offset+3)+'" max="45"></progress><h1 id="ty-q" tabindex="-1">'+esc(scenes[scene])+'</h1><p>'+esc(v[0])+'</p>'+
     '<form id="ty-form">'+questions+'<div class="ty-actions"><button type="button" class="ty-plain" id="ty-back">'+esc(ui[6])+'</button><button type="submit" class="btn">'+esc(offset===42?h[11]:ui[9])+'</button></div></form>';
   const f=el('form'),next=f.querySelector('[type=submit]');
   f.onchange=()=>{
     for(let j=offset;j<offset+3;j++){const r=f.elements['r'+j].value;a[j]=r===''?null:Number(r)}
     next.disabled=a.slice(offset,offset+3).includes(null);save()
   };
   f.onchange();
   el('back').onclick=()=>{
     if(offset){offset-=3;question()}else{reveal(false);resume.hidden=false;resume.focus()}
   };
   f.onsubmit=e=>{
     e.preventDefault();if(!f.isConnected||next.disabled)return;
     if(offset<42){offset+=3;question();return}
     const result=evaluate(a);done=true;save();next.disabled=true;
     window.testActivity?.('finish');track('complete');
     const show=()=>display(result);
     if(!window.resultEmailStep?.('enneagram',result.scores.slice(),show,result.ids.map(i=>types[i][0]).join(' / ')||v[7]))show();
   };
   focus();
   window.testHeader(ui[5]+' \u2066'+(offset+1)+'–'+(offset+3)+' / 45\u2069');
 }
 function display({scores,ids}){
   done=true;reveal(true);
   const first=ids[0],head=ids.length?ids.map(title).join(' / '):esc(v[7]);
   const rows=types.map((t,i)=>'<div class="en-score'+(ids.includes(i)?' en-top':'')+'"><div>'+title(i)+'</div><div class="en-track"><i style="width:'+5*scores[i]+'%"></i></div><bdi>'+scores[i]+'/20</bdi></div>').join('');
   const options=ids.length===2?[...ids,9,10]:[...ids,10];
   if(!options.includes(selected))selected=first;
   const example=ids.length===2?'<section class="en-example"><h2>'+esc(scenes[0])+'</h2>'+
     ids.map(i=>'<p><strong>'+title(i)+'</strong> · '+esc(types[i][2])+'</p>').join('')+'</section>':'';
   stage.innerHTML='<div class="eyebrow">'+esc(ids.length===2?v[8]:ids.length?v[9]:h[11])+'</div><h1 tabindex="-1">'+head+'</h1>'+
    (example||'<p>'+esc(m[8])+'</p>')+
    (ids.length?'<h2>'+esc(v[6])+'</h2><p>'+esc(data.choiceHint)+'</p><div class="en-motives">'+options.map(i=>'<button type="button" class="ty-plain" data-choice="'+i+'">'+(i>8?esc(v[i===9?15:16]):esc(v[17]+' '+types[i][1]))+'</button>').join('')+'</div>':'')+
    '<div class="ty-tip" aria-live="polite" id="ty-advice"></div>'+
    rows+'<details class="en-evidence"><summary>'+esc(data.rules)+'</summary><p>'+esc(m[3])+'</p></details>'+
    '<details class="en-evidence"><summary>'+esc(x[10])+'</summary>'+scenes.map((s,k)=>'<h3>'+esc(s)+'</h3>'+enOrder[k].map((id,j)=>'<p><bdi>'+a[k*9+j]+'/4</bdi> · '+esc(types[id][k+2])+' <small>('+title(id)+')</small></p>').join('')).join('')+'</details>'+
    '<p class="ty-note">'+esc(m[4])+'</p><div class="ty-actions"><button type="button" class="ty-plain" id="ty-restart">'+esc(ui[8])+'</button><a href="#compare">'+esc(u[3])+' ↓</a></div>';
   const buttons=[...stage.querySelectorAll('[data-choice]')];
   function update(){
     buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.choice)===selected)));
     const active=!ids.length||selected===10?[]:selected===9?ids:[selected];
     el('advice').innerHTML=active.length?active.map(i=>'<strong>'+title(i)+'</strong><p>'+esc(types[i][7])+'</p><p>'+esc(types[i][8])+'</p>').join(''):'<strong>'+esc(ui[12])+'</strong><p>'+esc(v[12])+'</p>';
     if(active.length)personal.show('EN1.'+a.join('')+selected);else personal.clear();
     save();
   }
   for(const b of buttons)b.onclick=()=>{selected=Number(b.dataset.choice);track('focus');update()};
   update();
   if(ids.length){el('a').value=String(first);el('b').value=ids.length===2?String(ids[1]):'';compare()}
   el('restart').onclick=()=>{done=false;reveal(false);resume.hidden=false;resume.textContent=h[11];done=true;save();start.focus()};
   focus();
 }
 function compare(){
   duo.clear();el('pair').replaceChildren();
   if(!el('a').value||!el('b').value)return;
   const i=+el('a').value,j=+el('b').value;
   el('pair').innerHTML=(i===j?'<p>'+esc(v[10])+'</p>':'')+ (i===j?[i]:[i,j]).map((k,l)=>'<div class="ty-tip"><strong>'+(i===j?'A + B':'AB'[l])+' · '+title(k)+'</strong><p>'+esc(v[17]+' '+types[k][1])+'</p><p>'+esc(data.thoughts[k])+'</p><p>'+esc(types[k][8])+'</p></div>').join('');
   duo.show('ED1.'+i+j);
 }
 for(const id of ['a','b'])el(id).onchange=()=>{compare();track('compare')};
 start.onclick=()=>{a.fill(null);offset=0;selected=null;resume.textContent=h[12];window.testActivity?.('start');track('start');question()};
 resume.onclick=()=>done?display(evaluate(a)):question();
 try{
   const z=JSON.parse(sessionStorage.getItem(key));
   if(z&&Array.isArray(z.a)&&z.a.length===45&&z.a.every(n=>n===null||Number.isInteger(n)&&n>=0&&n<=4)){
     a=z.a;done=z.done===true&&!a.includes(null);offset=Math.floor((a.includes(null)?a.indexOf(null):42)/3)*3;
     selected=z.selected;resume.hidden=false;
     if(done){resume.textContent=h[11];if(!personal.returned&&!duo.returned&&!location.hash)display(evaluate(a))}
   }
 }catch{}
}
