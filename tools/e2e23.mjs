import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const clickText = async (sel, txt) => {
    const ok = await page.evaluate((s, t) => { const hit = Array.from(document.querySelectorAll(s)).find((n) => (n.textContent || '').trim().includes(t)); if (hit) { hit.click(); return true; } return false; }, sel, txt);
    await sleep(300); return ok;
};
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
await page.evaluate(() => { const doc = window.__wb.doc; window.__wb.replaceDoc({ ...doc, objects: [] }); });
await sleep(300);
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Equations');
await sleep(400);
await page.click('.wb-equation-input');
await page.type('.wb-equation-input', 'f(x) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}', { delay: 2 });
await sleep(500);
await clickText('.wb-tour-btn', 'Add to board');
await sleep(1600);
await page.mouse.click(200, 760);
await sleep(400);
await page.screenshot({ path: '/downloads/shot-equation-alone.png' });
const box = await page.evaluate(() => { const e = window.__wb.doc.objects.find((o) => o.kind === 'equation'); return { x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.w), h: Math.round(e.h) }; });
// ink extent of the drawn image, in screen pixels, to compare with the object box
const ink = await page.evaluate(() => {
    const canvas = document.querySelector('.wb-canvas');
    const ctx = canvas.getContext('2d');
    const ratio = canvas.width / canvas.clientWidth;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
            const i = (y * canvas.width + x) * 4;
            if (data[i + 3] > 30 && (data[i] < 200 || data[i + 1] < 200 || data[i + 2] < 200)) {
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
        }
    }
    return { minX: minX / ratio, minY: minY / ratio, maxX: maxX / ratio, maxY: maxY / ratio };
});
console.log(JSON.stringify({ box, ink, log }, null, 2));
await browser.close();
