#!/usr/bin/env node
// Run with Playwright available. Keep the mark and name within the central 630px square.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assets = path.join(__dirname, '../src/assets');

async function render() {
  const logo = fs.readFileSync(path.join(assets, 'selfmio.svg'), 'utf8');
  const font = fs.readFileSync(path.join(assets, 'fonts/unbounded-600-latin.woff2')).toString('base64');
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN});
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(`<!doctype html><meta charset="utf-8">
      <style>
        @font-face { font-family: Unbounded; src: url(data:font/woff2;base64,${font}); font-weight: 600 }
        body { margin: 0; background: #fcfaf6; color: #1b2027; overflow: hidden }
        main { height: 630px; display: flex; flex-direction: column; align-items: center;
          justify-content: center; gap: 38px; font: 600 98px/1.1 Unbounded; letter-spacing: .06em }
        main svg { width: 252px; height: 252px }
        aside { position: absolute; inset: 0; display: grid; grid-template: 1fr 1fr / 1fr 1fr;
          gap: 22px; margin: -35px -100px; opacity: .16; z-index: -1 }
        aside i { width: 305px }
        i:nth-child(1) { border-radius: 0 0 100% 0; background: #d65346 }
        i:nth-child(2) { border-radius: 50%; align-self: center; height: 305px; background: #e59c1b }
        i:nth-child(3) { border-radius: 0 48px 80% 0; background: #30936a }
        i:nth-child(4) { border-radius: 100% 0 0 0; background: #3b6fb6 }
        i:nth-child(even) { justify-self: end }
      </style>
      <aside><i></i><i></i><i></i><i></i></aside>
      <main>${logo}<span>Selfmio</span></main>`);
    await page.evaluate(() => document.fonts.ready);
    const name = await page.locator('span').boundingBox();
    if (name.x < 313 || name.width < 450) throw Error('Check wordmark and font before exporting');
    await page.screenshot({path: path.join(assets, 'img/selfmio-card-v1.png')});
  } finally { await browser.close(); }
}

render().catch(error => { console.error(error); process.exitCode = 1; });
