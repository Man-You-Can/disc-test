'use strict';
// Local preview only. No site build, tracking, server, form submission, or browser storage.
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const model=require('./model');
const data={
  questions:require('./questions.ru.json'),
  profiles:require('./profiles.ru.json'),
  examples:require('./examples.json'),
  reflections:require('./reflections.ru.json')
};
function fonts(){
  const rules=read('../assets/fonts/fonts.css').split('\n');
  return rules.filter(line=>/font-weight:400;/.test(line)&&/__(golos-text-400|unbounded-500)-(latin|cyrillic)\.woff2/.test(line))
    .map(line=>line.replace(/font-weight:\d+/, 'font-weight:400 700')
      .replace(/__FONTS__([\w-]+\.woff2)/,(_,name)=>
        'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'../assets/fonts',name)).toString('base64')))
    .join('\n');
}
function page(review=false) {
  const title=review?'Карта и девять профилей':'Какой у меня тип привязанности?';
  const content=JSON.stringify({...data,review,birds:read('birds.svg'),logo:read('../assets/favicon.svg')}).replace(/</g,'\\u003c');
  return `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'">
<title>${title} · Тест DISC</title>
<style>${fonts()}\n${read('style.css')}</style>
</head><body>
<div id="attachment"><noscript>Для прохождения теста включите JavaScript в браузере.</noscript></div>
<script>
(()=>{'use strict';
${model.toString()}
${read('client.js')}
startAttachment(document.getElementById('attachment'),attachmentModel(),${content});
})();
</script></body></html>\n`;
}
function guide(){
  const bands={L:'низкое',M:'среднее',H:'высокое'};
  const profiles=Object.entries(data.profiles).map(([id,p])=>[
    '## '+p.title,
    'Тревога — '+({L:'низкая',M:'средняя',H:'высокая'})[id[0]]+'. Избегание — '+bands[id[1]]+'.',
    p.summary,p.example,'**Что попробовать**',''+p.practice,'> «'+p.phrase+'»'
  ].join('\n\n'));
  return [
    '# Привязанность в отношениях. Карта и девять профилей',
    'Русский пилот · Версия 0.1 · Тексты для согласования',
    'По вертикали снизу вверх растёт тревога за отношения. По горизонтали слева направо растёт избегание близости. Границы средних зон — 2,50 и 3,50 из 5 включительно. Условные названия описывают ответы об одних отношениях. Психометрическая проверка ещё не проводилась.',
    'В четырёх угловых зонах указываем, к какому стилю ближе ответы. В пяти остальных описываем обе шкалы. Вопросы и правила расчёта приведены в [согласованном опроснике](questionnaire-ru-v01.md). В [интерактивной карте](profiles.html) все значения демонстрационные.',
    ...profiles,
    '## Как подбираются разборы ситуаций',
    'Каждый из 12 разборов доступен по выбору участника. Сначала открывается полностью оценённая пара, где оба утверждения получили 4 или 5, с наибольшей суммой исходных ответов. Если такой пары нет, показываем самую высокую сумму из доступных пар. При равенстве берём первую по порядку. Это выбор примера для обсуждения. Он не меняет баллы.',
    'Разбор опирается на согласие с конкретными словами каждого утверждения. Для каждой ситуации есть четыре варианта текста. Если хотя бы на один пункт нет ответа, показываем только вопрос для размышления. В баллах по шкалам обратные пункты пересчитываются независимо от выбора текста.'
  ].join('\n\n')+'\n';
}
if(require.main===module) {
  const dest=path.resolve(__dirname,'../../private/attachment');
  fs.mkdirSync(dest,{recursive:true});
  for(const [name,body] of [['index.html',page()],['profiles.html',page(true)],['profiles-ru.md',guide()]]){
    fs.writeFileSync(path.join(dest,name),body);
  }
  console.log(dest);
}
module.exports={page,guide};
