'use strict';
// Four independent sums, 0..32. Bit order E, N, logic, adaptive planning.
// New attempts must resolve every 16 before leaving the questionnaire.
// Only tied totals carry a fifth value, the resolved profile (never raw answers).
// Archived v1 totals have no clarification. Use the first pole on exact ties.
function classifySocionics(scores) {
  if(!Array.isArray(scores)||![4,5].includes(scores.length)||!Array.from(scores).every(n=>Number.isInteger(n)&&n>=0&&n<=32))
    throw new Error('Invalid socionics scores');
  const sums=scores.slice(0,4), chosen=scores[4];
  const sides=sums.map((n,i)=>n===16?((chosen??0)>>(3-i))&1:Number(n>16));
  const id=sides.reduce((a,b)=>a*2+b,0);
  if(scores.length===5&&(!sums.includes(16)||chosen!==id))throw Error('Invalid socionics profile');
  return {sides,id,ids:[id]};
}
function resolveSocionics(sums,choices){
  const bits=sums.map((n,i)=>n===16?choices[i]:Number(n>16));
  if(bits.some(v=>v!==0&&v!==1))return null;
  return sums.includes(16)?[...sums,bits.reduce((a,b)=>2*a+b,0)]:sums;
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
if(typeof module!=='undefined')module.exports={classifySocionics,resolveSocionics,evaluateSocionics,pairSides};
