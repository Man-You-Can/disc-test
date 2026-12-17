function initDuoEntry([title,note,body,back,start,cost,arrow]){
 const app=document.getElementById('bfApp');
 if(!app)return;
 const from=location.hash==='#duo';
 function link(){
  const target=app.querySelector(from?'.bf-profile':'#bfDetails')||app.querySelector('.bf-sum'),box=document.getElementById('bfStartBox');
  if(from&&box&&!app.querySelector('#duoNote')){
   const p=document.createElement('p');p.id='duoNote';p.className='bp-before';
   p.textContent=title+' · '+note;
   box.before(p);
  }
  if(!target||document.getElementById('duoNext'))return;
  const entry=document.createElement('aside');entry.id='duoNext';entry.className='card no-print';
  const heading=document.createElement('h3'),copy=document.createElement('p'),a=document.createElement('a');
  heading.textContent=title;copy.textContent=body+' · '+cost;
  a.href='duo/';a.className='btn';a.textContent=(from?back:start)+' '+arrow;
  entry.append(heading,copy,a);
  if(from)target.before(entry);else target.after(entry);
 }
 new MutationObserver(link).observe(app,{childList:true});
 link();
}
