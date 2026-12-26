'use strict';
// A checkpoint is earned once per section. The latest scores drive the results,
// but retaking a test must not move any of the earlier checkpoints.
function portraitRoute(M,rows,topic){
 const profile=M.combine(rows);
 const visited=new Set();
 for(const x of rows.slice().sort((a,b)=>a.at-b.at)){
   if(!M.clean(x))continue;
   visited.add(x.kind);
   if(x.kind==='bf')visited.add('tp');
 }
 const route={career:1,at:2,disc:0}[topic];
 const suggested=M.routes[route].slice(1).find(k=>!profile[k]);
 const remaining=['disc','bf','career','at'].filter(k=>!profile[k]);
 const next=suggested||remaining[0];
 const upcoming=remaining.sort((a,b)=>a===next?-1:b===next?1:0)
   .flatMap(k=>k==='bf'&&!profile.tp?[k,'tp']:[k]);
 return {profile,route,suggested,next,path:[...visited,...upcoming],count:visited.size,left:remaining.length};
}
if(typeof module!=='undefined')module.exports=portraitRoute;
