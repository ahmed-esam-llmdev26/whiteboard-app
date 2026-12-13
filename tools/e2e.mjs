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
page.on('console', (message) => { if (message.type() === 'error') logs.push('console: ' + message.text()); });

await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 800));

const cdp = await page.createCDPSession();
const pen = async (type, x, y, force) => cdp.send('Input.dispatchMouseEvent', {
    type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force,
});

await pen('mousePressed', 200, 700, 0.1);
for (let i = 1; i <= 40; i += 1) {
    const t = i / 40;
    await pen('mouseMoved', 200 + t * 600, 700 + Math.sin(t * Math.PI * 2) * 60, 0.08 + t * 0.92);
}
await pen('mouseReleased', 800, 700, 0.9);
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: '/downloads/app-ink.png' });

await page.keyboard.down('Control');
await page.keyboard.press('KeyZ');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: '/downloads/app-undo.png' });
await page.keyboard.down('Control');
await page.keyboard.press('KeyY');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 1200));

await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: '/downloads/app-gallery.png' });
const tiles = await page.$$('.wb-tile-preview');
if (tiles.length) {
    await tiles[0].click();
    await new Promise((r) => setTimeout(r, 900));
    await page.screenshot({ path: '/downloads/app-reopen.png' });
}
console.log(JSON.stringify({ logs, tiles: tiles.length }, null, 2));
await browser.close();
