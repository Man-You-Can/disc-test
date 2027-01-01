'use strict';
// Offline worksheet source only. Never include these questions or the key in the form page.
const {ORDER,POS,pctl}=require('../bigfive')();
const ids=ORDER.filter(id=>/^(EN|AS|VO|WI)/.test(id));
const groups=[['EN','AS'],['VO','WI']];
function key(index,reverse){
  const numbers=[];
  ids.forEach((id,i)=>{
    const part=id.slice(0,2);
    // Higher stability is lower neuroticism, so flip the individual keys on the second axis.
    const flip=(Number(id.slice(2))>POS[part]) !== (index===1);
    if(groups[index].includes(part) && flip===reverse)numbers.push(i+1);
  });
  return numbers;
}
function ranges(index){
  const bins={L:[],M:[],H:[]};
  for(let n=20;n<=100;n++){
    const score=index ? 100-pctl('N',(120-n)/20) : pctl('E',n/20);
    bins[score<=35?'L':score>=65?'H':'M'].push(n);
  }
  return Object.fromEntries(Object.entries(bins).map(([k,arr])=>[k,arr[0]+' - '+arr.at(-1)]));
}
function render({bigfive:b,temperament:t},esc,lang='ru'){
  const ru=lang==='ru', w=ru?{}:require('./lang/'+lang+'.json');
  const head=n=>'<header><strong>DISC · disc-test.org</strong><span>'+esc(t.nav)+' &nbsp; / &nbsp; <bdi>'+n+' / 3</bdi></span></header>';
  const sheet=(n,body)=>'<div class="tp-sheet">'+head(n)+body+
    '<footer>'+esc(t.name)+' · '+esc(t.facts[0])+'<span><bdi>'+n+' / 3</bdi></span></footer></div>';
  const survey=n=>sheet(n,
    '<h1>'+esc(t.name)+'</h1><p>'+esc(ru?'Обведите одну цифру в каждой строке. Отвечайте так, как бывает обычно.':w.answer)+'</p>'+
    '<div class="tp-scale">'+b.scale.map((s,i)=>'<div><b>'+(i+1)+'</b>'+esc(s)+'</div>').join('')+'</div>'+
    '<table class="tp-rows"><tbody>'+ids.slice((n-1)*20,n*20).map((id,i)=>
      '<tr><th>'+((n-1)*20+i+1)+'</th><td>'+esc(b.items[id])+'</td><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td></tr>').join('')+'</tbody></table>'+
    '<p class="tp-end">'+(!ru?(n===1?'<bdi>21–40 →</bdi>':esc(w.score)):n===1?'Продолжите с вопроса 21 на следующем листе.':'Проверьте, что в каждой строке обведена одна цифра. Перейдите к ключу.')+'</p>');
  const x=ranges(0),y=ranges(1);
  const axes=[t.texts.result11,t.texts.result12];
  const score=sheet(3,
    '<h1>'+esc(ru?'Как узнать свой результат':w.results)+'</h1>'+
    '<p>'+esc(ru?'В колонках указаны номера вопросов. Найдите свои ответы на первых двух листах. В колонке ① учитывайте обведённые числа без изменений. В колонке ② вычтите каждое обведённое число из 6. Например, ответ 4 даёт 4 балла в колонке ① и 2 балла в колонке ②. По каждой шкале подсчитайте баллы отдельно для каждой колонки, затем сложите обе суммы.':w.score+(/^(ja|zh)/.test(lang)?'':' ')+w.reverse)+'</p>'+
    axes.map((name,i)=>
      '<div class="tp-calc"><h3>'+esc(name)+'<span dir="ltr">Σ₁ + Σ₂ = _______ / 100</span></h3><div>'+
      [false,true].map(flip=>'<section><b dir="ltr">'+(flip?'② &nbsp; 6 − x &nbsp; (4 → 2)':'① &nbsp; x &nbsp; (4 → 4)')+'</b>'+
        '<p dir="ltr">'+key(i,flip).join(', ')+'</p>'+esc(ru?'Сумма':w.sum)+' __________</section>').join('')+
      '</div></div>').join('')+
    '<h2>'+esc(t.texts.result1)+'</h2><p>'+esc(ru?'Найдите столбец по сумме баллов за экстраверсию и строку по сумме баллов за эмоциональную устойчивость. Например, если вы набрали 76 и 73 балла соответственно, вам ближе всего сангвиник.':w.match)+'</p>'+
    '<table dir="ltr" class="tp-grid"><thead><tr><th>'+esc(axes[1])+' ↓<br>'+esc(axes[0])+' →</th>'+['L','M','H'].map(k=>'<th>'+x[k]+'</th>').join('')+'</tr></thead><tbody>'+
    ['H','M','L'].map(j=>'<tr><th>'+y[j]+'</th>'+['L','M','H'].map(k=>'<td>'+esc(t.profiles[k+j][0])+'</td>').join('')+'</tr>').join('')+
    '</tbody></table><p>'+esc(ru?'Чтобы увидеть карту на сайте, перенесите в тест исходные ответы по порядку. Сайт переводит суммы в шкалу от 1 до 99.':w.online)+'</p>'+
    '<small>'+esc(ru?'Названия типов условны. Не используйте результат для диагностики или отбора сотрудников.':w.limits)+'<br><bdi>BFAS · ipip.ori.org/BFASKeys.htm</bdi></small>');
  return '<div id="tp-worksheet">'+survey(1)+survey(2)+score+'</div>';
}
const css=`
#tp-worksheet{display:none}
@page{size:A4 portrait;margin:13mm 15mm}
@media print{
 html,body,body.has-consent{background:white!important;color:#15232c!important;margin:0!important;padding:0!important}
 body>*:not(#app),#app>*:not(main),#app main>*:not(#tp-worksheet){display:none!important}
 #app,#app main,#tp-worksheet{max-width:none;width:100%;margin:0;padding:0;display:block}
 #tp-worksheet{font:11pt/1.35 "Golos Text",Arial,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .tp-sheet{height:266mm;position:relative;break-inside:avoid}
 .tp-sheet+.tp-sheet{break-before:page}
 .tp-sheet header,.tp-sheet footer,.tp-sheet h3{display:flex;justify-content:space-between;align-items:center}
 .tp-sheet header,.tp-sheet footer{font-size:9pt;letter-spacing:.04em;color:#41596b;padding:2mm 0;border-bottom:1pt solid #c5d2df}
 .tp-sheet header strong{direction:ltr;font-size:12pt;color:#1c5b87}
 .tp-sheet footer{position:absolute;inset:auto 0 0;border-top:1pt solid #c5d2df;border-bottom:none}
 #tp-worksheet h1{font-size:21pt;color:#142d44;margin:5mm 0 2mm;line-height:1.15}
 #tp-worksheet h2{margin:5mm 0 2mm;font-size:13pt;color:#134e73}
 #tp-worksheet h3{font:600 11pt/1.3 "Golos Text",Arial,sans-serif;letter-spacing:normal;color:#143855;margin:0 0 2mm}
 #tp-worksheet p{font-size:10.5pt;margin:1mm 0 3mm;line-height:1.4}
 .tp-scale{display:grid;grid-template-columns:repeat(5,1fr);padding:2.5mm 0;background:#eaf2f8;border-radius:3mm;margin:4mm 0 3mm}
 .tp-scale div{font-size:9pt;text-align:center;padding:0 2mm}
 .tp-scale b{display:block;color:#17537b;font-size:12pt}
 #tp-worksheet table{border-collapse:collapse;table-layout:fixed;width:100%;min-width:0;margin:0;background:white;display:table;overflow:visible}
 #tp-worksheet td,#tp-worksheet th{font-size:10.5pt;text-align:center;line-height:1.25;color:#15232c;white-space:normal}
 #tp-worksheet .tp-rows :is(th,td){border:none;border-bottom:1px solid #d4dfe8;padding:1.2mm 0;height:8.7mm}
 #tp-worksheet .tp-rows th{width:9mm;background:white;text-align:left;color:#43607c}
 #tp-worksheet .tp-rows td:first-of-type{text-align:start;padding-inline-end:2mm}
 #tp-worksheet .tp-rows td:not(:first-of-type){width:10mm;color:#334e61}
 #tp-worksheet .tp-end{margin:3mm 0;font-size:9pt}
 .tp-calc{border:1px solid #b0c1ce;border-radius:3mm;padding:3mm 4mm;margin-bottom:3mm}
 .tp-calc>div{display:grid;grid-template-columns:1fr 1fr;gap:4mm;font-size:10pt}
 #tp-worksheet .tp-calc p{font-size:9.5pt;margin:1mm 0 2mm}
 #tp-worksheet table.tp-grid{width:99.5%;border-collapse:separate;border-spacing:1px;background:#a5bbcb}
 #tp-worksheet .tp-grid :is(th,td){background:white;border:0;padding:2.5mm 1mm;font-size:10pt}
 #tp-worksheet .tp-grid th{background:#eaf2f8}
 #tp-worksheet small{color:#40576a;font-size:8.5pt}
}`;
module.exports={css,render,ids,key,ranges};
