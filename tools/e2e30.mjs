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

const seed = (text, extra = {}) => page.evaluate(({ value, more }) => {
    const now = Date.now();
    window.__wb.replaceDoc({
        id: 't', name: 'T', createdAt: now, updatedAt: now,
        background: { kind: 'dot', color: '#ffffff' },
        objects: [{ id: 'x1', kind: 'text', x: -180, y: -80, w: 360, text: value, color: '#1b1b1b', fontSize: 20, createdAt: now, ...more }],
    });
}, { value: text, more: extra });

const frame = () => page.evaluate(() => {
    const camera = window.__wbCamera();
    const rect = document.querySelector('.wb-canvas').getBoundingClientRect();
    return { x: camera.x + rect.left, y: camera.y + rect.top };
});
const read = () => page.evaluate(() => { const o = window.__wb.doc.objects[0]; return { text: o.text, h: Math.round(o.h || 0), fontSize: o.fontSize, bold: !!o.bold, bullet: !!o.bullet, align: o.align || 'left' }; });
const clickMenu = async (title) => {
    await page.evaluate((wanted) => {
        const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.title || '') === wanted || (el.title || '').startsWith(wanted));
        if (hit) hit.click();
    }, title);
    await wait(250);
};
const select = async () => {
    const f = await frame();
    await page.click('[title^="Select"]');
    await page.mouse.click(-180 + 150 + f.x, -80 + 12 + f.y);
    await wait(350);
};

const out = {};

// 1. the selection box follows the wrapped lines
await seed('Photosynthesis turns light energy into chemical energy stored in sugar');
await wait(400);
await select();
out.oneLine = await read();
out.boundsOne = await page.evaluate(() => {
    const o = window.__wb.doc.objects[0];
    return { w: o.w, h: Math.round(o.h) };
});
await seed('Photosynthesis turns light energy into chemical energy stored in sugar');
await wait(300);
await select();
await clickMenu('Smaller text');
await clickMenu('Smaller text');
await clickMenu('Smaller text');
out.afterSmaller = await read();
await seed('Photosynthesis turns light energy into chemical energy stored in sugar');
await wait(300);
await select();
await clickMenu('Larger text'); await clickMenu('Larger text'); await clickMenu('Larger text'); await clickMenu('Larger text');
out.afterLarger = await read();

// 2. bullets
await seed('First point\nSecond point that is long enough to wrap onto another line for sure yes');
await wait(300);
await select();
out.beforeBullet = await read();
await clickMenu('Bulleted list');
out.afterBullet = await read();
await page.screenshot({ path: '/downloads/text-bullets.png' });

// 3. alignment cycles left -> center -> right -> left
const alignStates = [];
for (let i = 0; i < 3; i += 1) {
    await clickMenu('Align:');
    alignStates.push((await read()).align);
}
out.alignCycle = alignStates;
await page.screenshot({ path: '/downloads/text-align-right.png' });

// 4. editing a longer text updates the height
await seed('short');
await wait(300);
await select();
const beforeEdit = await read();
const f = await frame();
await page.evaluate(({ x, y }) => {
    const canvas = document.querySelector('.wb-canvas');
    canvas.dispatchEvent(new MouseEvent('dblclick', { clientX: x, clientY: y, bubbles: true }));
}, { x: -180 + 100 + f.x, y: -80 + 12 + f.y });
await wait(400);
const editor = await page.$('.wb-text-editor');
if (editor) {
    await editor.click({ clickCount: 3 });
    await page.keyboard.type('A much longer sentence that has to wrap across more than one line inside the box');
    await page.keyboard.press('Escape');
    await wait(400);
}
out.edit = { before: beforeEdit, editorOpened: !!editor, after: await read() };

out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
