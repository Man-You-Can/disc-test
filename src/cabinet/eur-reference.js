'use strict';
// Reference for anonymous estimates only. Never pass a converted cart to the API.
const fs=require('node:fs'),path=require('node:path');
const snapshot=path.join(__dirname,'eur-reference.json');
const feed='https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
function parse(xml){
  const date=xml.match(/<Cube\s+time=['"](\d{4}-\d\d-\d\d)['"]/)?.[1];
  const usdPerEuro=Number(xml.match(/<Cube\s+currency=['"]USD['"]\s+rate=['"]([\d.]+)['"]/)?.[1]);
  if(!date||!Number.isFinite(Date.parse(date))||Date.parse(date)>Date.now()||!Number.isFinite(usdPerEuro)||usdPerEuro<=0)
    throw Error('Invalid ECB reference');
  return {date,usdPerEuro};
}
function forBuild(){
  const saved=JSON.parse(fs.readFileSync(snapshot,'utf8'));
  if(process.env.PAY_ENDPOINT||process.env.NO_LIVE_PRICES==='1'||Date.now()-Date.parse(saved.date)<7*86400000)return saved;
  // The static site builder is synchronous. Keep offline builds reproducible.
  const result=require('node:child_process').spawnSync(process.execPath,[__filename],{encoding:'utf8',timeout:6000});
  if(result.status!==0){
    console.warn('Using saved ECB reference from '+saved.date);
    return saved;
  }
  const next=JSON.parse(result.stdout);
  if(next.date<=saved.date)return saved;
  fs.writeFileSync(snapshot,JSON.stringify(next)+'\n');
  return next;
}
if(require.main===module){
  fetch(feed,{signal:AbortSignal.timeout(4500)}).then(r=>{
    if(!r.ok)throw Error('ECB HTTP '+r.status);
    return r.text();
  }).then(xml=>console.log(JSON.stringify(parse(xml)))).catch(err=>{console.error(err.message);process.exitCode=1;});
}
module.exports={forBuild,parse};
