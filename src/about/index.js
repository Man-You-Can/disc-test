// Статический HTML на языке страницы. Русская версия содержит отдельную биографию и ссылки.
const fs = require('fs');
const path = require('path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').trim();
const template = read('international.html');
const css = read('page.css'), js = read('page.js');
const internationalCss = read('international.css'), internationalJs = read('international.js');

module.exports = function aboutPage(L, { locales, pathOf, hl, escFull, feedbackEmail }) {
  const ru = L.lang === 'ru';
  const files = ['src/about/page.css', 'src/about/page.js', 'src/about/index.js'];
  const localize = text => text.replaceAll('__LANG__', hl(L.lang)).replaceAll('__DIR__', L.dir)
    .replaceAll('__ABOUT_PATH__', pathOf(L.lang)).replaceAll('__MENU_WIDTH__', ru ? '740' : '950');
  const page = { bare: true, noDate: true, ldType: 'AboutPage', files,
    css: localize(css), pageJs: localize(js) };
  if (ru) {
    files.push('src/about-ru.html');
    return { ...page, content: read('../about-ru.html') };
  }

  files.push('src/about/international.html', 'src/about/international.css', 'src/about/international.js');
  const tp = L.content.temperament, [disc, bigFive] = L.content.tests.items;
  const values = { ...L.content.about, allTests: L.ui['nav.tests'],
    discAction: disc.button, bigFiveAction: bigFive.button, tpName: tp.nav, tpBody: tp.aboutBody,
    tpTime: tp.facts[0], tpAction: tp.start, tpMethod: tp.methodText, tpContinue: tp.aboutCarry, brand: L.brand, email: feedbackEmail, year: String(new Date().getFullYear()),
    disc: L.lang === 'de' ? 'DISG' : 'DISC', paperX: L.dir === 'rtl' ? '202' : '76',
    gap: /^(zh|ja)/.test(L.lang) ? '' : ' ' };
  const options = locales.map(lang =>
    `<option value="${lang.lang}" lang="${hl(lang.lang)}" dir="${lang.dir}"${lang === L ? ' selected' : ''}>${escFull(lang.name)}</option>`
  ).join('');
  const content = localize(template).replaceAll('__ROOT_REL__', pathOf(L.lang) ? '../../' : '../')
    .replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (key === 'options') return options;
      if (key !== 'gap' && !values[key]?.trim()) throw Error(L.lang + ': about.' + key);
      const text = escFull(values[key]);
      if (key === 'sharing') {
        if (!/^[^\[\]]*\[\[[^\[\]]+\]\][^\[\]]*$/.test(text)) throw Error(L.lang + ': about.group');
        return text.replace(/\[\[(.+?)\]\]/, '<a href="../group/#gLink" target="_blank" rel="noopener noreferrer">$1</a>');
      }
      return text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    });
  return { ...page, content, css: page.css + '\n' + localize(internationalCss),
    pageJs: page.pageJs + '\n' + localize(internationalJs) };
};
