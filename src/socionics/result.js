'use strict';
function socionicsResult(stage,d,scores,pay,code){
 const {id,sides}=classifySocionics(scores),p=d.profiles[id],u=d.view,product=d.products.socionics;
 const icon=n=>`<svg class="icon i-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.icons[n]}</svg>`;
 const price=`<bdi>${product.money}</bdi>`;
 const buy=`<button class="cta" data-buy><span>${u.buy.replace('{price}',price)}</span>${icon('arrow')}</button>`;
 const name=`<bdi>${p.alias} (${p.code})</bdi>`;
 const basis=u.basis.replace('{type}',`<strong>${name}</strong>`);
 const preview=i=>'preview/'+i+'.webp',close=`<button class="close square" aria-label="${u.close}">${icon('close')}</button>`;
 const axis=(a,i)=>{
   const n=scores[i],pct=100*n/32,side=sides[i];
   const hint=n===16?(scores.length===5?u.clarified:''):Math.abs(n-16)<=2?u.slight:'';
   return `<div class="axis"><h3>${a.title}<span><bdi dir="ltr">${n} / 32</bdi></span></h3>
   <div class="rail" style="--pos:${pct}%"><span style="left:${Math.min(50,pct)}%;width:${Math.abs(pct-50)}%"></span></div>
   <div class="poles">${[a.left,a.right].map((s,k)=>k===side?'<b>'+s+'</b>':'<span>'+s+'</span>').join('')}</div>
   <p>${hint?'<strong>'+hint+'</strong> · ':''}${a.notes[side]}</p></div>`;
 };
 const panel=document.getElementById('sc-socionics');
 const reports=document.getElementById('reports');
 reports.hidden=true;
 // A single, real order form serves both the offer and the sample viewer.
 stage.innerHTML=`<div class="sr">
   <div class="main-grid sc-print">
    <section class="hero ${p.alias.length>8?'long-name':''}">
     <div class="art"><img src="/socionics/portraits/${p.slug}.webp" alt=""></div>
     <div class="hero-top"><div class="overline"><i></i>${u.nearest}</div>
      <div class="title-row"><h1>${p.alias}</h1><span class="code">${p.code}</span></div>
      <p class="subtitle">${p.name}</p></div>
     <p class="lead">${u.leads?.[id]||p.about}</p>
     <button class="explain">${icon('info')} ${u.why}</button>
    </section>
    <section class="example">
     <h2>${u.heard}</h2>
     <div class="choices" role="group" aria-label="${u.heard}">${[u.friends,u.work,u.couple].map((s,i)=>`<button data-scene="${i}">${s}</button>`).join('')}</div>
     <div aria-live="polite">
      <p id="situation"></p>
      <div class="speech"><div><h3>${u.intent}</h3><p id="intent"></p></div><div class="exchange">${icon('arrow')}</div>
       <div><h3>${u.taken}</h3><p id="heard"></p></div></div>
      <div class="try"><h3>${icon('bulb')}${u.trySay}</h3><p id="line"></p>
       <button id="copy" class="square" aria-label="${u.copyPhrase}" title="${u.copyPhrase}">${icon('copy')}${icon('check')}</button></div>
     </div>
    </section>
    <aside id="report" aria-labelledby="report-title">
     <div class="product"><div class="overline">${icon('doc')}${u.basisTitle}</div>
      <h2 id="report-title">${product.title}</h2><p class="basis">${basis}</p>
      <button class="papers" data-preview aria-label="${u.preview}">
       <span class="spread">${[2,6,4].map(i=>`<img loading="lazy" alt="" src="${preview(i)}">`).join('')}</span>
       <span class="page-count">PDF · ${u.pages}</span><span class="mag">${icon('search')}</span>
      </button>
      <p class="pitch">${u.pitch}</p>
      <ul class="benefits">${[u.situations,u.phrases,u.tasks].map(t=>`<li>${icon('check')}<span>${t}</span></li>`).join('')}</ul>
      ${buy}<div class="terms">${u.once}</div>
      <button class="see" data-preview>${icon('eye')}${u.preview}</button>
     </div>
    </aside>
    <section class="scales" id="sc-axes"><h2>${u.scales}</h2>
     <p class="caption">${d.lang==='ru'?'Метка показывает, к какому полюсу ближе ваши ответы. Середина каждой шкалы — 16 баллов.':d.scoring}</p><div id="rows">${d.axes.map(axis).join('')}</div>
     <p class="note">${d.note}</p></section>
    <div class="other"><h2>${u.other}</h2>
     <a href="types/${p.slug}/">${icon('story')}<bdi>${p.label}</bdi>${icon('right')}</a>
     <button id="sc-pair">${icon('compare')}${u.compare}${icon('right')}</button>
     <a href="../portrait/">${icon('user')}${d.account}${icon('right')}</a>
     <button id="sc-print">${icon('download')}${d.print}${icon('right')}</button>
     <button id="sc-again">${icon('turn')}${d.again}${icon('right')}</button>
    </div>
   </div>
   <div class="mobile"><div><b>${u.report}</b><span>${name} · ${price}</span></div><button>${u.inside}${icon('arrow')}</button></div>
   <dialog id="sc-why" aria-label="${u.why}">${close}<div class="overline">${u.nearest}</div>
    <h2>${name}</h2><p>${d.scoring} ${u.middle}</p>
    <div id="breakdown">${d.axes.map((a,i)=>`<div class="scoreInfo"><span>${a.title}<br><strong>${sides[i]?a.right:a.left}</strong>
     ${scores[i]===16&&scores.length===5?`<br>${u.clarified} · ${u.choices?.[i]?.[sides[i]]||a.notes[sides[i]]}`:scores[i]!==16&&Math.abs(scores[i]-16)<=2?' · '+u.slight:''}</span><bdi dir="ltr">${scores[i]} / 32</bdi></div>`).join('')}</div>
    <p>${p.example}</p><p class="note">${d.note} <a href="method/">${d.method}</a></p>
    <button class="secondary" id="sc-see-axes">${u.seeScales} ${icon('right')}</button>
   </dialog>
   <dialog id="sc-pair-view" aria-label="${u.compare}">${close}
    <div class="overline">${u.nearest}</div><h2>${name}</h2>
    <label class="sc-picker">${u.withType}<select class="ym-disable-keys">${d.profiles.map((other,i)=>i===id?'':`<option value="${i}">${other.label}</option>`).join('')}</select></label>
    <div class="related" aria-live="polite"></div>
    <button class="secondary">${d.products.socduo.title} · ${d.products.socduo.money} ${icon('right')}</button>
   </dialog>
   <dialog id="preview" aria-label="${u.preview}">${close}<h2>${product.title}</h2>
    <p class="caption">${u.demo} <strong>${name}</strong></p><div class="sheetview"><img alt="${d.preview}"></div>
    <div class="pages"><button class="square prev" aria-label="${d.back}">${icon('left')}</button>
     <bdi dir="ltr" aria-live="polite"></bdi><button class="square next" aria-label="${d.next}">${icon('right')}</button>
     <a class="external" target="_blank" rel="noopener" href="${product.file}">PDF ↗</a></div>${buy}
   </dialog>
   <dialog id="sc-pay" aria-label="${product.title}">${close}<div class="overline">${u.basisTitle}</div></dialog>
   <div id="notice" role="status"></div>
 </div>`;
 const q=s=>stage.querySelector('.sr '+s),all=s=>[...stage.querySelectorAll('.sr '+s)];
 const order=q('#sc-pay'),gallery=q('#preview'),offer=q('#report'),mobile=q('.mobile');
 order.append(panel);
 pay.show('socionics',code);
 const scene=i=>{
   const {axis,scene,lines,heard}=u.dialogues[i],side=sides[axis];
   const values=u.custom?.[id]?.[i]||[scene,u.dialogues[i].intent[side],heard[side],lines[side]];
   ['situation','intent','heard','line'].forEach((key,k)=>q('#'+key).textContent=values[k]);
   all('[data-scene]').forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)));
   q('#copy').classList.remove('ok');
 };
 all('[data-scene]').forEach((b,i)=>b.onclick=()=>scene(i));scene(0);
 q('#copy').onclick=async()=>{
   const line=q('#line');
   try{
    await navigator.clipboard.writeText(line.textContent);
    q('#copy').classList.add('ok');q('#notice').textContent=u.copied;
    setTimeout(()=>{if(q('#notice'))q('#notice').textContent=''},1800);
   }catch{window.getSelection().selectAllChildren(line)}
 };
 for(const el of all('dialog')){
   el.querySelector('.close').onclick=()=>el.close();
   el.onclick=e=>{const b=el.getBoundingClientRect();if(e.target===el&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))el.close()};
 }
 q('.explain').onclick=()=>q('#sc-why').showModal();
 q('#sc-see-axes').onclick=()=>{q('#sc-why').close();q('#sc-axes').scrollIntoView()};
 const pair=q('#sc-pair-view'),select=pair.querySelector('select');
 select.value=String(id===15?1:15);
 select.onchange=()=>{
   const other=d.profiles[+select.value],bits=pairSides(+select.value);
   const i=bits.findIndex((v,j)=>v!==sides[j]),a=d.axes[i];
   pair.querySelector('.related').innerHTML=`<h3>${a.title}</h3>
    <p><bdi>${p.code}</bdi> · ${a.notes[sides[i]]}</p>
    <p><bdi>${other.code}</bdi> · ${a.notes[bits[i]]}</p><p>${a.ask}</p>`;
 };
 q('#sc-pair').onclick=()=>{select.onchange();pair.showModal()};
 pair.querySelector('.secondary').onclick=()=>{
   pair.close();
   document.getElementById('sc-first').value=id;
   document.getElementById('sc-second').value=select.value;
   document.getElementById('sc-compare').click();
   document.getElementById('sc-socduo').scrollIntoView();
 };
 let current=1,x=0;
 const rtl=d.lang==='ar'?-1:1;
 function slide(n){
   current=(n+5)%6+1;
   q('.sheetview img').src=preview(current);
   q('.pages bdi').textContent=current+' / 6';
 }
 all('[data-preview]').forEach(b=>b.onclick=()=>{slide(1);gallery.showModal()});
 q('.prev').onclick=()=>slide(current-1);
 q('.next').onclick=()=>slide(current+1);
 gallery.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key))slide(current+rtl*(e.key==='ArrowRight'?1:-1))};
 gallery.ontouchstart=e=>x=e.touches[0].clientX;
 gallery.ontouchend=e=>{const diff=x-e.changedTouches[0].clientX;if(Math.abs(diff)>50)slide(current+rtl*Math.sign(diff))};
 all('[data-buy]').forEach(b=>b.onclick=()=>{
   gallery.close();order.showModal();panel.querySelector('details').open=true;
   panel.querySelector('input').focus({preventScroll:true});order.scrollTop=0;
 });
 q('.mobile button').onclick=()=>offer.scrollIntoView({block:'start'});
 const watch=new IntersectionObserver(([entry])=>{mobile.hidden=entry.isIntersecting},{rootMargin:'0px 0px -90px 0px'});
 watch.observe(offer);
 const area=new IntersectionObserver(([entry])=>{mobile.inert=!entry.isIntersecting});
 area.observe(q('.main-grid'));
 const resize=new ResizeObserver(()=>offer.classList.toggle('tall',offer.offsetHeight+92>innerHeight));
 resize.observe(offer);resize.observe(document.documentElement);
 const jump=()=>{if(location.hash==='#reports'||location.hash==='#sc-personal')offer.scrollIntoView()};
 window.addEventListener('hashchange',jump);
 if(location.hash)requestAnimationFrame(jump);
 return ()=>{
   watch.disconnect();area.disconnect();resize.disconnect();window.removeEventListener('hashchange',jump);
   reports.hidden=false;document.getElementById('sc-more').before(panel);
 };
}
