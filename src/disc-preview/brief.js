'use strict';
// Variant B. Select complete localised passages during the build, never truncate by length.
const more={
 ru:['В отчёте разобраны все четыре шкалы и то, как они сочетаются именно у вас.','В отчёте ещё четыре ситуации, в которых ваши привычки могут мешать работе.','В отчёте ещё четыре практики. У каждой есть свой способ проверить результат.','В премиальном отчёте есть ещё одна ситуация и пять шагов, которые помогут справиться с давлением.'],
 en:['The report explains all four scales and how they interact in your profile.','The report covers four more situations where your habits can get in the way.','The report includes four more exercises, each with a way to check your progress.','The premium report includes a second scenario and five steps for handling pressure.'],
 fr:['Le rapport explique les quatre axes et leur combinaison dans votre profil.','Le rapport présente quatre autres situations où vos habitudes peuvent vous freiner.','Le rapport propose quatre autres exercices, chacun avec un moyen de mesurer vos progrès.','Le rapport premium présente une seconde situation et cinq étapes pour faire face à la pression.'],
 de:['Der Bericht erklärt alle vier Skalen und wie sie in Ihrem Profil zusammenspielen.','Der Bericht zeigt vier weitere Situationen, in denen Ihnen Ihre Gewohnheiten im Weg stehen können.','Im Bericht finden Sie vier weitere Übungen. Bei jeder erfahren Sie, wie Sie Ihren Fortschritt überprüfen können.','Der Premiumbericht zeigt eine zweite Situation und fünf Schritte für den Umgang mit Druck.'],
 es:['El informe explica las cuatro escalas y cómo se combinan en su perfil.','El informe describe otras cuatro situaciones en las que sus hábitos pueden dificultarle el trabajo.','El informe incluye otros cuatro ejercicios, cada uno con una forma de comprobar los avances.','El informe prémium presenta otra situación y cinco pasos para manejar la presión.'],
 pt:['O relatório explica as quatro escalas e como elas se combinam no seu perfil.','O relatório mostra outras quatro situações em que seus hábitos podem atrapalhar o trabalho.','O relatório traz mais quatro exercícios, cada um com uma forma de verificar seu progresso.','O relatório premium traz outra situação e cinco passos para lidar com a pressão.'],
 pl:['Raport wyjaśnia wszystkie cztery skale i to, jak łączą się w Twoim profilu.','Raport opisuje cztery inne sytuacje, w których nawyki mogą utrudniać Ci pracę.','Raport zawiera jeszcze cztery ćwiczenia. Do każdego dołączono sposób sprawdzenia postępów.','Raport premium przedstawia jeszcze jedną sytuację i pięć kroków, które pomogą Ci radzić sobie z presją.'],
 tr:['Raporda dört ölçeğin tamamı ve profilinizde nasıl bir araya geldikleri açıklanır.','Raporda alışkanlıklarınızın işinizi zorlaştırabileceği dört durum daha ele alınır.','Raporda dört alıştırma daha var. Her birinde ilerlemenizi nasıl ölçebileceğinizi görebilirsiniz.','Premium raporda bir örnek daha ve baskıyla başa çıkmanıza yardımcı olacak beş adım var.'],
 id:['Laporan menjelaskan keempat skala dan perpaduannya dalam profil Anda.','Laporan membahas empat situasi lain saat kebiasaan Anda bisa menghambat pekerjaan.','Laporan memuat empat latihan lagi, masing-masing dengan cara untuk memeriksa kemajuan Anda.','Laporan premium memuat satu situasi lain dan lima langkah untuk menghadapi tekanan.'],
 ar:['يشرح التقرير المقاييس الأربعة وكيف تجتمع في ملفك الشخصي.','يعرض التقرير أربع حالات أخرى قد تعيق فيها عاداتك عملك.','يضم التقرير أربعة تمارين أخرى، ولكل تمرين طريقة لقياس التقدّم.','يعرض التقرير المميّز موقفًا آخر وخمس خطوات للتعامل مع الضغط.'],
 zh:['完整报告会解读全部四个维度，以及它们在你身上如何相互影响。','报告还分析了另外四种情境，帮你看清哪些习惯可能影响工作。','报告中还有四项练习，每项都附有检验成效的方法。','高级版报告还会分析另一种情境，并介绍应对压力的五个步骤。'],
 'zh-hant':['完整報告會解讀全部四個向度，以及它們在你身上如何相互影響。','報告還分析了另外四種情境，幫你看清哪些習慣可能影響工作。','報告中還有四項練習，每項都附有檢驗成效的方法。','進階版報告還會分析另一種情境，並介紹因應壓力的五個步驟。'],
 ja:['レポートでは、4つの尺度すべてと、あなたの中での組み合わせを解説します。','レポートでは、普段の習慣が仕事の妨げになりやすい場面をほかに4つ紹介します。','レポートには、効果の確かめ方を添えた実践法があと4つあります。','プレミアム版では、もう一つの場面と、プレッシャーに対処するための5つのステップを紹介します。']
};
const inspirer=[
 '<p>Вы легко начинаете разговор и задаёте тон встрече. Собеседника часто убеждает то, с каким вниманием вы его слушаете.</p><p>Но когда коллеге нужна одна цифра, вы можете по привычке рассказать всю историю. За подробностями ему трудно расслышать ответ.</p>',
 '<p>Коллега просит посмотреть документ к пятнице. Вы отвечаете «Да, конечно», хотя ещё не открывали календарь. Для вас это способ поддержать человека. Коллега уже рассчитывает получить ответ в пятницу.</p><p><b>Вспомните последнее такое обещание. Вы успели проверить, есть ли у вас время?</b></p>',
 '<p>Если хочется сразу согласиться, возьмите паузу и назовите время ответа.</p><p><b>«Сверюсь с календарём и отвечу завтра до обеда».</b></p><p>Завтра проверьте загрузку, подтвердите срок или предложите другой. Внесите договорённость в календарь.</p><p><b>Как проверить результат</b></p><p>Через месяц посмотрите, реже ли коллегам приходится напоминать вам об обещаниях.</p>',
 '<p>На встрече вы отшутились, и разговор продолжился. А после встречи начали избегать того, кто сделал замечание.</p><p>Если вы ищете повод отменить обычный разговор с этим человеком, возможно, критика задела вас сильнее, чем вы показали.</p>'
];

function extract(html,tag,n){
  const values=Array.from(html.matchAll(new RegExp('<'+tag+'(?: [^>]*)?>(.*?)</'+tag+'>','gs')),m=>m[1]);
  if(n && values.length!==n) throw Error('Expected '+n+' '+tag+', got '+values.length);
  return values;
}
function sentences(text,n){
  const parts=text.split(/(?<=[.。])(?:\s+|(?<=[。]))/u);
  return parts.slice(0,n).join(text.includes('。')?'':' ').trim();
}
module.exports=function brief(data,lang){
  const profiles={}, scale={}, shared={flat:data.shared.flat,more:more[lang],scale};
  for(const key of 'DISC'){
    scale[key]={};
    for(const level of ['mid','high','vhigh']){
      const text=data.shared.scale[key][level];
      scale[key][level]='<p>'+sentences(text,3)+'</p>';
    }
  }
  for(const [key,p] of Object.entries(data.profiles)){
    // The first exercise addresses the second blind spot in these three profiles.
    const index=['DI','I','C'].includes(key)?1:0;
    const blind=extract(Object.values(p.cases)[0][0],'li',5)[index]
      .replace(/^<div><b>.*?<\/b>\s*/,'').replace(/<\/div>$/,'');
    const exercise=extract(p.first,'p',4), check=extract(p.first,'span',3)[2];
    const scene=sentences(extract(p.stress,'p',2)[0],key==='CI'?3:2);
    const signal=extract(p.stress,'li',10)[0], label=extract(p.stress,'h3')[2];
    const pair=key.length===2?'<p>'+sentences(extract(p.intro,'p')[1],1)+'</p>':'';
    const pages=['<p>'+blind+'</p>',
      '<p>'+exercise[2]+'</p><p><b>'+check+'</b></p><p>'+exercise[3]+'</p>',
      '<p>'+scene+'</p><p><b>'+label+'</b></p><p>'+signal+'</p>'];
    profiles[key]={pair,pages};
  }
  if(lang==='ru'){
    profiles.I.pages=inspirer.slice(1);
    profiles.I.lead=inspirer[0];
    profiles.I.more='В премиальном отчёте есть пример разговора наедине и пять шагов, которые помогут справиться с давлением.';
  }
  return {shared,profiles};
};
