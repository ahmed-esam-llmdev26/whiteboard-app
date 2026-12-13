import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(800);
await page.evaluate(() => {
    const hit = Array.from(document.querySelectorAll('[title="Create"]'))[0];
    if (hit) hit.click();
});
await sleep(250);
await page.evaluate(() => {
    const hit = Array.from(document.querySelectorAll('.wb-create-item')).find((n) => n.textContent.includes('Templates'));
    if (hit) hit.click();
});
await sleep(300);
await page.evaluate(() => {
    const hit = Array.from(document.querySelectorAll('.wb-template-card')).find((n) => n.textContent.includes('CNN layer stack'));
    if (hit) hit.click();
});
await sleep(900);
for (let i = 0; i < 2; i += 1) { await page.click('[title="Zoom out"]'); await sleep(150); }
await sleep(500);
await page.screenshot({ path: '/downloads/app-teach-cnn.png' });
await browser.close();
