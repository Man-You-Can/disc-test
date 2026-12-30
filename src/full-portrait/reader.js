document.querySelectorAll(".fan img").forEach((img,i)=>{img.src=thumbs[[3,7,0][i]]});
const rtl=document.documentElement.dir==='rtl',sign=rtl?-1:1;
const number=(s,n)=>s.replace('{n}',n);
const el=id=>document.getElementById(id);
const many=sel=>[...document.querySelectorAll(sel)];
const shelf=el('shelf'),backPages=el('backPages'),morePages=el('morePages');
many('.cover-stack img').forEach((img,i)=>{img.src=thumbs[i?3:7]});
shelf.innerHTML=sheetNames.map((t,i)=>'<button data-sample="'+(i+1)+'" class="leaf" aria-label="'+number(U.page,i+1)+'. '+t+'"><span class="leaf-sheet"><img alt="" loading="lazy" width="420" height="594" src="'+thumbs[i]+'"><span>@@zoom@@</span></span><span class="leaf-name"><b>'+String(i+1).padStart(2,'0')+'</b>'+t+'</span></button>').join('');
const leaves=many('.leaf');
function stride(){return Math.abs(leaves[1].offsetLeft-leaves[0].offsetLeft)}
function perView(){return Math.max(1,Math.floor((shelf.clientWidth+4+(stride()-leaves[0].offsetWidth))/stride()))}
function firstVisible(){return Math.max(0,Math.min(10-perView(),Math.round(Math.abs(shelf.scrollLeft)/stride())))}
let shelfWidth=shelf.clientWidth,anchor=0;
function pageStats(){
 if(!shelf.clientWidth)return;
 const i=firstVisible();
 if(shelf.clientWidth===shelfWidth)anchor=i;
 el('shelfCount').textContent=number(U.number,(i+1)+'–'+(i+perView()));
 backPages.disabled=Math.abs(shelf.scrollLeft)<2;
 morePages.disabled=shelf.scrollWidth-shelf.clientWidth-Math.abs(shelf.scrollLeft)<2;
}
function flipShelf(delta){
 const i=firstVisible(),next=Math.max(0,Math.min(10-perView(),i+delta*perView()));
 shelf.scrollTo({left:sign*(next===10-perView()?shelf.scrollWidth:next*stride()),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
backPages.onclick=()=>flipShelf(-1);morePages.onclick=()=>flipShelf(1);
shelf.addEventListener('scroll',pageStats,{passive:true});
// WebKit keeps an absolute horizontal offset when an RTL grid changes width.
new ResizeObserver(()=>{
 if(shelfWidth!==shelf.clientWidth){
   shelfWidth=shelf.clientWidth;
   shelf.scrollLeft=sign*stride()*Math.min(anchor,10-perView());
 }
 pageStats();
}).observe(shelf);
shelf.onkeydown=e=>{
 let i=leaves.indexOf(e.target),next={ArrowLeft:i-sign,ArrowRight:i+sign,Home:0,End:9}[e.key];
 if(next===undefined)return;e.preventDefault();leaves[Math.max(0,Math.min(9,next))].focus()
};
pageStats();


const reader=el('reader');
const tabs=many('[role=tab]');
function scene(i){
 const c=cases[i],panel=el('example');
 tabs.forEach((b,j)=>{b.setAttribute('aria-selected',i===j);b.tabIndex=i===j?0:-1});
 panel.setAttribute('aria-labelledby','topic'+i);
 panel.style.setProperty('--scene',c.color);panel.style.setProperty('--shade',c.shade);
 const graph=c.bars?c.bars.map(([name,v,max=100])=>'<div class="scale"><span>'+name+'</span><i style="--value:'+v/max*100+'%"></i><b>'+v.toLocaleString(locale)+'</b></div>').join('')+'<div class="reply"><b>'+c.advice+'</b><blockquote>'+c.reply+'</blockquote></div>':c.weeks.map((s,k)=>'<div class="week"><b>0'+(k+1)+'</b><span>'+s+'</span></div>').join('');
 panel.innerHTML='<div class="scene"><span class="tag">'+c.tag+'</span><h3>'+c.title+'</h3><p>'+c.desc+'</p><button class="text-btn" data-sample="'+c.page+'"><img alt="" class="example-thumb" src="'+thumbs[c.page-1]+'">'+number(U.page,c.page)+' @@zoom@@</button></div><div class="scene-sheet"><div class="scene-label">'+c.label+c.icon+'</div>'+graph+'</div>';
}
tabs.forEach((b,i)=>{b.onclick=()=>scene(i);b.onkeydown=e=>{
 let next={ArrowLeft:(i+4-sign)%4,ArrowRight:(i+sign)%4,Home:0,End:3}[e.key];if(next===undefined)return;
 e.preventDefault();scene(next);tabs[next].focus()
}});
let page=1,asText=false;
function turn(n){
 page=Math.min(10,Math.max(1,n));
 el('sheet').src=pages[page-1];el('sheet').alt=number(U.pageName,page)+'. '+copy[page-1].split('\n')[0];
 el('accessible').textContent=copy[page-1];el('accessible').hidden=!asText;el('scale').hidden=asText;
 el('readText').setAttribute('aria-pressed',String(asText));el('readText').textContent=asText?U.sheet:U.text;
 el('scale').classList.remove('big');el('scale').setAttribute('aria-label',U.zoom);
 el('pageNum').textContent=number(U.number,page);el('prev').disabled=page===1;el('next').disabled=page===10;
 const box=reader.querySelector('.reader-body');box.scrollTo(0,0);
}
function showPage(n){asText=false;reader.showModal();turn(n);reader.querySelector('[data-close]').focus({preventScroll:true})}
el('prev').onclick=()=>turn(page-1);el('next').onclick=()=>turn(page+1);
el('readText').onclick=()=>{asText=!asText;turn(page)};
el('scale').onclick=()=>{let on=el('scale').classList.toggle('big');el('scale').setAttribute('aria-label',on?U.shrink:U.zoom);reader.querySelector('.reader-body').scrollTo(0,0)};
reader.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(page+(e.key==='ArrowRight'?sign:-sign))}};
let touch;reader.ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null};
reader.ontouchend=e=>{if(!touch||asText||el('scale').classList.contains('big'))return;const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;if(Math.abs(x)>62&&Math.abs(x)>2*Math.abs(y))turn(page+(x<0?sign:-sign));touch=null};
