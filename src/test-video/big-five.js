const fs = require('fs');
const path = require('path');

// The test hides #bfAbout instead of replacing its content. Unmount the player
// when that happens, including on paper mode and when opening a saved result.
function bindBigFiveGuide(cfg, lang, escape) {
  const view = document.getElementById('bfVideo');
  const about = document.getElementById('bfAbout');
  if (!view || !about || !window.AbortController) return;
  function refresh() {
    if (about.hidden) {
      view.replaceChildren();
    } else if (!view.firstChild) {
      const film = makeFilm(cfg, escape);
      view.appendChild(film);
      startFilm(cfg, film, view, lang, escape, 'big-five');
    }
  }
  new MutationObserver(refresh).observe(about, {attributes:true, attributeFilter:['hidden']});
  refresh();
}

module.exports = function guide(lang) {
  const name = 'src/locales/big-five-video/'+lang+'.json';
  const cfg = require('../../'+name);
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  return {
    poster: cfg.poster,
    html: '<div id="bfVideo" class="no-print"></div>',
    files: [name,'src/test-video/big-five.js','src/test-video/player.js','src/test-video/style.css'],
    css: read('style.css')+'\n#bfVideo .disc-film{max-width:none;margin:0 0 24px}#bfVideo .disc-film h2{margin:0 0 12px}#bfVideo [hidden]{display:none}\n',
    js: '\n;(function(){\n'+read('player.js')+'\n('+bindBigFiveGuide.toString()+')('+
      JSON.stringify({...cfg,poster:'../'+cfg.poster}).replace(/</g,'\\u003c')+','+JSON.stringify(lang)+',esc);\n})();\n'
  };
};
