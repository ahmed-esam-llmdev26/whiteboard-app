import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') log.push('console: ' + m.text()); });
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
const objects = () => page.evaluate(() => window.__wb.doc.objects.map((o) => ({ kind: o.kind, latex: o.latex, w: o.w && Math.round(o.w), h: o.h && Math.round(o.h), x: o.x && Math.round(o.x) })));
const clickText = async (selector, text) => {
    const ok = await page.evaluate((sel, txt) => {
        const hit = Array.from(document.querySelectorAll(sel)).find((node) => (node.textContent || '').trim().includes(txt));
        if (hit) { hit.click(); return true; }
        return false;
    }, selector, text);
    await sleep(300);
    return ok;
};
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);

await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Equations');
await sleep(400);
await page.click('.wb-equation-input');
await page.type('.wb-equation-input', 'f(x) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}', { delay: 2 });
await sleep(700);
await shot('app-equation-dialog.png');
const insertClicked = await clickText('.wb-tour-btn', 'Add to board');
await sleep(1500);
const afterInsert = await objects();
await shot('app-equation.png');

// double click it to edit
const centre = await page.evaluate(() => {
    const canvas = document.querySelector('.wb-canvas');
    const rect = canvas.getBoundingClientRect();
    return { left: rect.left, top: rect.top };
});
const box = await page.evaluate(() => {
    const object = window.__wb.doc.objects.find((o) => o.kind === 'equation');
    return object ? { x: object.x, y: object.y, w: object.w, h: object.h } : null;
});
const screenX = Math.round(centre.left + 720 + box.x + box.w / 2);
const screenY = Math.round(centre.top + 426 + box.y + box.h / 2);
await page.mouse.click(screenX, screenY);
await sleep(400);
await sleep(600);
await shot('app-equation-edit.png');
const editClicked = await clickText('.wb-object-lock', 'Edit');
await sleep(500);
await shot('app-equation-edit.png');
const editingOpen = await page.evaluate(() => Boolean(document.querySelector('.wb-equation-input')));
const editingValue = await page.evaluate(() => { const el = document.querySelector('.wb-equation-input'); return el ? el.value : null; });
console.log(JSON.stringify({ insertClicked, editClicked, editingOpen, editingValue, screenX, screenY, log }, null, 2));
await browser.close();
