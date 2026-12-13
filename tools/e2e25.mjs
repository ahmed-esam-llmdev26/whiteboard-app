import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 800));

const barBox = await page.$eval('.wb-inkbar', (el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) };
});
const hintBox = await page.$eval('.wb-hint', (el) => {
    const r = el.getBoundingClientRect();
    return { right: Math.round(r.right), bottom: Math.round(r.bottom) };
});
const zoomBox = await page.$eval('.wb-zoom', (el) => {
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left), top: Math.round(r.top) };
});

// popover opens
await page.click('.wb-color-chip');
await new Promise((r) => setTimeout(r, 250));
const pop = await page.$eval('.wb-color-pop', (el) => {
    const r = el.getBoundingClientRect();
    return { swatches: el.querySelectorAll('.wb-swatch').length, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), insideViewport: r.top > 0 && r.left > 0 && r.right < innerWidth };
});
await page.screenshot({ path: '/downloads/after-colorpop.png' });

// pick a colour, draw, and check the stroke colour
const target = await page.$$eval('.wb-color-pop .wb-swatch', (els) => els[4].title);
await page.$$eval('.wb-color-pop .wb-swatch', (els) => els[4].click());
await new Promise((r) => setTimeout(r, 200));
const popClosed = await page.$('.wb-color-pop') === null;

const cdp = await page.createCDPSession();
const pen = (type, x, y) => cdp.send('Input.dispatchMouseEvent', {
    type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: 0.5,
});
await pen('mousePressed', 260, 300);
for (let i = 1; i <= 12; i += 1) await pen('mouseMoved', 260 + i * 12, 300 + i * 3);
await pen('mouseReleased', 404, 336);
await new Promise((r) => setTimeout(r, 400));
const lastStroke = await page.evaluate(() => {
    const doc = window.__wb.doc;
    const objects = doc.objects || doc;
    const strokes = (Array.isArray(objects) ? objects : []).filter((o) => o.kind === 'ink' || o.type === 'ink');
    const last = strokes[strokes.length - 1];
    return last ? { kind: last.kind || last.type, color: last.color || last.stroke || (last.style && last.style.color) } : null;
});

console.log(JSON.stringify({ logs, barBox, hintBox, zoomBox, pop, target, popClosed, lastStroke }, null, 2));
await browser.close();
