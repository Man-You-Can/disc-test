'use strict';
// Print the same 30 items, in the same order as each online test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {order,keys}=require('../src/career-test/model')();
const lang=process.argv[2]||'ru';
assert.ok(require('../site.config.json').languages.includes(lang));
const t=require('../src/locales/'+lang+'.json').content.careerTest,S=t.sheet;
const assets=path.resolve(__dirname,'../src/assets');
const dest=path.join(assets,'pdf','career-test-'+lang+'.pdf');
const fontCss=fs.readFileSync(path.join(assets,'fonts/fonts.css'),'utf8').replaceAll('__FONTS__','https://fonts.invalid/');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const sheet=(n,body)=>`<section><header><b>disc-test.org</b>${esc(S.s2)}</header>${body}
  <footer><span>disc-test.org/${lang==='en'?'':lang+'/'}career-test/</span><b>0${n} / 03</b></footer></section>`;
function questions(n) {
  const offset=(n-1)*15;
  return sheet(n,`<h1>${esc(t.name)}</h1>
    <p>${esc(t.prompt)} ${esc(S.s3)}</p>
    <div class="scale">${t.options.map((s,i)=>`<div><b>${i}</b>${esc(s)}</div>`).join('')}</div>
    ${order.slice(offset,offset+15).map(([k,i],j)=>`<div class="item"><b>${offset+j+1}</b><span>${esc(t.groups[k].items[i])}</span>${t.options.map((_,x)=>'<i>'+x+'</i>').join('')}</div>`).join('')}
    <p class="hint">${esc(n===1?S.next:S.last)}</p>`);
}
function tally(){
 return sheet(3,`<h1>${esc(S.s4)}</h1>
  <h2>${esc(S.s5)}</h2>
  <p>${esc(S.s6)}</p>
  ${keys.map(k=>`<div class="tally"><span><strong>${esc(t.groups[k].name)}</strong>${esc(t.groups[k].brief)}</span>
    ${order.flatMap((id,i)=>id[0]===k?['<div>#'+(i+1)+'<em></em></div>']:[]).join('')}<div>${esc(S.s7)}<em></em></div></div>`).join('')}
  <h2>${esc(S.s8)}</h2>
  <p>${esc(S.s9)}</p>
  <p>${esc(S.s10)}</p>
  <div class="example"><strong>${esc(S.s11)}</strong>
  <p>${esc(S.s12)}</p></div>
  <h2>${esc(S.s13)}</h2>
  <p>${esc(S.s14)}</p>`);
}
const css=`@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#1b3338;font:10.7pt/1.32 'Golos Text',sans-serif}
section{width:210mm;height:296mm;padding:13mm 15mm;display:flex;flex-direction:column;break-after:page}
section:last-child{break-after:auto}section>*{flex:none}
header,footer{display:flex;justify-content:space-between;font-size:9pt;color:#166558;align-items:center}
header{border-bottom:1pt solid #368573;padding-bottom:3mm}header b{font:600 11pt Unbounded}
footer{margin-top:auto;padding-top:3mm;border-top:1px solid #aebebd}
h1{font:600 19pt/1.24 Unbounded;margin:6mm 0 0}p{margin:2.5mm 0}
h2{font-size:14pt;margin:5mm 0 0}b,strong{font-weight:600}b{color:#106355}
.scale{display:grid;grid-template-columns:repeat(5,1fr);background:#edf6f3;padding:3mm 0;border-radius:3mm;margin:2mm 0 3mm;font-size:9.4pt;line-height:1.15;text-align:center}
.scale div{padding:0 2mm}.scale b{display:block;font-size:13pt;margin-bottom:1mm}
.item{display:grid;grid-template-columns:9mm auto repeat(5,10mm);align-items:center;min-height:12.4mm;padding:1mm 0;border-bottom:1px solid #c5d6d3;font-size:10.4pt}
.item span{padding-inline-end:3mm}.item i{text-align:center;font-style:normal}
.hint{font-size:10pt;color:#3e5b5c;margin-top:3mm}
.tally{display:grid;grid-template-columns:auto repeat(5,15mm) 21mm;align-items:center;min-height:18mm;border-bottom:1px solid #cad7d6;font-size:9.5pt}
.tally strong{display:block;font-size:11pt}.tally div{text-align:center;color:#3f5b5e}.tally span{padding-inline-end:3mm}
em{display:block;width:70%;height:7mm;margin:auto;border-bottom:1px solid #496964}
.example{margin:2mm 0 0;padding:4mm;border-radius:3mm;background:#edf6f3;color:#144a41}.example p{margin:1mm 0 0}
`;
async function run(){
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage();
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    return u.hostname==='fonts.invalid'?route.fulfill({path:path.join(assets,'fonts',path.basename(u.pathname)),headers:{'Access-Control-Allow-Origin':'*'}}):route.abort();
  });
  await page.emulateMedia({media:'print'});
  await page.setContent(`<!doctype html><html lang="${lang}" dir="${lang===`ar`?`rtl`:`ltr`}"><meta charset="utf-8"><title>${esc(t.name)}</title><style>${fontCss+css}</style><body>${questions(1)+questions(2)+tally()}</body></html>`);
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>{
    for(const footer of document.querySelectorAll('footer')){
      const body=footer.closest('section');
      for(let i=0;i<9 && footer.offsetTop-footer.previousElementSibling.getBoundingClientRect().bottom<6;i++){
        for(const node of body.querySelectorAll('h1,h2,p,div,span,strong,i,b,em')){
          const a=getComputedStyle(node);
          node.style.fontSize=Math.max(11.5,parseFloat(a.fontSize)*.968)+'px';
          if(node.matches('.item,.tally'))node.style.minHeight=(parseFloat(a.minHeight)*.985)+'px';
        }
      }
    }
  });
  const gaps=await page.locator('footer').evaluateAll(nodes=>nodes.map(el=>el.offsetTop-el.previousElementSibling.getBoundingClientRect().bottom));
  assert.ok(gaps.every(x=>x>=2),'Not enough room before the footers: '+gaps);
  const data=await page.pdf({preferCSSPageSize:true,printBackground:true});
  assert.equal((data.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,3);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,data);
  console.log('Career PDF',data.length,gaps);
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
