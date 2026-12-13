import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 700));
await page.click('[title="Select (Alt+S)"]');
// marquee over the note and the rect
await page.mouse.move(660, 240);
await page.mouse.down();
await page.mouse.move(1260, 660, { steps: 14 });
await page.screenshot({ path: '/downloads/app-marquee.png' });
await page.mouse.up();
await new Promise((r) => setTimeout(r, 300));
const selected = await page.$('.wb-object-menu') !== null;
await page.screenshot({ path: '/downloads/app-multi.png' });
console.log(JSON.stringify({ logs, selected }, null, 2));
await browser.close();
