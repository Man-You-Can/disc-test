function initDuoEntry([title,note,body,back,start,cost,arrow]){
 const app=document.getElementById('bfApp');
 if(!app)return;
 const from=location.hash==='#duo';
 function link(){
  const target=app.querySelector(from?'.bf-profile':'#bfRelated')||app.querySelector('.bf-sum'),box=document.getElementById('bfStartBox');
  if(from&&box&&!app.querySelector('#duoNote')){
   const p=document.createElement('p');p.id='duoNote';p.className='bp-before';
   p.textContent=title+' · '+note;
   box.before(p);
  }
  if(!target||document.getElementById('duoNext'))return;
  const entry=document.createElement('aside');entry.id='duoNext';
  const heading=document.createElement('h3'),copy=document.createElement('p'),a=document.createElement('a');
  heading.textContent=title;copy.textContent=body+'\u00a0·\u00a0'+cost;
  a.href='duo/';a.className='btn';a.textContent=(from?back:start)+' '+arrow;
  if(from){
   entry.className='card no-print';
   entry.append(heading,copy,a);
   target.before(entry);
  }else{
   a.className='rec pair';
   a.innerHTML='<span class="recicon">'+situationIcon('pair')+'</span>';
   const action=document.createElement('span');
   action.className='reclink';
   action.innerHTML='<span></span>'+situationIcon('right');
   action.firstChild.textContent=start;
   a.append(heading,copy,action);
   entry.append(a);
   target.prepend(entry);
  }
 }
 new MutationObserver(link).observe(app,{childList:true});
 link();
}
