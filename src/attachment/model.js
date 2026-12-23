'use strict';

// Keys are 1-based positions in the approved Russian questionnaire.
// The first letter of a profile is anxiety (vertical), the second is avoidance.
function attachmentModel() {
  const keys = {
    anxiety: {direct:[1,4,8,16,17,21], reverse:[5,9,12,13,20,24]},
    avoidance: {direct:[2,6,7,11,19,22], reverse:[3,10,14,15,18,23]}
  };
  const size = 24, minimum = 10;
  const band = (sum,n) => 2*sum < 5*n ? 'L' : 2*sum > 7*n ? 'H' : 'M';
  // undefined = unanswered, null = explicitly unable to assess. Neither is a three.
  function score(answers) {
    if (!Array.isArray(answers) || answers.length !== size) throw new RangeError('Expected 24 answers');
    const pending = [], skipped = [], seen = new Set();
    for (let i=0;i<size;i++) {
      const a=answers[i];
      if (a === undefined) pending.push(i);
      else if (a === null) skipped.push(i);
      else if (!Number.isInteger(a) || a<1 || a>5) throw new RangeError('Invalid response at '+(i+1));
      else seen.add(a);
    }
    if (pending.length) return {status:'pending',review:pending};
    const result = {}, missing = [];
    for (const [name,key] of Object.entries(keys)) {
      let sum=0,n=0;
      const excluded=[];
      for (const position of key.direct.concat(key.reverse)) {
        const a=answers[position-1];
        if (a===null) {excluded.push(position-1);continue;}
        sum += key.reverse.includes(position) ? 6-a : a;
        n++;
      }
      if (n<minimum) {
        missing.push(...excluded);
        continue;
      }
      result[name]={sum,n,mean:sum/n,index:25*(sum-n)/n,band:band(sum,n)};
    }
    if (missing.length) return {status:'missing',review:missing.sort((a,b)=>a-b)};
    if (seen.size===1) return {status:'uniform',review:[]};
    return {status:'ok',...result,profile:result.anxiety.band+result.avoidance.band,skipped};
  }

  // Pick a real, fully answered pair to review. Ranking never influences either score.
  function highlight(answers) {
    let best=-1, weight=-1;
    for(let i=0;i<size;i+=2){
      const a=answers[i],b=answers[i+1];
      if(a==null || b==null) continue;
      const rank=(a>=4 && b>=4 ? 10 : 0)+a+b;
      if(rank>weight){weight=rank;best=i/2;}
    }
    return best;
  }
  return {keys,size,minimum,score,highlight};
}

if (typeof module!=='undefined') module.exports=attachmentModel;
