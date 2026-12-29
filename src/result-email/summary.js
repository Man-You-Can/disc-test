'use strict';
// Same fixed, localized report for the email, print file and private fragment viewer.
// No free text, HTML or addresses come from the sender.
function resultSummary(test, scores) {
  if (!test || !Array.isArray(scores) || !test.labels || (test.kind!=='socionics'&&scores.length!==test.labels.length) ||
      !scores.every(n=>Number.isSafeInteger(n) && n>=(test.min||0) && n<=test.max)) return null;
  let title=test.name, text=test.note, extra='';
  const top=scores.indexOf(Math.max(...scores));
  const band=n=>n<=(test.attachment?37:35)?'L':n>=(test.attachment?63:65)?'H':'M';
  if(test.kind==='enneagram'){
    const ids=scores.map((n,i)=>i).filter(i=>scores[i]>=scores[top]-2).sort((a,b)=>scores[b]-scores[a]);
    const clear=scores[top]>=13&&ids.length<=2;
    title=clear?ids.map(i=>test.labels[i]).join(' / '):test.flat;
    text=clear?ids.map(i=>test.motives[i]).join(' · '):test.observe;
    extra=test.note;
  }else if(test.kind==='socionics'){
    let result;
    try{result=classifySocionics(scores)}catch{return null}
    scores=scores.slice(0,4);
    title=test.names[result.id];
    text=result.sides.map((v,i)=>test.axes[i][2+v]).join(' ');
    extra=test.explanation+' '+test.note;
    test={...test,labels:test.axes.map(row=>row[0]+(test.rtl?' ← ':' → ')+row[1])};
  }else if(test.kind==='types'){
    const poles=scores.map((n,i)=>2*i+Number(n>=3));
    title=test.names[poles.reduce((n,k)=>2*n+k%2,0)];
    text=poles.map(k=>test.summary[k]).join(' ');
    extra=(scores.some(n=>n===2||n===3)?test.close+' ':'')+test.note;
    test={...test,labels:scores.map((n,i)=>test.poles[2*i]+' '+(5-n)+'/5 · '+test.poles[2*i+1])};
  } else if(test.kind==='pair'){
    const [x,y]=scores;
    const profile=test.profiles[band(x)+band(y)];
    title=profile[0]; text=profile[1]; extra=test.note;
  } else if(test.kind==='traits'){
    const i=scores.map(n=>Math.abs(n-50)).reduce((best,n,j)=>n>Math.abs(scores[best]-50)?j:best,0);
    text=test.readings[i][band(scores[i])]; extra=test.note;
  } else if(test.kind==='interest' && scores.filter(n=>n===scores[top]).length===1 && scores[top]>10){
    text=test.readings[top]; extra=test.note;
  } else if(test.kind==='tasks'){
    const right=scores.reduce((a,b)=>a+b,0);
    title=test.correct+' · '+right+' / 24';
    text=test.points+' · '+(40+right*5);
    extra=test.note;
  } else if(test.kind==='emotion' && scores.filter(n=>n===scores[top]).length===1){
    text=test.readings[top];extra=test.note;
  }
  const clean=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const bars=scores.map((n,i)=>'<tr><td>'+clean(test.labels[i])+'</td><td style="width:34%"><div style="background:#e8ebee;border-radius:4px"><div style="background:'+['#c9453d','#cb8c19','#33865b','#396aaa','#8464a9','#227978'][i%6]+';height:9px;border-radius:4px;width:'+(n/test.max*100)+'%"></div></div></td><td style="text-align:end;white-space:nowrap"><bdi dir="ltr">'+n+(test.percentile?'':' / '+test.max)+'</bdi></td></tr>').join('');
  const html='<div class="brand">disc-test.org</div><p>'+clean(test.name)+'</p>'+
    (title===test.name?'':'<h2>'+clean(title)+'</h2>')+'<p>'+clean(text)+'</p><table>'+bars+'</table>'+(extra?'<p>'+clean(extra)+'</p>':'');
  return {title,text,extra,html,labels:test.labels};
}
if(typeof module!=='undefined'){
  var classifySocionics=require('../socionics/model').classifySocionics;
  module.exports=resultSummary;
}
