'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Inline the icons so standalone pages work without external image requests.
function link(name, url) {
  const id = name.toLowerCase();
  const icon = fs.readFileSync(path.join(__dirname, '../assets', id + '.svg'), 'utf8').trim();
  return `<a class="${id}-link" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Selfmio — ${name}" ` +
    'style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:48px;height:44px;padding:0;border-radius:8px">' + icon + '</a>';
}

const youtube = link('YouTube', 'https://www.youtube.com/@Selfmio');
const instagram = link('Instagram', 'https://www.instagram.com/selfmio/');
const linkedin = link('LinkedIn', 'https://www.linkedin.com/company/selfmio/');

module.exports = function socialLinks(lang) {
  if (!lang) throw new Error('Missing footer language');
  const links = youtube + (lang === 'ru' ? '' : instagram) + linkedin;
  return {
    html: '<span class="social-links" style="display:inline-flex;align-items:center;flex:none">' + links + '</span>',
    container: '.social-links',
    anchor: '.social-links a'
  };
};
