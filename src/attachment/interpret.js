'use strict';
// A and V are the recoded scores. The phrases and all evidence use the original responses.
function attachmentInterpret(model, answers, selected) {
  const score=model.score(answers);
  if(score.status!=='ok')return score;
  const rows=Array.from({length:12},(_,i)=>{
    const raw=answers.slice(i*2,2*i+2);
    const kind=raw.includes(null)?'reflect':raw[0]>=4?raw[1]>=4?'both':'one':raw[1]>=4?'two':'reflect';
    const row={i,raw,kind};
    for (const [axis,k] of Object.entries(model.keys)) {
      const n=k.direct.concat(k.reverse).find(n=>Math.floor((n-1)/2)===i);
      const value=answers[n-1];
      row[axis]=value===null?null:k.reverse.includes(n)?6-value:value;
      row[axis+'Item']=(n-1)%2;
    }
    return row;
  });
  const ready=rows.filter(q=>!q.raw.includes(null));
  const first=ready.find(q=>q.i===selected)||rows[model.highlight(answers)];
  const rank=(arr,fn)=>arr.slice().sort((x,y)=>fn(y)-fn(x)||x.i-y.i);
  const a=score.anxiety,v=score.avoidance;
  const second=rank(ready.filter(q=>q!==first),q=>
    (first.raw[0]===q.raw[0]&&first.raw[1]===q.raw[1]?3:0)+
    Math.abs(first.avoidance-q.avoidance)+Math.abs(first.anxiety-q.anxiety))[0];
  const third=rank(ready.filter(q=>q!==first&&q!==second),q=>-q.avoidance+(q.i===1&&q.avoidance<=2 ? 1.4 : 0)-q.anxiety*.07)[0];
  const sources=rows.flatMap(q=>['anxiety','avoidance'].map(axis=>{
    const j=q[axis+'Item'];return {i:q.i,j,axis,value:q[axis],raw:q.raw[j]};
  })).filter(p=>p.raw!==null);
  const unique=list=>list.filter((x,n)=>list.findIndex(y=>y.i===x.i)===n);
  const support=unique(rank(sources.filter(x=>x.value<3),x=>(x.raw>=4?5:0)+(x.axis==='avoidance'?2:0)+(x.i===1?2:0)-x.value));
  const hard=unique(rank(sources.filter(x=>x.value>3),x=>x.value+(x.raw>=4?1:0)));
  const top=axis=>rank(rows.filter(q=>q[axis]!==null),q=>q[axis])[0].i;
  return {...score,rows,focus:[first.i,second.i,third.i],support,hard,
    peaks:[top('anxiety'),top('avoidance')],near:[a,v].some(x=>[2.5,3.5].some(t=>Math.abs(x.sum-x.n*t)<=1))};
}
if(typeof module!=='undefined')module.exports=attachmentInterpret;
