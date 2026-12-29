'use strict';
// This page runs on its own, without the site's common scripts or external
// assets. Reuse just the DISC header, its palette and the language picker.
module.exports = function thinkingHeader({tpl,home,sprite,switcher,languageMenu,testHeaderCss,testHeaderJs,typography,fonts}) {
  const logo = tpl.match(/<a class="brand" id="brand".*?<\/a>/)[0].replace('href="./"', 'href="'+home+'"');
  const palette = tpl.match(/^:root\{[\s\S]*?(?=^\*\{box-sizing)/m)[0]
    .replace('__FONT_HEAD__',typography.head).replace('__FONT_BODY__',typography.body);
  const styles = tpl.match(/^\.topbar\{[\s\S]*?^\.langmenu a\[aria-selected=true\].*$/m)[0]
    .replace(/^\.flag\{/m, '.topbar .flag{');
  const head = fonts + `<style>
${palette}
${styles}
${testHeaderCss}
.topbar,.topbar *{box-sizing:border-box}
.topbar{max-width:760px;margin:auto;padding-inline:20px;font:16px/1.55 var(--font-body);color:var(--ink)}
.topbar[hidden],.topbar [hidden],.topbar .langcode{display:none!important}
.topbar:not([hidden]) ~ main{margin-block-start:0}
.topbar:not([hidden]) ~ main .iq-position{display:none}
@media print{.topbar{display:none}}
</style>`;
  const body = `${sprite}<header class="topbar" hidden>${logo}<div class="tools">${switcher}</div></header>
<script>
${testHeaderJs}
(function(){
  const $ = selector => document.querySelector(selector);
  const links = [...$('#langMenu').querySelectorAll('a[data-lang]')];
  const langHref = code => links.find(link=>link.dataset.lang===code).href;
  for (const link of links) link.addEventListener('click', event => {
    try { localStorage.setItem('disc.lang',JSON.stringify(link.dataset.lang)); } catch {}
    if (link.getAttribute('aria-selected') === 'true' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      $('#langBtn').click();
    }
  });
${languageMenu}
})();
</script>`;
  return {head,body};
};
