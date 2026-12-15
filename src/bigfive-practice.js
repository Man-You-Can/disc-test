'use strict';

const fs = require('node:fs'), path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const css = read('bigfive-practice.css'), pageJs = read('bigfive-practice-client.js');
const files = ['src/bigfive-practice.js', 'src/bigfive-practice.css', 'src/bigfive-practice-client.js'];
const slugs = ['development-plan', 'job-choice', 'exercises', 'couples', 'consultation', 'workshop'];
const related = { 'personality-change': [0], work: [1], aspects: [2], relationships: [3], results: [0,4], pdf: [5] };

function links(g, esc, from) {
  const landing = !from;
  const items = g.articles.map(({h1}, i) => {
    if (related[from] ? !related[from].includes(i) : slugs[i] === from) return '';
    return `<li><a href="${landing ? '' : '../'}${slugs[i]}/"><strong>${esc(h1)}</strong></a></li>`;
  }).join('');
  return `<nav class="bfp-links no-print" aria-labelledby="practice"><h2 id="practice">${esc(g.heading)}</h2><ul class="bf-arts">${items}</ul></nav>`;
}

function table(block, esc) {
  const [head, , ...rows] = block.split('\n').map(s => s.split('|').slice(1,-1).map(cell => cell.trim()));
  if (!rows.length || rows.some(row => row.length !== head.length || row.some(cell => !cell))) throw Error('Invalid Big Five table');
  const cell = s => /^[0-9–]+$/.test(s) ? `<bdi dir="ltr">${s}</bdi>` : esc(s);
  return `<table><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(([first, ...rest]) => `<tr><th scope="row">${cell(first)}</th>${rest.map(c => `<td>${cell(c)}</td>`).join('')}</tr>`).join('') +
    '</tbody></table>';
}

function render(L, index, lang, esc) {
  const g = L.content.bigfivePractice, a = g.articles[index], au = L.content.bigfive.articlesUi;
  const slug = slugs[index], downloads = {};
  if (g.articles.length !== slugs.length || !a.h1 || a.sheet.labels.length !== (index === 1 ? 7 : 8)) throw Error('Incomplete Big Five guide');
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      if (/^\.\.\/(?:[a-z-]+\/|#(?:paper|last))?$/.test(url)) {
        return `<a href="${url}"${url === '../' ? ' data-goal="bf-article"' : ''}>${label}</a>`;
      }
      if (!/^https:\/\/(?:pubmed\.ncbi\.nlm\.nih\.gov|www\.frontiersin\.org|www\.intestcom\.org)\/[\w./-]+$/.test(url)) throw Error('Invalid reference ' + url);
      return `<a href="${url}" rel="noreferrer" target="_blank">${label}</a>`;
    });
  const button = (mode, label) => `<button type="button" class="bfp-btn" data-bfp-print="${mode}">${esc(label)}</button>`;
  function download(name, title, body, label) {
    const file = name + '.html';
    downloads[file] = `<!doctype html><html lang="${lang}" dir="${L.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${esc(title)} · Big Five</title><style>${css}</style></head>
<body class="bfp-offline"><main>${body}</main><script>${pageJs}</script></body></html>`;
    return `<a class="bfp-btn" href="${file}" download="Big-Five-${slug}-${name}-${L.lang}.html">${esc(label)}</a>`;
  }
  let cards = 0, count = 0;
  function role(text) {
    const key = cards++ ? 'timur' : 'nina', title = g.role + ' ' + g[key];
    return download(key, title, `<section class="bfp-card"><div class="bfp-mark">Big Five · ${esc(g.game)}</div>
      <h1>${esc(title)}</h1><p>${inline(text)}</p><p>${esc(g.roleHelp)}</p>
      <div class="bfp-actions">${button('role', g.printRole)}</div></section>`, g.downloadRole + ' · ' + g[key]);
  }
  const field = label => `<textarea class="ym-disable-keys" rows="2" dir="auto" autocomplete="off" spellcheck="false" aria-label="${esc(label)}"></textarea><span class="bfp-text" dir="auto"></span>`;
  function sheet(offline) {
    const heading = offline ? 'h1' : 'h2';
    const fields = a.sheet.labels.map(s => index === 1
      ? `<div class="bfp-field"><b>${esc(s)}</b><div class="bfp-options">` +
        [g.optionA,g.optionB].map(opt => `<label>${esc(opt)}${field(s+' · '+opt)}</label>`).join('') + '</div></div>'
      : `<label class="bfp-field"><b>${esc(s)}</b>${field(s)}</label>`).join('');
    return `<section class="bfp-sheet" id="worksheet"><div class="bfp-mark">Big Five · ${esc(g.sheet)}</div>
      <${heading}>${esc(a.sheet.title)}</${heading}><p>${esc(a.sheet.intro)}</p>${offline ? '' : `
      <p class="bfp-note no-print">${esc(g.note)}</p>`}
      <div class="ym-hide-content">${fields}</div>
      <div class="bfp-actions">${button('sheet',g.printSheet)}${offline ? '' : download('worksheet',a.sheet.title,sheet(true),g.download)}</div></section>`;
  }
  const toc = a.blocks.filter(b => b.startsWith('## ')).map((h,i) => `<li><a href="#section-${i+1}">${esc(h.slice(3))}</a></li>`).join('');
  const body = a.blocks.map((b,i) => {
    if (b.startsWith('## ')) return `<h2 id="section-${++count}">${esc(b.slice(3))}</h2>`;
    if (b.startsWith('### ')) return `<h3>${esc(b.slice(4))}</h3>`;
    if (b.startsWith('> ')) return `<blockquote>${inline(b.slice(2))}</blockquote>` +
      (slug === 'workshop' && a.blocks[i-1].startsWith('### ') ? `<div class="bfp-actions">${role(b.slice(2))}</div>` : '');
    if (b.startsWith('| ')) return table(b, esc);
    if (/^(1\. |- )/.test(b)) {
      const tag = b.startsWith('- ') ? 'ul' : 'ol';
      return `<${tag}>${b.split('\n').map(line => `<li>${inline(line.replace(/^(\d+\. |- )/,''))}</li>`).join('')}</${tag}>`;
    }
    return `<p${i ? '' : ' class="lead"'}>${inline(b)}</p>` + (i ? '' :
      `<div class="bfp-actions"><a class="bfp-btn" href="#worksheet">${esc(g.fill)}</a>${button('article',g.printArticle)}</div>
      <details class="no-print"><summary>${esc(L.content.workshopGuides.toc)}</summary><ol>${toc}</ol></details>`);
  }).join('\n');
  if (cards !== (slug === 'workshop' ? 2 : 0)) throw Error('Invalid role count');
  const content = `<article class="bfp"><div class="eyebrow">${esc(g.heading)}</div><h1>${esc(a.h1)}</h1>${body}</article>${sheet(false)}` +
    `<aside class="bf-cta no-print"><p class="bf-ctat">${esc(au.ctaTitle)}</p><p>${esc(au.ctaText)}</p><a class="btn" href="../" data-goal="bf-article-end">${esc(au.ctaButton)}</a></aside>` +
    links(g, esc, slug);
  return { content, downloads };
}

module.exports = { slugs, related, links, render, css, files, pageJs };
