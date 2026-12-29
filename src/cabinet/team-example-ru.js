'use strict';
// Compiled into the Russian services page and both surfaces of the same DISC sample.
const {scores,pages}=require('../assets/team-ru/demo.json');
const sample=require('../locales/cabinet/team-sample/ru.json');
const pdf=(file,title)=>`<a href="/ru/business/${file}.pdf" target="_blank" rel="noopener">${title}</a>`;
const links=`<div class="ru-files">${pdf('demo','Пример отчёта · PDF, '+pages+' стр.')}${pdf('meeting','Лист для встречи · PDF, 1 стр.')}</div>`;
const more=`<div class="ru-extract">
  <details><summary>Пример задания для пары</summary>
    <p><b>Иван Иванов и Александр Петров.</b> Иван составляет график, чтобы сдать проект в пятницу. Александр предлагает второй вариант с дополнительным днём на проверку. Вместе они сравнивают оба графика и объясняют свой выбор.</p>
    <p>Спросите обоих, что помогло им договориться.</p>
  </details>
  <details><summary>Что попробовать за четыре недели</summary>
    <ol><li>Отметьте, сколько человек задали вопрос или предложили идею на обычной встрече.</li>
    <li>Перед обсуждением дайте каждому минуту, чтобы записать свои предложения.</li>
    <li>Поручите одну задачу двоим и спросите, что помогло им договориться.</li>
    <li>Сравните первую и последнюю встречи. Решите, что стоит сохранить.</li></ol>
  </details>
  <p>В полном отчёте есть личная карточка каждого участника. Для общей встречи на 20 минут мы подготовили отдельный лист без имён и баллов.</p>
</div>`;
function services(e){
  const values=scores.map(s=>s[0]);
  return `<section id="team-sample" tabindex="-1" aria-labelledby="sample-heading">
    <div><small>Пример отчёта DISC · Вымышленная команда</small>
      <h2 id="sample-heading">${e(sample.conflictTitle)}</h2>
      <p>${e(sample.conflict)}</p>
      <blockquote>Прежде чем утвердить срок, спросите коллег, какие этапы работы вы могли упустить. Хватит ли времени на проверку и исправления?</blockquote>
      <a class="under" href="../business/account/#team-sample">Посмотреть карточки участников →</a>
    </div>
    <div class="ru-example"><b>Проектная группа «Маяк»</b>
      <p>По шкале D («Доминирование») результаты участников различаются сильнее всего. Как принять решение, если одни уже готовы действовать, а другие ещё взвешивают варианты?</p>
      <div class="ru-range" aria-label="Баллы по шкале D">${sample.people.map((p,i)=>`<div><span>${e(p.name)}</span><i><i style="width:${values[i]}%"></i></i><b>${values[i]} %</b></div>`).join('')}</div>
      ${links}
    </div>
  </section>`;
}
module.exports={scores,more,services,links};
