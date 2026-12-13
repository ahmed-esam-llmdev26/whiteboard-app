import puppeteer from 'puppeteer-core';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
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
await wait(700);
await page.evaluate(() => {
    const now = Date.now();
    window.__wb.replaceDoc({
        id: 't', name: 'T', createdAt: now, updatedAt: now,
        background: { kind: 'dot', color: '#ffffff' },
        objects: [{ id: 'x1', kind: 'text', x: -160, y: -60, w: 320, text: 'Photosynthesis turns light into sugar', color: '#1b1b1b', fontSize: 20, createdAt: now }],
    });
});
await wait(400);
const frame = await page.evaluate(() => {
    const camera = window.__wbCamera();
    const rect = document.querySelector('.wb-canvas').getBoundingClientRect();
    return { x: camera.x + rect.left, y: camera.y + rect.top };
});
await page.click('[title^="Select"]');
await page.mouse.click(-160 + 120 + frame.x, -60 + 14 + frame.y);
await wait(350);
const buttons = await page.$$eval('.wb-object-menu button', (els) => els.map((el) => el.title || el.textContent.trim()));
const read = () => page.evaluate(() => { const o = window.__wb.doc.objects[0]; return { bold: !!o.bold, italic: !!o.italic, fontSize: o.fontSize }; });
const click = async (title) => {
    await page.evaluate((wanted) => {
        const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.title || '') === wanted);
        if (hit) hit.click();
    }, title);
    await wait(250);
};
const out = { buttons, start: await read() };
await click('Bold'); out.afterBold = await read();
await click('Italic'); out.afterItalic = await read();
await click('Larger text'); await click('Larger text'); out.afterBigger = await read();
await click('Smaller text'); out.afterSmaller = await read();
await page.screenshot({ path: '/downloads/text-format.png' });
// undo one step
await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
await wait(300);
out.afterUndo = await read();
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
