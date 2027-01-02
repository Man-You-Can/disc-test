/* QR-код (ISO/IEC 18004) без сторонних библиотек: байтовый режим, уровень коррекции M, версии 1–10 (до 213 байт).
   Нужен печатной версии теста (src/print.js → scripts/make-pdf.js) и материалам для ведущих. Алгоритм — по открытому описанию
   стандарта (построение как в библиотеке Nayuki «QR Code generator»). qrSVG(text, o) → строка <svg> из квадратов модулей
   с полем в 4 модуля; o.dark — цвет, o.size — размер в CSS-единицах. Проверка распознавания — scripts/qr-check.swift. */
var QR_ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // кодовых слов коррекции на блок, уровень M, версии 1–10
var QR_BLOCKS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];          // число блоков, уровень M

function qrMatrix(text){
  var bytes = [], s = unescape(encodeURIComponent(String(text)));   // UTF-8
  for(var i=0;i<s.length;i++) bytes.push(s.charCodeAt(i));
  var rawModules = function(v){ var r=(16*v+128)*v+64; if(v>=2){ var n=Math.floor(v/7)+2; r-=(25*n-10)*n-55; if(v>=7) r-=36; } return r; };
  var dataCw = function(v){ return Math.floor(rawModules(v)/8) - QR_ECC_M[v]*QR_BLOCKS_M[v]; };
  var ver = 0;
  for(var v=1; v<=10; v++){ if(4 + (v<10?8:16) + bytes.length*8 <= dataCw(v)*8){ ver=v; break; } }
  if(!ver) throw new Error('QR: слишком длинный текст');
  // поток данных: режим «байты», длина, данные, конец, выравнивание, заполнители 0xEC/0x11
  var bits = [];
  var put = function(val, len){ for(var k=len-1;k>=0;k--) bits.push((val>>>k)&1); };
  put(4,4); put(bytes.length, ver<10?8:16); bytes.forEach(function(b){ put(b,8); });
  var cap = dataCw(ver)*8;
  put(0, Math.min(4, cap-bits.length)); put(0, (8-bits.length%8)%8);
  for(var pad=0xEC; bits.length<cap; pad^=0xEC^0x11) put(pad,8);
  var data = []; for(i=0;i<bits.length;i+=8){ var b=0; for(var j=0;j<8;j++) b=(b<<1)|bits[i+j]; data.push(b); }
  // коррекция ошибок Рида — Соломона, поле GF(2^8) с многочленом 0x11D
  var mul = function(x,y){ var z=0; for(var k=7;k>=0;k--){ z=(z<<1)^((z>>>7)*0x11D); z^=((y>>>k)&1)*x; } return z; };
  var eccLen = QR_ECC_M[ver], nBlocks = QR_BLOCKS_M[ver];
  var div = []; for(i=0;i<eccLen-1;i++) div.push(0); div.push(1);
  var root = 1;
  for(i=0;i<eccLen;i++){ for(j=0;j<div.length;j++){ div[j]=mul(div[j],root); if(j+1<div.length) div[j]^=div[j+1]; } root=mul(root,2); }
  var rem = function(d){ var r=div.map(function(){ return 0; }); d.forEach(function(x){ var f=x^r.shift(); r.push(0); div.forEach(function(c,k){ r[k]^=mul(c,f); }); }); return r; };
  var rawCw = Math.floor(rawModules(ver)/8), nShort = nBlocks - rawCw%nBlocks, shortLen = Math.floor(rawCw/nBlocks), blocks = [], k = 0;
  for(i=0;i<nBlocks;i++){ var d = data.slice(k, k+shortLen-eccLen+(i<nShort?0:1)); k+=d.length; var e = rem(d); if(i<nShort) d.push(0); blocks.push(d.concat(e)); }
  var all = [];
  for(i=0;i<blocks[0].length;i++) for(j=0;j<blocks.length;j++) if(i!==shortLen-eccLen || j>=nShort) all.push(blocks[j][i]);
  // матрица: служебные узоры, затем данные, затем маска с наименьшим штрафом
  var size = ver*4+17, M = [], F = [];
  for(i=0;i<size;i++){ M.push([]); F.push([]); for(j=0;j<size;j++){ M[i].push(false); F[i].push(false); } }
  var setF = function(x,y,dark){ M[y][x]=dark; F[y][x]=true; };
  for(i=0;i<size;i++){ setF(6,i,i%2===0); setF(i,6,i%2===0); }
  var finder = function(x,y){ for(var dy=-4;dy<=4;dy++) for(var dx=-4;dx<=4;dx++){ var dist=Math.max(Math.abs(dx),Math.abs(dy)), xx=x+dx, yy=y+dy;
    if(xx>=0&&xx<size&&yy>=0&&yy<size) setF(xx,yy,dist!==2&&dist!==4); } };
  finder(3,3); finder(size-4,3); finder(3,size-4);
  var align = [];
  if(ver>1){ var na=Math.floor(ver/7)+2, step=Math.ceil((ver*4+4)/(na*2-2))*2; align=[6]; for(var pos=size-7; align.length<na; pos-=step) align.splice(1,0,pos); }
  align.forEach(function(ay,ii){ align.forEach(function(ax,jj){
    if((ii===0&&jj===0)||(ii===0&&jj===align.length-1)||(ii===align.length-1&&jj===0)) return;
    for(var dy=-2;dy<=2;dy++) for(var dx=-2;dx<=2;dx++) setF(ax+dx,ay+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1); }); });
  var formatBits = function(mask){ var d=(0<<3)|mask, r=d; for(var t=0;t<10;t++) r=(r<<1)^((r>>>9)*0x537); return ((d<<10)|r)^0x5412; };   // уровень M = 00
  var drawFormat = function(mask){ var fb=formatBits(mask), g=function(t){ return ((fb>>>t)&1)!==0; };
    for(var t=0;t<=5;t++) setF(8,t,g(t)); setF(8,7,g(6)); setF(8,8,g(7)); setF(7,8,g(8)); for(t=9;t<15;t++) setF(14-t,8,g(t));
    for(t=0;t<8;t++) setF(size-1-t,8,g(t)); for(t=8;t<15;t++) setF(8,size-15+t,g(t)); setF(8,size-8,true); };
  drawFormat(0);
  if(ver>=7){ var r7=ver; for(i=0;i<12;i++) r7=(r7<<1)^((r7>>>11)*0x1F25); var vb=(ver<<12)|r7;
    for(i=0;i<18;i++){ var bit=((vb>>>i)&1)!==0, a=size-11+i%3, c=Math.floor(i/3); setF(a,c,bit); setF(c,a,bit); } }
  var n = 0;
  for(var right=size-1; right>=1; right-=2){ if(right===6) right=5;
    for(var vert=0; vert<size; vert++) for(j=0;j<2;j++){ var x=right-j, up=((right+1)&2)===0, y=up?size-1-vert:vert;
      if(!F[y][x] && n<all.length*8){ M[y][x]=((all[n>>>3]>>>(7-(n&7)))&1)!==0; n++; } } }
  var maskFn = [function(x,y){return (x+y)%2===0;}, function(x,y){return y%2===0;}, function(x){return x%3===0;}, function(x,y){return (x+y)%3===0;},
    function(x,y){return (Math.floor(x/3)+Math.floor(y/2))%2===0;}, function(x,y){return x*y%2+x*y%3===0;},
    function(x,y){return (x*y%2+x*y%3)%2===0;}, function(x,y){return ((x+y)%2+x*y%3)%2===0;}];
  var applyMask = function(m){ for(var y=0;y<size;y++) for(var x=0;x<size;x++) if(!F[y][x] && maskFn[m](x,y)) M[y][x]=!M[y][x]; };
  var penalty = function(){ var p=0, x, y, run, dark=0;
    var lines = function(get){ for(var a=0;a<size;a++){ run=1; for(var b=1;b<size;b++){ if(get(a,b)===get(a,b-1)){ run++; if(run===5) p+=3; else if(run>5) p++; } else run=1; }
      for(b=0;b+10<size;b++){ var s=''; for(var t=0;t<11;t++) s+=get(a,b+t)?'1':'0'; if(s==='10111010000'||s==='00001011101') p+=40; } } };
    lines(function(a,b){ return M[a][b]; }); lines(function(a,b){ return M[b][a]; });
    for(y=0;y<size-1;y++) for(x=0;x<size-1;x++){ var c=M[y][x]; if(c===M[y][x+1]&&c===M[y+1][x]&&c===M[y+1][x+1]) p+=3; }
    for(y=0;y<size;y++) for(x=0;x<size;x++) if(M[y][x]) dark++;
    p += Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10; return p; };
  var best=0, bestP=Infinity;
  for(var m=0;m<8;m++){ applyMask(m); drawFormat(m); var pp=penalty(); if(pp<bestP){ bestP=pp; best=m; } applyMask(m); }
  applyMask(best); drawFormat(best);
  return M;
}

function qrSVG(text, o){
  o = o || {};
  var M = qrMatrix(text), n = M.length, q = 4, d = '';
  for(var y=0;y<n;y++) for(var x=0;x<n;x++) if(M[y][x]) d += 'M'+(x+q)+' '+(y+q)+'h1v1h-1z';
  var s = n+q*2;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+s+' '+s+'"'+(o.size?' width="'+o.size+'" height="'+o.size+'"':'')+' shape-rendering="crispEdges" role="img"'+
    (o.label?' aria-label="'+String(o.label).replace(/"/g,'&quot;')+'"':'')+'><rect width="'+s+'" height="'+s+'" fill="#fff"/><path d="'+d+'" fill="'+(o.dark||'#000')+'"/></svg>';
}
if (typeof module !== 'undefined' && module.exports) { module.exports = qrSVG; module.exports.qrMatrix = qrMatrix; }

;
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

;
'use strict';
function loyEscape(v){return String(v??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);}
function loyForm(t,kind,form,model,preview){
 const E=loyEscape,k=t[kind],scores=Array.from({length:11},(_,i)=>i);
 const codes=kind==='customer'?['quality','price','speed','service','ease','support','other']:['manager','pay','growth','load','team','conditions','recognition','other'];
 const radio=(name,i,label,selected,required=false)=>`<label><input type="radio" name="${name}" value="${i}" ${selected===i?'checked':''} ${required?'required':''}><span>${E(label)}</span></label>`;
 const follow=k.followUp[model.score<=6?'low':model.score<=8?'middle':'high'];
 return `<div class="lo-form"><h2>${E(form.brand)}</h2>${form.intro?'<p>'+E(form.intro)+'</p>':''}
 <fieldset><legend>${k.question}</legend>
 <div class="lo-scale" dir="ltr">${scores.map(i=>radio('score',i,i,model.score,true)).join('')}</div>
 <div class="lo-ends" dir="ltr"><b dir="auto">0 · ${t.scale.min}</b><b dir="auto">10 · ${t.scale.max}</b></div></fieldset>
 <div id="lo-more" ${model.score==null?'hidden':''}>
 <fieldset><legend>${t.reasons}</legend><p>${t.maxThree}</p>
 <div class="lo-choices">${k.topics.map((v,i)=>`<label><input type="checkbox" name="reason" value="${codes[i]}" ${model.reasons?.includes(codes[i])?'checked':''}>${E(v)}</label>`).join('')}</div></fieldset>
 ${form.comments?`<label><b id="lo-follow" aria-live="polite">${follow}</b><small>${t.context?.[kind+'Hint']||t.commentHint}</small>
 <textarea name="comment" rows="3" maxlength="1000" dir="auto">${E(model.comment)}</textarea></label>`:''}
 ${(form.extra||[]).map((x,i)=>`<fieldset><legend>${E(x.question)}</legend>
 <div class="${x.scale?'lo-scale lo-five':'lo-options'}" dir="${x.scale?'ltr':t.dir}">${(x.scale?[1,2,3,4,5]:x.options).map((label,j)=>radio('ex'+i,j,label,model.extra?.[i])).join('')}</div>
 ${x.scale?'<div dir="ltr" class="lo-ends"><span>'+E(x.options[0])+'</span><span>'+E(x.options[1])+'</span></div>':''}</fieldset>`).join('')}
 </div>${preview?'<p>'+(t.context?.previewHint||t.sample)+'</p>':''}</div>`;
}
function loySync(el,model,t,kind){
 const score=el.querySelector('[name=score]:checked');
 if(score){
   model.score=Number(score.value);
   el.querySelector('#lo-more').hidden=false;
   const f=el.querySelector('#lo-follow');
   if(f)f.textContent=t[kind].followUp[model.score<=6?'low':model.score<=8?'middle':'high'];
 }
 model.comment=el.querySelector('[name=comment]')?.value||'';
 model.reasons=Array.from(el.querySelectorAll('[name=reason]:checked'),x=>x.value);
 for(const x of el.querySelectorAll('[name=reason]'))x.disabled=!x.checked&&model.reasons.length>=3;
 model.extra=[0,1,2].map(i=>el.querySelector('[name=ex'+i+']:checked')).map(x=>x?Number(x.value):null);
}

;
'use strict';
// Parse the same roster for preview, deduplication and transport.
function loyaltyRoster(raw,langs,defaultLang){
 const items=new Map(),errors=[];let duplicates=0;
 const lines=raw.replace(/^\ufeff/,'').split(/\r\n?|\n/);
 let cols=['email','lang','segment'];
 const delim=lines[0].includes(';')?';':',';
 for(const [i,row] of lines.entries()){
   if(!row.trim())continue;
   let quote=false,cell='',cells=[];
   for(let j=0;j<row.length;j++){
    const ch=row[j];
    if(ch==='"'&&quote&&row[j+1]==='"'){cell+='"';j++;}
    else if(ch==='"')quote=!quote;
    else if(!quote&&ch===delim){cells.push(cell.trim());cell='';}
    else cell+=ch;
   }
   cells.push(cell.trim());
   if(!i&&cells.includes('email')){
    cols=cells.map(k=>k==='dept'?'segment':k);
    if(cols.some(k=>!['email','lang','segment'].includes(k))||new Set(cols).size!==cols.length)errors.push(i+1);
    continue;
   }
   const read=k=>cells[cols.indexOf(k)]||'';
   const email=read('email').toLowerCase(),lang=read('lang')||defaultLang,segment=read('segment');
   const old=items.get(email);
   if(quote||cells.length>cols.length||email.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||
     /^[=+@-]/.test(email)||!langs.includes(lang)||segment.length>80||/^[=+@-]/.test(segment)||/[<>\x00-\x1f]/.test(segment+email)||
     old&&(old.lang!==lang||old.segment!==segment))errors.push(i+1);
   else if(old)duplicates++;
   else items.set(email,{email,lang,segment});
 }
 return {people:[...items.values()],duplicates,errors};
}
function loyaltyWall(iso,zone){
 if(!iso)return '';
 const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));
 return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
}
function loyaltyInstant(local,zone){
 if(!local)return null;
 try{
   const base=Date.parse(local+'Z');
   const candidates=new Set([-86400000,0,86400000].map(d=>base+d+base-Date.parse(loyaltyWall(base+d,zone)+'Z')));
   const valid=[...candidates].filter(x=>loyaltyWall(x,zone)===local);
   if(valid.length===1)return new Date(valid[0]).toISOString();
 }catch{}
 throw Object.assign(Error(),{api:'badDue'});
}
if(typeof module!=='undefined')module.exports={loyaltyRoster,loyaltyInstant};
else window.DiscLoyalty=async function mount({target:el,api,lang,t,org,user,languages,money,error,filters:s,signal,mine}){
 const u=t.ui,E=loyEscape,owner=org.role==='owner',kinds=['customer','employee'],names=Object.fromEntries(languages);
 const call=(op,b)=>api('loyalty'+op,{...b,...(d?.mandate?{mandateVersion:t.sales.version}:{})}),$=selector=>el.querySelector(selector);
 const btn=(a,label,v='',primary=false)=>`<button type="button" class="${primary?'lo-primary':''}" data-lo="${a}" data-v="${E(v)}">${E(label)}</button>`;
 const attr=(k,m)=>`name="lo-${k}" data-model="${k}" ${m||''}`;
 const input=(k,label,v='',type='text',extra='')=>`<label>${E(label)}<input ${attr(k,extra)} type="${type}" value="${E(v)}"></label>`;
 const check=(k,label,v)=>`<label class="lo-check"><input type="checkbox" ${attr(k)} ${v?'checked':''}>${E(label)}</label>`;
 const select=(k,label,v,items)=>`<label>${E(label)} <select ${attr(k)}>${items.map(item=>{
   const [key,name]=Array.isArray(item)?item:[item,item];
   return `<option value="${E(key)}" ${String(key)===String(v)?'selected':''}>${E(name)}</option>`;
 }).join('')}</select></label>`;
 const sales=t.sales;
 const legalLinks=()=>'<p>'+[['offer',sales.offer],['refund',sales.returns],['privacy',sales.policy]].map(([path,label])=>`<a target="_blank" rel="noopener noreferrer" href="${t.prefix}${path}/#loyalty">${E(label)}</a>`).join(' · ')+'</p>';
 const row=html=>'<div class="lo-row">'+html+'</div>',card=html=>'<section class="lo-card">'+html+'</section>';
 const box=(k,label,value)=>`<label>${label}<textarea ${attr(k)} rows="6" dir="auto">${E(value)}</textarea></label>`;
 const when=(date,zone)=>date?new Date(date).toLocaleString(lang,{timeZone:zone,timeZoneName:'shortOffset'}):'—';
 const say=key=>t[key]||u[key]||u.invalid;
 const status=w=>w.blocked?u.blocked:say(w.result||w.state);
 const ref=w=>({id:w.id,revision:w.revision});
 const prefix=l=>l==='en'?'/':'/'+l+'/';
 const link=(l,hash)=>location.origin+prefix(l)+'loyalty/respond/#'+hash;
 const encode=people=>people.map(p=>[p.email,p.lang,'"'+p.segment.replaceAll('"','""')+'"'].join(',')).join('\n');
 const productMenu=kinds.map(k=>[k,t[k].title]);
 const all=[['',u.all]];
 let w,list,busy=false,timer,people=[],team=[],preview={},action,report,order,quote,saving=Promise.resolve();
 let d=s.draft,step=s.step||0;
 if(s.org&&s.org!==org.id){for(const k of Object.keys(s))delete s[k];d=null;step=0;}
 s.org=org.id;
 const notice=(msg,bad=false)=>{
   const p=$('#lo-alert');if(p){p.textContent=msg;if(bad){p.scrollIntoView({block:'center'});p.focus();}}
 };
 const actions={Create:t.create,Save:u.save,Apply:u.people,Logo:u.brand,Request:u.topup,Order:u.purchase,Archive:t.archive,Repeat:t.repeat,Action:t.action,Launch:t.launch,Start:t.launch,Pause:t.pause,Resume:t.resume,Extend:t.extend,Close:t.finish,Remind:u.remind,Cancel:u.cancel,Rotate:t.context.rotate};
 const eventText=(x,zone)=>E([actions[x.action.slice(7)]||u.edit,x.name,when(x.at,zone)].filter(Boolean).join(' · '));
 function problem(e){
   if(signal.aborted||e.name==='AbortError')return;
   if(e.api==='session')return error(e);
   const code=({revisionChanged:'conflict',priceChanged:'price',privacyThreshold:'conflictGroup',missingTranslation:'translate',noEntitlement:'deficit',size:'capacity'})[e.api]||e.api;
   notice((code?say(code):u.unavailable)+(e.rows?.length?' · '+t.line+' '+e.rows.slice(0,30).join(', '):e.count?' · '+e.count:''),true);
   if(code==='conflict'&&d?.id){
     const alert=$('#lo-alert'),id=d.id;
     alert?.insertAdjacentHTML('beforeend',row(btn('show',u.refresh,id)+btn('clone',u.copy)));
     call('Get',{id}).then(x=>{
       const last=x.history?.[0];
       if(last&&d?.id===id&&!signal.aborted&&alert?.isConnected)alert.insertAdjacentHTML('beforeend','<p>'+t.updated+' · '+eventText(last,x.zone)+'</p>');
     }).catch(()=>{});
   }
 }
 async function run(fn){
   if(busy||signal.aborted)return;
   busy=true;clearTimeout(timer);el.setAttribute('aria-busy','true');
   try{await saving;await fn();}catch(e){problem(e);}
   finally{busy=false;el.removeAttribute('aria-busy');}
 }
 signal.addEventListener('abort',()=>{clearTimeout(timer);},{once:true});
 function page(html,heading=t.section){
   if(signal.aborted)return;
   el.innerHTML=`<h1 tabindex="-1">${E(heading)}</h1><div id="lo-alert" role="status" tabindex="-1"></div>${html}`;
   $('h1').focus({preventScroll:true});
 }
 function download(data,name){
   if(signal.aborted)return;
   const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 if(mine){
   const {items}=await call('Mine');
   if(items.length)el.innerHTML=card('<h2>'+t.section+'</h2><p>'+t.protect+'</p>'+items.map(x=>row('<b>'+E(x.brand)+'</b>'+t[x.kind].title+' · '+when(x.due,org.zone)+(x.open?btn('enter',t.survey,x.id):u.completed))).join(''));
   el.onclick=e=>{const b=e.target.closest('[data-lo=enter]');if(b)run(async()=>{location.assign(link(lang,'b='+(await call('Enter',{invite:b.dataset.v})).token));});};
   return;
 }
 async function index(){
   s.id=s.draft=d=null;s.step=step=0;
   const f=s.search||={};
   list=await call('List',f);team=list.team.map(x=>[x.id,x.name]);
   page(`<p>${t.description}</p>${list.draftsOnly?'<p>'+t.draftMode+'</p>':''}<div class="lo-grid">${kinds.map(k=>card(`<h2>${t[k].title}</h2><p>${t[k].question}</p>${row(btn('new',t.create,k,true)+'<a href="'+t.prefix+'business/loyalty/'+k+'s/">'+t.demo+'</a>')}`)).join('')}</div>
    ${list.packages.length?card('<b>'+u.payments+'</b>'+list.packages.map(x=>'<p>'+t[x.method.startsWith('LOY_C')?'customer':'employee'].title+' · '+x.method.slice(5)+' · '+say(x.state)+' '+x.n+' · '+u.expires+' '+when(x.expires,org.zone)+'</p>').join('')):''}
    ${row(select('kind',t.section,f.kind,[...all,...productMenu])+select('state',u.state,f.state,[...all,...['draft','scheduled','collecting','paused','closing','closed','cancelled'].map(k=>[k,say(k)])])+select('coordinator',t.manager,f.coordinator,[...all,...team]))}
    ${row(input('search',t.projectTitle,f.search,'search')+input('from',u.from,f.from,'date')+input('to',u.to,f.to,'date')+check('archived',t.archive,f.archived)+btn('filter',u.filter))}
    ${list.items.map(x=>card(`<h2>${E(x.title)} · ${t.wave} ${x.seq}</h2><p>${t[x.kind].title} · ${E(new Map(team).get(x.coordinator))} · ${status(x)} ${x.index??''}</p>
    <p>${when(x.starts,x.zone)} — ${when(x.due,x.zone)} ${E(x.zone)}</p>${x.requested?t.context.requestSent+' · ':''}${btn('show',x.state==='draft'?u.edit:x.state==='closed'?u.results:u.home,x.id)}`)).join('')||'<p>'+u.empty+'</p>'}
    ${row((f.page?btn('page',u.back,-1):'')+(list.more?btn('page',u.next,1):''))}`);
 }
 function newDraft(kind,x){
   step=s.step=0;s.id=null;
   const c=x?.config;
   d=s.draft={kind,title:x?.title||t[kind].title,brand:org.brand||org.legal,contact:user.email,goal:'',mode:kind==='customer'?'open':'personal',
    segments:[],langs:languages.map(([l])=>l),reportLang:org.lang||lang,zone:org.zone,comments:kind==='customer',
    capacity:x?.capacity||100,coordinator:list.me,reminders:[],extra:[],...c,defaultLang:c?.lang||org.lang||lang,
    raw:encode(x?.people||[]),points:c?.segments?.join('\n')||'',id:x?.id,revision:x?.revision,logo:x?.logo,
    begin:loyaltyWall(c?.start,c?.zone),until:loyaltyWall(c?.end||Date.now()+7*86400000,c?.zone||org.zone),locale:c?.lang||lang};
   // The language of the cabinet stays separate from the language of the survey.
   d.mandate=!!x?.people?.length&&c?.mandateVersion===sales.version;
   delete d.lang;
   wizard();
 }
 function roster(){
   return loyaltyRoster(d.raw,d.langs,d.defaultLang);
 }
 function stats(){
   const {people,duplicates,errors}=roster();
   const groups=new Map();
   for(const p of people)groups.set(p.segment,(groups.get(p.segment)||0)+1);
   return `<b>${u.participants} ${people.length} · ${t.duplicate} ${duplicates}</b>
    <p>${[...groups].slice(0,51).map(([v,n])=>E(v||t.noGroup)+' ('+n+')').join(' · ')}</p>
    ${errors.length?'<p role="alert">'+u.invalid+' · '+t.line+' '+errors.slice(0,30).join(', ')+'</p>':''}${people.length<5?t.context.minResponses:''}`;
 }
 function wizard(){
   const stages=[u.purpose,u.company,u.people,t.survey,u.deadline,t.sample,t.launch];
   if(step===6)return review();
   const localeSettings=()=>'<small>'+t.introLanguages+'</small><details><summary>'+u.language+'</summary>'+select('defaultLang',u.language,d.defaultLang,languages)+'<div class="lo-choices">'+languages.map(([l,n])=>check('allow.'+l,n,d.langs.includes(l))).join('')+'</div></details>';
   const language=select('locale',u.locale,d.locale,d.langs.map(l=>[l,names[l]]));
   const cap=select('capacity',t.capacity,d.capacity,[100,500,2000]);
   const content=[
    ()=>input('title',t.projectTitle,d.title,'text','required maxlength="100"')+input('goal',u.purpose,d.goal,'text','maxlength="300"')+select('coordinator',t.manager,d.coordinator,team)+cap,
    ()=>`<p>${E(org.legal)}</p>${input('brand',u.company,d.brand,'text','required maxlength="150"')+input('contact',u.email,d.contact,'email','required')}
      ${d.logo?'<img alt="" class="lo-logo" src="data:image/png;base64,'+d.logo+'">'+btn('noLogo','×'):''}
      ${list.draftsOnly?'':'<label>PNG / JPEG · 2 MB<input id="lo-logo" type="file" accept="image/jpeg,image/png"></label>'}
      ${language}${input('intro.'+d.locale,t.intro,d.intro?.[d.locale],'text','maxlength="300"')+localeSettings()}`,
    ()=>row(cap+(d.kind==='customer'?select('mode',t.context.inviteMethod,d.mode,[['open',t.openMode],['personal',t.personal]]):t.personal))+
      (list.draftsOnly?'<p>'+t.draftMode+'</p>':d.mode==='open'?'<p>'+t.openHint+' '+t.sharing+'</p>'+box('points',t.segment+' (1–50)',d.points)+check('kiosk',t.kiosk,d.kiosk):
       legalLinks()+check('mandate',sales.mandate,!!d.mandate)+(!d.mandate?'':`<label>CSV · UTF-8 · 2 MB<input type="file" accept=".csv,text/csv" id="lo-csv"></label>
       ${box('raw','email,lang,'+(d.kind==='customer'?'segment':'dept'),d.raw)}<div id="lo-stats">${stats()}</div>
       ${d.kind==='employee'?row(input('find',u.search,d.find)+input('dept',u.dept,d.dept)+btn('people',u.people,0))+'<div id="lo-pick"></div>':''}`)),
    ()=>`<p>${t[d.kind].question}</p><p>${t[d.kind].topics.join(' · ')}</p>${check('comments',t.comment,d.comments)}<small>${t.commentHint}</small>
      ${localeSettings()}${language}${d.extra.map((x,i)=>card(input('extra.'+i+'.question.'+d.locale,t.extra+' '+(i+1),x.question[d.locale],'text','maxlength="180" required')+
       select('scale'+i,t.context.answerFormat,x.scale?'scale':x.options.length,[['scale','1–5'],2,3,4,5,6])+x.options.map((o,j)=>input('extra.'+i+'.options.'+j+'.'+d.locale,x.scale?(j?'5':'1'):j+1,o[d.locale],'text','maxlength="80" required')).join('')+btn('remove','×',i))).join('')}
      ${d.extra.length<3?btn('add',t.add+' · '+t.extra):''}`,
    ()=>`${input('zone',u.zone,d.zone,'text','required')}${row(input('begin',u.from,d.begin,'datetime-local')+input('until',u.to,d.until,'datetime-local','required'))}
     ${d.mode==='personal'?row([0,1].map(i=>input('reminders.'+i,t.context.reminderDate+' '+(i+1)+' · '+t.hours,d.reminders[i],'number','min="24" max="2156"')).join('')):''}
     ${row(select('defaultLang',u.language,d.defaultLang,languages)+select('reportLang',t.context.reportLanguage,d.reportLang,languages))}
     <div class="lo-choices">${languages.map(([l,n])=>check('allow.'+l,n,d.langs.includes(l))).join('')}</div>`,
    ()=>language+`<div id="lo-preview"></div>`
   ];
   page((list.draftsOnly?'<p>'+t.draftMode+'</p>':'')+row(btn('list',t.section)+'<b>'+t[d.kind].title+'</b>')+
    card('<small>'+stages.map((x,i)=>i===step?'<b>'+x+'</b>':x).join(' · ')+'</small><h2>'+(step+1)+' / 7 · '+stages[step]+'</h2>'+content[step]()+
    row((step?btn('prev',u.back):'')+btn('save',u.save)+btn('next',u.next,'',true))),t.create);
   if(step===5){
    const l=d.locale,pack=CABINET.data[l]?.loyalty;
    const showPreview=tt=>{
     if(!$('#lo-preview')||d.locale!==tt.lang)return;
     const c={...d,intro:d.intro?.[l],extra:d.extra.map(x=>({...x,question:x.question[l],options:x.options.map(y=>y[l])}))};
     const v=$('#lo-preview');v.dir=tt.dir;v.lang=l;
     v.innerHTML=loyForm(tt,d.kind,c,preview,true)+card((d.mode==='open'?tt.openMode:tt.personal)+' · '+E(d.brand)+' · '+when(d.end,d.zone)+'<br>'+tt.free+' '+tt.protect+'<br>'+E(d.contact))+
      (d.mode==='open'?'<div class="lo-channel">'+qrSVG(link(l,'demo='+d.kind))+'</div>':'');
     v.oninput=()=>loySync(v,preview,tt,d.kind);
    };
    if(pack)showPreview(pack);
    else fetch('/loyalty-ui/'+l+'.json?v=20270102',{signal}).then(r=>r.json()).then(showPreview).catch(problem);
   }
 }

 async function batchRoster(people){
   const batch=crypto.randomUUID();let parts=0;
   for(let i=0;i<people.length;i+=100){
     const data=(i?',':'[')+JSON.stringify(people.slice(i,i+100)).slice(1,-1)+(i+100>=people.length?']':'');
     await call('Import',{batch,part:parts++,data});
   }
   return {batch,parts};
 }
 async function batch(data){
   const batch=crypto.randomUUID();let parts=0;
   for(let i=0;i<data.length;){
     let end=Math.min(i+48000,data.length);
     while(new Blob([data.slice(i,end)]).size>95000)end=i+Math.floor((end-i)*.65);
     if(/[\ud800-\udbff]/.test(data[end-1]))end--;
     await call('Import',{batch,part:parts++,purpose:'logo',data:data.slice(i,end)});i=end;
   }
   return {batch,parts};
 }
 const fail=api=>{throw Object.assign(Error(),{api});};
 async function save(){
   const {people,errors}=roster();
   if(d.mode==='personal'&&people.length&&!d.mandate)fail('pendingConsent');
   if(d.mode==='personal'&&(errors.length||people.length>d.capacity))fail(errors.length?'invalid':'size');
   d.start=loyaltyInstant(d.begin,d.zone);d.end=loyaltyInstant(d.until,d.zone);
   const intro=Object.values(d.intro||{}).some(v=>v.trim())?d.intro:null;
   const obj={...d,intro,segments:d.points.trim()?d.points.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[''],
    reminders:d.mode==='personal'?d.reminders.filter(Boolean).map(Number):[]};
   for(const k of ['mandate','dirty','raw','points','begin','until','locale','logo','find','dept','logoFile','clearLogo','saved'])delete obj[k];
   if(d.mode==='personal'){
     if(people.length>100)Object.assign(obj,await batchRoster(people));
     else obj.people=people;
   }
   if(!list.draftsOnly&&step===2&&d.mode==='personal'&&d.id){
     const result=await call('Audience',{...ref(d),...(obj.batch?{batch:obj.batch,parts:obj.parts}:{people}),capacity:d.capacity,defaultLang:d.defaultLang,langs:d.langs});
     if(result.blocked||result.errors.length)throw Object.assign(Error(),{api:result.blocked?'blocked':'invalid',rows:result.errors.map(x=>x.line),count:result.blocked});
   }
   const data=await call(d.id?'Save':'Create',obj);
   d.id=data.id;d.revision=(d.revision||0)+1;
   if(d.logoFile||d.clearLogo){
     const file=d.logoFile;
     await call('Logo',{...ref(d),...file?await batch(file):{}});
     d.revision++;d.logo=file;d.logoFile=null;d.clearLogo=false;
   }
   d.dirty=false;notice(u.success);
 }
 async function review(){
   w=await call('Get',{id:d.id});order=quote=null;
   if(list.draftsOnly)return page(card('<h2>'+E(w.title)+'</h2><p>'+u.success+' · '+t.draftMode+'</p>')+
    row(btn('prev',u.back)+btn('show',u.home,w.id)+btn('list',t.section)),u.draft);
   if(owner&&w.purchased)order=(await call('Purchase',{id:w.id})).order;
   const c=w.config;
   const now=c.start||new Date();
   const current=order?.status==='new'&&order.url;
   page(row(btn('list',t.section)+btn('prev',u.back)+btn('review',u.refresh))+
    card(`<h2>7 / 7 · ${E(w.title)}</h2><p>${t[w.kind].title} · ${E(c.brand)} · ${w.mode==='personal'?t.personal+' '+w.invited:t.openMode+' '+c.segments.length}</p>
    <p>${when(now,c.zone)} — ${when(c.end,c.zone)} · ${E(c.zone)}</p>
    <p>${t.capacity} ${w.capacity} · ${u.available} ${w.available}</p><p>${t.cost} ${t.storage}</p>${legalLinks()}<p>${sales.deal} ${sales.delivery}</p>
    ${order?'<p>'+u.orders+' '+E(order.order_no)+' · '+say(order.status)+' · '+money(order.amount,order.currency)+'</p>':''}
    ${w.available?check('approved',t.confirm,false)+btn('launch',t.launch,'',true):
     owner?current?'<a class="lo-primary" rel="noreferrer" href="'+E(current)+'">'+u.pay+'</a>':btn('quote',u.quote,'',true)+'<div id="lo-quote"></div>':
     w.requested?t.context.requestSent:btn('request',u.topup,'',true)}`),t.launch);
 }
 function channels(){
   return (w.channels||[]).map(x=>{
    const url=x.token?link(w.config.lang,'s='+x.token):'';
    return `<div class="lo-channel lo-card" data-channel="${x.id}"><h2>${E(x.segment||w.config.brand)}</h2>
    <p>${t.customer.question}</p>${url?qrSVG(url)+`<p>${t.free} · ${when(w.due,w.zone)}</p><a dir="ltr" href="${url}" rel="noreferrer">${url}</a>`:''}
    ${row((url?btn('copy',u.copy)+btn('svg','SVG')+btn('png','PNG')+btn('print',t.print)+btn('rotate',t.context.rotate):'')+btn('channel',url?t.pause:t.resume,url?'pause':''))}</div>`;
   }).join('');
 }
 async function show(id,tab=s.tab||'home'){
   clearTimeout(timer);step=s.step=0;d=s.draft=null;
   if(s.id!==id)s.previous=null;
   w=await call('Get',{id});s.id=id;
   const c=w.config,ongoing=['collecting','paused'].includes(w.state),closed=w.state==='closed',draft=w.state==='draft';
   const tabs=['home','people','survey','invite',...(closed?['results']:[]),'history'];
   if(!tabs.includes(tab))tab='home';
   s.tab=tab;
   let html='';
   if(w.blocked)html=u.blocked;
   else if(tab==='home'){
     html=`<p>${t[w.kind].title} · ${E(c.brand)} · ${E(new Map(team).get(c.coordinator))}</p><p>${E(c.goal)}</p>
     <p>${when(w.starts||c.start,c.zone)} — ${when(w.due||c.end,c.zone)} · ${E(c.zone)}</p>
     ${w.progress!=null?'<p>'+t.responses+' · '+w.progress+' '+(w.left==null?t.later:u.available+' '+w.left)+'</p>':''}
     ${w.index!=null?'<div class="lo-big">'+(w.index>0?'+':'')+w.index+'</div>':''}`;
     html+=row((draft&&!w.archived?btn('edit',u.edit,'',true)+btn('review',list.draftsOnly?t.sample:t.launch)+btn('Cancel',u.cancel):'')+
       (w.state==='scheduled'?btn('Cancel',u.cancel):'')+
       (ongoing?(w.state==='paused'?btn('Resume',t.resume):btn('Pause',t.pause))+
       (!w.extended?input('due',u.deadline,loyaltyWall(+new Date(w.due)+86400000,c.zone),'datetime-local')+btn('Extend',t.extend):'')+
       btn('Close',t.finish):'')+
       (closed&&!w.archived?btn('Repeat',t.repeat):'')+((closed||w.state==='cancelled')?btn('Archive',w.archived?t.restore:t.archive):'')+
       (owner?btn('Delete',u.delete):''));
   }else if(tab==='people'||tab==='invite'){
     html=`<b>${c.mode==='personal'?t.personal+' · '+w.invited:t.openHint}</b><p>${t.capacity} ${w.capacity} · ${c.langs.map(l=>names[l]).join(', ')}</p>`;
     if(draft&&w.people)html+=box('read',u.participants,encode(w.people)).replace('<textarea','<textarea readonly');
     if(tab==='invite'&&w.dispatch?.length)html+='<h3>'+t.delivery+'</h3>'+w.dispatch.map(r=>'<p>'+say(({running:'queued',skipped:'blocked'})[r.state]||r.state)+' '+(r.n??'')+'</p>').join('');
     if(tab==='invite'&&w.state==='collecting'&&c.mode==='personal')html+=btn('Remind',u.remind);
     html+=channels();
   }else if(tab==='survey'){
     const l=c.langs.includes(lang)?lang:c.lang;
     const tt=CABINET.data[l]?.loyalty||await fetch('/loyalty-ui/'+l+'.json?v=20270102',{signal}).then(r=>r.json());
     const form={...c,intro:c.intro?.[l],extra:c.extra.map(x=>({...x,question:x.question[l],options:x.options.map(y=>y[l])}))};
     html='<div id="lo-preview" dir="'+tt.dir+'" lang="'+l+'">'+loyForm(tt,w.kind,form,{},true)+'</div>';
     preview={tt};
   }else if(tab==='history'){
     const l=await call('List',{project:w.project,archived:w.archived});
     html=l.items.map(x=>row(btn('show',t.wave+' '+x.seq,x.id)+status(x)+' · '+when(x.edited,x.zone))).join('');
     if(w.history?.length)html+='<h3>'+u.history+' · '+t.wave+' '+w.seq+'</h3><ol>'+w.history.map(x=>'<li>'+eventText(x,c.zone)+'</li>').join('')+'</ol>';
   }else if(tab==='results'){
     const prior=await call('Trend',{id});
     const series=prior.items.slice().reverse();
     html=series.length<2?'':'<h2>'+t.trend+'</h2><div class="lo-trend" dir="ltr">'+series.map(x=>
      '<div>'+(x.index==null?'':('<i style="bottom:'+((x.index+100)/2)+'%"></i>'))+'</div>').join('')+'</div>'+
      row(series.map(x=>btn('show',t.wave+' '+x.seq+' · '+when(x.closed,x.zone)+' · '+(x.index??'—'),x.id)).join(''));
     if(w.result==='ready'){
       const choices=series.filter(x=>x.seq<w.seq&&x.index!=null);
       if(choices.length)html+=row(select('previous',t.reference,s.previous||'',[['','—'],...choices.map(x=>[x.id,t.wave+' '+x.seq+' · '+when(x.closed,x.zone)])])+btn('compare',t.context.compare));
       report=await call('Report',{id,previous:s.previous});
       action={owner:c.coordinator,state:'planned',days:0,...w.plan};
       html+=loyaltySummary(t,w,report)+row(select('out',t.context.reportLanguage,c.reportLang,languages)+btn('pdf',u.download)+btn('csv','CSV'))+
       (report.comments?'<details><summary>'+t.comment+'</summary>'+report.comments.map(v=>'<p>'+E(v)+'</p>').join('')+'</details>':'')+
       '<h2>'+t.action+'</h2>'+input('problem',t.problem,action.problem,'text','maxlength="240"')+input('action',t.action,action.action,'text','maxlength="500"')+
       row(select('owner',t.manager,action.owner,team)+input('due',u.deadline,action.due,'date')+select('state',u.state,action.state,[['planned',t.scheduled],['running',u.started],['done',t.done]])+
       select('days',t.repeatDays,action.days,[0,30,90,180])+btn('action',u.save)+btn('planCopy',u.copy));
     }else html+='<p>'+status(w)+'</p>';
   }
   page(row(btn('list',t.section)+btn('show',u.refresh,w.id)+'<b>'+t.wave+' '+w.seq+' · '+status(w)+'</b>')+
    row(tabs.map(k=>btn('tab',say(k),k,k===tab)).join(''))+card(html),w.title);
   if($('#lo-preview'))$('#lo-preview').oninput=()=>loySync(el,preview,preview.tt,w.kind);
   if(w.state==='closing')timer=setTimeout(()=>run(()=>show(id,'results')),3000);
 }
 async function file(format){
   const b={id:w.id,lang:$('[data-model=out]').value,format,previous:report.baseline};
   notice(u.queued);
   if(format==='pdf')for(let i=0;i<=60;i++){
     const job=await call('Export',b);
     if(job.state==='ready'){b.document=job.id;break;}
     if(job.state==='failed'||i===60)fail('failed');
     await new Promise(ok=>setTimeout(ok,1500));
     if(signal.aborted)return;
   }
   download(await call('File',b),'DISC-'+w.kind+'-'+w.seq+'-'+b.lang+'.'+format);notice(u.ready);
 }
 async function qr(a,div){
   if(a==='copy')return navigator.clipboard.writeText(div.querySelector('a').href);
   if(a==='print'){div.classList.add('lo-print');try{print();}finally{div.classList.remove('lo-print');}return;}
   const image=div.querySelector('svg').cloneNode(true);image.setAttribute('width',1200);image.setAttribute('height',1200);
   const svg=new Blob([image.outerHTML],{type:'image/svg+xml'});
   if(a==='svg')return download(svg,'DISC.svg');
   const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(await svg.text());
   try{await img.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=1200;
     canvas.getContext('2d').drawImage(img,0,0,1200,1200);canvas.toBlob(x=>download(x,'DISC.png'));
   }finally{URL.revokeObjectURL(img.src);}
 }

 async function click(a,v,b){
   const flags=Object.fromEntries([...el.querySelectorAll('[data-model]')].map(x=>[x.dataset.model,x.type==='checkbox'?x.checked:x.value]));
   switch(a){
   case 'list':if(d&&step<6&&d.dirty&&!confirm(t.context.exitConfirm))return;return index();
   case 'filter':s.search=flags;return index();
   case 'page':s.search.page=Math.max(0,(s.search.page||0)+Number(v));return index();
   case 'show':return show(v);
   case 'tab':return show(w.id,v);
   case 'new':return newDraft(v);
   case 'edit':return newDraft(w.kind,w);
   case 'save':return save();
   case 'clone':d.id=d.revision=null;return save();
   case 'next':
    for(const node of el.querySelectorAll('input,textarea'))if(!node.reportValidity())return;
    if(!list.draftsOnly&&step===2&&d.mode==='personal'&&!d.mandate)fail('pendingConsent');
    if(!list.draftsOnly&&step===2&&d.mode==='personal'&&roster().people.length<5)fail('conflictGroup');
    await save();step=s.step=step+1;return wizard();
   case 'prev':step=s.step=step-1;return wizard();
   case 'add':d.extra.push({question:{},options:[{},{}]});return wizard();
   case 'remove':d.extra.splice(Number(v),1);return wizard();
   case 'noLogo':d.logo=d.logoFile=null;d.clearLogo=true;return wizard();
   case 'people':{
    const p=+v;
    people=(await api('people',{state:'active',search:d.find,dept:d.dept,page:p})).items;
    $('#lo-pick').innerHTML=people.slice(0,50).map((x,i)=>check('pick.'+i,[x.email,x.dept].join(' · '),false)).join('')+
     row((p?btn('people',u.back,p-1):'')+(people.length>50?btn('people',u.next,p+1):'')+btn('addPeople',t.add));
    return;
   }
   case 'addPeople':{
    const picks=people.filter((x,i)=>flags['pick.'+i]).map(x=>({email:x.email,segment:x.dept||'',lang:d.defaultLang}));
    d.raw=[d.raw,encode(picks)].filter(Boolean).join('\n');return wizard();
   }
   case 'review':
    if(!d){newDraft(w.kind,w);step=s.step=6;}
    return review();
   case 'quote':
    quote=await call('Quote',ref(w));
    $('#lo-quote').innerHTML='<p>'+u.total+' · '+money(quote.amount,quote.currency)+' · '+u.valid+' '+when(quote.expires,w.zone)+'</p>'+
      '<p>'+t[w.kind].title+' · '+t.capacity+' '+w.capacity+'</p><p>'+sales.refund+'</p>'+legalLinks()+check('purchase',sales.purchase,false)+btn('order',u.pay);
    return;
   case 'order':
    if(!flags.purchase)fail('pendingConsent');
    await call('Order',{...ref(w),...quote,accepted:true});return review();
   case 'request':await call('Request',ref(w));return review();
   case 'launch':
    if(!flags.approved)fail('pendingConsent');
    await call('Launch',{...ref(w),approved:true});return show(w.id,'home');
   case 'copy':case 'svg':case 'png':case 'print':return qr(a,b.closest('.lo-channel'));
   case 'channel':case 'rotate':
    if(!confirm(a==='rotate'?t.context.rotateConfirm:v==='pause'?t.context.pauseConfirm:t.context.resumeConfirm))return;
    await call(a==='channel'?'Channel':'Rotate',{...ref(w),channel:b.closest('.lo-channel').dataset.channel,pause:v==='pause'});
    return show(w.id);
   case 'compare':s.previous=flags.previous||null;return show(w.id,'results');
   case 'action':
    await call('Action',{...ref(w),...flags,days:+flags.days});return show(w.id);
   case 'planCopy':return navigator.clipboard.writeText([flags.problem,flags.action,new Map(team).get(flags.owner),flags.due].join('\n'));
   case 'pdf':case 'csv':return file(a);
   case 'Repeat':{
    const result=await call('Repeat',ref(w));w=await call('Get',result);return newDraft(w.kind,w);
   }
   case 'Delete':case 'Cancel':case 'Close':case 'Archive':case 'Extend':case 'Pause':case 'Resume':case 'Remind':{
    if(a==='Delete'&&!confirm(t.context.deleteConfirm+'\n'+t.storage))return;
    if(['Delete','Cancel','Close'].includes(a)&&!confirm(b.textContent+' · '+w.title+'\n'+t.permanent+(a==='Close'?'\n'+t.closeVote:'')))return;
    await call(a,{...ref(w),confirm:true,archive:!w.archived,due:a==='Extend'?loyaltyInstant(flags.due,w.zone):undefined});
    return ['Archive','Delete'].includes(a)?index():show(w.id);
   }
   }
 }
 el.onclick=e=>{
   const b=e.target.closest('[data-lo]');
   if(b){e.preventDefault();run(()=>click(b.dataset.lo,b.dataset.v,b));}
 };
 el.oninput=e=>{
   const node=e.target,k=node.dataset.model;
   if(!d||step===6||!k||k.startsWith('pick.'))return;
   d.dirty=true;
   const value=node.type==='checkbox'?node.checked:node.value;
   if(k.startsWith('allow.')){
     const l=k.split('.')[1];if(l===d.defaultLang){node.checked=true;return;}
     d.langs=node.checked?[...new Set([...d.langs,l])]:d.langs.filter(code=>code!==l);
     if(!d.langs.includes(d.locale))d.locale=d.defaultLang;
   }else if(/^scale\d$/.test(k)){
     const x=d.extra[Number(k.slice(-1))];x.scale=value==='scale';x.options=Array.from({length:x.scale?2:+value},(_,i)=>x.options[i]||{});
   }else{
     const path=k.split('.'),key=path.pop();
     const obj=path.reduce((z,i)=>z[i]??={},d);obj[key]=k==='capacity'?Number(value):value;
     if(k==='defaultLang'&&!d.langs.includes(value))d.langs.push(value);
   }
   if(k==='raw')$('#lo-stats').innerHTML=stats();
   if((k.startsWith('allow.')&&!d.langs.includes($('[data-model=locale]')?.value)&&step!==4)||['mandate','mode','locale','defaultLang'].includes(k)||k.startsWith('scale'))wizard();
   clearTimeout(timer);
   if(!['locale','find','dept'].includes(k)&&step<5)timer=setTimeout(()=>{
     if(!busy&&!signal.aborted&&d){
       notice(u.loading);saving=saving.then(save).catch(problem);
     }
   },1400);
 };
 el.onchange=e=>{
   const node=e.target,f=node.files?.[0];
   if(!f)return;
   run(async()=>{
    if(f.size>2097152)fail('invalid');
    if(node.id==='lo-csv'){
      d.raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());wizard();
    }else if(node.id==='lo-logo'){
      if(!['image/png','image/jpeg'].includes(f.type))fail('invalid');
      const buf=new Uint8Array(await f.arrayBuffer());let str='';
      for(let i=0;i<buf.length;i+=16000)str+=String.fromCharCode(...buf.subarray(i,i+16000));
      d.logoFile=btoa(str);
      try{await save();wizard();}catch(e){d.logoFile=null;throw e;}
    }
   });
 };
 await run(async()=>{
   list=await call('List');team=list.team.map(x=>[x.id,x.name]);
   if(d)return wizard();
   if(s.id)return show(s.id);
   if(kinds.includes(s.kind)){const k=s.kind;delete s.kind;return newDraft(k);}
   await index();
 });
};
