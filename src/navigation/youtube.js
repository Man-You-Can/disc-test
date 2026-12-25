'use strict';

const { escFull } = require('./languages');

module.exports = function youtubeLink(L) {
  const label = L.ui['nav.youtube'];
  if (!label) throw new Error(L.lang + ': missing nav.youtube');
  return `<a href="https://www.youtube.com/@Selfmio" target="_blank" rel="noopener noreferrer" dir="auto" style="white-space:nowrap">${escFull(label)}</a>`;
};
