'use strict';
function loyaltySummary(t,w,r){
 const E=x=>String(x??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[k]));
 const signed=n=>n==null?'—':'<bdi dir="ltr">'+(n>0?'+':n<0?'−':'')+Math.abs(n)+'</bdi>';
 const pct=(n,total)=>(n/total).toLocaleString(t.lang,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1});
 const day=d=>new Date(d).toLocaleString(t.lang,{dateStyle:'medium',timeStyle:'short',timeZone:w.config.zone});
 const table=(headers,rows)=>'<div class="lo-table"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 if(r.state!=='ready')return '<p>'+t.insufficient+'</p>';
 const c=w.config,n=r.n,k=w.kind;
 const ltr=value=>'<bdi dir="ltr">'+value+'</bdi>';
 const counts=[r.p,r.m,r.d],labels=[t.supporters+' '+ltr('(9–10)'),t.neutral+' '+ltr('(7–8)'),t.critics+' '+ltr('(0–6)')];
 const group=counts.map((x,i)=>[labels[i],x,pct(x,n)]);
 const codes=k==='customer'?['quality','price','speed','service','ease','support','other']:['manager','pay','growth','load','team','conditions','recognition','other'];
 let s=`<div class="lo-report"><p>${E(c.brand)}${w.title===c.brand?'':' · '+E(w.title)} · ${t.wave} ${w.seq}</p>
 <h2>${t[k].title}</h2><p>${day(w.starts)} — ${day(w.closed||w.due)} · ${E(c.zone)} · ${c.mode==='open'?t.openMode:t.personal}</p>
 <div class="lo-big">${signed(r.index)}</div>
 <div dir="ltr" class="lo-range" aria-hidden="true"><i style="left:${(r.index+100)/2}%"></i></div><div class="lo-ticks" dir="ltr"><span>−100</span><span>0</span><span>+100</span></div><p>${t.context.responseCount} · ${ltr('<b>'+n+'</b>'+(r.invited?' / '+r.invited:''))} · ${r.invited?t.rateText+' '+pct(n,r.invited):t.openHint}</p>
 ${n<30?'<p>'+t.small+'</p>':''}${r.delta!=null?'<p>'+t.trend+' · '+day(r.previousDate)+' '+signed(r.previous)+' → '+signed(r.index)+' (Δ '+signed(r.delta)+')</p>':''}
 <div class="lo-dist">${counts.map((x,i)=>'<i class="lo-color'+i+'" style="width:'+100*x/n+'%"></i>').join('')}</div>
 ${table(['',t.responses,'%'],group)}`;
 if(r.h)s+='<div class="lo-hist">'+r.h.map((x,i)=>'<div><span>'+x+'</span><i style="height:'+Math.round(54*x/Math.max(...r.h))+'px"></i><b>'+i+'</b></div>').join('')+'</div>';
 if(r.segments.length)s+=table([t.segment,t.responses,ltr('9–10'),ltr('7–8'),ltr('0–6'),t.context.index,'Δ'],r.segments.map(x=>[E(x.name||'—'),x.n,x.p,x.m,x.d,signed(x.index),signed(x.delta)]));
 else if(c.segments.length>1)s+='<p>'+t.limit+'</p>';
 s+='<div class="lo-analysis">';
 for(const field of ['reasons','tags']){
   const x=r[field];if(!x)continue;
   s+='<h3>'+(field==='tags'?t.context.commentsTitle:t.context.reasonsTitle)+'</h3>'+table(['',t.responses+' / '+x.n,'%'],x.items.map(y=>[t[k].topics[codes.indexOf(y.code)],y.count,pct(y.count,x.n)]));
   if(field==='reasons')s+='<h3>'+t.action+'</h3>'+x.items.map(y=>'<p><b>'+t[k].topics[codes.indexOf(y.code)]+' · '+ltr(y.count+' / '+x.n)+'</b> '+t[k].tips[codes.indexOf(y.code)]+'</p>').join('');
 }
 for(const item of r.extra){
   const f=c.extra[item.i],l=f.question[t.lang]?t.lang:c.lang;
   s+='<h3>'+E(f.question[l])+(l===t.lang?'':' · '+l)+'</h3>'+table(['',t.responses+' / '+item.n,'%'],item.counts.map((v,i)=>[f.scale?i+1:E(f.options[i][l]),v,pct(v,item.n)]));
   if(item.mean!=null)s+='<p>'+t.context.average+' · '+ltr(item.mean.toLocaleString(t.lang)+' / 5')+'</p>';
 }
 return s+'<div class="lo-method"><h3>'+t[k].question+'</h3><p>'+t.guide+'</p><p dir="ltr">100 × ('+r.p+' − '+r.d+') / '+n+' ≈ '+signed(r.index)+'</p><small>'+c.version+' · '+day(w.closed||w.due)+'</small></div></div></div>';
}
if(typeof module!=='undefined')module.exports=loyaltySummary;
