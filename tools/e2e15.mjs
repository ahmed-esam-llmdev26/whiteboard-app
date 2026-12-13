import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars',
        '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') log.push('console: ' + m.text()); });
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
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

// ---- equation insert + edit ----
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Equations');
await sleep(350);
await page.click('.wb-equation-input');
await page.type('.wb-equation-input', 'E = mc^2', { delay: 3 });
await sleep(500);
await clickText('.wb-tour-btn', 'Add to board');
await sleep(1200);
const eqBefore = await page.evaluate(() => {
    const object = window.__wb.doc.objects.find((o) => o.kind === 'equation');
    const canvas = document.querySelector('.wb-canvas');
    const rect = canvas.getBoundingClientRect();
    return object ? { latex: object.latex, x: object.x, y: object.y, w: object.w, h: object.h, left: rect.left, top: rect.top } : null;
});
await page.mouse.click(Math.round(eqBefore.left + 720 + eqBefore.x + eqBefore.w / 2), Math.round(eqBefore.top + 426 + eqBefore.y + eqBefore.h / 2));
await sleep(350);
const editClicked = await clickText('.wb-object-lock', 'Edit');
await sleep(400);
const prefilled = await page.evaluate(() => { const el = document.querySelector('.wb-equation-input'); return el ? el.value : null; });
await shot('app-equation-edit.png');
await page.evaluate(() => { const el = document.querySelector('.wb-equation-input'); if (el) { el.focus(); el.select(); } });
await page.keyboard.type('a^2 + b^2 = c^2', { delay: 2 });
await sleep(400);
await clickText('.wb-tour-btn', 'Save');
await sleep(1200);
const eqAfter = await page.evaluate(() => window.__wb.doc.objects.filter((o) => o.kind === 'equation').map((o) => o.latex));
await shot('app-equation-edited.png');

// ---- recording ----
await page.click('[title="Record this session (voice and drawing)"]');
await sleep(1500);
await page.mouse.move(400, 700);
await page.mouse.down();
for (let i = 0; i < 30; i += 1) await page.mouse.move(400 + i * 12, 700 + Math.sin(i / 3) * 30);
await page.mouse.up();
await sleep(1200);
await shot('app-recording-hud.png');
await clickText('.wb-recording-hud button', 'Stop');
await sleep(2500);
const recordingState = await page.evaluate(() => {
    const video = document.querySelector('.wb-recording-video');
    return { modal: Boolean(document.querySelector('.wb-recording')), video: Boolean(video), duration: video ? video.duration : null, size: video ? video.src.length : 0 };
});
await shot('app-recording.png');
await clickText('.wb-tour-btn', 'Done');
await sleep(300);
await page.click('[title="Settings"]');
await sleep(250);
await clickText('.wb-menu-item', 'Recordings');
await sleep(500);
const listRows = await page.evaluate(() => document.querySelectorAll('.wb-recording-row').length);
await shot('app-recordings-list.png');

console.log(JSON.stringify({ editClicked, prefilled, eqAfter, recordingState, listRows, log }, null, 2));
await browser.close();
