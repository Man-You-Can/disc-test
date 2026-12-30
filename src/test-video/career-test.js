const fs = require('fs');
const path = require('path');

// The test hides #ct-home instead of replacing its content. Unmount the player
// when that happens, including the example report and resumed tests.
function bindCareerGuide(cfg, lang, escape) {
  const view = document.getElementById('ctVideo');
  const about = document.getElementById('ct-home');
  if (!view || !about || !window.AbortController) return;
  function refresh() {
    if (about.hidden) {
      view.replaceChildren();
    } else if (!view.firstChild) {
      const film = makeFilm(cfg, escape);
      view.appendChild(film);
      startFilm(cfg, film, view, lang, escape, 'career-test');
    }
  }
  new MutationObserver(refresh).observe(about, {attributes:true, attributeFilter:['hidden']});
  refresh();
}

module.exports = function guide(lang) {
  const name = 'src/locales/career-test-video/'+lang+'.json';
  const cfg = require('../../'+name);
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  return {
    poster: cfg.poster,
    html: '<div id="ctVideo" class="no-print"></div>',
    files: [name,'src/test-video/career-test.js','src/test-video/player.js','src/test-video/style.css'],
    css: read('style.css')+'\n#ctVideo .disc-film{max-width:none;margin:0 0 24px}#ctVideo .disc-film h2{margin:0 0 12px}#ctVideo [hidden]{display:none}\n',
    js: '\n;(function(){\n'+read('player.js')+'\n('+bindCareerGuide.toString()+')('+
      JSON.stringify({...cfg,poster:'../'+cfg.poster}).replace(/</g,'\\u003c')+','+JSON.stringify(lang)+',esc);\n})();\n'
  };
};
