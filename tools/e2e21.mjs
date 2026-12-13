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
const blank = async (x = 300, y = 730) => { await page.mouse.click(x, y); await sleep(200); };
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
await page.click('[title="Select (Alt+S)"]');

// ---- 1. progressive reveal, mid presentation ----
await page.mouse.click(820, 380); await sleep(250);
await clickText('.wb-object-lock', 'Hide');
await page.mouse.click(1100, 560); await sleep(250);
await clickText('.wb-object-lock', 'Hide');
await blank();
await page.click('[title="Present with progressive reveal"]');
await sleep(500);
await page.keyboard.press('Space');
await sleep(500);
await shot('shot-reveal.png');
const revealState = await page.evaluate(() => window.__wb.doc.objects.filter((o) => o.hidden).map((o) => o.kind));
await page.keyboard.press('Escape');
await sleep(400);

// ---- 2. session recording running ----
await page.click('[title="Record this session (voice and drawing)"]');
await sleep(1500);
await page.mouse.move(360, 690);
await page.mouse.down();
for (let i = 0; i < 34; i += 1) await page.mouse.move(360 + i * 11, 690 + Math.sin(i / 3) * 26);
await page.mouse.up();
await sleep(1400);
await shot('shot-recording.png');
const recHud = await page.evaluate(() => document.querySelector('.wb-recording-hud')?.textContent ?? null);
await clickText('.wb-recording-hud button', 'Stop');
await sleep(2200);
await clickText('.wb-tour-btn', 'Done');
await sleep(400);

// ---- 3. LaTeX equation on the board ----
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
await page.mouse.wheel({ deltaY: 200 });
await sleep(400);
await blank();
await shot('shot-equation.png');
const eqBox = await page.evaluate(() => {
    const eq = window.__wb.doc.objects.find((o) => o.kind === 'equation');
    return eq ? { x: Math.round(eq.x), y: Math.round(eq.y), w: Math.round(eq.w), h: Math.round(eq.h) } : null;
});

// ---- 4. teaching shapes: templates menu with the CNN stack behind it ----
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Templates');
await sleep(400);
await clickText('.wb-template-card', 'CNN layer stack');
await sleep(900);
await page.mouse.move(700, 450);
await page.mouse.wheel({ deltaY: 320 });
await sleep(300);
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Templates');
await sleep(600);
await shot('shot-teaching.png');
const templateCards = await page.evaluate(() => Array.from(document.querySelectorAll('.wb-template-name')).map((n) => n.textContent));
await page.keyboard.press('Escape');
await sleep(300);

// ---- 5. inserted PDF page ----
await page.click('[title="Create"]');
await sleep(250);
const pdf = fs.readdirSync('/downloads').filter((n) => n.toLowerCase().endsWith('.pdf'))[0];
const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.evaluate(() => { const hit = Array.from(document.querySelectorAll('.wb-create-item')).find((n) => (n.textContent || '').includes('Documents')); if (hit) hit.click(); }),
]);
await chooser.accept(['/downloads/' + pdf]);
await sleep(6000);
await page.mouse.move(700, 450);
await page.mouse.wheel({ deltaY: 240 });
await sleep(300);
for (let i = 0; i < 2; i += 1) { await page.click('[title="Zoom out"]'); await sleep(150); }
await sleep(500);
await blank();
await shot('shot-pdf.png');
const pdfPages = await page.evaluate(() => window.__wb.doc.objects.filter((o) => o.kind === 'image').length);

console.log(JSON.stringify({ revealState, recHud, eqBox, templateCards, pdfPages, log }, null, 2));
await browser.close();
