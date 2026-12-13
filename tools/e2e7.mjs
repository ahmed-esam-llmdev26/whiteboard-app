import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: '/downloads/' + name });
const log = [];

const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') log.push('console: ' + m.text()); });
const client = await page.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/downloads', eventsEnabled: true });

const alt = async (key) => { await page.keyboard.down('Alt'); await page.keyboard.press(key); await page.keyboard.up('Alt'); };
const drag = async (from, to, steps = 14) => {
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move(to[0], to[1], { steps });
    await page.mouse.up();
    await sleep(180);
};
const stroke = async (points) => {
    await page.mouse.move(points[0][0], points[0][1]);
    await page.mouse.down();
    for (const [x, y] of points.slice(1)) { await page.mouse.move(x, y, { steps: 6 }); }
    await page.mouse.up();
    await sleep(200);
};
const clickText = async (selector, text) => {
    const ok = await page.evaluate((sel, txt) => {
        const nodes = Array.from(document.querySelectorAll(sel));
        const hit = nodes.find((node) => (node.textContent || '').trim().includes(txt));
        if (hit) { hit.click(); return true; }
        return false;
    }, selector, text);
    await sleep(250);
    return ok;
};

await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
await shot(page, 'app-step0.png');

// ---------- ruler ----------
await alt('r');
await sleep(300);
await shot(page, 'app-ruler-on.png');
await alt('s');
await sleep(150);
await drag([720, 324], [760, 720]);           // move the ruler into the empty bottom band
await sleep(200);
await shot(page, 'app-ruler-moved.png');
await alt('w');
await sleep(150);
await stroke([[500, 722], [560, 700], [640, 742], [720, 700], [800, 742], [880, 704], [1000, 720]]);
await shot(page, 'app-ruler-line.png');
await alt('s');
await drag([1060, 720], [1000, 560]);          // rotate by dragging the end handle
await sleep(200);
await alt('w');
await stroke([[620, 676], [700, 646], [780, 616], [860, 586], [940, 556]]);
await shot(page, 'app-ruler-rotated.png');
await alt('r');                                // hide the ruler
await sleep(200);

// ---------- ink to shape ----------
await stroke([[1040, 100], [1150, 96], [1300, 108], [1240, 200], [1180, 272], [1080, 190], [1044, 106]]);
await sleep(200);
await shot(page, 'app-ink-triangle.png');
await alt('b');
await sleep(400);
await shot(page, 'app-ink2shape.png');

// ---------- lasso ----------
await page.keyboard.press('Escape');
await sleep(250);
await shot(page, 'app-lasso-before.png');
await page.click('[title="Lasso select (Alt+Q)"]');
await sleep(200);
await stroke([[1010, 70], [1180, 60], [1340, 90], [1345, 250], [1200, 300], [1040, 290], [1000, 180], [1012, 76]]);
await shot(page, 'app-lasso.png');
await page.keyboard.press('Delete');
await sleep(300);
await shot(page, 'app-lasso-deleted.png');
await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
await sleep(300);
await shot(page, 'app-lasso-undo.png');
await page.keyboard.press('Escape');

// ---------- templates ----------
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Templates');
await sleep(300);
await shot(page, 'app-template-panel.png');
await clickText('.wb-template-card', 'Kanban board');
await sleep(600);
await shot(page, 'app-template-kanban.png');

// ---------- PDF export ----------
await page.click('[title="Settings"]');
await sleep(250);
const exported = await clickText('.wb-menu-item', 'Export as PDF');
await sleep(1800);
const files = fs.readdirSync('/downloads').filter((name) => name.toLowerCase().endsWith('.pdf'));
log.push('pdf export clicked: ' + exported + ' files: ' + JSON.stringify(files));

// ---------- PDF insert ----------
await page.click('[title="Create"]');
await sleep(250);
const pdfPath = '/downloads/' + files[0];
const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    page.evaluate(() => {
        const nodes = Array.from(document.querySelectorAll('.wb-create-item'));
        const hit = nodes.find((node) => (node.textContent || '').includes('Documents'));
        if (hit) hit.click();
    }),
]);
await chooser.accept([pdfPath]);
await sleep(4000);

// ---------- fit the whole board into view ----------
for (let i = 0; i < 4; i += 1) { await page.click('[title="Zoom out"]'); await sleep(120); }
await sleep(300);
await page.keyboard.down('Space');
await drag([900, 450], [660, 555]);
await page.keyboard.up('Space');
await sleep(500);
await shot(page, 'app-final.png');

console.log(JSON.stringify({ logs: log, files }, null, 2));
await browser.close();
