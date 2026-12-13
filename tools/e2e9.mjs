import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') log.push('console: ' + m.text()); });
await page.goto('file:///downloads/whiteboard/dist/index.html?demo', { waitUntil: 'load' });
await sleep(1500);
await page.screenshot({ path: '/downloads/app-file-board.png' });
const hasCanvas = await page.evaluate(() => Boolean(document.querySelector('.wb-canvas')));
log.push('canvas present from file://: ' + hasCanvas);
if (hasCanvas) {
    await page.click('[title="Create"]');
    await sleep(250);
    const pdf = fs.readdirSync('/downloads').filter((n) => n.toLowerCase().endsWith('.pdf'))[0];
    const [chooser] = await Promise.all([
        page.waitForFileChooser(),
        page.evaluate(() => {
            const hit = Array.from(document.querySelectorAll('.wb-create-item')).find((n) => (n.textContent || '').includes('Documents'));
            if (hit) hit.click();
        }),
    ]);
    await chooser.accept(['/downloads/' + pdf]);
    await sleep(6000);
    for (let i = 0; i < 4; i += 1) { await page.click('[title="Zoom out"]'); await sleep(120); }
    await sleep(500);
    await page.screenshot({ path: '/downloads/app-file-pdf.png' });
}
console.log(JSON.stringify({ log }, null, 2));
await browser.close();
