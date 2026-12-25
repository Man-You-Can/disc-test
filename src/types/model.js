'use strict';
// A choice is a semantic pole, independent of its position on screen.
// Binary order is shared with the PDF renderer. Keep v1 stable for existing links.
function profile(scores) {
  if (!Array.isArray(scores) || scores.length !== 4 ||
      !scores.every(n => Number.isInteger(n) && n >= 0 && n <= 5)) throw Error('Bad profile');
  const poles = scores.map((n, i) => 2 * i + Number(n >= 3));
  return {scores, poles, index:poles.reduce((acc,p) => 2*acc+(p%2),0)};
}
function evaluate(answers) {
  if (!Array.isArray(answers) || answers.length !== 20 ||
      !answers.every(v => v===0 || v===1)) throw Error('Incomplete test');
  const scores = [0,0,0,0];
  answers.forEach((v,i) => {scores[i%4]+=v});
  return profile(scores);
}
// Self-declared current market. Only the result screen uses the optional short notation.
function notation(scores, market) {
  const allowed = 'RU BR FR US ID JP PL ES DE MY CA TW MX PT SA CL GB EG CN TR KZ BE NL MA AU CH CO BY AT PH PE SE IN JO TH BG IE IL VN CR GE IT FI TN LT RO HU PY AR DK KH NZ CZ CY NO RS DO SK BN MD GR SN SI AL TG HR UY LU MK CG ZM BZ BJ GN IS CM CF CI MR'.split(' ');
  return allowed.includes(market) ? profile(scores).poles.map(i=>'EISNTFJP'[i]).join('') : '';
}
if(typeof module!=='undefined') module.exports={profile,evaluate,notation};
