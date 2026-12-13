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

const reset = async () => {
    await page.evaluate(() => {
        const now = Date.now();
        window.__wb.replaceDoc({ id: 't', name: 'T', createdAt: now, updatedAt: now, background: { kind: 'dot', color: '#ffffff' }, objects: [] });
    });
    await wait(350);
};

const frame = async () => page.evaluate(() => {
    const camera = window.__wbCamera();
    const rect = document.querySelector('.wb-canvas').getBoundingClientRect();
    return { x: camera.x + rect.left, y: camera.y + rect.top, zoom: camera.zoom };
});

const pick = async (label) => {
    await page.keyboard.press('Escape');
    await wait(120);
    if (!(await page.$('.wb-create'))) await page.click('[title="Create"]');
    await wait(220);
    await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith('Shapes')).click());
    await wait(300);
    const ok = await page.evaluate((wanted) => {
        const hit = [...document.querySelectorAll('.wb-shape-item')].find((el) => el.title === wanted);
        if (!hit) return false;
        hit.click();
        return true;
    }, label);
    await wait(300);
    return ok;
};

const dragPage = async (x0, y0, x1, y1, steps = 14, shift = false) => {
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: Math.round(steps / 2) });
    await page.mouse.move(x1, y1, { steps: Math.round(steps / 2) });
    if (shift) await page.keyboard.up('Shift');
    await page.mouse.up();
    await wait(300);
};

const objects = () => page.evaluate(() => window.__wb.doc.objects.map((o) => ({ kind: o.kind, shape: o.shape, x: o.x, y: o.y, w: o.w, h: o.h })));

const results = {};

// 1. drag an ellipse out at size
await reset();
let f = await frame();
await pick('Ellipse');
await dragPage(700, 350, 1000, 600);
let list = await objects();
results.ellipse = { count: list.length, object: list[0], expected: { x: 700 - f.x, y: 350 - f.y, w: 300, h: 250 } };

// 2. the tool disarms after one shape
await dragPage(400, 700, 520, 800);
results.afterDisarm = (await objects()).length;

// 3. a click with no drag still places a default-size shape
await reset();
f = await frame();
await pick('Rectangle');
await page.mouse.click(800, 400);
await wait(350);
results.clickPlace = (await objects())[0];

// 4. shift constrains to a square
await reset();
f = await frame();
await pick('Diamond');
await dragPage(600, 300, 900, 420, 14, true);
results.shiftSquare = (await objects())[0];

// 5. arrow drawn diagonally keeps both axes
await reset();
f = await frame();
await pick('Arrow');
await dragPage(500, 700, 900, 480);
results.arrow = (await objects())[0];

// 6. preview while dragging
await reset();
await pick('Hexagon');
await page.mouse.move(600, 320);
await page.mouse.down();
await page.mouse.move(760, 430, { steps: 10 });
await page.mouse.move(900, 520, { steps: 10 });
await page.screenshot({ path: '/downloads/shape-drag-preview.png' });
const midObjects = (await objects()).length;
await page.mouse.up();
await wait(300);
results.preview = { objectsWhileDragging: midObjects, after: (await objects()).length };

// 7. undo removes the shape in one step
await page.keyboard.down('Control');
await page.keyboard.press('z');
await page.keyboard.up('Control');
await wait(300);
results.afterUndo = (await objects()).length;

// 8. Escape disarms without drawing
await reset();
await pick('Triangle');
await page.keyboard.press('Escape');
await wait(200);
await dragPage(600, 300, 800, 500);
results.escape = { objects: (await objects()).length };

// 9. final look
await reset();
f = await frame();
await pick('Pentagon');
await dragPage(640, 330, 980, 600);
await page.screenshot({ path: '/downloads/shape-drag-result.png' });

results.logs = logs;
console.log(JSON.stringify(results, null, 2));
await browser.close();
