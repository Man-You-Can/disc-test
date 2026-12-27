'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Inline both icons so standalone pages work without external image requests.
function link(name, url) {
  const id = name.toLowerCase();
  const icon = fs.readFileSync(path.join(__dirname, '../assets', id + '.svg'), 'utf8').trim();
  return `<a class="${id}-link" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Selfmio — ${name}" ` +
    'style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:48px;height:44px;padding:0;border-radius:8px">' + icon + '</a>';
}

const youtube = link('YouTube', 'https://www.youtube.com/@Selfmio');
const instagram = link('Instagram', 'https://www.instagram.com/selfmio/');

// Preserve the single YouTube link and its layout on Russian pages.
const single = { html: youtube, container: '.youtube-link', anchor: '.youtube-link' };
const pair = {
  html: '<span class="social-links" style="display:inline-flex;align-items:center;flex:none">' + youtube + instagram + '</span>',
  container: '.social-links',
  anchor: '.social-links a'
};

module.exports = function socialLinks(lang) {
  if (!lang) throw new Error('Missing footer language');
  return lang === 'ru' ? single : pair;
};
