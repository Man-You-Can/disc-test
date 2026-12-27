// Статический HTML на языке страницы. Русская версия содержит отдельную биографию и ссылки.
const fs = require('fs');
const socialLinks = require('../navigation/social-links');
const path = require('path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').trim();
const template = read('international.html');
const css = read('page.css'), js = read('page.js');
const internationalCss = read('international.css'), internationalJs = read('international.js');

module.exports = function aboutPage(L, { locales, pathOf, hl, escFull, feedbackEmail, accountLinks }) {
  const at = require('../attachment/site').data(L.lang);
  const attachmentMethod = `<p><a href="../attachment/what/">${escFull(at.names[1])}</a> · ${escFull(L.content.attachment.method)}</p>
    <p>${escFull(at.ui.pilot)} <a href="../attachment/results/">${escFull(at.ui.method)}</a></p>`;
  const attachmentPrivacy = `<p><a href="../privacy/#attachment">${escFull(at.names[1])}</a> · ${escFull(at.ui.private)}</p>`;
  const attachmentCard = `<div class="df-product"><svg class="df-art" viewBox="0 0 78 44" aria-hidden="true"><circle cx="26" cy="22" r="20" fill="#70c8ac"/><circle cx="52" cy="22" r="20" fill="#f3ab72" opacity=".8"/></svg>
    <h3>${escFull(at.names[1])}</h3><p>${escFull(at.ui.lead)}</p><span class="df-time">${escFull(at.ui.facts)}</span>
    <a class="df-inline" href="../attachment/">${escFull(at.ui.start)} <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10h16m-6-6 6 6-6 6"/></svg></a></div>`;
  const ru = L.lang === 'ru';
  const socials = socialLinks(L.lang);
  const files = ['src/about/page.css', 'src/about/page.js', 'src/about/index.js'];
  const localize = text => text.replaceAll('__LANG__', hl(L.lang)).replaceAll('__DIR__', L.dir)
    .replaceAll('__ABOUT_PATH__', pathOf(L.lang)).replaceAll('__MENU_WIDTH__', ru ? '740' : '950');
  const support = `<a href="../help/">${escFull(L.ui['nav.help'])}</a><a href="../contact/">${escFull(L.ui['nav.contact'])}</a>`;
  const page = { bare: true, noDate: true, ldType: 'AboutPage', files,
    css: localize(css).replace('__SOCIAL_CONTAINER__', socials.container), pageJs: localize(js) };
  if (ru) {
    files.push('src/about-ru.html');
    const c = L.content.careerTest;
    const content = read('../about-ru.html').replace('{{support}}',support).replace('{{socialLinks}}',socials.html).replace('{{accountLinks}}',accountLinks).replace('{{attachmentCard}}',attachmentCard).replace('{{careerName}}',escFull(c.nav))
      .replace('{{careerBody}}',escFull(c.aboutBody)).replace('{{careerAction}}',escFull(c.home.button))
      .replace('{{attachmentMethod}}',attachmentMethod).replace('{{attachmentPrivacy}}',attachmentPrivacy)
      .replace('{{careerMethod}}',escFull(c.aboutMethod));
    return { ...page, content, css:page.css + '@media(min-width:901px){#disc-founder-ru .df-products{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:36px}#disc-founder-ru .df-products .df-product:nth-child(odd){padding-inline-start:0;border:none}}' };
  }

  files.push('src/about/international.html', 'src/about/international.css', 'src/about/international.js');
  const tp = L.content.temperament, [disc, bigFive] = L.content.tests.items;
  const c=L.content.careerTest;
  const values = { ...L.content.about, careerName:c.name,careerAction:c.start,careerBody:c.aboutBody,careerMethod:c.aboutMethod,careerTime:c.facts.join(' · '), allTests: L.ui['nav.tests'],
    discAction: disc.button, bigFiveAction: bigFive.button, tpName: tp.nav, tpBody: tp.aboutBody,
    tpTime: tp.facts[0], tpAction: tp.start, tpMethod: tp.methodText, tpContinue: tp.aboutCarry, brand: L.brand, email: feedbackEmail, year: String(new Date().getFullYear()),
    disc: L.lang === 'de' ? 'DISG' : 'DISC', paperX: L.dir === 'rtl' ? '202' : '76',
    gap: /^(zh|ja)/.test(L.lang) ? '' : ' ' };
  const options = locales.map(lang =>
    `<option value="${lang.lang}" lang="${hl(lang.lang)}" dir="${lang.dir}"${lang === L ? ' selected' : ''}>${escFull(lang.name)}</option>`
  ).join('');
  const content = localize(template).replaceAll('__ROOT_REL__', pathOf(L.lang) ? '../../' : '../')
    .replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (key === 'support') return support;
      if (key === 'accountLinks') return accountLinks;
      if (key === 'socialLinks') return socials.html;
      if (key === 'attachmentMethod') return attachmentMethod;
      if (key === 'attachmentPrivacy') return attachmentPrivacy;
      if (key === 'attachmentCard') return attachmentCard;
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
