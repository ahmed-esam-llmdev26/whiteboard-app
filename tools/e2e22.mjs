import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable', headless: true,
    args: ['--no-sandbox','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files',
        '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
const clickText = async (sel, txt) => {
    const ok = await page.evaluate((s, t) => {
        const hit = Array.from(document.querySelectorAll(s)).find((n) => (n.textContent || '').trim().includes(t));
        if (hit) { hit.click(); return true; } return false;
    }, sel, txt);
    await sleep(300); return ok;
};
const blank = async (x = 260, y = 760) => { await page.mouse.click(x, y); await sleep(200); };
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);

// ---- equation ----
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Equations');
await sleep(400);
await page.click('.wb-equation-input');
await page.type('.wb-equation-input', 'f(x) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}', { delay: 2 });
await sleep(600);
await clickText('.wb-tour-btn', 'Add to board');
await sleep(1500);
await page.mouse.move(700, 450);
await page.mouse.wheel({ deltaY: 190 });
await sleep(400);
await blank();
await shot('shot-equation.png');
const eq = await page.evaluate(() => { const e = window.__wb.doc.objects.find((o) => o.kind === 'equation'); return e ? { x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.w), h: Math.round(e.h) } : null; });

// ---- CNN teaching shape, clean, upper left ----
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Templates');
await sleep(400);
await clickText('.wb-template-card', 'CNN layer stack');
await sleep(900);
for (let i = 0; i < 2; i += 1) { await page.click('[title="Zoom out"]'); await sleep(150); }
await page.mouse.move(700, 450);
await page.mouse.wheel({ deltaY: 300, deltaX: 320 });
await sleep(400);
await blank();
await shot('shot-teaching-cnn.png');
const cnnCount = await page.evaluate(() => window.__wb.doc.objects.length);

// ---- recording running, pen only ----
await page.reload({ waitUntil: 'networkidle0' });
await sleep(900);
await page.click('[title="Ink (Alt+W)"]');
await sleep(300);
await page.click('[title="Record this session (voice and drawing)"]');
await sleep(1400);
await page.mouse.move(320, 690);
await page.mouse.down();
for (let i = 0; i < 40; i += 1) await page.mouse.move(320 + i * 9, 690 + Math.sin(i / 4) * 30);
await page.mouse.up();
await sleep(1300);
await shot('shot-recording.png');
const hud = await page.evaluate(() => document.querySelector('.wb-recording-hud')?.textContent ?? null);
await clickText('.wb-recording-hud button', 'Stop');
await sleep(2200);
await clickText('.wb-tour-btn', 'Done');
await sleep(400);

// ---- inserted PDF ----
await page.reload({ waitUntil: 'networkidle0' });
await sleep(900);
await page.click('[title="Create"]');
await sleep(250);
const pdf = fs.readdirSync('/downloads').filter((n) => n.toLowerCase().endsWith('.pdf'))[0];
const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.evaluate(() => { const hit = Array.from(document.querySelectorAll('.wb-create-item')).find((n) => (n.textContent || '').includes('Documents')); if (hit) hit.click(); }),
]);
await chooser.accept(['/downloads/' + pdf]);
await sleep(6500);
for (let i = 0; i < 2; i += 1) { await page.click('[title="Zoom out"]'); await sleep(150); }
await page.mouse.move(700, 450);
await page.mouse.wheel({ deltaY: 120 });
await sleep(400);
await blank();
await shot('shot-pdf.png');
const pages = await page.evaluate(() => window.__wb.doc.objects.filter((o) => o.kind === 'image').length);
console.log(JSON.stringify({ eq, cnnCount, hud, pages, pdf, log }, null, 2));
await browser.close();
