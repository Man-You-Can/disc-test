'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Inline the official icon so standalone pages need no external image request.
const icon = fs.readFileSync(path.join(__dirname, '../assets/youtube.svg'), 'utf8').trim();
module.exports = '<a class="youtube-link" href="https://www.youtube.com/@Selfmio" target="_blank" rel="noopener noreferrer" aria-label="Selfmio — YouTube" ' +
  'style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:48px;height:44px;padding:0;border-radius:8px">' + icon + '</a>';
