// Keep the two answer counts in this browser. read() only exports net scores.
function localDiscScores(r,blocks){
 const valid=a=>Array.isArray(a)&&a.length===24&&a.every(i=>Number.isInteger(i)&&i>=0&&i<4);
 if(!r||!valid(r.m)||!valid(r.l)||r.m.some((m,i)=>m===r.l[i]))return null;
 const most={D:0,I:0,S:0,C:0},least={...most};
 blocks.forEach((s,i)=>{most[s[r.m[i]]]++;least[s[r.l[i]]]++});
 return {at:Date.parse(r.t),v:[...'DISC'].map(k=>most[k]-least[k]),most,least};
}
function portraitDisc(x,local,M,T,copy,esc,icon){
 const key=M.discKey(x.v),primary=key[0],D=T.disc;
 const sc={net:Object.fromEntries([...'DISC'].map((k,i)=>[k,x.v[i]]))};
 if(local){sc.most=local.most;sc.least=local.least}
 const badge=key?'<bdi class="disc-code" dir="ltr">'+[...key].map(k=>'<span style="color:var(--'+k.toLowerCase()+')">'+k+'</span>').join('')+'</bdi>':'';
 const title=key?copy.profiles[key].name:T.mixed;
 const label=key?[...key].map(k=>D.keys[k]).join(' · '):M.titles.disc;
 const intro=key?D.intro[key]:freeReading(M,T,x,copy).intro;
 const traits=key?copy.styles[primary].traits:[];
 return '<div class="disc-overview"><div class="disc-heading">'+badge+'<div><div class="label">'+esc(label)+'</div><h3>'+esc(title)+'</h3></div></div>'+
   '<p>'+esc(intro)+'</p></div>'+
   discProfile(sc,traits,{keys:D.keys,display:D.display,t:k=>D.ui[k],esc,info:icon('info',16)});
}
