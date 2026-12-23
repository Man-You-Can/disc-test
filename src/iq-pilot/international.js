'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'ru.html'),'utf8');
const feedback=Object.fromEntries(fs.readFileSync(path.join(__dirname,'i18n','feedback.txt'),'utf8')
 .trim().split(/\r?\n/).map(row=>{const [key,...notes]=row.split('|');assert.equal(notes.length,14);return [key,notes]}));
const prices={en:1299,es:999,fr:1299,de:1299,pt:649,id:499,tr:649,pl:999,zh:649,'zh-hant':1299,ja:1299,ar:1299};
const lengths=[6,7,7,17,14,7,10,12,13,3,7,12,30,...Array(8).fill(2),...Array(16).fill(3),...Array(8).fill(5)];
const names=[
 'title pilot m s n v','meta start intro seen csv begin js','pause resume again cancel clear frozen storage',
 'part practice item answer answers back next skip remove check review finish unscored flag step compare edit',
 'done correct wrong skipped flagged yours key results solutions audit change inspect blank help',
 'iq scale foot norm download ready missing',
 'program pages errors perfect startSkip explain two track preview buy',
 'mail consent privacy terms once shipping pay bademail blocked pending reprice retry',
 'order checking status confirmed sent creating get failed refund wait resumePay other support',
 'deadline retention returns','hello attachment how save calendar paper bye','sample map focus plan solutionsKey day first checkIt priority record reflect excerpt',
 'row col circle square diamond empty solid dot arrow up right down left near far gap top bottom clock height fold turn input output repeat all petals triangle hole block'
].map(x=>x.split(' '));
function pack(lang){
 const cents=prices[lang],currency=['fr','de'].includes(lang)?'EUR':'USD';
 assert(Number.isInteger(cents));
 const tag=({pt:'pt-BR',zh:'zh-Hans','zh-hant':'zh-Hant',ar:'ar-EG-u-nu-latn'})[lang]||lang;
 const price=new Intl.NumberFormat(tag,{style:'currency',currency,currencyDisplay:currency==='USD'&&!['en','ja'].includes(lang)?'code':'symbol'}).format(cents/100);
 const rows=fs.readFileSync(path.join(__dirname,'i18n',lang+'.txt'),'utf8').trim().normalize('NFC').replaceAll("'",'’').split(/\r?\n/).map(x=>x.split('|').map(v=>v.trim().replaceAll('@',price)));
 assert.deepEqual(rows.map(a=>a.length),lengths,lang+' row lengths');
 for(const line of rows)for(const x of line)assert(x&&!/[<>{}\x60"\\]/.test(x),lang+': '+x);
 const L={};names.forEach((ks,i)=>{assert.equal(ks.length,rows[i].length);ks.forEach((k,j)=>{assert(!Object.hasOwn(L,k));L[k]=rows[i][j]})});
 const notes=feedback[lang];
 [L.good,L.bad,L.dataUse]=[notes[0],notes[1],notes[13]];
 const banks=JSON.parse(source.match(/  const banks=(.*);/)[1]);
 const letters=lang==='ar'?'أبجدهو':'ABCDEF';
 const parts=s=>s.split('~');
 const rtl=lang==='ar';
 banks.forEach((b,j)=>{
   b.title=rows[0][j+2]; b.version=b.version.replace('-ru-', '-'+lang+'-');
   b.items.forEach((t,k)=>{
     const data=rows[13+j*8+k],i=t.choices.indexOf(t.key);
     const [title,question]=data,why=data.at(-1);
     delete t.hint;delete t.topic;
     Object.assign(t,{title,question:j?question:L.missing,why});
     if(j===2){
       const sentences=why.split(/(?<=[.!?。؟])\s*|(?<=。)/u).filter(Boolean);
       t.steps=t.steps.map(([eq],n)=>[eq,sentences[Math.min(sentences.length-1,Math.floor(n*sentences.length/t.steps.length))]]);
     }
     if(j===3){
       t.source=parts(data[2]).map(v=>v.replace('_','|'));
       if(t.type==='pair')t.source[3]='?';
       t.choices=parts(data[3]);
       if(k===1){
         const persons=t.choices;
         assert.equal(persons.length,3);
         t.choices=['012','201','102','021','120','210'].map(v=>[...v].map(x=>persons[x]).join(rtl?' ← ':' → '));
       }
       if(t.type==='gaps')assert(t.source.length===3&&t.source.every(s=>s.includes('|')));
       if(k===3)assert.equal(t.source.length,3);
       assert.equal(new Set(t.choices).size,6);
       t.key=t.choices[i];
       const bits=why.split(/(?<=[.?!؟])\s+|(?<=。)/u).filter(Boolean);
       const cuts= t.type==='gaps'?[[0],[0,1],[0,1,2]]:t.type==='pair'?[[0,1],[2,3]]:[[],t.source.map((_,n)=>n)];
       t.steps=cuts.map((ids,n)=>[n===cuts.length-1?t.key:title,t.type==='gaps'?t.source[n].replace('|',t.key):bits.length===2?bits[n]:n?why:question,ids]);
       // Distinguish the premise that was changed from an inference the premise does not support.
       const contrast={2:[2,2,2,2,null,2],3:[3,3,null,3,3,3],
         5:[4,5,4,6,4,null],6:[8,7,7,null,10,9],7:[8,null,11,12,12,11]};
       t.reasons=t.choices.map((v,n)=>{
         if(n===i)return why;
         if(t.type==='gaps')return t.source.map(s=>s.replace('|',v)).join('  ·  ');
         if(k<2)return L.key+' · '+t.key;
         return notes[contrast[k][n]];
       });
       assert(t.reasons.every(Boolean));
     }
     assert.equal(t.choices.indexOf(t.key),i);
   });
 });
 const mail={subject:L.program+' · {order}',hello:L.hello,intro:L.attachment,howTitle:L.how,how:[L.save,L.calendar,L.paper],question:L.support+' {email}',bye:L.bye,order:L.order+' {order}'};
 return {lang,tag,rtl,letters,cents,currency,price,L,banks,mail};
}
const languages=Object.keys(prices);
function terms(d){
 const {L,price}=d, name=L.title+' · '+L.program;
 const common=[L.explain,L.two,L.track,L.norm,L.once,L.deadline];
 const pages={services:common,offer:[...common,L.returns],privacy:[L.dataUse,L.retention],consent:[L.consent,L.retention],refund:[L.returns]};
 return Object.fromEntries(Object.entries(pages).map(([k,ps])=>[k,'<section id="thinking"><h2>'+name+'</h2>'+ps.map(p=>'<p>'+p+'</p>').join('')+(k==='services'?'<p><a href="../iq-pilot/">'+L.begin+'</a> · <a href="../iq-pilot/example.pdf">'+L.preview+'</a></p>':'')+'</section>']));
}
function publish(out,lang){
 const d=pack(lang),dir=path.join(out,'iq-pilot');
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'index.html'),page(d));
 fs.copyFileSync(path.join(__dirname,'samples',lang+'.pdf'),path.join(dir,'example.pdf'));
 for(const [name,section] of Object.entries(terms(d))){
   const file=path.join(out,name,'index.html');
   const html=fs.readFileSync(file,'utf8').replace(/<section id="thinking">.*?<\/section>/,'');
   assert(html.includes('</main>'),file);
   const insert=html.search(/<p class="(?:seealso|updated)">|<\/main>/);
   fs.writeFileSync(file,html.slice(0,insert)+section+html.slice(insert));
 }
}
module.exports={languages,pack,page,publish,terms};


// Keep the pilot state machine, local CSV, drawing code and checkout behavior in sync with RU.
// Only known copy is replaced. A new string in the reference form stops the build.
function page(d){
 const {lang,tag,rtl,L,price,cents,banks,letters}=d;
 let s=source.replace(/  const banks=.*;/,'  const banks=__BANKS__;').replaceAll('iq-all-ru','iq-all-'+lang)
    .replaceAll('lang="ru"','lang="'+tag+'" dir="'+(rtl?'rtl':'ltr')+'"')
    .replace('iq-ru-pilot-0.1','iq-'+lang+'-pilot-0.1').replace('АБВГДЕ',letters)
    .replace('const price=990','const price='+cents/100).replace("lang:'ru'","lang:'"+lang+"'")
    .replace("{code,price,lang:", "{code,price,currency:'"+d.currency+"',lang:")
    .replaceAll('disc.thinking.','disc.thinking.'+lang+'.')
    .replace('^TH-\\d','^TH-'+lang.toUpperCase()+'-\\d')
    .replace("t.key.toLocaleLowerCase('ru')","t.key")
    .replace('name@example.ru','name@example.com')
    .replaceAll('text-align:left','text-align:start')
    .replace('40 + 5 × '+code('right')+' = '+code('points'),'<bdi dir="ltr">40 + 5 × '+code('right')+' = '+code('points')+'</bdi>')
    .replace(/<meta name="description".*?>/,'<meta name="description" content="'+L.title+' · '+L.meta+'. '+L.start+'">')
    .replace(/<noscript>.*?<\/noscript>/,'<noscript>'+L.js+'</noscript>')
    .replace(/<div class="intro">[\s\S]*?<\/div>/,'<div class="intro"><p>'+L.start+'</p><p>'+L.intro+'</p><p>'+L.norm+'</p></div>')
    .replace(/<div class="caption">В протокол.*?<\/div>/,'<div class="caption">'+L.csv+'</div>')
    .replace(/const review=miss\.length.*?;\n/,()=> 'const review=miss.length?L.errors+(miss.length<=5?" ("+miss.join(", ")+")":""):answered()===24?L.perfect:L.startSkip;\n')
    .replace(/<ul><li>Все 24.*?<\/ul>/,'<ul><li>'+L.explain+'</li><li>'+L.two+'</li><li>'+L.track+'</li></ul>')
    .replace(/<p class="caption">Балл по .*?<\/p>/,'<p class="caption">'+L.norm+'</p>')
    .replace(/<span>Даю .*?<\/span>/,'<span><a href="../consent/#thinking" target="_blank" rel="noopener noreferrer">'+L.consent+'</a> <a href="../privacy/#thinking" target="_blank" rel="noopener noreferrer">'+L.privacy+'</a></span>')
    .replace(/<span>Принимаю .*?<\/span>/,'<span><a href="../offer/#thinking" target="_blank" rel="noopener noreferrer">'+L.terms+'</a> '+L.once+'</span>')
    .replace(/msg.textContent=\(\{'price'.*?;return;/,"msg.textContent=r.error==='price'?L.reprice:r.error==='bad email'?L.bademail:r.error==='pending'?L.pending:L.retry;return;")
    .replace(/const support=.*/,"const support=L.support+' <a href=\"mailto:info@disc-test.org\">info@disc-test.org</a>';")
    .replace(/const help=\(flagged.*/,'const help=(flagged||skip)?L.help:"";')
    .replace(/live.textContent=\(showScore\?.*/,'live.textContent=(showScore?L.iq+" "+points+". "+L.foot+" "+L.norm+" ":"")+title+". "+details;')
    .replace(/const \{version,letters,header\}/,'const L='+JSON.stringify(L)+';\n  const {version,letters,header}')
    .replace(/name='Стрелка '.*;/,"name=L.arrow+' '+[L.up,L.right,L.down,L.left][a]+', '+L.dot+' '+({1:L.top+' '+L.right,3:L.bottom+' '+L.right,5:L.bottom+' '+L.left,7:L.top+' '+L.left})[b];")
    .replace(/name='Тёмные четверти, '.*;/,"name=L.solid+' '+Array.from(code,v=>[L.top+' '+L.right,L.bottom+' '+L.right,L.bottom+' '+L.left,L.top+' '+L.left][v]).join(', ');")
    .replace(/const iconNames=.*/,"const iconNames={P:'+',X:'×',O:'○',B:'●',D:'4 × '+L.dot,Q:L.square};")
    .replace(/if\(t.type==='net'\)return \['Развёртка'.*/,"if(t.type==='net')return [L.step+' 1',L.fold,L.turn][k];")
    .replace(/if\(t.type==='fold'\)return \['Два сгиба'.*/,"if(t.type==='fold')return [L.fold+' × 2',L.up,L.left][k];")
    .replace(/word\(160,218,total\+' фигуры'/,"word(160,218,total+''")
    .replace(/word\(160,141,k===1\?'Весь узор .*?,18,'accent'\)/,"word(160,141,k===1?'42 ÷ 7 = 6':'6 × 3 = 18',18,'accent')");
 function code(v){return '$'+'{'+v+'}'}
 const map={
 'Пилотная версия':L.pilot,'Тест на мышление':L.title,'4 блока · 24 задания · Время не ограничено':L.meta,
 'Мне уже встречались задания из этого теста':L.seen,'Начать тест':L.begin,
 'Точка на отметке ':L.dot+' ',' ч':' h','Полосок ':'▤ × ','Круг':L.circle,'Квадрат':L.square,'Ромб':L.diamond,
 'без заливки':L.empty,'с заливкой':L.solid,'с точкой':L.dot,'Тёмные лепестки по часовой стрелке, от верхнего, ':L.petals+'. '+L.clock+' ',
 'Сверху точек ':L.top+' ', 'снизу ':L.bottom+' ','Тёмные точки по строкам слева направо, ':L.dot+' (1–9) ',
 'пусто':L.gap,'метка':L.dot,'блок':L.block,'Исходные строки. ':L.row+' ', 'Поворот в градусах ':L.turn+' ° ',
 'Высоты слева направо — ':L.height+' → ','вправо':L.right,'влево':L.left,'вверх':L.up,'вниз':L.down,'в глубину':L.far,'к зрителю':L.near,
 'Высоты башен. От переднего ряда к заднему, в каждом ряду слева направо. ':L.height+' ('+L.near+' → '+L.far+') ',
 'Стрелка ':L.arrow+' ','спереди':L.near,'справа':L.right,'От отмеченного кубика по цепочке. ':L.dot+' → ',
 'пробел':L.gap,'Развёртка по строкам. ':L.row+' ','Сверху, слева и справа. ':L.top+', '+L.left+', '+L.right+'. ',
 'Закрашена сложенная часть листа. ':L.fold+'. ','Отверстия на сетке шесть на шесть. Строка и столбец от левого верхнего угла. ':L.hole+' ('+L.row+', '+L.col+') ', ' и ':' / ',
 'Поворот на ':L.turn+' ','Ход решения':L.solutions,'пропуск':'?','По часовой стрелке, начиная сверху. ':L.clock+' ',
 'Вход':L.input,'Выход':L.output,'выход':L.output,'неизвестен':'?','По стрелкам. ':L.arrow+' ',
 'Один фрагмент':L.repeat,'Весь узор содержит ':L.all+' ','Весь узор':L.all,' фигуры.':'.','круг':L.circle,'ромб':L.diamond,'Вместе 48':'Σ = 48',
 'треугольник':L.triangle,' плюс ':' + ',' равно ':' = ','сколько':'?', 'Строка ':L.row+' ','результат ':L.results+' ',
 'Сверху вниз. ':L.top+' → '+L.bottom+'. ','вопрос':'?', 'Предыдущий шаг':L.back,'Следующий шаг':L.next,
 'Шаг ':L.step+' ','так же, как':'∷','Ваш ответ.':L.yours+'.','Верно.':L.good+'.','Разбор вариантов ответа':L.compare,'Разбор вариантов':L.compare,
 'Браузер ограничил сохранение. До завершения не обновляйте страницу.':L.storage,'Файл с ответами подготовлен.':L.ready,
 '4 блока, 24 задания.':L.meta,'Начать заново?':L.again+'?','Начать заново':L.again,'Пауза':L.pause,
 'Ответы и отметки этой попытки будут удалены. Скачанные файлы сохранятся.':L.clear,
 'Вы вернётесь к тому же заданию. Время на паузе не учитывается.':L.frozen,'Отмена':L.cancel,'Продолжить':L.resume,
 'Блок ':L.part+' ','Ответов':L.done,'Ваш ориентировочный IQ':L.iq,'Методика расчета':L.scale,
 'Тест проходит этап стандартизации.':L.foot,'Верно решено':L.correct,'Проверьте ответы':L.audit,'Ошибок':L.wrong,'Пропущено':L.skipped,'Отмечено':L.flagged,
 'Пропуск':L.skipped,'Верно':L.good,'Ошибка':L.bad,'Ответ ':L.answer+' ','Задание':L.item,
 'Вы пропустили все задания, поэтому балл не рассчитан. Нажмите на номер, чтобы открыть разбор.':L.blank+' '+L.inspect,
 'Нажмите на номер задания, чтобы открыть разбор.':L.inspect,
 'Выберите номер, чтобы изменить ответ. После завершения исправить ответы уже нельзя.':L.change,
 'Скачать CSV':L.download,'Протокол CSV':'CSV','Разбор решений':L.solutions,'Назад':L.back,'Завершить тест':L.finish,
 'Результат попытки':L.results,'Все четыре блока':L.meta,'Протокол для копирования':'CSV',
 'Тренировка':L.practice,'Разбор':L.solutions,'Правка':L.edit,'Ряд ':L.row+' ','столбец ':L.col+' ',
 'Ответы':L.answers,'К итогу':L.results,'Далее':L.next,'Вне зачёта':L.unscored,'К заданиям':L.next,'Проверить':L.check,
 'Пропустить':L.skip,'Снять выбор':L.remove,'К проверке':L.review,'Дальше':L.next,'Какой рисунок пропущен?':L.missing,
 'Ваш ответ — ':L.yours+' · ','Верный ответ — ':L.key+' · ','Вижу другое решение':L.flag,'Поле три на три':'3 × 3','Условие задания':L.item,'Выбран ответ ':L.yours+' ',
 'Персональная программа':L.program,'Посмотреть фрагмент PDF':L.preview,'Заказ ':L.order+' ','Разбор и 30 дней практики':L.program,
 'Проверяем оплату…':L.checking,'В этой вкладке нет ключа заказа. Проверьте статус в исходной вкладке. После подтверждения оплаты PDF придёт на почту. Повторно платить не нужно.':L.other,
 'Проверить статус':L.status,'Оплата подтверждена.':L.confirmed,'Письмо с PDF отправлено. Проверьте также папку «Спам».':L.sent,
 'Готовим отчёт и отправим его на вашу почту.':L.creating,'Скачать PDF':L.get,'Не получилось скачать. Проверьте почту или повторите попытку.':L.failed,
 'Оплата возвращена. Скачивание недоступно.':L.refund,'Банк не подтвердил оплату. Если деньги списались, сначала уточните статус заказа.':L.wait,
 'Вы вернулись без подтверждения платежа.':L.wait,'Ждём подтверждения от банка.':L.wait,' Если деньги списались, дождитесь результата и не платите повторно.':'',
 'Вернуться к оплате':L.resumePay,'Статус пока недоступен. Если вы оплатили заказ, дождитесь письма.':L.other,
 'Персональный PDF · 40 страниц':L.pages,'Разбор ответов и 30 дней практики':L.program,'Для пропусков покажем, с чего начать.':L.startSkip,
 'Получить за 990 ₽':L.buy+' · '+price,'Почта для получения PDF':L.mail,'Оплата на странице Т-Банка. После подтверждения пришлём PDF на почту. Его также можно будет скачать в этой вкладке.':L.shipping,
 'Перейти к оплате · 990 ₽':L.pay+' · '+price,'Проверьте адрес почты.':L.bademail,
 'Браузер запретил сохранение заказа. Разрешите хранение данных вкладки перед оплатой.':L.blocked,'Готовим заказ…':L.pending,
 'Не удалось открыть оплату. Проверьте соединение и повторите попытку с тем же адресом.':L.retry,
 ' из ':' / '
 };
 for(const [a,b] of Object.entries(map).sort(([a],[b])=>b.length-a.length))s=s.replaceAll(a,()=>b);
 s=s.replace('__BANKS__',()=>JSON.stringify(banks)).replace(/<head>/,'<head><style>html{overflow-wrap:anywhere}html[dir=rtl] :is(.b0,.b1,.b2) .matrix,.scorebar,.scaleticks,.math,.proof{direction:ltr}html[dir=rtl] .pair svg{transform:scaleX(-1)}html[dir=rtl] main *{letter-spacing:normal!important}html[dir=rtl] input[type=email]{direction:ltr}.navrow button{max-width:100%;white-space:normal!important}.topic,.topic div,.audithead>*{min-width:0}.b3 .term{hyphens:auto;overflow-wrap:anywhere}.b3 .choice{min-width:0}.audithead{flex-wrap:wrap}</style>');
 const bad=s.split('\n').filter(l=>/[а-яё]/i.test(l));
 assert(!bad.length,lang+' untranslated '+bad.map(l=>l.slice(0,200)).join('\n'));
 new (require('node:vm').Script)(s.split('<script>').pop().split('</script>')[0]);
 return s;
}
