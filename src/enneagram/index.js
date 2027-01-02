'use strict';
const fs=require('node:fs'),path=require('node:path');
const prefix='enneagram/',read=l=>require('./lang/'+l+'.json');
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const safe=obj=>JSON.stringify(obj).replaceAll('<','\\u003c');
const samples=l=>['personal','duo'].map(name=>'enneagram-'+name+'-'+l+'.pdf');
const base=require('../types').shared;
const wording=require('./wording.json');
function labels(l){
 const {ui,extra:x,end:h}=base.read(l),w=wording[l],c=w.common;
 return {ui:{...ui,...w.ui},x:{...x,10:w.answers,18:c.preview},h:{...h,0:c.read,11:c.result,12:c.resume}};
}
const east=l=>['ja','zh','zh-hant'].includes(l);
const phrase=(l,prefix,text)=>prefix+(east(l)||!prefix?'':' ')+text;
const product=l=>{
 const {m,u}=read(l);
 const q=base.product(l,read(l).amounts[0]);
 return {...q,...wording[l].payment,consent:m[1],retention:m[2],title:u[4],returns:wording[l].payment.returns||q.returns.replaceAll('TY-','EN- / ED-').replace('К персональному отчёту о личности','К отчётам по эннеаграмме')};
};
function card(L){
 const l=L.lang,{u}=read(l),common=require('../eq').read(L);
 return {test:'enneagram',name:u[0],text:u[1],facts:[u[8],common.free],button:common.start,more:labels(l).ui[10]};
}
function catalog(L,t){
 const a=card(L),items=[...t.items,a],n=String(items.length+(t.iq?1:0));
 const title=t.title.replace(/[89]/,n),lead=t.lead.replace('الثمانية','التسعة').replace(/eight\b/gi,'nine').replace('ośmiu','dziewięciu').replace('Sekiz','Dokuz').replace('Kedelapan','Kesembilan').replace(/\b8\b/g,n);
 return {...t,title,h1:title,lead,description:lead+' '+read(L.lang).u[9]+'.',items,
   guide:{...t.guide,questions:{...t.guide.questions,enneagram:{question:read(L.lang).v[6],result:a.text}}}};
}
function descriptor(l){
 const {u,m,v,types}=read(l);
 return {kind:'enneagram',name:u[9],labels:types.map((t,i)=>i+1+' · '+t[0]),max:20,motives:types.map(t=>phrase(l,v[17],t[1])),flat:v[7],observe:v[12],note:m[4]};
}
function nav(L,start){
 const {u}=read(L.lang);
 return ['enneagram',u[9],[['enneagram',prefix,start],['enneagram:method',prefix+'method/',labels(L.lang).ui[10]],['enneagram:types',prefix+'#types-list',u[2]],['enneagram:compare',prefix+'#compare',u[3]],['enneagram:pdf',prefix+'#report',u[4]+' · PDF']],' en-menu'];
}
function wheel(active){
 const xy=n=>[96+78*Math.sin(n*Math.PI*2/9),96-78*Math.cos(n*Math.PI*2/9)].map(Math.round);
 const shape=nums=>'<polygon points="'+nums.map(n=>xy(n).join(',')).join(' ')+'" fill="none" stroke="#799994" stroke-width="2"/>';
 return '<svg viewBox="0 0 192 192" aria-hidden="true" width="172" height="172"><circle cx="96" cy="96" r="78" fill="none" stroke="#799994" stroke-width="2"/>'+shape([9,3,6])+shape([1,4,2,8,5,7])+Array.from({length:9},(_,i)=>{
 const [x,y]=xy(i+1);return '<circle cx="'+x+'" cy="'+y+'" r="14" fill="'+(active===i?'#b54832':active==null?['#216b60','#315f99','#9d512d'][Math.floor(i/3)]:'#216b60')+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="white" font-size="15" font-weight="600">'+(i+1)+'</text>';
 }).join('')+'</svg>';
}
function pages(L,e,endpoint,url){
 const l=L.lang,d=read(l),{u,m,v,scenes,types,amounts}=d,a=card(L),p=product(l);
 const {ui,x,h}=labels(l),example=require('./examples.json')[l];
 const files=['index.js','wording.json','examples.json','style.css','model.js','checkout.js','run.js','lang/'+l+'.json'].map(f=>'src/enneagram/'+f);
 const css=source('style.css'),list=[],test={name:u[9],href:'../',sub:prefix};
 const label=i=>(i+1)+' · '+types[i][0], slug=i=>'type-'+(i+1)+'/';
 const motive=i=>phrase(l,v[17],types[i][1]);
 const link=(href,text)=>'<a href="'+href+'">'+e(text)+'</a>';
 const sources='<p class="ty-note">'+link('https://pubmed.ncbi.nlm.nih.gov/33332604/','Hook et al. (2021) · Journal of Clinical Psychology')+' · '+link('https://www.mdpi.com/2076-328X/16/12/2391','Behavioral Sciences (2026) · 16(12), 2391')+'</p>';
 const txt=s=>'<p>'+e(s)+'</p>',head=s=>'<h2>'+e(s)+'</h2>';
 const grid=pre=>'<div class="en-grid">'+types.map((t,i)=>'<a href="'+pre+slug(i)+'"><bdi>'+(i+1)+'</bdi> <strong>'+e(t[0])+'</strong><small>'+e(motive(i))+'</small></a>').join('')+'</div>';
 const start='<a class="btn" href="../#start">'+e(a.button)+' →</a>';
 const hero=(name,i)=>'<div class="ty-intro"><div><div class="eyebrow">'+e(i==null?a.facts[1]:u[9])+'</div><h1>'+e(name)+'</h1></div>'+wheel(i)+'</div>';
 function guide(sub,title,description,body,navKey){
  list.push([prefix+sub,{title,description,navKey,article:true,files,css,crumbs:[test,{name:title,sub:prefix+sub}],
   content:'<article id="enneagram">'+body+txt(m[4])+sources+'<div class="ty-actions">'+start+link('../#compare',u[3])+'</div></article>'}]);
 }
 const {motive:choiceHint,rules}=wording[l].common;
 const pageJs='(function(){\n'+source('model.js').split('if(typeof module')[0]+'\n'+source('checkout.js')+'\n'+source('run.js')+'\nrun('+safe({...d,choiceHint,rules,motives:types.map((_,i)=>motive(i)),thoughts:example.thoughts,ui,x,h,product:p,endpoint,samples:samples(l)})+');\n})();';
 const reports=amounts.map((n,k)=>'<section class="ty-panel">'+head(u[4+k])+txt(u[6+k])+'<p><bdi>'+e(p.once.replace('{price}',base.price(l,n,p.currency)))+'</bdi></p>'+link(samples(l)[k],x[18]+' ↗')+'</section>').join('');
 const compare='<section id="compare">'+head(u[3])+txt(example.intro)+'<div class="en-grid">'+['a','b'].map(id=>'<label>'+id.toUpperCase()+'<select id="ty-'+id+'" class="ym-disable-keys"><option value="">—</option>'+types.map((t,i)=>'<option value="'+i+'">'+e(label(i))+'</option>').join('')+'</select></label>').join('')+'</div><div id="ty-pair" data-nosnippet class="ym-hide-content" aria-live="polite"></div><section id="ty-buy-pair" class="ty-panel ym-hide-content" data-nosnippet hidden></section></section>';
 const topics='<section id="types-list">'+head(u[2])+txt(m[8])+grid('')+'<p>'+link('method/#example',example.topic+' →')+'</p>'+'</section>';
 const method='<section id="method">'+head(ui[10])+txt(m[3])+txt(m[4])+link('method/',h[0]+' →')+head(m[5])+txt(m[6])+sources+'</section>';
 const order=id=>'<section id="ty-'+id+'" class="ty-panel ym-hide-content" data-nosnippet hidden></section>';
 list.unshift([prefix,{title:u[0],description:u[1],navKey:'enneagram',files,css,pageJs,privateInputs:true,freeTest:true,noDate:true,disableClickmap:true,privacy:m[0],footer:u[8],
  ldType:'WebApplication',application:{applicationCategory:'EducationalApplication',operatingSystem:'Any',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:p.currency}},
  ldExtra:[{'@context':'https://schema.org','@type':'ItemList',name:u[2],itemListElement:types.map((t,i)=>({'@type':'ListItem',position:i+1,name:label(i),url:url+prefix+slug(i)}))}],
  crumbs:[{name:L.ui['nav.tests'],href:'../tests/',sub:'tests/'},{name:u[9],sub:prefix}],
  content:'<article id="enneagram">'+order('order')+order('order-pair')+'<div id="ty-welcome">'+hero(u[0])+'<p class="lead">'+e(u[1])+'</p><div id="start" class="ty-actions"><button type="button" class="btn" id="ty-start">'+e(a.button)+'</button><button type="button" class="ty-plain" id="ty-continue" hidden>'+e(h[12])+'</button>'+link('#types-list',u[2])+link('#compare',u[3])+'</div><p class="ty-note">'+e(m[4])+'</p></div><div id="ty-run" data-nosnippet class="ym-hide-content" hidden></div>'+order('buy')+'<div id="ty-after">'+compare+topics+method+'<div id="report">'+reports+'</div></div></article>'}]);
 const story='<section id="example">'+head(example.heading)+txt(example.intro)+types.map((t,i)=>'<div class="en-situation en-case">'+link('../'+slug(i),label(i))+txt(example.thoughts[i])+'</div>').join('')+txt(example.reflection)+'</section>';
 const how=u[9]+' — '+ui[10];
 guide('method/',how,m[8],hero(how)+txt(m[8])+head(h[0])+txt(m[3])+'<div class="ty-tip"><bdi>4 + 3 + 4 + 2 + 4 = 17 / 20</bdi>'+txt(v[8]+' · 17/20, 16/20')+txt(v[7]+' · 17/20, 16/20, 15/20')+'</div>'+head(wording[l].models)+txt(m[7])+'<p>'+link('../../','DISC')+' · '+link('../../big-five/','Big Five')+'</p>'+story+head(m[5])+txt(m[6])+head(u[2])+grid('../'),'enneagram:method');
 const contrasts=[5,8,0,6,5,0,2,1,1];
 types.forEach((t,i)=>{
   const other=contrasts[i],title=u[9]+' '+label(i),desc=motive(i)+(east(l)?'。':'. ')+t[7]+(east(l)?'':' ')+t[8];
   guide(slug(i),title,desc,hero(title,i)+'<p class="lead">'+e(motive(i))+'</p>'+txt(t[7])+
    head(h[0])+scenes.map((s,k)=>'<div class="en-situation"><strong>'+e(s)+'</strong>'+txt(t[k+2])+'</div>').join('')+
    head(v[14])+txt(example.intro)+'<div class="ty-tip"><strong>'+e(label(i))+'</strong>'+txt(example.thoughts[i])+txt(t[8])+'</div><div class="ty-tip"><strong>'+link('../'+slug(other),label(other))+'</strong>'+txt(example.thoughts[other])+txt(types[other][8])+'</div>'+
    txt(example.reflection)+'<p>'+link('../method/#example',example.topic+' →')+'</p>'+head(ui[12])+txt(v[12])+head(m[5])+txt(m[6])+'<p>'+link('../'+slug((i+8)%9),label((i+8)%9))+' · '+link('../'+slug((i+1)%9),label((i+1)%9))+'</p><p>'+link('../method/',ui[10])+' · '+link('../#types-list',u[2])+'</p>','enneagram:types');
 });
 for(const [,page] of list){
   page.ogImage=url+prefix+'cover.png';
   page.ogAlt=u[0];
   if(page.application)page.application.image=page.ogImage;
 }
 return list;
}
function docs(dir,l,e){
 const d=read(l),p=product(l);
 const terms=d.amounts.map((n,k)=>d.u[k+4]+' · '+d.u[k+6]+' '+p.once.replace('{price}',base.price(l,n,p.currency)));
 fs.copyFileSync(path.join(__dirname,'covers',l+'.png'),path.join(dir,prefix,'cover.png'));
 samples(l).forEach(name=>fs.copyFileSync(path.join(__dirname,'samples',name),path.join(dir,prefix,name)));
 for(const [sub,lines] of Object.entries({services:[...terms,p.deadline],offer:[...terms,p.deadline,p.returns],privacy:[d.m[0],p.retention,p.deadline],consent:[p.consent,d.m[0],p.retention],refund:[p.returns]})){
   const f=path.join(dir,sub,'index.html'),old=fs.readFileSync(f,'utf8');
   const block='<section id="enneagram"><h2>'+e(d.u[9])+'</h2>'+lines.map(s=>'<p>'+e(s)+'</p>').join('')+(sub==='services'?'<p><a href="../'+prefix+'">'+e(d.u[0])+'</a></p>':'')+'</section>';
   if(!old.includes('</main>'))throw Error(f);
   fs.writeFileSync(f,old.replace('</main>',()=>block+'</main>'));
 }
}
module.exports={prefix,read,wheel,card,catalog,nav,descriptor,pages,docs,product,samples};
