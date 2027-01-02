'use strict';
// A single report view for the browser, public samples and print.
function feedbackReport(t,s,meta={}){
 const esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
 const num=n=>n==null?'—':new Intl.NumberFormat(t.locale,{minimumFractionDigits:1,maximumFractionDigits:1}).format(Math.sign(n)*Math.floor(Math.abs(n)*10+.500000000001)/10||0);
 const date=d=>d?new Intl.DateTimeFormat(t.locale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(d)):'';
 const team=s.form==='team',rows=s.rows;
 const title=team?t.ui.team:t.ui.report;
 const focus=({leadership:['leadership','delegate','development','decision'],communication:['communication','conflict','composure'],teamwork:['teamwork','communication','ownership'],development:['initiative','adaptability','problem','development']})[meta.goal]||[];
 const priorities=rows.filter(r=>r.external!=null).sort((a,b)=>focus.includes(b.id)-focus.includes(a.id)||
   (b.kind==='context')-(a.kind==='context')||Math.abs(b.delta)-Math.abs(a.delta)||a.id.localeCompare(b.id));
 const selected=priorities.slice(0,2);
 const roles=Object.keys(t.roles).filter(k=>rows.some(r=>r.groups[k]!=null));
 const sources=[t.self,...roles.map(k=>t.roles[k])].join(' · ');
 const groupLegend=roles.map((r,i)=>'<span><b class="g'+i+'">'+(i+1)+'</b> '+t.roles[r]+'</span>').join('　');
 const groupMarkers=r=>roles.map((k,i)=>r.groups[k]==null?'':`<small class="g${i}" style="inset-inline-start:${(r.groups[k]-1)*25}%;top:${i*13+13}px">${i+1}</small>`).join('');
 const actions=r=>t.items.filter(x=>x.skill===r.id&&r.items.includes(+x.id.slice(-1)));
 const question=r=>t.questions[r.id];
 const label=r=>t[r.id];
 const marker=(n,k)=>n==null?'':`<i class="${k}" style="inset-inline-start:${(n-1)*25}%"></i>`;
 const value=n=>`<bdi dir="ltr">${num(n)}</bdi>`;
 const axis=`<div class="axis"><span></span><div class="ticks">${[1,2,3,4,5].map(x=>' <span>'+x+'</span>').join('')}</div><span>Δ</span></div>`;
 const bar=r=>`<div class="axis"><strong>${label(r)}</strong><div class="line">${marker(r.self,'me')}${marker(r.external,'them')}${groupMarkers(r)}</div>${value(r.delta)}</div>`;
 const page=(heading,body,n)=>`<section class="sheet"><header><b>DISC</b> / ${t.title}${meta.brand?` · <bdi>${esc(String(meta.brand).slice(0,44))}</bdi>`:""}<span>${String(n).padStart(2,'0')}</span></header><h2>${heading}</h2>${body}</section>`;
 const cover=page(title,`<div class="cover"><div class="caption">${team?t.business:t[s.form]} · ${t.locale}</div>
   <h1><bdi>${esc(meta.name)}</bdi></h1><div>${date(meta.from)} — ${date(meta.to)}</div>
   <p>${esc(meta.purpose)}</p><p>${sources}</p><p>${t.ui.audience} · ${team?t.ui.hr+" / "+t.ui.owner:t.ui.recipient}</p><div class="caption">${t.ui.completed} · ${date(meta.closed)} · ${s.version}</div></div>
   <h3>${t.overview}</h3>${selected.map(r=>`<article><b>${label(r)} · Δ ${value(r.delta)}</b><p>${t[r.kind]} ${question(r)}</p></article>`).join('')}
   ${selected[0]?`<p><b>${t.choose}</b> · ${actions(selected[0])[0].action}</p>`:""}<p>${t.pilot}</p>`,1);
 let n=2,out=cover;
 const findings=['context','strength','more','less','practice','close','missing'].flatMap(k=>{
   const ids=rows.filter(x=>x.kind===k);
   if(!ids.length)return [];
   return [`<article><b>${t[k]}</b><div>${ids.map(r=>label(r)).join(' · ')}</div></article>`];
 });
 out+=page(t.reading,`<p>${t.signs}</p><p>${t.method} ${team?t.weight:t.rule}</p>
   <div class="finding-list">${findings.join('')}</div>
   <p>${t.composition}</p><p>${t.pilot}</p>`,n++);
 for(let j=0;j<rows.length;j+=5){
   const part=rows.slice(j,j+5);
   out+=page(t.overview,`<p class="legend"><i class="me"></i> ${t.self}　<i class="them"></i> ${t.external}</p><p class="note">${groupLegend}</p>${axis}<div style="--groups:${roles.length}">${part.map(bar).join('')}</div>
   <table><thead><tr><th>${t.ui.skill}</th><th>${t.self}</th><th>${t.external}</th>${roles.map((k,i)=>`<th>${i+1}</th>`).join("")}<th>Δ</th></tr></thead><tbody>${part.map(r=>`<tr><th>${label(r)}</th><td>${value(r.self)}</td><td>${value(r.external)}</td>${roles.map(k=>`<td>${value(r.groups[k])}</td>`).join("")}<td>${value(r.delta)}</td></tr>`).join('')}</tbody></table>
   <p class="note">${t.method} ${t.composition}</p>`,n++);
 }
 for(let j=0;j<rows.length;j+=3){
   out+=page(title,rows.slice(j,j+3).map(r=>`<article><div class="caption"><bdi dir="ltr">${r.items.length} / 3</bdi> · Δ ${value(r.delta)}</div><h3>${label(r)}</h3>
   <div class="metrics">${[[t.self,r.self],[t.external,r.external],...Object.entries(r.groups).map(([k,v])=>[t.roles[k],v])].map(([k,v])=>`<span>${k} <b>${value(v)}</b></span>`).join('')}</div>
   <p><strong>${t[r.kind]}</strong> ${t.contexts[r.kind]} ${Object.keys(r.groups).length===1?t.oneGroup:''}</p><p>${r.external==null?'':question(r)}</p>
   <ul>${actions(r).map(x=>'<li>'+x.action+'</li>').join('')}</ul></article>`).join(''),n++);
 }
 if(selected.length)out+=page(t.choose,selected.map(r=>`<article><h3>${label(r)}</h3><p>${question(r)}</p>
   <b>${actions(r)[0].action}</b><ol>${[t.first,t.second,t.third,t.fourth].map((x,i)=>`<li>${team?['1–15','16–45','46–75','76–90'][i]:t.ui.weekLabel.replace('{n}',i+1)} · ${x}${i===1?' — '+actions(r)[1].action:''}</li>`).join('')}</ol></article>`).join('')+
   `<p><b>${team?t.checkIn:t.discussion}</b></p><p>${t.outcome}</p><p>${team?t.ui.team:t.choose} · <bdi>disc-test.org/${t.lang==='en'?'':t.lang+'/'}360-feedback/start/</bdi></p><p class="note">${t.pilot} · ${s.version}</p>`,n++);
 return `<div class="report360">${out}</div>`;
}
if(typeof module!=='undefined')module.exports=feedbackReport;
