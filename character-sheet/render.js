// Renders the SVG sheet to PNG.  usage: node render.js [in.svg] [out.png]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const inp = process.argv[2] || path.join(__dirname, 'character-reference-sheet.svg');
  const out = process.argv[3] || path.join(__dirname, 'character-reference-sheet.png');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 3400, height: 2400 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.resolve(inp));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: out });
  await browser.close();
  console.log('rendered', out);
})();
