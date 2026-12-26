'use strict';
// A block covers one everyday setting. Rotate the type order and keep all 45 ratings.
const enOrder=[ [4,1,7,3,6,0,8,2,5],[2,5,8,4,0,7,1,6,3],[6,0,3,8,2,1,5,4,7],[1,8,4,7,5,3,6,0,2],[7,3,2,5,8,6,4,1,0] ];
function classify(scores){
 const max=Math.max(...scores);
 const ids=scores.map((n,i)=>i).filter(i=>scores[i]>=max-2).sort((a,b)=>scores[b]-scores[a]);
 return max<13||ids.length>2?[]:ids;
}
function evaluate(answers){
 if(!Array.isArray(answers)||answers.length!==45||!Array.from(answers).every(n=>Number.isInteger(n)&&n>=0&&n<=4))throw Error('Invalid Enneagram answers');
 const scores=Array(9).fill(0);
 answers.forEach((value,i)=>scores[enOrder[Math.floor(i/9)][i%9]]+=value);
 return {scores,ids:classify(scores)};
}
if(typeof module!=='undefined')module.exports={evaluate,classify,enOrder};
