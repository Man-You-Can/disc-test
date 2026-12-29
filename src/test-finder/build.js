'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {icon} = require('../navigation/build');
const {example, svg, tone} = require('./graphics');
const copy = require('../locales/test-finder/ru.json');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const anchor = pair => 'compare-' + pair.join('-');

// Fragments point to this same catalog. They don't create indexed pages for every combination.
function articleLink(sub, esc) {
  const match = copy.articles.find(a => a.path === sub);
  return match ? `<p class="seealso"><a href="../../tests/#${anchor(match.pair)}">${esc(match.back)} →</a></p>` : '';
}

function catalog(items, links, home, esc) {
  const t = copy, entries = t.entries, keys = Object.keys(entries);
  const itemsByKey = new Map(items.map(item => [item.test, item]));
  if (keys.length !== items.length || keys.some(k => !itemsByKey.has(k) || !links[k] ||
      !entries[entries[k].alt]?.compareAs || entries[k].alt === k)) {
    throw Error('Update the Russian test finder and its comparison choices to match the catalog');
  }
  const numbered = text => text.replace('{n}', String(items.length));
  const hideUnless = active => active ? '' : ' hidden';
  const [first] = t.goals[0], initial = t.articles[0].pair;
  const maxTime = Math.max(...keys.map(k => entries[k].max || entries[k].min));
  const duration = d => d.min ? d.min + (d.max ? '–' + d.max : '') + ' ' + t.minute : d.time;
  const wide = (name, small) => !small || small === name ? esc(name) :
    `<span class="wide">${esc(name)}</span><span class="narrow">${esc(small)}</span>`;
  const badge = d => `<span class="symbol" ${tone(d.tone)}>${icon(d.icon)}</span>`;
  const drawing = k => `<div class="drawing">${example(k,t.charts,esc)}</div>`;
  const article = a => `<a href="../${esc(a.path)}">${esc(a.title)}</a>`;
  const pilot = d => d.pilot ? ' ' + esc(d.pilot) : '';
  function bar(d) {
    if (!d.min) return '';
    const width = n => +(n * 100 / maxTime).toFixed(2) + '%';
    const range = d.max ? `<i class="range" style="width:${width(d.max-d.min)}"></i>` : '';
    return `<span class="track" aria-hidden="true"><i style="width:${width(d.min)}"></i>${range}</span>`;
  }
  function launch(k, style) {
    const short = style === 'thin';
    return `<a class="action ${style}" aria-label="${esc(t.start+' — '+entries[k].name)}" href="${esc(links[k].href)}" data-goal="tests-${k}">${esc(short ? t.shortStart : t.start)}${svg('right',19)}</a>`;
  }
  function relate(k, short) {
    const other = entries[entries[k].alt].compareAs;
    const label = short ? esc(t.compare) + `<span class="which">${esc(t.with+other)}</span>` : esc(t.compareWith+other);
    return `<button type="button" class="to-pair" data-relate="${k}" aria-label="${esc(t.compare+' '+entries[k].name+t.with+other)}">${svg('swap')}<span>${label}</span></button>`;
  }
  function result(k) {
    const d = entries[k];
    return `<div class="visual">${drawing(k)}<div class="insight">
      <div class="cap-sm">${esc(t.sampleTitle)}</div><strong>${esc(d.sample)}</strong><p>${esc(d.note)}</p>
    </div></div>`;
  }
  function goal([k, text, small]) {
    return `<button class="goal" type="button" aria-pressed="${k === first}" data-choose="${k}" aria-controls="recommendations">
      <span class="symbol" ${tone(entries[k].tone)}>${svg(k,23)}</span><span>${wide(text,small)}</span>
      <span class="chev-sm">${svg('next',19)}</span><span class="check-sm">${svg('check',16)}</span></button>`;
  }
  function suggestion([k]) {
    const d = entries[k];
    const hint = k === 'temperament'
      ? `<div class="extension"><b>${esc(t.next)}</b><div class="units" aria-hidden="true"><i></i><i></i></div>
        <div class="unitnames"><span>${esc(t.credit)}</span><span>${esc(t.extra)}</span></div></div>`
      : `<p class="tip">${esc(d.tip)}</p>`;
    return `<div class="panel suggested" data-suggestion="${k}"${hideUnless(k === first)}>
      <div class="preface"><div class="title-line"><h2>${esc(d.name)}</h2>
      <div class="meta"><span>${svg('time',16)}${esc(duration(d))}</span><i></i>${esc(d.format)}</div></div>
      <p class="intro">${esc(d.intro)}${pilot(d)}</p></div>
      ${result(k)}${launch(k,'btn')}<div class="next-step">${hint}${relate(k,true)}</div></div>`;
  }
  function column(k, side) {
    const d = entries[k];
    const options = keys.map(id => `<option value="${id}"${id === k ? ' selected' : ''}${id === initial[1-side] ? ' disabled' : ''}>${esc(entries[id].name)}</option>`);
    return `<article class="compare-one panel">
      <label class="picker">${badge(d)}<span class="name">${wide(d.compact || d.name,d.mini)}</span>
        <span class="change-test" aria-hidden="true">${esc(t.change)}</span>
        <select data-side="${side}" aria-label="${esc(t.selectors[side])}">${options.join('')}</select>
      </label>
      <h3>${esc(d.ask)}</h3>
      <div class="effort"><div class="meta"><span>${svg('time',17)}<span class="minutes">${esc(duration(d))}</span></span>
        <i></i><span class="facts">${wide(d.format,d.brief)}</span></div>${bar(d)}</div>
      <p class="compare-out">${esc(d.out)}${pilot(d)}</p>
      <div class="sm-sample"><div class="sm-head"><span class="cap-sm">${esc(t.sample)}</span>
        <b>${esc(d.sample)}</b></div>${drawing(k)}<p>${esc(d.note)}</p></div>
      ${launch(k,'thin')}
    </article>`;
  }
  function row(k, index) {
    const d = entries[k], link = links[k];
    const split = !d.min && entries[keys[index-1]]?.min;
    const time = d.min ? bar(d) + `<b>${esc(duration(d))}</b>` :
      `<em>${k === 'iq' ? wide(t.untimed,d.format) : esc(d.format)}</em>`;
    const more = t.articles.filter(a => a.pair[0] === k).map(article).join('');
    return `${split ? '<div class="split-sm">'+esc(t.noTime)+'</div>' : ''}
      <details class="testline" data-key="${k}" data-alt="${d.alt}" data-purpose="${esc(d.purpose)}"
        data-title="${esc(d.compact || d.name)}" data-mini="${esc(d.mini || '')}" data-time="${esc(duration(d))}"
        data-brief="${esc(d.brief || '')}" data-out="${esc(d.out)}${pilot(d)}">
        <summary><span class="test-name">${badge(d)}<span>${wide(d.name,k === 'eq' ? d.mini : '')}<small>${esc(d.shortGain)}</small></span></span>
        <span class="benefit">${esc(d.gain)}</span><span class="duration">${time}</span>${svg('down',17)}</summary>
        <div class="expanded">
          <div class="ex-text"><h3>${esc(d.ask)}</h3><p>${esc(d.intro)}${pilot(d)}</p>
          <p><b class="format">${esc(d.format)}</b> · ${esc(duration(d))}</p>
          <div class="ref-links"><a href="${esc(link.more)}">${esc(t.more)}</a>
            ${link.worksheet === false ? '' : `<a href="${esc(link.href)}pdf/">${esc(t.form)}</a>`}${more}</div></div>
          ${result(k)}
          <div class="ex-actions">${launch(k,'full')}${relate(k,false)}</div>
        </div>
      </details>`;
  }

  const advice = t.articles.map((a,i) =>
    `<div data-pair="${a.pair.join('-')}"${hideUnless(i === 0)}><p>${esc(a.text)}</p>${article(a)}</div>`).join('');
  const questions = t.faq.map(({q,a,link}) =>
    `<details><summary>${esc(q)}${svg('down')}</summary><p>${esc(a)}${link ? ` <a href="../${esc(link[0])}">${esc(link[1])}</a>` : ''}</p></details>`).join('');
  const content = `<div id="finder">
    <section id="by-goal" aria-labelledby="what-title">
      <div class="sm-hgroup">
        <div><h1 id="what-title">${esc(t.heading)}</h1><p>${esc(numbered(t.subtitle))}</p></div>
        <nav class="sm-jumps" aria-label="${esc(t.jumps)}">
          <a href="#compare">${svg('swap')}${esc(t.compare)}<span class="wide">${esc(t.compareSuffix)}</span></a>
          <a href="#catalog">${svg('time')}${esc(t.allTests)}<span class="wide">${esc(t.byTime)}</span></a>
        </nav>
      </div>
      <div class="layout"><div class="goals" role="group" aria-label="${esc(t.yourGoal)}">${t.goals.map(goal).join('')}</div>
        <div id="recommendations" aria-live="polite">${t.goals.map(suggestion).join('')}</div></div>
    </section>
    <section id="compare" aria-labelledby="comp-title">
      ${t.articles.map(a => `<span class="compare-anchor" id="${anchor(a.pair)}"></span>`).join('')}
      <div class="sm-hgroup"><div><h2 id="comp-title" tabindex="-1">${esc(t.compareTitle)}</h2><p class="compare-intro">${esc(t.compareIntro)}</p></div>
        <button class="show-samples" aria-expanded="true" aria-controls="pairview" type="button">
          ${svg('example')}<span data-show="${esc(t.show)}" data-hide="${esc(t.hide)}">${esc(t.hide)}</span>${svg('down',16)}</button>
      </div>
      <div class="pairview show" id="pairview">${initial.map(column).join('')}</div>
      <div class="advice" aria-live="polite" aria-atomic="true">
        <h3>${esc(t.hint)}</h3>${advice}<p class="purpose" hidden></p>
      </div>
    </section>
    <section id="catalog" aria-labelledby="cat-title">
      <div class="sm-hgroup"><div><h2 id="cat-title">${esc(numbered(t.all))}</h2><p>${esc(t.timeIntro)}</p></div>
        <a class="quiet" href="#by-goal">${svg('up')}${esc(t.byGoal)}</a></div>
      <div class="panel sm-table">
        <div class="thead-sm" aria-hidden="true">${t.columns.map(x=>'<span>'+esc(x)+'</span>').join('')}<span></span></div>
        <div id="rows">${keys.map(row).join('')}</div>
      </div>
    </section>
    <section class="questions" aria-labelledby="faq-title">
      <div class="sm-hgroup"><h2 id="faq-title">${esc(t.questions)}</h2></div>${questions}
    </section>
    <div class="extra-sm"><details><summary>${esc(t.formats)}</summary>
      <div class="extras">${['pdf','group','pair'].map((name,i)=>`<a href="../${name}/">${esc(t.formatsLinks[i])}</a>`).join('')}</div></details>
      <a class="top-link" href="#by-goal">${svg('up')}${esc(t.back)}</a></div>
  </div>`;
  return {
    title:numbered(t.title), description:numbered(t.description), siteName:'Selfmio',
    footer:numbered(t.subtitle), content, css:read('style.css'), pageJs:read('client.js'),
    ldExtra:[{
      '@context':'https://schema.org', '@type':'ItemList', name:numbered(t.all), numberOfItems:keys.length,
      itemListElement:keys.map((key,i) => ({
        '@type':'ListItem', position:i+1, name:itemsByKey.get(key).name, url:new URL(links[key].href,home+'tests/').href
      }))
    }]
  };
}
module.exports = {catalog, articleLink};
