'use strict';

const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').trim();
const template = read('page.html'), css = read('page.css'), pageJs = read('page.js');

module.exports = function aboutPage(L, { groups, testPaths, labels, languageCount, root, icon, esc, feedbackEmail }) {
  const a = L.content.about, ru = L.lang === 'ru';
  const at = require('../attachment/site').data(L.lang);

  // The main menu supplies localized titles, routes, icons, age limits and visible team tools.
  const tests = new Set(Object.values(testPaths));
  const products = [], teamTools = [];
  for (const [id, name, [[, route]]] of groups) {
    const personal = tests.has(route);
    const hint = id === 'circle' ? require('../feedback360/search').text[L.lang].hint : labels[id];
    if (!hint) throw Error(L.lang + ': missing about caption for ' + id);
    (personal ? products : teamTools).push(
      `<a class="${personal ? 'df-product' : 'df-tool'}" href="../${route}">${icon(id)}` +
      `<span><strong>${esc(name)}</strong><small>${esc(hint)}</small></span>${icon('right')}</a>`);
  }
  if (products.length !== tests.size) throw Error(L.lang + ': check test menu against the catalog');

  const [before, after] = a.heading.split('{brand}');
  if (after === undefined || (before && after)) throw Error(L.lang + ': about.heading must start or end with {brand}');
  const values = {
    ...a, photo: ru ? 'armen-manukyan-2x.webp' : 'founder.webp',
    testsTitle: a.testsTitle.replace('{n}', products.length).replace('{languages}', languageCount),
    disc: L.lang === 'de' ? 'DISG' : 'DISC', paperX: L.dir === 'rtl' ? '202' : '76',
    tpName: L.content.temperament.nav, tpMethod: L.content.temperament.methodText,
    careerName: L.content.careerTest.name, careerMethod: L.content.careerTest.aboutMethod,
    business: L.ui['nav.business'], services: L.ui['nav.services'], privacy: L.ui['nav.privacy'],
    howMade: L.ui['nav.howMade'], compare: labels.compare, account: labels.account
  };
  const formatted = text => esc(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const parts = {
    headingBefore: before ? esc(before.trimEnd()) + ' <br>' : '',
    headingAfter: after ? ' <br>' + esc(after.trimStart()) : '',
    products: products.join(''), teamTools: teamTools.join(''), arrow: icon('arrow'), user: icon('user'),
    sharing: esc(a.sharing).replace(/\[\[(.+?)\]\]/, '<a href="../group/#gLink">$1</a>'),
    authorLinks: ru ? `<div class="df-links">
        <a class="df-inline" href="https://manucan.ru/" target="_blank" rel="noopener noreferrer">${esc(a.site)} ↗</a>
        <a class="df-inline" href="https://www.linkedin.com/pulse/i-took-disc-test-paper-waited-three-days-results-so-built-manukyan-deo2f/" target="_blank" rel="noopener noreferrer">${esc(a.linkedin)} ↗</a>
      </div>` : '',
    awards: ru ? `<p>${formatted(a.awards)}</p>` : '',
    attachmentMethod: `<p><a href="../attachment/what/">${esc(at.names[1])}</a> · ${esc(L.content.attachment.method)}</p>
      <p>${esc(at.ui.pilot)} <a href="../attachment/results/">${esc(at.ui.method)}</a></p>`,
    attachmentPrivacy: `<p><a href="../privacy/#attachment">${esc(at.names[1])}</a> · ${esc(at.ui.private)}</p>`,
    contactAction: ru ? `<a class="df-cta" href="../contact/">${esc(a.contact)} ${icon('arrow')}</a>` :
      `<details class="df-mail"><summary class="df-cta"><span class="df-show">${esc(a.show)}</span><span class="df-hide">${esc(a.hide)}</span></summary>
        <p dir="ltr"><a href="mailto:${esc(feedbackEmail)}">${esc(feedbackEmail)}</a></p></details>`
  };
  const content = template.replaceAll('__ROOT_REL__', root).replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (Object.hasOwn(parts, key)) return parts[key];
    if (!values[key]?.trim()) throw Error(L.lang + ': about.' + key);
    return formatted(values[key]);
  });
  return {
    navKey: 'nav.about', siteName: 'Selfmio', ldType: 'AboutPage', noDate: true,
    title: a.title, description: a.description, crumbs: [{ name: labels.aboutCrumb || labels.about }],
    footer: values.testsTitle, content, css, pageJs,
    files: ['src/about/index.js', 'src/about/page.html', 'src/about/page.css', 'src/about/page.js']
  };
};
