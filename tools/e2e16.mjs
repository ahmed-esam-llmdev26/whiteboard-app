import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const client = await page.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/downloads', eventsEnabled: true });
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
const clickText = async (selector, text) => {
    const ok = await page.evaluate((sel, txt) => {
        const hit = Array.from(document.querySelectorAll(sel)).find((node) => (node.textContent || '').trim().includes(txt));
        if (hit) { hit.click(); return true; }
        return false;
    }, selector, text);
    await sleep(400);
    return ok;
};
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);

await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Templates');
await sleep(300);
const cnn = await clickText('.wb-template-card', 'CNN layer stack');
await sleep(800);
const counts = await page.evaluate(() => {
    const objects = window.__wb.doc.objects;
    return { total: objects.length, shapes: objects.filter((o) => o.kind === 'shape').length, texts: objects.filter((o) => o.kind === 'text').length };
});
await shot('app-teach-cnn.png');

await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Templates');
await sleep(300);
const net = await clickText('.wb-template-card', 'Neural network');
await sleep(800);
await shot('app-teach-network.png');

// timer
await clickText('.wb-timer button', 'Start');
await sleep(2600);
const clock = await page.evaluate(() => document.querySelector('.wb-timer-clock').textContent);
await shot('app-timer.png');
await clickText('.wb-timer button', 'Pause');

// transparent PNG
await page.click('[title="Settings"]');
await sleep(250);
const exported = await clickText('.wb-menu-item', 'transparent PNG');
await sleep(1800);
const files = fs.readdirSync('/downloads').filter((name) => name.includes('transparent'));
console.log(JSON.stringify({ cnn, net, counts, clock, exported, files, log }, null, 2));
await browser.close();
