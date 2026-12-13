import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
await page.click('[title="Create"]');
await sleep(250);
await page.screenshot({ path: '/downloads/app-create-panel.png' });
const clicked = await page.evaluate(() => {
    const hit = Array.from(document.querySelectorAll('.wb-create-item')).find((n) => (n.textContent || '').includes('Ruler'));
    if (hit) { hit.click(); return true; }
    return false;
});
await sleep(400);
await page.screenshot({ path: '/downloads/app-ruler-button.png' });
console.log(JSON.stringify({ clicked, log }, null, 2));
await browser.close();
