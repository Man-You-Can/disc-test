'use strict';

// Same order as content.workshopGuides.articles in each locale.
const slugs = ['exercises', 'workshop', 'map'];
const sources = new Set(['teams/', 'group/', 'pdf/', 'business/', 'kit/']);
const destinations = new Set(['group/', 'pdf/', 'kit/', 'business/#example', 'business/#map-example', 'business/#workshop-prices']);

const linksCss = `
.guide-links{margin-block:36px 16px;padding-block-start:18px;border-top:1px solid var(--line);overflow-wrap:anywhere}
.guide-links strong{display:block;font:700 19px/1.35 var(--font-head);margin-bottom:10px}
.content .guide-links a{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);color:var(--ink);font-weight:600;line-height:1.45;text-decoration:none}
.content .guide-links a:is(:hover,:focus-visible){text-decoration:underline}
.guide-links span{color:var(--muted)}
`;

const css = linksCss + `
.disc-guide{overflow-wrap:anywhere;line-height:1.65}
.disc-guide a{color:var(--ink);text-decoration:underline;text-decoration-color:var(--c);text-underline-offset:.18em;text-decoration-thickness:1.5px}
.disc-guide a:is(:hover,:focus-visible){text-decoration-thickness:2.5px}
.disc-guide h2{scroll-margin-block-start:80px;text-wrap:pretty;line-height:1.3}
.disc-guide h3{margin-block:24px 8px;line-height:1.35}
.disc-guide details{padding:14px 18px;border:1px solid var(--line);border-radius:14px;background:var(--surface);margin-block:22px}
.disc-guide summary{cursor:pointer;font-weight:700}
.disc-guide details ul{margin-block:12px 0;padding-inline-start:18px}
.disc-guide blockquote{margin:18px 0;padding:16px 20px;background:var(--surface);border-inline-start:4px solid var(--c);border-radius:8px}
.disc-guide .guide-time{color:var(--muted);font-size:15px;line-height:1.45}
.disc-guide .guide-prompts{padding:0;list-style:none}
.disc-guide .guide-prompts li{padding-inline-start:14px;border-inline-start:4px solid var(--key);margin-block:14px}
.disc-guide table{width:100%;min-width:0;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:20px 0}
.disc-guide :is(th,td){text-align:end;vertical-align:middle;border-bottom:1px solid var(--line);padding:10px 8px;letter-spacing:normal;text-transform:none;white-space:normal;line-height:1.4}
.disc-guide th:first-child{text-align:start;width:50%}
.disc-guide tbody th{border-inline-start:4px solid var(--key);font-weight:500;hyphens:auto}
.disc-guide tfoot{background:var(--soft);font-weight:700}
@media(max-width:500px){.disc-guide :is(th,td){font-size:14px;padding:8px 4px}.disc-guide th:first-child{width:43%}.disc-guide th:nth-child(2){width:34%}}
@media print{.disc-guide details{display:none}.disc-guide :is(h2,h3,.guide-time){break-after:avoid}.disc-guide :is(table,blockquote,li){break-inside:avoid}}
`;

function links(guides, base, esc, arrow, current) {
  const items = guides.articles.map(({title}, i) => slugs[i] === current ? '' :
    `<a href="${base}${slugs[i]}/">${esc(title)}<span aria-hidden="true">${arrow}</span></a>`).join('');
  return `<nav class="guide-links no-print" aria-label="${esc(guides.heading)}"><strong>${esc(guides.heading)}</strong>${items}</nav>`;
}

function table(block, esc) {
  const [head, , ...rows] = block.split('\n').map(line => line.split('|').slice(1,-1).map(s => esc(s.trim())));
  const [total, people, share] = rows.pop();
  if (rows.length !== 4 || head.length !== 3) throw Error('Invalid DISC table');
  return `<table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(([name, count, percent], i) => `<tr><th scope="row" style="--key:var(--${'disc'[i]})">${name}</th><td>${count}</td><td>${percent}</td></tr>`).join('') +
    `</tbody><tfoot><tr><th scope="row">${total}</th><td>${people}</td><td>${share}</td></tr></tfoot></table>`;
}

// Only the limited formatting used in the approved texts. No raw HTML or external links.
function render(guides, index, esc, arrow) {
  const {title, blocks} = guides.articles[index];
  if (guides.articles.length !== slugs.length || !title || !blocks.length) throw Error('Incomplete team guide');
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\b\d+ ÷ \d+ × 100 = \d+\s?%/g, '<bdi dir="ltr">$&</bdi>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      if (!destinations.has(url)) throw Error('Unknown guide link ' + url);
      return `<a href="../../${url}">${label}</a>`;
    });
  const toc = blocks.filter(b => b.startsWith('## ')).map((h,i) =>
    `<li><a href="#section-${i+1}">${esc(h.slice(3))}</a></li>`).join('');
  let section = 0;
  const body = blocks.map((b,i) => {
    if (b.startsWith('## ')) return `<h2 id="section-${++section}">${esc(b.slice(3))}</h2>`;
    if (b.startsWith('### ')) return `<h3>${esc(b.slice(4))}</h3>`;
    if (b.startsWith('> ')) return `<blockquote>${inline(b.slice(2))}</blockquote>`;
    if (b.startsWith('| ')) return table(b, esc);
    if (b.startsWith('1. ')) return '<ol>' + b.split('\n').map(line => `<li>${inline(line.replace(/^\d+\. /,''))}</li>`).join('') + '</ol>';
    if (b.startsWith('- ')) return '<ul class="guide-prompts">' + b.split('\n').map((line, n) =>
      `<li style="--key:var(--${'disc'[n]})">${inline(line.slice(2))}</li>`).join('') + '</ul>';
    const attrs = i === 0 ? ' class="lead"' : b.startsWith('**') && b.endsWith('**') ? ' class="guide-time"' : '';
    return `<p${attrs}>${inline(b)}</p>` + (i === 1 ? `<details class="no-print"><summary>${esc(guides.toc)}</summary><ul>${toc}</ul></details>` : '');
  }).join('\n');
  return `<article class="disc-guide"><div class="eyebrow">${esc(guides.heading)}</div><h1>${esc(title)}</h1>${body}</article>` +
    links(guides, '../', esc, arrow, slugs[index]);
}

module.exports = { slugs, sources, linksCss, css, links, render };
