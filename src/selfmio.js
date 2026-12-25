'use strict';
// Embed the same mark in standalone pages, account navigation and test screens.
// Keep the wordmark in text so it follows the current light or dark palette.
const fs = require('node:fs');
const path = require('node:path');
const mark = fs.readFileSync(path.join(__dirname, 'assets/selfmio.svg'), 'utf8')
  .trim().replace(/>\s+</g, '><').replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
module.exports = mark + 'Selfmio';
