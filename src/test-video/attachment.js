const fs = require('fs');
const path = require('path');

// The test hides #at-intro instead of replacing its content. Unmount the player
// when that happens, so audio never continues behind the questions.
function bindAttachmentGuide(cfg, lang, escape) {
  const view = document.getElementById('atVideo');
  const about = document.getElementById('at-intro');
  if (!view || !about || !window.AbortController) return;
  function refresh() {
    if (about.hidden) {
      view.replaceChildren();
    } else if (!view.firstChild) {
      const film = makeFilm(cfg, escape);
      view.appendChild(film);
      startFilm(cfg, film, view, lang, escape, 'attachment');
    }
  }
  new MutationObserver(refresh).observe(about, {attributes:true, attributeFilter:['hidden']});
  refresh();
}

module.exports = function guide(lang) {
  const name = 'src/locales/attachment-video/'+lang+'.json';
  const cfg = require('../../'+name);
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  return {
    poster: cfg.poster,
    html: '<div id="atVideo" class="no-print"></div>',
    files: [name,'src/test-video/attachment.js','src/test-video/player.js','src/test-video/style.css'],
    css: read('style.css')+'\n#atVideo .disc-film{max-width:none;margin:0 0 24px}#at #atVideo .disc-film h2{margin:0 0 12px}#atVideo [hidden]{display:none}\n',
    js: '\n;(function(){\n'+read('player.js')+'\n('+bindAttachmentGuide.toString()+')('+
      JSON.stringify(cfg).replace(/</g,'\\u003c')+','+JSON.stringify(lang)+',esc);\n})();\n'
  };
};
