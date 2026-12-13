import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const client = await page.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/downloads', eventsEnabled: true });
const clickText = async (selector, text) => {
    const ok = await page.evaluate((sel, txt) => {
        const hit = Array.from(document.querySelectorAll(sel)).find((node) => (node.textContent || '').trim().includes(txt));
        if (hit) { hit.click(); return true; }
        return false;
    }, selector, text);
    await sleep(350);
    return ok;
};
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(800);

// add an equation and a reaction so every object kind is covered
await page.click('[title="Create"]');
await sleep(200);
await clickText('.wb-create-item', 'Equations');
await sleep(300);
await page.click('.wb-equation-input');
await page.type('.wb-equation-input', '\\sum_{i=1}^{n} w_i x_i + b', { delay: 2 });
await sleep(400);
await clickText('.wb-tour-btn', 'Add to board');
await sleep(900);
await page.click('[title="Create"]');
await sleep(200);
await clickText('.wb-create-item', 'Reactions');
await sleep(300);
await page.click('[title="Heart"]');
await sleep(500);

await page.click('[title="Settings"]');
await sleep(250);
const exported = await clickText('.wb-menu-item', 'vector (SVG)');
await sleep(2000);
const files = fs.readdirSync('/downloads').filter((name) => name.endsWith('.svg'));
const svg = files.length ? fs.readFileSync('/downloads/' + files[0], 'utf8') : '';
const stats = {
    bytes: svg.length,
    paths: (svg.match(/<path/g) || []).length,
    texts: (svg.match(/<text/g) || []).length,
    images: (svg.match(/<image/g) || []).length,
    rects: (svg.match(/<rect/g) || []).length,
};

const viewer = await browser.newPage();
await viewer.setViewport({ width: 1440, height: 900 });
await viewer.goto('file:///downloads/' + encodeURIComponent(files[0]), { waitUntil: 'load' });
await sleep(1200);
await viewer.screenshot({ path: '/downloads/app-svg-render.png' });
console.log(JSON.stringify({ exported, files, stats, log }, null, 2));
await browser.close();
