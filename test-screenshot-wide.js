const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto('file:///C:/code/capsules/index.html', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'C:/code/capsules/current-wide.png' });
  console.log('Wide screenshot saved');
  await browser.close();
})();
