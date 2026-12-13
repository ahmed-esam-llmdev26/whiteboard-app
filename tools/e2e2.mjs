import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (error) => logs.push('pageerror: ' + error.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 700));
const cdp = await page.createCDPSession();
const pen = async (type, x, y, force = 0.6) => cdp.send('Input.dispatchMouseEvent', {
    type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force,
});

// Highlighter band across the note.
await page.click('[title^="Highlighter"]');
await pen('mousePressed', 300, 640, 0.5);
for (let i = 1; i <= 20; i += 1) await pen('mouseMoved', 300 + i * 20, 640, 0.5);
await pen('mouseReleased', 700, 640, 0.5);

// Erase the blue scribble with a stroke-eraser drag.
await page.click('[title^="Eraser"]');
await pen('mousePressed', 380, 470, 0.5);
for (let i = 1; i <= 14; i += 1) await pen('mouseMoved', 380 + i * 10, 470 + i * 6, 0.5);
await pen('mouseReleased', 520, 560, 0.5);

// Add a note from the Create panel.
await page.click('[title="Create"]');
await new Promise((r) => setTimeout(r, 200));
const items = await page.$$('.wb-create-item');
await items[0].click();
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: '/downloads/app-tools.png' });
const objectCount = await page.evaluate(() => document.querySelectorAll('.wb-tile').length);
console.log(JSON.stringify({ logs, objectCount }, null, 2));
await browser.close();
