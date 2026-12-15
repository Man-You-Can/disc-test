// Русская витрина тренинга. Для остальных языков сборка оставляет страницу пакетов.
const fs = require('fs');
const path = require('path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const css = read('workshop-ru.css');
const js = read('workshop-ru-client.js');
const money = n => n.toLocaleString('ru-RU') + ' ₽';
const plan = [
  ['00–05', 'Задаём правила', 'Обсуждаем рабочие ситуации. Каждый сам решает, чем делиться.'],
  ['05–20', 'Проходим тест', 'На телефоне или на бумаге. У каждого остаётся свой результат.'],
  ['20–30', 'Разбираем четыре стиля', 'Смотрим, чем отличаются темп работы и подход к решениям.'],
  ['30–45', 'Играем в «Четыре угла»', 'В группах обсуждаем, что помогает нам договориться.'],
  ['45–55', 'Собираем карту команды', 'Отмечаем стили желающих и обсуждаем, чей голос мы редко слышим.'],
  ['55–60', 'Фиксируем два правила', 'Выбираем, что попробуем на следующей рабочей встрече.']
];

function landing({packs, kit, months, note, methods}) {
  const min = packs[0].from;
  const price = n => packs.filter(p => p.from <= n).at(-1).price * n;
  const presets = [5, 10, 25];
  const sizes = ['Небольшая группа', 'Команда', 'Отдел'];
  return `<p id="bizStatus" class="small sendstatus kitstatus" aria-live="polite" hidden></p>
  <div class="ws">
    <section class="ws-hero">
      <div>
        <div class="ws-label">Для руководителей, HR и тренеров</div>
        <h1>Командный тренинг DISC <em>за 60 минут</em></h1>
        <p>У вас будет готовый план встречи и 16 слайдов. Обсудите с коллегами, как давать обратную связь, и выберите два правила для команды.</p>
        <div class="ws-links">
          <a class="btn" href="#buy" data-goal="biz-cta">Выбрать комплект ↓</a>
          <a class="btn secondary" href="#example" data-goal="workshop-example">Пример занятия</a>
        </div>
        <a class="ws-textlink" href="#buy" id="wsCodes" data-goal="workshop-codes">Только коды для отчётов от ${money(price(min))} →</a>
      </div>
      <div class="ws-art" aria-hidden="true">${read('workshop-ru.svg')}</div>
    </section>
    <section id="buy">
      <h2>Что нужно для вашей встречи?</h2>
      <p>Тест бесплатный. Один код открывает подробный PDF-отчёт для одного участника. Набор ведущего можно использовать повторно.</p>
      <noscript>Для расчёта стоимости включите JavaScript или <a href="#request">оставьте заявку</a>.</noscript>
      <form class="bizform" id="bizBuy" novalidate>
        <div class="ws-options">
          <a href="../kit/#buy" data-goal="workshop-kit" class="ws-choice"><small>Самостоятельно ↗</small><b>Только набор</b><strong>${money(kit)}</strong><small>Без личных отчётов</small></a>
          ${presets.map((n,i)=>`<button type="button" class="ws-choice go-chip" data-n="${n}" aria-pressed="${n===10}"><small>${sizes[i]}</small><b>${n} человек</b><strong>${money(price(n)+kit)}</strong><small>${n} кодов + набор</small></button>`).join('')}
        </div>
        <div class="ws-calc">
          <div class="ws-config">
            <div class="ws-quantity">
              <label for="bizQty">Количество кодов</label>
              <div class="go-qty"><button type="button" class="go-pm" data-d="-1" aria-label="На один код меньше">−</button>
              <input type="number" id="bizQty" min="${min}" max="1000" step="1" value="10" inputmode="numeric" required>
              <button type="button" class="go-pm" data-d="1" aria-label="На один код больше">+</button></div>
            </div>
            <p class="hint">От ${min} до 1 000. Коды действуют ${months} месяцев.</p>
            <details class="ws-rates"><summary>Цены за один код</summary>${packs.map((p,i)=>`<div>${p.from}–${(packs[i+1]?.from || 1001)-1} шт. · ${money(p.price)}</div>`).join('')}</details>
            <label class="check ws-addon"><input id="bizKit" type="checkbox" checked><span><b>Набор ведущего · ${money(kit)}</b>
              Два сценария на 60 и 90 минут, 16 слайдов, таблица Excel, карта команды и карточки. Для групп от 4 до 30 человек.</span></label>
            <p class="hint"><a href="../kit/" data-goal="workshop-kit-preview">Посмотреть материалы набора →</a></p>
            <p class="hint" id="wsSize" hidden></p>
            <label class="check ws-addon"><input id="bizTeam" type="checkbox" checked><span><b>Отчёт о команде · бесплатно</b>
              Включим тех, кто разрешит показать вам имя, профиль и четыре шкалы. Нужно согласие минимум трёх участников. Подготовим отчёт в течение трёх дней после запроса.</span></label>
            <div class="field" id="bizOrgRow"><label for="bizOrg">Название команды или организации</label>
              <input type="text" id="bizOrg" class="ym-disable-keys" maxlength="80" autocomplete="organization" placeholder="Например, отдел продаж">
              <p class="hint">Это название участники увидят в вопросе о согласии.</p></div>
          </div>
          <div class="ws-checkout">
            <h3>Ваш заказ</h3>
            <div class="ws-row"><span id="bizPrice">10 кодов по ${money(price(10)/10)}</span><b id="wsSubtotal">${money(price(10))}</b></div>
            <div class="ws-row" id="wsKitRow"><span>Набор ведущего</span><b>${money(kit)}</b></div>
            <div class="ws-row" id="wsTeamRow"><span>Отчёт о команде</span><b>0 ₽</b></div>
            <div class="biztotal"><span>Итого</span><span class="xbig" id="bizTotal" aria-live="polite">${money(price(10)+kit)}</span></div>
            <div class="field"><label for="bizEmail">Ваша почта</label>
            <input id="bizEmail" type="email" inputmode="email" autocomplete="email" class="ym-disable-keys" required maxlength="64" placeholder="name@company.ru">
            <p class="hint" id="wsDelivery">Коды и материалы придут отдельными письмами после оплаты.</p></div>
            <p id="bizErr" class="small sendstatus err" role="alert" hidden></p>
            <button type="submit" class="btn" id="bizPay">Купить за ${money(price(10)+kit)}</button>
            <a class="btn secondary" href="#request" id="wsInvoice" data-goal="workshop-invoice">Запросить счёт</a>
            <p class="hint">${note}</p>${methods}
          </div>
        </div>
      </form>
    </section>
    <section id="example">
      <div class="ws-label">Пример занятия · 60 минут</div>
      <h2>Как давать обратную связь в команде</h2>
      <p>Начните с вопроса «Как вам удобнее узнать, что задачу нужно переделать?» Вернитесь к ответам, когда будете выбирать общие правила.</p>
      <div class="ws-plan">
        <ol>${plan.map(([time,title,body])=>`<li><span>${time}</span><div><b>${title}</b>${body}</div></li>`).join('')}</ol>
        <div class="ws-exercise">
          <a href="../../kit/ru-slide.jpg" target="_blank" rel="noopener" aria-label="Открыть слайд 6 в полном размере"><img src="../../kit/ru-slide.jpg" alt="Две оси и четыре стиля DISC" width="900" height="507" loading="lazy"></a>
          <p class="hint">Слайд 6 из 16 · <a href="../kit/">Все материалы набора</a></p>
          <h3>Упражнение «Четыре угла»</h3>
          <p>Обозначьте углы комнаты буквами D, I, S и C. Предложите выбрать угол по ведущему стилю. Желающие могут остаться наблюдателями.</p>
          <p>Дайте группам пять минут. Что нас заряжает в работе? Что раздражает? Как с нами лучше договариваться?</p>
          <p>Попросите каждую группу привести пример фразы, с которой хотелось бы начать разговор.</p>
        </div>
      </div>
    </section>
    <section id="map-example" class="ws-map">
      <div>
        <div class="ws-label">Пример отчёта о команде</div>
        <h2>Карта команды</h2>
        <p>Вымышленный отдел из 10 человек. Все согласились поделиться результатом. На карте видны их ведущие стили.</p>
        ${[['D','Доминирование',4],['I','Влияние',2],['S','Постоянство',1],['C','Добросовестность',3]].map(([k,name,n])=>`<div class="ws-bar"><strong style="--tone:var(--${k.toLowerCase()})">${k}</strong><span>${name}</span><i style="--tone:var(--${k.toLowerCase()});--n:${n}"></i><b>${n}</b></div>`).join('')}
      </div>
      <div>
        <h3>О чём договорились</h3>
        <p>На встрече выяснилось, что одни хотят сразу перейти к правкам, а другим нужно время проверить детали. Команда выбрала два правила на ближайшую неделю.</p>
        <ol><li><b>Сначала пример.</b> Вместо «сделай понятнее» называем конкретную правку. «Добавь к графику подписи осей, чтобы были видны единицы измерения».</li>
        <li><b>Время на ответ.</b> Записываем правку в задаче. До конца дня исполнитель подтверждает срок или задаёт вопросы.</li></ol>
      </div>
    </section>
    <div class="ws-links"><a class="btn" href="#buy" data-goal="workshop-after-example">Выбрать комплект ↑</a><a href="#request">Задать вопрос</a></div>
  </div>`;
}

const teaser = `<p class="seealso"><b>Проводите встречу для команды?</b> <a href="../business/#example" data-goal="workshop-link">Посмотрите план тренинга DISC на 60 минут →</a></p>`;
const afterDownload = `<div class="card ws-next" role="region" aria-label="После скачивания бланка" hidden>
  <b>Как вы будете использовать бланк?</b>
  <div><button class="btn secondary small" type="button" data-goal="paper-personal">Для себя</button>
  <a class="btn small" href="../business/#example" data-goal="paper-workshop">Провожу занятие →</a></div>
  <p class="small">В разделе для ведущих можно посмотреть план на 60 минут, слайд и карту команды.</p>
  <p class="small" hidden>Заполните бланк и <a href="../#paper">введите баллы на сайте</a>, чтобы узнать свой профиль бесплатно.</p>
</div>`;
const afterJs = `document.querySelectorAll('a[download][data-goal="paper-pdf"]').forEach(function(link){
  var box = link.closest('p').nextElementSibling;
  if (!box || !box.classList.contains('ws-next')) return;
  link.addEventListener('click',function(){
    box.hidden=false;
    if(box.getBoundingClientRect().bottom > window.innerHeight) box.scrollIntoView({block:'nearest'});
  });
  box.querySelector('button').addEventListener('click',function(){
    try{ if(window.discTrack) window.discTrack('paper-personal'); }catch(e){}
    box.querySelector('p').hidden=true; box.querySelector('p:last-child').hidden=false;
    box.querySelector('button').setAttribute('aria-pressed','true');
  });
});`;
const afterCss = '.ws-next{margin:12px 0;padding:16px;background:var(--soft);border:1px solid var(--line);border-radius:14px}.ws-next div{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}.ws-next p{margin:10px 0 0}';
module.exports = {css, js, landing, teaser, afterDownload, afterJs, afterCss};
