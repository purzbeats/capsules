const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1080, height: 1080 });
  page.on('console', msg => { if (msg.type() === 'error') console.log('ERR:', msg.text()); });
  await page.goto('http://localhost:5177', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'C:/code/capsules/current.png' });
  console.log('Screenshot saved');
  await browser.close();
})();
