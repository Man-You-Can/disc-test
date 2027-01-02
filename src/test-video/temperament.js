const fs = require('fs');
const path = require('path');

// The test hides #tp-home instead of replacing its content. Unmount the player
// when that happens, so audio never continues behind the questions.
function bindTemperamentGuide(cfg, lang, escape) {
  const view = document.getElementById('tpVideo');
  const about = document.getElementById('tp-home');
  if (!view || !about || !window.AbortController) return;
  function refresh() {
    if (about.hidden) {
      view.replaceChildren();
    } else if (!view.firstChild) {
      const film = makeFilm(cfg, escape);
      view.appendChild(film);
      startFilm(cfg, film, view, lang, escape, 'temperament');
    }
  }
  new MutationObserver(refresh).observe(about, {attributes:true, attributeFilter:['hidden']});
  refresh();
}

module.exports = function guide(lang) {
  const name = 'src/locales/temperament-video/'+lang+'.json';
  if (!fs.existsSync(path.join(__dirname, '../..', name))) return null;
  const cfg = require('../../'+name);
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  return {
    poster: cfg.poster,
    html: '<div id="tpVideo" class="no-print"></div>',
    files: [name,'src/test-video/temperament.js','src/test-video/player.js','src/test-video/style.css'],
    css: read('style.css')+'\n#tpVideo .disc-film{max-width:none;margin:0 0 24px}#tp-home #tpVideo .disc-film h2{margin:0 0 12px}#tpVideo [hidden]{display:none}\n',
    js: '\n;(function(){\n'+read('player.js')+'\n('+bindTemperamentGuide.toString()+')('+
      JSON.stringify(cfg).replace(/</g,'\\u003c')+','+JSON.stringify(lang)+',esc);\n})();\n'
  };
};
