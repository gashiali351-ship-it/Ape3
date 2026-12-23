// Renders a scene HTML to PNG (9:16).  usage: node render_scene.js <in.html> <out.png> [scale]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const inp = process.argv[2] || path.join(__dirname, 'kitchen-munich-night.html');
  const out = process.argv[3] || path.join(__dirname, 'kitchen-munich-night.png');
  const scale = parseFloat(process.argv[4] || '1.5');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 2560 }, deviceScaleFactor: scale });
  await page.goto('file://' + path.resolve(inp));
  await page.waitForTimeout(500);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1440, height: 2560 } });
  await browser.close();
  console.log('rendered', out);
})();
