import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
await page.evaluate(() => { const doc = window.__wb.doc; window.__wb.replaceDoc({ ...doc, objects: [] }); });
await sleep(300);
await page.click('[title="Create"]');
await sleep(250);
const pdf = fs.readdirSync('/downloads').filter((n) => n.toLowerCase().endsWith('.pdf'))[0];
const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.evaluate(() => { const hit = Array.from(document.querySelectorAll('.wb-create-item')).find((n) => (n.textContent || '').includes('Documents')); if (hit) hit.click(); }),
]);
await chooser.accept(['/downloads/' + pdf]);
await sleep(6500);
const box = await page.evaluate(() => { const o = window.__wb.doc.objects.find((x) => x.kind === 'image'); return o ? { x: o.x, y: o.y, w: o.w, h: o.h } : null; });
// camera starts at (720, 426) and the zoom stays at 100%, so the page's screen centre is exact
const target = { x: 690, y: 420 };
const deltaX = Math.round(720 + box.x + box.w / 2 - target.x);
const deltaY = Math.round(426 + box.y + box.h / 2 - target.y);
await page.mouse.move(690, 420);
await page.mouse.wheel({ deltaX, deltaY });
await sleep(500);
for (let i = 0; i < 2; i += 1) { await page.click('[title="Zoom in"]'); await sleep(200); }
await page.mouse.click(120, 760);
await sleep(300);
await page.screenshot({ path: '/downloads/shot-pdf.png' });
console.log(JSON.stringify({ box, deltaX, deltaY, pages: await page.evaluate(() => window.__wb.doc.objects.length), log }, null, 2));
await browser.close();
