'use strict';
// Four independent sums, 0..32. Bit order E, N, logic, adaptive planning.
// v1 must stay stable for summaries sent by email and previously purchased PDFs.
function classifySocionics(scores) {
  if(!Array.isArray(scores)||scores.length!==4||!Array.from(scores).every(n=>Number.isInteger(n)&&n>=0&&n<=32))
    throw new Error('Invalid socionics scores');
  const sides=scores.map(n=>n<14?0:n>18?1:null);
  const candidates=sides.reduce((ids,side)=>ids.flatMap(id=>side==null?[2*id,2*id+1]:[2*id+side]),[0]);
  return {sides,ids:candidates.length<=2?candidates:[]};
}
function evaluateSocionics(items,answers){
  if(items.length!==32 || !Array.isArray(answers) || answers.length!==32)throw Error('Incomplete answers');
  const sums=[0,0,0,0];
  items.forEach(([axis,direction],i)=>{
    const value=answers[i];
    if(!Number.isInteger(value)||value<0||value>4)throw Error('Invalid answer');
    sums[axis]+=direction===1?value:4-value;
  });
  return sums;
}
function pairSides(id){
  if(!Number.isInteger(id)||id<0||id>15)throw Error('Bad profile');
  return [8,4,2,1].map(bit=>Number(!!(id&bit)));
}
if(typeof module!=='undefined')module.exports={classifySocionics,evaluateSocionics,pairSides};
