'use strict';
(()=>{
const {items,scenes,freq,topics,sample,patterns,ui:u,meta:m}=DATA;
const page=document.querySelector('main');
const illustration=document.querySelector('template').innerHTML;
const arrow='<span class="arw" aria-hidden="true">→</span>';
const back='<span class="arw" aria-hidden="true">←</span>';
const answers=Array(30).fill(null);
let offered=false,step=0,mode='test',topic=3,demo=false;
// Opening the example alone is not a start. Its return button can begin the test.
let started=false;
function begin(){
 if(!started){started=true;window.testActivity?.('start')}
}
if(typeof example==='undefined'||!example)begin();
const order=[3,1,2,4,0];
const button=(key,text,cl='')=>'<button type="button" class="'+cl+'" data-act="'+key+'">'+text+'</button>';
const hero=(cap,title,detail)=>'<div class="hero"><div><div class="cap">'+cap+'</div><h1>'+title+'</h1>'+detail+'</div>'+illustration+'</div>';
const method=()=>'<details><summary>'+u.how+'</summary><p>'+u.how1+'</p><p>'+u.how2+'</p></details>';
function profile(a,k){
 const own=items.flatMap(([t,text],i)=>t===k?[[text,a[i],i]]:[]);
 const count=own.filter(row=>row[1]>=3).length;
 const choices=scenes.flatMap(([t,title,body,options],i)=>{
  if(t!==k)return [];
  const [strategy,answer]=options[a[20+i]];
  return [{i,title,body,strategy,answer,advice:patterns[k][strategy]}];
 });
 const repeat=choices[0].strategy===choices[1].strategy;
 const special=k===3&&repeat&&choices[0].strategy===0&&a[1]>=3;
 return {k,own,choices,repeat,special,count};
}
function featured(a){
 const all=order.map(k=>profile(a,k));
 return (all.find(p=>p.special)||all.find(p=>p.repeat)||all[0]).k;
}
function input(i,v,t){
 return '<label><input required type="radio" name="q'+i+'" value="'+v+'"'+(answers[i]===v?' checked':'')+'><span>'+t+'</span></label>';
}
function test(){
 const self=step<5,i=self?4*step:20+step-5,hi=self?i+4:i+1;
 window.testHeader?.('\u2066'+(self?(i+1)+'–':'')+hi+' / 30\u2069');
 const top=step===0?hero(m[3]+' · '+m[4],m[2],'<div class="meta"><span>'+u.minutes+'</span><span>'+u.items+'</span><span>'+u.price+'</span></div>'):'<h1 class="small">'+m[2]+'</h1>';
 const progress='<div class="spread"><b class="tag">'+(self?'1 · '+u.about:'2 · '+u.cases)+'</b></div><div class="bar"><span style="width:'+100*hi/30+'%"></span></div>';
 let body='';
 if(self){
  body='<h2>'+u.frequency+'</h2><p class="sub">'+u.hint+'</p><div class="questions">'+items.slice(i,hi).map(([k,t],j)=>'<fieldset><legend>'+t+'</legend><div class="freq">'+freq.map((opt,v)=>input(i+j,v,opt)).join('')+'</div></fieldset>').join('')+'</div>';
 }else{
  const [,title,text,opts]=scenes[i-20];
  body='<h2>'+title+'</h2><p class="story">'+text+'</p><fieldset><legend>'+u.first+'</legend><div class="options">'+opts.map(([,opt],v)=>input(i,v,opt)).join('')+'</div></fieldset>';
 }
 const last=step===14;
 const nav='<div class="nav">'+(step?button('prev',back+' '+u.back):'')+
 (!last&&answers.every(v=>v!==null)?button('result',u.return):'')+
 '<button type="submit" class="primary">'+(last?u.result:u.next)+' '+arrow+'</button></div>';
 return top+'<form novalidate>'+progress+body+'<div role="alert" id="error"></div>'+nav+'</form>'+(step?'':method()+'<p class="fine">'+u.privacy+'</p>');
}
function topicsPanel(all){
 return '<div class="topics"><h3>'+u.chart+'</h3><p class="sub">'+DATA.eqFree+' '+u.count+'</p>'+all.map(({k,count})=>'<button type="button" aria-controls="details" aria-pressed="'+(k===topic)+'" data-act="t'+k+'"><span>'+topics[k]+'</span><span class="meter" aria-hidden="true">'+[0,1,2,3].map(j=>'<i class="'+(j<count?'on':'')+'"></i>').join('')+'</span><bdi dir="ltr">'+count+' / 4</bdi></button>').join('')+'</div>';
}
const choice=ch=>'<div class="evidence"><h4>'+ch.title+'</h4><p>'+ch.answer+'</p></div>';
function summary(a){
 const all=topics.map((_,k)=>profile(a,k)),p=all[topic],[first,second]=p.choices;
 const name=p.repeat?first.advice[0]:u.diff;
 const intro=p.special?a[1]===4?u.exact:u.often:p.repeat?u.again:topics[topic];
 const proofs=p.own.map(([s,v,i])=>'<div class="proof"><span>'+s+'</span><b>'+freq[v]+'</b>'+(!demo?button('edit'+i,u.change):'')+'</div>').join('')+
 p.choices.map(ch=>'<div class="proof case"><b>'+ch.title+'</b><p>'+ch.body+'</p><p><strong>'+u.choice+'</strong> · '+ch.answer+'</p>'+(!demo?button('edit'+(20+ch.i),u.change):'')+'</div>').join('');
 const insight=(p.repeat?[first]:p.choices).map(ch=>'<h3>'+(p.repeat?u.look:ch.title)+'</h3><p>'+ch.advice[1]+'</p><div class="cap">'+u.try+'</div><blockquote>'+ch.advice[2]+'</blockquote>').join('');
 return hero(demo?m[1]+' · '+u.sample:u.own,name,'<p><b>'+u.cases+'</b> · '+first.title+' / '+second.title+'</p><p>'+intro+'</p>')+
 '<div class="wrap">'+topicsPanel(all)+'<div id="details" tabindex="-1"><div class="cap">'+topics[topic]+'</div><div class="evidences">'+choice(first)+choice(second)+'</div>'+insight+
 '<details><summary>'+u.more+'</summary>'+proofs+'</details>'+button('paper',u.fragment+' '+arrow,'soft')+'</div></div>'+
 '<p class="fine">'+u.how2+'</p><div class="nav">'+button('resume',back+' '+(demo?u.resume:u.change))+button('print',u.print,'soft')+'</div>'+method();
}
function paper(a){
 const p=profile(a,topic),ch=p.choices[0],k=topic;
 const who=[u.me,u.worker,u.member,u.friend,u.friend][k];
 const turn=(h,t)=>'<div class="turn"><strong>'+h+'</strong><p>'+t+'</p></div>';
 return '<div class="paper"><div class="cap">'+u.fragment+' · '+(demo?u.sample:u.own)+'</div><h1>'+topics[k]+'</h1><h3>'+ch.title+'</h3><p>'+ch.body+'</p><h3>'+u.choice+'</h3><p>'+ch.answer+'</p><blockquote>'+ch.advice[1]+'</blockquote><h3>'+(k?u.example:u.thinking)+'</h3>'+
 turn(who,DATA.firstWords[ch.i])+turn(k?u.me:u.thought,DATA.openings[k])+turn(k?who:u.feeling,DATA.replies[k])+turn(k?u.me:u.action,DATA.endings[k])+
 '<h3>'+u.soon+'</h3><p>'+DATA.practices[k]+'</p><h3>'+u.end+'</h3><p>'+ch.advice[3]+'</p><h3>'+u.yourself+'</h3><blockquote>'+DATA.journals[k]+'</blockquote></div>'+
 '<div class="nav">'+button('summary',back+' '+u.return)+button('advance',u.other+' '+arrow,'soft')+'</div>';
}
function render(local=false){
 if(mode!=='test')window.testHeader?.();
 const a=demo?sample:answers;
 page.innerHTML=mode==='test'?test():mode==='summary'?summary(a):paper(a);
 const b=document.querySelector('header button');
 b.dataset.act=demo?'resume':'demo';b.textContent=demo?u.resume:u.demo;
 document.querySelector('footer').hidden=mode==='test'&&step!==0;
 if(local){
  const cur=page.querySelector('[aria-pressed=true]');cur.focus({preventScroll:true});
  if(innerWidth<740)page.querySelector('#details').scrollIntoView({block:'start'});
 }else{
  page.focus({preventScroll:true});window.scrollTo(0,0);
 }
}
page.addEventListener('change',e=>{
 if(e.target.type!=='radio')return;
 answers[+e.target.name.slice(1)]=+e.target.value;
 page.querySelector('#error').textContent='';
});
page.addEventListener('submit',e=>{
 e.preventDefault();
 const missing=[...page.querySelectorAll('fieldset')].find(el=>!el.querySelector(':checked'));
 if(missing){page.querySelector('#error').textContent=u.missing;missing.querySelector('input').focus();return;}
 if(step<14)step++;
 else{
   topic=featured(answers);mode='summary';
   if(!offered){
     offered=true;
     window.testActivity?.('finish');
     if(window.resultEmailStep?.('eq',topics.map((_,k)=>profile(answers,k).count),()=>render(),DATA.practices[topic]))return;
   }
 }
 render();
});
document.addEventListener('click',e=>{
 const action=e.target.closest('button[data-act]')?.dataset.act;
 if(!action)return;
 if(action==='print'){window.print();return;}
 if(/^t[0-4]$/.test(action)){topic=+action[1];render(true);return;}
 if(action==='prev'){step=Math.max(step-1,0);}
 if(action==='demo'){mode='summary';demo=true;topic=featured(sample);}
 if(action==='resume'){
   begin();
   mode='test';demo=false;
 }
 if(action==='result'){mode='summary';topic=featured(answers);}
 if(action==='summary')mode='summary';
 if(action==='paper')mode='paper';
 if(action==='advance')topic=(topic+1)%5;
 if(action.startsWith('edit')){const i=+action.slice(4);step=i<20?Math.floor(i/4):5+i-20;mode='test';}
 render();
});
render();
})();
