'use strict';
// A single list for the form and the API. ISO 3166-1 alpha-2, plus XK.
module.exports=function markets(){
  const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'.split(' ');
  function cnpj(input){
    const x=input.replace(/[.\/ -]/g,'');
    if(!/^[a-zA-Z0-9]{12}\d{2}$/.test(x)||/^(\d)\1{13}$/.test(x))return '';
    const n=x.toUpperCase();
    for(let size=12;size<=13;size++){
      let sum=0;
      for(let i=0;i<size;i++) sum+=(n.charCodeAt(size-1-i)-48)*(2+i%8);
      if((11-sum%11)%11%10!==Number(n[size]))return '';
    }
    return n;
  }
  function inn(input){
    const n=input.replace(/[ -]/g,'');
    if(!/^(?:\d{10}|\d{12})$/.test(n)||/^(\d)\1+$/.test(n))return '';
    const digit=weights=>weights.reduce((sum,w,i)=>sum+w*Number(n[i]),0)%11%10===Number(n[weights.length]);
    const valid=n.length===10?digit([2,4,10,3,5,9,4,6,8]):
      digit([7,2,4,10,3,5,9,4,6,8])&&digit([3,7,2,4,10,3,5,9,4,6,8]);
    return valid?n:'';
  }
  function registration(country,input){
    if(!countries.includes(country)||typeof input!=='string'||input.length>96)return '';
    const s=input.trim().normalize('NFKC');
    if(country==='BR')return cnpj(s);
    if(country==='RU')return inn(s);
    // Keep local scripts and leading zeroes, ignore separators for duplicate checks.
    if(!/^[\p{L}\p{M}\p{N} .()/_‐‑–—-]+$/u.test(s))return '';
    const n=s.replace(/[ .()/_‐‑–—-]/g,'').toUpperCase();
    return /[\p{L}\p{N}]/u.test(n)&&n.length<=64?n:'';
  }
  const currency=country=>country==='RU'?'RUB':'USD';
  return {countries,registration,currency,cnpj};
};
